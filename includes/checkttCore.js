'use strict';
/**
 * includes/checkttCore.js — LÕI của hệ thống thống kê tương tác (checktt).
 * Dùng chung cho:
 *   - modules/commands/checktt.js : lệnh + đếm tin nhắn (handleEvent)
 *   - includes/listen.js          : chạy báo cáo TỰ ĐỘNG (startAutoReport)
 *
 * Dữ liệu mỗi nhóm: modules/commands/tuongtac/checktt/<threadID>.json  (giữ nguyên định dạng cũ, chỉ THÊM khoá mới)
 *   total/week/day/month : { uid: { count, lastCount } }
 *   autoReport           : { day:bool, week:bool, month:bool }   ← MẶC ĐỊNH TẮT cả 3 (bản cũ có thể là true/false → tự đổi)
 *   periods              : kỳ hiện tại của day/week/month
 *   closed               : ảnh chụp kỳ VỪA KẾT THÚC { day|week|month: { key, counts, total, prevTotal } }
 *   reported             : khoá kỳ đã gửi báo cáo (để mỗi kỳ chỉ gửi ĐÚNG 1 LẦN, kể cả khi bot khởi động lại)
 *
 * Điểm an toàn:
 *   - Ghi file NGUYÊN TỬ (ghi file tạm rồi đổi tên) → mất điện/tắt bot giữa chừng không làm hỏng dữ liệu.
 *   - File hỏng được đổi tên *.corrupt (không xoá), tự thử khôi phục từ *.bak.
 *   - Báo cáo tự động mặc định TẮT; chỉ gửi cho nhóm đã bật; không gửi khi kỳ đó không có tin nhắn nào.
 */
const fs = require('fs-extra');
const path = require('path');
const moment = require('moment-timezone');

const TZ = 'Asia/Ho_Chi_Minh';
const DATA_DIR = process.env.CHECKTT_DATA_DIR || path.join(__dirname, '..', 'modules', 'commands', 'tuongtac', 'checktt');
const TYPES = ['day', 'week', 'month'];
const ALL_TYPES = ['total', 'week', 'day', 'month'];
const SAVE_DELAY = 5000;
const BACKUP_EVERY = 6 * 60 * 60 * 1000;
const TOP_N = 10;

if (!global.checktt_cache) global.checktt_cache = {};
const cache = global.checktt_cache;

/* ═══════════════════════ THỜI GIAN / KỲ ═══════════════════════ */

const KEY_FORMAT = { day: 'YYYY-MM-DD', week: 'GGGG-[W]WW', month: 'YYYY-MM' };

function nowM() { return moment().tz(TZ); }

function periodKeys(m) {
  return { day: m.format(KEY_FORMAT.day), week: m.format(KEY_FORMAT.week), month: m.format(KEY_FORMAT.month) };
}

function keyOf(type, ts) { return moment.tz(Number(ts), TZ).format(KEY_FORMAT[type]); }

/** key của kỳ kế tiếp có liền kề không (để so sánh "so với kỳ trước" cho đúng) */
function isConsecutive(type, prevKey, key) {
  try {
    const unit = type === 'week' ? 'isoWeek' : type;
    return moment.tz(prevKey, KEY_FORMAT[type], TZ).add(1, unit === 'isoWeek' ? 'week' : unit).format(KEY_FORMAT[type]) === key;
  } catch (_) { return false; }
}

/** Nhãn đẹp cho 1 kỳ: "03/12/2026", "Tuần 49 (30/11 – 06/12/2026)", "Tháng 11/2026" */
function periodLabel(type, key) {
  try {
    const m = moment.tz(key, KEY_FORMAT[type], TZ);
    if (type === 'day') return m.format('DD/MM/YYYY');
    if (type === 'month') return `Tháng ${m.format('MM/YYYY')}`;
    const start = m.clone().startOf('isoWeek');
    const end = m.clone().endOf('isoWeek');
    return `Tuần ${m.format('WW')} (${start.format('DD/MM')} – ${end.format('DD/MM/YYYY')})`;
  } catch (_) { return String(key); }
}

/* ═══════════════════════ ĐỊNH DẠNG CHỮ ═══════════════════════ */

const { boldVN } = require('../utils/ui');   // chữ in đậm Unicode dùng chung

function fmtNum(n) {
  const v = Math.floor(Number(n) || 0);
  return v.toLocaleString('en-US').replace(/,/g, '.');
}

function fmtPct(p) { return (Math.round(p * 10) / 10).toFixed(1).replace('.', ','); }

function trendText(cur, prev) {
  if (prev == null) return null;
  if (prev === 0) return cur > 0 ? '▲ mới có tương tác' : '＝ không đổi';
  const diff = cur - prev;
  const pct = Math.abs(diff) / prev * 100;
  if (diff > 0) return `▲ tăng ${fmtPct(pct)}%`;
  if (diff < 0) return `▼ giảm ${fmtPct(pct)}%`;
  return '＝ không đổi';
}

function barOf(value, max, size = 10) {
  if (!max || max <= 0) return '▱'.repeat(size);
  const filled = Math.max(value > 0 ? 1 : 0, Math.min(size, Math.round((value / max) * size)));
  return '▰'.repeat(filled) + '▱'.repeat(size - filled);
}

const KEYCAP = ['', '', '', '', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
function rankIcon(i) {            // i = 1-based
  if (i === 1) return '🥇';
  if (i === 2) return '🥈';
  if (i === 3) return '🥉';
  return KEYCAP[i] || `${i}.`;
}

function rankEvaluation(count) {
  if (count >= 500) return '🎖️ Xuất Sắc';
  if (count >= 250) return '💎 Tích Cực';
  if (count >= 150) return '✨ Năng Nổ';
  if (count >= 80) return '⭐ Trung Bình';
  if (count >= 20) return '📉 Ít Tương Tác';
  return '❌ Chưa Xếp Hạng';
}

const TYPE_TITLE = { day: 'NGÀY', week: 'TUẦN', month: 'THÁNG', all: 'TỔNG' };
const TYPE_ICON = { day: '🌙', week: '🗓️', month: '📅', all: '💎' };

const LINE = '━━━━━━━━━━━━━━━━━━━━';
const FRAME_TOP = '╔══════════════════════╗';
const FRAME_BOT = '╚══════════════════════╝';

/* ═══════════════════════ DỮ LIỆU ═══════════════════════ */

function filePathOf(threadID) { return path.join(DATA_DIR, `${threadID}.json`); }

/** autoReport có thể là true/false (cũ) hoặc {day,week,month} → luôn trả về dạng object */
function normalizeAuto(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return { day: v.day === true, week: v.week === true, month: v.month === true };
  }
  const on = v === true;
  return { day: on, week: on, month: on };
}

function emptyData(m) {
  const keys = periodKeys(m || nowM());
  return {
    total: Object.create(null), week: Object.create(null), day: Object.create(null), month: Object.create(null),
    autoReport: { day: false, week: false, month: false },
    lastTimestamp: null, lastMessageID: null, processedIDs: [],
    lastDayTotal: 0, lastWeekTotal: 0, lastMonthTotal: 0, time: null,
    periods: keys, closed: {}, reported: {},
    reward: { enabled: false }, rewarded: {}
  };
}

function readJsonSafe(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    if (!text || !text.trim()) return null;
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? data : null;
  } catch (_) { return null; }
}

function loadRaw(threadID) {
  const file = filePathOf(threadID);
  if (!fs.existsSync(file)) return null;
  let raw = readJsonSafe(file);
  if (raw) return raw;
  // Hỏng (VD toàn byte 0 do mất điện lúc ghi): giữ lại bản hỏng để kiểm tra, rồi thử bản dự phòng
  try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch (_) { }
  const bak = readJsonSafe(`${file}.bak`);
  if (bak) { console.warn(`[checktt] File dữ liệu nhóm ${threadID} bị hỏng → đã khôi phục từ bản dự phòng.`); return bak; }
  console.warn(`[checktt] File dữ liệu nhóm ${threadID} bị hỏng và không có bản dự phòng → bắt đầu lại từ 0.`);
  return null;
}

function sanitizeMap(src) {
  const out = Object.create(null);
  if (!src) return out;
  const put = (id, e) => {
    if (id == null) return;
    const count = Number(e && e.count) || 0;
    const lastCount = Number(e && e.lastCount) || 0;
    out[String(id)] = { count: count < 0 ? 0 : Math.floor(count), lastCount: lastCount < 0 ? 0 : Math.floor(lastCount) };
  };
  if (Array.isArray(src)) src.forEach((it) => it && it.id != null && put(it.id, it));
  else if (typeof src === 'object') Object.keys(src).forEach((id) => put(id, src[id]));
  return out;
}

function sanitizeClosed(src) {
  const out = {};
  if (!src || typeof src !== 'object') return out;
  for (const t of TYPES) {
    const s = src[t];
    if (!s || typeof s.key !== 'string' || !s.counts || typeof s.counts !== 'object') continue;
    const counts = {};
    let total = 0;
    for (const uid of Object.keys(s.counts)) {
      const c = Math.floor(Number(s.counts[uid]) || 0);
      if (c > 0) { counts[uid] = c; total += c; }
    }
    out[t] = { key: s.key, counts, total, prevTotal: s.prevTotal == null ? null : Number(s.prevTotal) || 0 };
  }
  return out;
}

function buildFromRaw(raw, m) {
  const data = emptyData(m);
  for (const t of ALL_TYPES) data[t] = sanitizeMap(raw[t]);
  data.autoReport = normalizeAuto(raw.autoReport);
  data.lastTimestamp = raw.lastTimestamp || null;
  data.lastMessageID = raw.lastMessageID || null;
  data.processedIDs = Array.isArray(raw.processedIDs) ? raw.processedIDs.slice(-300) : [];
  data.lastDayTotal = Number(raw.lastDayTotal) || 0;
  data.lastWeekTotal = Number(raw.lastWeekTotal) || 0;
  data.lastMonthTotal = Number(raw.lastMonthTotal) || 0;
  data.time = raw.time == null ? null : raw.time;
  data.closed = sanitizeClosed(raw.closed);
  data.reported = raw.reported && typeof raw.reported === 'object' ? { ...raw.reported } : {};
  data.reward = { enabled: !!(raw.reward && raw.reward.enabled) };            // thưởng top tương tác: MẶC ĐỊNH TẮT
  data.rewarded = raw.rewarded && typeof raw.rewarded === 'object' ? { ...raw.rewarded } : {};

  // Kỳ hiện tại của dữ liệu: dùng đúng giá trị đã lưu; nếu file cũ không có thì suy ra từ tin nhắn cuối
  // (tránh coi dữ liệu của những ngày trước là "hôm nay")
  if (raw.periods && raw.periods.day && raw.periods.week && raw.periods.month) {
    data.periods = { day: raw.periods.day, week: raw.periods.week, month: raw.periods.month };
  } else if (data.lastTimestamp) {
    data.periods = periodKeys(moment.tz(Number(data.lastTimestamp), TZ));
  }
  return data;
}

/* ───────────── Xoay kỳ + chụp ảnh kỳ vừa đóng ───────────── */

function snapshotOf(td, type) {
  const counts = {};
  let total = 0;
  for (const uid of Object.keys(td[type])) {
    const c = td[type][uid].count || 0;
    if (c > 0) { counts[uid] = c; total += c; }
  }
  return { key: td.periods[type], counts, total };
}

/** Nếu đã sang ngày/tuần/tháng mới: chụp kỳ cũ vào td.closed rồi đưa bộ đếm về 0. Trả về true nếu có thay đổi. */
function rotate(td, m) {
  const now = periodKeys(m || nowM());
  let changed = false;
  for (const type of TYPES) {
    if (td.periods[type] === now[type]) continue;
    const snap = snapshotOf(td, type);
    const prev = td.closed[type];
    snap.prevTotal = prev && isConsecutive(type, prev.key, snap.key) ? prev.total : null;
    td.closed[type] = snap;
    for (const uid of Object.keys(td[type])) td[type][uid] = { count: 0, lastCount: td[type][uid].count || 0 };
    if (type === 'day') td.lastDayTotal = snap.total;
    if (type === 'week') td.lastWeekTotal = snap.total;
    if (type === 'month') td.lastMonthTotal = snap.total;
    td.periods[type] = now[type];
    changed = true;
  }
  return changed;
}

function getThreadData(threadID) {
  threadID = String(threadID);
  let td = cache[threadID];
  if (!td) {
    const raw = loadRaw(threadID);
    td = raw ? buildFromRaw(raw) : emptyData();
    td._dirty = false;
    cache[threadID] = td;
  }
  // Đảm bảo các khóa bắt buộc luôn tồn tại (dữ liệu cũ có thể thiếu)
  if (!td.closed) td.closed = {};
  if (!td.reported) td.reported = {};
  if (!td.autoReport) td.autoReport = { day: false, week: false, month: false };
  if (!td.rewarded) td.rewarded = {};
  if (!td.reward) td.reward = { enabled: false };
  if (rotate(td)) scheduleSave(threadID);
  td.lastActive = Date.now();
  return td;
}

/* ───────────── Ghi file an toàn ───────────── */

function serialize(td) {
  const out = {};
  for (const k of Object.keys(td)) if (k[0] !== '_' && k !== 'lastActive') out[k] = td[k];
  return JSON.stringify(out, null, 2);
}

async function saveData(threadID) {
  threadID = String(threadID);
  const td = cache[threadID];
  if (!td) return;
  if (td._writing) { td._again = true; return; }       // đang ghi dở → ghi lại sau khi xong (KHÔNG bỏ lỡ lần cập nhật này)
  td._writing = true;
  td._dirty = false;
  const file = filePathOf(threadID);
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    await fs.ensureDir(DATA_DIR);
    await fs.writeFile(tmp, serialize(td), 'utf8');
    // Bản dự phòng định kỳ (chỉ sao khi file hiện tại còn đọc được)
    if (Date.now() - (td._lastBak || 0) > BACKUP_EVERY && readJsonSafe(file)) {
      try { await fs.copy(file, `${file}.bak`, { overwrite: true }); td._lastBak = Date.now(); } catch (_) { }
    }
    await fs.move(tmp, file, { overwrite: true });
    td._failCount = 0;
  } catch (e) {
    td._dirty = true;
    td._failCount = (td._failCount || 0) + 1;
    if (td._failCount <= 5) { const r = setTimeout(() => scheduleSave(threadID), 15000); if (r.unref) r.unref(); }   // ví dụ phần mềm diệt virus đang giữ file → thử lại sau
    console.error(`[checktt] Lỗi ghi dữ liệu nhóm ${threadID}:`, e && e.message);
    try { await fs.remove(tmp); } catch (_) { }
  } finally {
    td._writing = false;
    if (td._again) { td._again = false; scheduleSave(threadID); }
  }
}

function scheduleSave(threadID) {
  threadID = String(threadID);
  const td = cache[threadID];
  if (!td) return;
  td._dirty = true;
  if (td._timer) return;                     // đã hẹn: KHÔNG hẹn lại → trong nhóm sôi nổi vẫn lưu đều mỗi ~5s
  td._timer = setTimeout(() => {
    td._timer = null;
    saveData(threadID).catch(() => null);
  }, SAVE_DELAY);
  if (td._timer.unref) td._timer.unref();
}

/** Lưu ngay tất cả (gọi khi tắt bot) */
async function flushAll() {
  await Promise.all(Object.keys(cache).map((id) => cache[id] && cache[id]._dirty ? saveData(id) : null));
}

/* ───────────── Ghi nhận tin nhắn ───────────── */

function safeTimestamp(ts, trust) {
  const n = Number(ts);
  const now = Date.now();
  if (trust) return Number.isFinite(n) && n > 0 ? n : now;                       // tin lấy từ lịch sử: tin mốc thời gian gốc
  return Number.isFinite(n) && Math.abs(now - n) < 36 * 3600 * 1000 ? n : now;   // tin trực tiếp: loại mốc lệch quá xa (đồng hồ sai)
}

/**
 * Cộng 1 tin nhắn vào đúng kỳ của nó. Tin thuộc kỳ vừa đóng (VD tin bù lúc bot tắt) được cộng vào ảnh chụp kỳ đó.
 * @returns {boolean} true nếu đã ghi nhận
 */
function applyMessage(td, uid, ts, trust) {
  uid = String(uid);
  const t = safeTimestamp(ts, trust);
  let counted = false;
  for (const type of TYPES) {
    const key = keyOf(type, t);
    if (key === td.periods[type]) {
      const e = td[type][uid] || (td[type][uid] = { count: 0, lastCount: 0 });
      e.count++;
      counted = true;
    } else if (td.closed[type] && key === td.closed[type].key) {
      td.closed[type].counts[uid] = (td.closed[type].counts[uid] || 0) + 1;
      td.closed[type].total++;
    }
  }
  const tot = td.total[uid] || (td.total[uid] = { count: 0, lastCount: 0 });
  tot.count++;
  return counted;
}

function recordMessage(threadID, senderID, messageID, timestamp, botID) {
  if (!threadID || !senderID) return false;
  if (botID && String(senderID) === String(botID)) return false;     // tin của chính bot không tính vào bảng xếp hạng
  const td = getThreadData(threadID);
  if (messageID && td.processedIDs.includes(messageID)) return false;   // chống đếm trùng
  if (messageID) {
    td.processedIDs.push(messageID);
    if (td.processedIDs.length > 300) td.processedIDs = td.processedIDs.slice(-300);
  }
  applyMessage(td, senderID, timestamp);
  const ts = safeTimestamp(timestamp);
  if (!td.lastTimestamp || ts > Number(td.lastTimestamp)) td.lastTimestamp = ts;
  if (messageID) td.lastMessageID = messageID;
  scheduleSave(threadID);
  return true;
}

function resetThread(threadID) {
  threadID = String(threadID);
  const old = cache[threadID];
  const fresh = emptyData();
  if (old) fresh.autoReport = normalizeAuto(old.autoReport);
  fresh.reported = old && old.reported ? { ...old.reported } : {};
  if (old) { fresh.reward = { enabled: !!(old.reward && old.reward.enabled) }; fresh.rewarded = { ...(old.rewarded || {}) }; }
  fresh.lastActive = Date.now();
  cache[threadID] = fresh;
  return saveData(threadID);
}

function listThreadIDs() {
  try {
    return fs.readdirSync(DATA_DIR).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.replace('.json', ''));
  } catch (_) { return []; }
}

/* ───────────── Bật / tắt báo cáo tự động ───────────── */

/**
 * @param {string} threadID
 * @param {boolean} on
 * @param {string[]} [types]  mặc định cả 3: ['day','week','month']
 */
function setAuto(threadID, on, types) {
  const td = getThreadData(threadID);
  if (!td.autoReport) td.autoReport = { day: false, week: false, month: false };
  if (!td.reported) td.reported = {};
  const list = Array.isArray(types) && types.length ? types.filter((t) => TYPES.includes(t)) : TYPES;
  for (const type of list) {
    td.autoReport[type] = !!on;
    // Khi BẬT: coi các kỳ đã đóng từ trước là "đã báo" → chỉ báo từ kỳ KẾ TIẾP, không dội lại báo cáo cũ
    if (on && td.closed[type]) td.reported[type] = td.closed[type].key;
  }
  scheduleSave(threadID);
  return td.autoReport;
}

/** Bật/tắt THƯỞNG TIỀN cho top tương tác (chỉ có tác dụng khi ít nhất 1 loại báo cáo tự động đang bật) */
function setReward(threadID, on) {
  const td = getThreadData(threadID);
  td.reward = { enabled: !!on };
  if (on) for (const type of TYPES) if (td.closed[type]) td.rewarded[type] = td.closed[type].key;   // không thưởng bù cho kỳ đã đóng trước lúc bật
  scheduleSave(threadID);
  return td.reward.enabled;
}

const DEFAULT_REWARDS = { day: [30000, 20000, 10000], week: [150000, 100000, 50000], month: [600000, 400000, 200000] };

/** Tiền thưởng top 1/2/3 của từng loại kỳ. Có thể đổi trong config.json: "CHECKTT_REWARD": { "day": [..3 số..], "week": [...], "month": [...] } */
function rewardAmounts(type) {
  try {
    const c = global.config && global.config.CHECKTT_REWARD && global.config.CHECKTT_REWARD[type];
    if (Array.isArray(c) && c.length >= 1 && c.every((n) => Number.isFinite(Number(n)) && Number(n) >= 0)) return c.slice(0, 3).map((n) => Math.floor(Number(n)));
  } catch (_) { /* dùng mặc định */ }
  return DEFAULT_REWARDS[type] || [];
}

/** Kế hoạch thưởng: top 1-3 có tin nhắn > 0 */
function rewardPlan(type, rows) {
  const amounts = rewardAmounts(type);
  return sortRows(rows.filter((r) => r.count > 0)).slice(0, amounts.length)
    .map((r, i) => ({ id: r.id, name: r.name, count: r.count, rank: i + 1, amount: amounts[i] })).filter((x) => x.amount > 0);
}

function autoStatusLines(td) {
  const a = td.autoReport || {};
  const st = (v) => (v ? '🟢 BẬT' : '🔴 TẮT');
  const fm = (arr) => arr.map((n) => fmtNum(n)).join(' / ');
  return [`🌙 Ngày  : ${st(a.day)}`, `🗓️ Tuần  : ${st(a.week)}`, `📅 Tháng : ${st(a.month)}`,
    `🎁 Thưởng top tương tác: ${st(td.reward && td.reward.enabled)}${td.reward && td.reward.enabled ? `\n     Ngày ${fm(rewardAmounts('day'))}\n     Tuần ${fm(rewardAmounts('week'))}\n     Tháng ${fm(rewardAmounts('month'))} (VND)` : ''}`];
}

/* ═══════════════════════ HIỂN THỊ ═══════════════════════ */

function getPrefix(threadID) {
  try {
    const t = global.data.threadData.get(String(threadID)) || {};
    return t.PREFIX || global.config.PREFIX || '/';
  } catch (_) { return '/'; }
}

/**
 * Dựng các dòng xếp hạng. rows: [{id,name,count,lastCount}] đã sắp xếp giảm dần.
 */
function sortRows(rows) {
  return rows.slice().sort((a, b) => (b.count - a.count) || String(a.name).localeCompare(String(b.name), 'vi'));
}

/**
 * Báo cáo tổng kết (dùng cho cả tự động lẫn xem tay).
 * @param {object} o
 * @param {'day'|'week'|'month'|'all'} o.type
 * @param {string} o.label        nhãn kỳ (VD "03/12/2026")
 * @param {Array}  o.rows         [{id,name,count}] (đã lọc thành viên còn trong nhóm)
 * @param {number} o.memberCount  tổng thành viên nhóm (0 = không rõ)
 * @param {number|null} o.prevTotal
 * @param {string} [o.groupName]
 * @param {number} [o.limit]      số người hiện trong bảng
 * @param {string} [o.footer]
 * @param {boolean} [o.live]      true = số liệu tạm tính (kỳ chưa kết thúc)
 */
function renderReport(o) {
  const rows = sortRows(o.rows.filter((r) => r.count > 0));
  const total = rows.reduce((s, r) => s + r.count, 0);
  const limit = o.limit || TOP_N;
  const shown = rows.slice(0, limit);
  const max = shown.length ? shown[0].count : 0;
  const active = rows.length;
  const trend = trendText(total, o.prevTotal == null ? null : o.prevTotal);
  const typeTitle = TYPE_TITLE[o.type] || '';

  const lines = [];
  lines.push(FRAME_TOP);
  lines.push(`   ${TYPE_ICON[o.type] || '📊'} ${boldVN(o.live ? 'BẢNG XẾP HẠNG' : 'TỔNG KẾT')} ${boldVN(typeTitle)}`);
  lines.push(FRAME_BOT);
  lines.push(`📅 ${boldVN(o.type === 'all' ? 'Toàn thời gian' : o.label)}${o.live ? '  ⏳ tạm tính' : ''}`);
  if (o.groupName) lines.push(`🏷️ Nhóm: ${o.groupName}`);
  lines.push('');
  lines.push(`┏${LINE}┓`);
  lines.push(`┃ 💬 Tổng tin nhắn : ${boldVN(fmtNum(total))}`);
  lines.push(`┃ 👥 Thành viên nói : ${boldVN(fmtNum(active))}${o.memberCount ? ` / ${boldVN(fmtNum(o.memberCount))}` : ''}`);
  if (trend) lines.push(`┃ 📈 So với kỳ trước: ${trend}`);
  if (active > 0) lines.push(`┃ 🔥 Trung bình: ${fmtNum(total / active)} tin/người`);
  lines.push(`┣${LINE}┫`);

  if (shown.length === 0) {
    lines.push('┃ 😴 Chưa có ai nhắn tin trong kỳ này.');
  } else {
    lines.push(`┃ 🏆 ${boldVN('BẢNG VÀNG TOP ' + shown.length)}`);
    shown.forEach((r, i) => {
      const pct = total > 0 ? (r.count / total) * 100 : 0;
      lines.push(`┃ ${rankIcon(i + 1)} ${r.name}`);
      lines.push(`┃     ${barOf(r.count, max)} ${fmtNum(r.count)} tin • ${fmtPct(pct)}%`);
    });
    if (rows.length > shown.length) lines.push(`┃ … và ${fmtNum(rows.length - shown.length)} thành viên khác`);
  }
  lines.push(`┗${LINE}┛`);

  if (shown.length > 0) lines.push(`👑 ${boldVN('MVP')}: ${shown[0].name} — ${fmtNum(shown[0].count)} tin`);
  if (o.footer) { lines.push(''); lines.push(o.footer); }
  return lines.join('\n');
}

/** Rút gọn tên dài để mỗi người chỉ chiếm 1 dòng */
function shortName(name, max = 26) {
  const chars = [...String(name || '')];
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('');
}

/** Phần mô tả chức năng ở cuối bảng xếp hạng (prefix = dấu lệnh của nhóm) */
function featureFooter(prefix) {
  const p = prefix || '/';
  return [
    `📖 ${boldVN('CHỨC NĂNG')}`,
    `↩️ Reply số thứ tự ➜ mời thành viên ra khỏi nhóm`,
    `🧹 ${p}checktt locmem <số> ➜ lọc người ít tương tác`,
    `♻️ ${p}checktt reset ➜ xoá dữ liệu tin nhắn`,
    `📌 ${p}checktt box ➜ thông tin tương tác nhóm`,
    `📆 ${p}checktt day | week | month | all ➜ xếp hạng`,
    `👤 ${p}checktt @tag | reply | tên ➜ hồ sơ cá nhân`,
    `🤖 ${p}checktt auto on|off ➜ báo cáo tự động ngày/tuần/tháng`,
    `🎁 ${p}checktt auto thuong on|off ➜ thưởng tiền top tương tác`,
    `⚠️ Reset / lọc / kick / auto: chỉ Admin bot, NDH, QTV`
  ].join('\n');
}

/**
 * Bảng xếp hạng GỌN (lệnh day/week/month/all): mỗi người 1 dòng, có khung + chữ đậm,
 * cuối bảng có hạng của người gõ lệnh và phần mô tả chức năng. Tự cắt thành nhiều tin nếu quá dài.
 * (Giao diện chi tiết nhiều dòng dành riêng cho báo cáo tổng kết ngày/tuần/tháng: renderReport)
 * @param {object} o  { type, label, rows:[{id,name,count}], selfID?, footer? }
 * @returns {{chunks:string[], rows:Array}} rows = danh sách đã sắp xếp (dùng cho "reply số thứ tự để kick")
 */
function renderLeaderboard(o) {
  const rows = sortRows(o.rows);
  const total = rows.reduce((s, r) => s + r.count, 0);
  const active = rows.filter((r) => r.count > 0).length;

  const head = [
    FRAME_TOP,
    `   ${TYPE_ICON[o.type] || '📊'} ${boldVN('BẢNG XẾP HẠNG')} ${boldVN(TYPE_TITLE[o.type] || '')}`,
    FRAME_BOT,
    `📅 ${o.type === 'all' ? 'Toàn thời gian' : o.label}`,
    `💬 Tổng: ${boldVN(fmtNum(total))} tin  •  👥 ${fmtNum(active)}/${fmtNum(rows.length)} người`,
    LINE
  ].join('\n') + '\n';

  const lineOf = (r, i) => {
    const rank = i < 3 ? rankIcon(i + 1) : `${String(i + 1).padStart(2, ' ')}.`;
    return `${rank} ${shortName(r.name)} — ${boldVN(fmtNum(r.count))} tin`;
  };

  const chunks = [];
  let cur = head;
  rows.forEach((r, i) => {
    const line = lineOf(r, i) + '\n';
    if ((cur + line).length > 3300) { chunks.push(cur.trimEnd()); cur = `${boldVN('(tiếp theo)')}\n` + line; }
    else cur += line;
  });

  cur += LINE;
  if (o.selfID != null) {
    const idx = rows.findIndex((r) => String(r.id) === String(o.selfID));
    if (idx !== -1) cur += `\n📊 Bạn đang đứng hạng ${boldVN(idx + 1)}/${rows.length} • ${fmtNum(rows[idx].count)} tin`;
  }
  if (o.footer) cur += `\n${LINE}\n${o.footer}`;
  chunks.push(cur);
  return { chunks, rows };
}

/* ═══════════════════════ LẤY THÀNH VIÊN + TÊN ═══════════════════════ */

async function loadThreadMembers(api, threadID, Users) {
  const out = { ids: [], names: Object.create(null), name: '', ok: false };
  let info = null;
  try { info = await api.getThreadInfo(threadID); } catch (_) { info = null; }
  if (!info || !Array.isArray(info.participantIDs)) {
    try { info = global.data.threadInfo.get(String(threadID)) || null; } catch (_) { info = null; }
  } else out.ok = true;
  if (info && Array.isArray(info.participantIDs)) {
    out.ids = info.participantIDs.map(String);
    out.name = info.threadName || info.name || '';
    if (Array.isArray(info.userInfo)) info.userInfo.forEach((u) => { if (u && u.id && u.name) out.names[String(u.id)] = String(u.name); });
  }
  out._Users = Users;
  return out;
}

async function nameFor(uid, members) {
  uid = String(uid);
  if (members.names[uid]) return members.names[uid];
  try { if (global.data.userName.has(uid)) { const n = global.data.userName.get(uid); if (n) return n; } } catch (_) { }
  const Users = members._Users;
  if (Users && typeof Users.getNameUser === 'function') {
    try { const n = await Users.getNameUser(uid); if (n) return n; } catch (_) { }
  }
  return 'Người dùng Facebook';
}

/** Từ ảnh chụp kỳ (hoặc kỳ hiện tại) → danh sách {id,name,count} chỉ gồm thành viên còn trong nhóm (nếu biết) */
async function rowsFromCounts(counts, members, botID) {
  const known = members.ok && members.ids.length > 0 ? new Set(members.ids) : null;
  const rows = [];
  for (const uid of Object.keys(counts)) {
    if (botID && uid === String(botID)) continue;
    if (known && !known.has(uid)) continue;
    const count = counts[uid];
    if (!(count > 0)) continue;
    rows.push({ id: uid, name: await nameFor(uid, members), count });
  }
  return rows;
}

/* ═══════════════════════ BÁO CÁO TỰ ĐỘNG (chạy trong listen.js) ═══════════════════════ */

/** Kỳ đã đóng quá cũ (bot tắt nhiều ngày) thì không gửi bù, tránh spam báo cáo lỗi thời. Tính từ lúc kỳ KẾT THÚC. */
function isFreshEnough(type, key) {
  const limitHours = { day: 48, week: 72, month: 96 }[type];
  const unit = type === 'week' ? 'isoWeek' : type;
  const end = moment.tz(key, KEY_FORMAT[type], TZ).endOf(unit);
  return nowM().diff(end, 'hours') <= limitHours;
}

/** Nhóm có được phép nhận tin tự động không: không bị cấm, và (nếu bot dùng cơ chế thuê) còn hạn thuê */
function canSendTo(threadID) {
  try {
    if (global.data && global.data.threadBanned && global.data.threadBanned.has(String(threadID))) return false;
  } catch (_) { /* bỏ qua */ }
  try {
    const rentFile = process.env.CHECKTT_RENT_FILE || path.join(__dirname, '..', 'modules', 'commands', 'data', 'thuebot.json');
    if (!fs.existsSync(rentFile)) return true;                     // bot không dùng cơ chế thuê
    const list = JSON.parse(fs.readFileSync(rentFile, 'utf8'));
    if (!Array.isArray(list)) return true;
    const rec = list.find((i) => String(i.t_id) === String(threadID));
    if (!rec) return false;                                        // chưa đăng ký thuê → giống cổng chặn lệnh
    const parts = String(rec.time_end || '').split('/').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return true;   // dữ liệu lạ: không chặn nhầm
    const end = new Date(parts[2], parts[1] - 1, parts[0]); end.setHours(23, 59, 59, 999);
    return new Date() <= end;
  } catch (_) { return true; }
}

const attempts = new Map();   // `${threadID}|${type}|${key}` -> số lần thử gửi thất bại

async function sendWithResult(api, body, threadID) {
  return new Promise((resolve) => {
    try { api.sendMessage(body, threadID, (err) => resolve(err || null)); }
    catch (e) { resolve(e); }
  });
}

async function runAutoReportsOnce({ api, Users, Currencies }) {
  const botID = (() => { try { return String(api.getCurrentUserID()); } catch (_) { return ''; } })();
  for (const threadID of listThreadIDs()) {
    let td;
    try { td = getThreadData(threadID); } catch (e) { console.error('[checktt-auto] không đọc được', threadID, e && e.message); continue; }

    for (const type of TYPES) {
      if (!((td.autoReport || {})[type])) continue;
      const snap = td.closed[type];
      if (!snap || (td.reported || {})[type] === snap.key) continue;       // chưa có kỳ nào đóng, hoặc đã báo rồi

      const markDone = () => { td.reported[type] = snap.key; scheduleSave(threadID); };

      if (!canSendTo(threadID)) continue;                             // nhóm bị cấm / hết hạn thuê: không gửi, cũng không đánh dấu

      if (!isFreshEnough(type, snap.key) || snap.total <= 0) { markDone(); continue; }   // quá cũ / không ai nhắn → bỏ qua, không spam

      try {
        const members = await loadThreadMembers(api, threadID, Users);
        const rows = await rowsFromCounts(snap.counts, members, botID);
        const prefix = getPrefix(threadID);
        const plan = td.reward && td.reward.enabled && Currencies && td.rewarded[type] !== snap.key ? rewardPlan(type, rows) : [];
        const rewardLines = plan.length
          ? `🎁 ${boldVN('THƯỞNG TOP TƯƠNG TÁC')}\n` + plan.map((x) => `${rankIcon(x.rank)} ${x.name}: +${fmtNum(x.amount)} VND`).join('\n') + '\n'
          : '';
        const text = renderReport({
          type,
          label: periodLabel(type, snap.key),
          rows,
          memberCount: members.ok ? members.ids.filter((id) => id !== botID).length : 0,
          prevTotal: snap.prevTotal,
          groupName: members.name,
          footer: `${rewardLines}🤖 Tự động gửi lúc 00:00 • Tắt: ${prefix}checktt auto off`
        });
        const err = await sendWithResult(api, text, threadID);
        const k = `${threadID}|${type}|${snap.key}`;
        if (err) {
          const n = (attempts.get(k) || 0) + 1;
          attempts.set(k, n);
          console.error(`[checktt-auto] Gửi báo cáo ${type} nhóm ${threadID} thất bại (lần ${n}):`, err && err.message || err);
          if (n >= 3) { markDone(); attempts.delete(k); }          // thử tối đa 3 lần (mỗi lần cách ~30 giây)
        } else {
          attempts.delete(k);
          markDone();
          if (plan.length) await payRewards({ threadID, td, type, snap, plan, Currencies });
        }
      } catch (e) {
        console.error(`[checktt-auto] Lỗi dựng báo cáo ${type} nhóm ${threadID}:`, e && e.stack || e);
        markDone();
      }
      await new Promise((r) => setTimeout(r, 1500));               // giãn cách giữa các nhóm
    }
  }
}

/** Trả thưởng: đánh dấu + LƯU TRƯỚC rồi mới cộng tiền → tối đa 1 lần cho mỗi kỳ (lỡ sập giữa chừng thì thiếu thưởng chứ không bao giờ trả đôi) */
async function payRewards({ threadID, td, type, snap, plan, Currencies }) {
  try {
    td.rewarded[type] = snap.key;
    await saveData(threadID);
    const eco = require('../utils/economy');
    await eco.withLocks(plan.map((x) => x.id), async () => { for (const x of plan) await eco.give(Currencies, x.id, x.amount); });
  } catch (e) {
    console.error(`[checktt-auto] Lỗi trả thưởng nhóm ${threadID}:`, e && e.message);
  }
}

let autoTimer = null;

/**
 * Khởi động bộ hẹn giờ báo cáo tự động. An toàn khi gọi nhiều lần (chỉ chạy 1 bộ hẹn).
 * @param {{api:object, Users:object}} ctx
 */
function startAutoReport(ctx) {
  if (autoTimer) clearInterval(autoTimer);
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await runAutoReportsOnce(ctx); }
    catch (e) { console.error('[checktt-auto] Lỗi vòng chạy:', e && e.stack || e); }
    finally { running = false; }
  };
  autoTimer = setInterval(tick, 30 * 1000);
  const first = setTimeout(tick, 20 * 1000);
  if (first.unref) first.unref();
  return autoTimer;
}

module.exports = {
  // dữ liệu
  DATA_DIR, TYPES, getThreadData, saveData, scheduleSave, flushAll, recordMessage, applyMessage, resetThread,
  listThreadIDs, setAuto, autoStatusLines, normalizeAuto, periodKeys, keyOf, periodLabel, nowM,
  // hiển thị
  boldVN, fmtNum, fmtPct, trendText, barOf, rankIcon, rankEvaluation, renderReport, renderLeaderboard, sortRows, featureFooter, shortName,
  FRAME_TOP, FRAME_BOT, LINE, TYPE_TITLE, TYPE_ICON, getPrefix,
  // thành viên
  loadThreadMembers, nameFor, rowsFromCounts,
  // tự động
  startAutoReport, runAutoReportsOnce, setReward, rewardAmounts, rewardPlan
};
