'use strict';
/**
 * TatsuYTB — SUPERVISOR (tiến trình giám sát)
 * - Chạy bot (main.js) ở tiến trình con, tự khởi động lại khi crash / treo / tốn RAM quá mức.
 * - Khởi động lại CÓ GIÃN CÁCH (backoff) để không đăng nhập Facebook dồn dập (đăng nhập liên tục dễ bị checkpoint).
 * - Mã thoát của bot:  0 = dừng hẳn | 1 = restart (lệnh restart / lỗi) | 2 = lỗi database | 3 = lỗi đăng nhập/appstate | 4 = lỗi config | 5 = chết liên tục (3,4,5: KHÔNG tự thử lại; index.js thoát với cùng mã)
 *   2xx (mã 20..29) = chờ (mã-20) giây rồi chạy lại (giữ tương thích bản cũ).
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const logger = require('./utils/log');
const moment = require('moment-timezone');

const ROOT = __dirname;
const port = Number(process.env.PORT) || 2006;
const host = process.env.HOST || '127.0.0.1'; // chỉ máy bạn truy cập được; đặt HOST=0.0.0.0 nếu chạy trên VPS/Replit

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); } catch (_) { }
const MAX_RSS_MB = Number(cfg.MAX_RSS_MB || process.env.MAX_RSS_MB || 1200);   // vượt mức này -> khởi động lại sạch
const HEARTBEAT_TIMEOUT_MS = 3 * 60 * 1000;                                    // 3 phút không có tín hiệu sống -> coi là treo
const AUTO_RESTART_HOURS = Number(cfg.AUTO_RESTART_HOURS || 0);                // 0 = tắt
const MAX_QUICK_FAILS = 8;                                                      // chết nhanh liên tiếp quá số này -> dừng hẳn

// ---------- Trang trạng thái nhỏ ----------
const startedAt = Date.now();
let status = { state: 'starting', restarts: 0, lastExit: null, rssMB: 0 };
const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ...status, uptimeSec: Math.floor((Date.now() - startedAt) / 1000) })); }
  const f = path.join(ROOT, 'index.html');
  if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return fs.createReadStream(f).pipe(res); }
  res.writeHead(200); res.end('TatsuYTB is running');
});
server.on('error', (e) => logger(`Trang trạng thái không mở được cổng ${port} (${e.code}). Bot vẫn chạy bình thường.`, 'warn'));
server.listen(port, host, () => logger(`Trang trạng thái: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}  (kiểm tra sống: /health)`, 'WEB'));

const nowStr = () => moment.tz('Asia/Ho_Chi_Minh').format('HH:mm:ss DD/MM/YYYY');
logger(`TatsuYTB khởi động lúc ${nowStr()} | Node ${process.version} | ${process.platform}`, 'BOT');
if (parseInt(process.versions.node, 10) < 20) logger('Node quá cũ — cần Node 20 trở lên (khuyên dùng bản LTS mới nhất).', 'error');

// ---------- Vòng giám sát ----------
let child = null;
let stopping = false;
let quickFails = 0;
let lastBeat = Date.now();
let watchdog = null;

function startBot(reason) {
  if (stopping) return;
  if (reason) logger(reason, 'BOT ĐANG KHỞI ĐỘNG');
  const startTs = Date.now();
  lastBeat = Date.now();
  status.state = 'running';

  const nodeArgs = ['--trace-warnings', `--max-old-space-size=${Math.max(256, Math.floor(MAX_RSS_MB * 1.5))}`, 'main.js'];
  child = spawn(process.execPath, nodeArgs, { cwd: ROOT, stdio: ['inherit', 'inherit', 'inherit', 'ipc'], env: process.env });

  child.on('message', (m) => {
    if (m && m.type === 'hb') {
      lastBeat = Date.now();
      status.rssMB = Math.round((m.rss || 0) / 1048576);
      if (status.rssMB > MAX_RSS_MB) { logger(`RAM ${status.rssMB}MB > ${MAX_RSS_MB}MB → khởi động lại để dọn bộ nhớ.`, 'warn'); killChild(); }
    }
  });

  clearInterval(watchdog);
  watchdog = setInterval(() => {
    if (!child) return;
    if (Date.now() - lastBeat > HEARTBEAT_TIMEOUT_MS) { logger('Bot không phản hồi > 3 phút (có thể bị treo) → khởi động lại.', 'warn'); killChild(); }
    else if (AUTO_RESTART_HOURS > 0 && Date.now() - startTs > AUTO_RESTART_HOURS * 3600e3) { logger(`Đã chạy ${AUTO_RESTART_HOURS} giờ → khởi động lại định kỳ.`, 'BOT'); killChild(); }
  }, 15000);
  watchdog.unref();

  child.on('error', (err) => logger('Không chạy được tiến trình bot: ' + err.message, 'error'));
  child.on('exit', (code, signal) => {
    clearInterval(watchdog);
    child = null;
    status.lastExit = { code, signal, at: nowStr() };
    if (stopping) return process.exit(0);

    const ranMs = Date.now() - startTs;
    const quick = ranMs < 60 * 1000;
    quickFails = quick ? quickFails + 1 : 0;

    if (code === 0) { status.state = 'stopped'; logger('Bot đã dừng (mã 0). Nếu bot tự dừng ngay sau khi chạy, thường là đăng nhập thất bại: hãy lấy lại appstate.json mới rồi chạy lại.', 'BOT'); return process.exit(0); }
    if (code === 4) { status.state = 'config-error'; logger('LỖI CẤU HÌNH (config.json). Sửa file rồi chạy lại — bot không tự chạy lại vì sẽ lỗi y hệt.', 'error'); return process.exit(4); }
    if (code === 3) { status.state = 'login-failed'; logger('ĐĂNG NHẬP THẤT BẠI (appstate hết hạn/không hợp lệ hoặc tài khoản bị checkpoint). Bot sẽ KHÔNG tự đăng nhập lại để tránh bị khóa. Hãy kiểm tra tài khoản trên Facebook, lấy appstate mới rồi chạy lại.', 'error'); return process.exit(3); }
    if (quickFails >= MAX_QUICK_FAILS) { status.state = 'crash-loop'; logger(`Bot chết nhanh ${quickFails} lần liên tiếp → DỪNG để tránh đăng nhập dồn dập. Xem Horizon_Database/error.log rồi chạy lại.`, 'error'); return process.exit(5); }

    status.restarts++;
    let delay;
    if (code !== null && code >= 20 && code <= 29) delay = (code - 20) * 1000;      // kiểu cũ: 2x = chờ x giây
    else if (code === 2) delay = 15000;                                             // lỗi database
    else if (!quick) delay = 3000;                                                  // chạy lâu rồi mới thoát (vd. lệnh restart)
    else delay = Math.min(5000 * Math.pow(2, quickFails - 1), 5 * 60 * 1000);       // 5s, 10s, 20s, 40s... tối đa 5 phút
    status.state = 'restarting';
    logger(`Bot thoát (mã ${code}${signal ? ', tín hiệu ' + signal : ''}) sau ${Math.round(ranMs / 1000)}s → chạy lại sau ${Math.round(delay / 1000)}s`, 'BOT');
    setTimeout(() => startBot('BOT RESTARTING'), delay);
  });
}

function killChild() {
  if (!child) return;
  const c = child;
  try { c.kill('SIGTERM'); } catch (_) { }
  setTimeout(() => { try { c.kill('SIGKILL'); } catch (_) { } }, 8000).unref();
}

function shutdown(sig) {
  if (stopping) return;
  stopping = true;
  logger(`Nhận ${sig} → đang tắt bot...`, 'BOT');
  if (child) { killChild(); setTimeout(() => process.exit(0), 9000).unref(); } else process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (e) => logger('Supervisor lỗi: ' + (e && e.message), 'error'));

startBot();
