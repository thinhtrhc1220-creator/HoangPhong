//////////////////////////////////////////////////////
//========= Require all variable need use =========//
/////////////////////////////////////////////////////
const moment = require("moment-timezone");
const { readdirSync, readFileSync, writeFileSync, existsSync, unlinkSync, renameSync, mkdirSync, rm } = require("fs-extra");
const { join, resolve } = require("path");
const { execSync, spawnSync } = require('child_process');
const logger = require("./utils/log.js");
// TATSU_MOCK_LOGIN: chỉ dùng cho `npm run selftest` (đăng nhập giả để thử toàn bộ bot mà không đụng Facebook)
const login = process.env.TATSU_MOCK_LOGIN ? require(resolve(process.env.TATSU_MOCK_LOGIN)) : require("./lib/fca-auto");
const axios = require("axios");
const listPackage = JSON.parse(readFileSync(join(__dirname, 'package.json'))).dependencies;
const listbuiltinModules = require("module").builtinModules;



global.client = new Object({
    commands: new Map(),
    events: new Map(),
    cooldowns: new Map(),
    eventRegistered: new Array(),
    handleSchedule: new Array(),
    handleReaction: new Array(),
    handleReply: new Array(),
    mainPath: __dirname,
    configPath: new String(),
  getTime: function (option) {
        switch (option) {
            case "seconds":
                return `${moment.tz("Asia/Ho_Chi_minh").format("ss")}`;
            case "minutes":
                return `${moment.tz("Asia/Ho_Chi_minh").format("mm")}`;
            case "hours":
                return `${moment.tz("Asia/Ho_Chi_minh").format("HH")}`;
            case "date": 
                return `${moment.tz("Asia/Ho_Chi_minh").format("DD")}`;
            case "month":
                return `${moment.tz("Asia/Ho_Chi_minh").format("MM")}`;
            case "year":
                return `${moment.tz("Asia/Ho_Chi_minh").format("YYYY")}`;
            case "fullHour":
                return `${moment.tz("Asia/Ho_Chi_minh").format("HH:mm:ss")}`;
            case "fullYear":
                return `${moment.tz("Asia/Ho_Chi_minh").format("DD/MM/YYYY")}`;
            case "fullTime":
                return `${moment.tz("Asia/Ho_Chi_minh").format("HH:mm:ss DD/MM/YYYY")}`;
        }
  }
});

global.data = new Object({
    threadInfo: new Map(),
    threadData: new Map(),
    userName: new Map(),
    userBanned: new Map(),
    threadBanned: new Map(),
    commandBanned: new Map(),
    threadAllowNSFW: new Array(),
    allUserID: new Array(),
    allCurrenciesID: new Array(),
    allThreadID: new Array()
});

global.utils = require("./utils");

global.nodemodule = new Object();

global.config = new Object();

global.configModule = new Object();

global.moduleData = new Array();

global.language = new Object();

//////////////////////////////////////////////////////////
//========= Find and get variable from Config =========//
/////////////////////////////////////////////////////////

var configValue;
try {
    global.client.configPath = join(global.client.mainPath, "config.json");
    configValue = require(global.client.configPath);
}
catch {
    if (existsSync(global.client.configPath.replace(/\.json/g,"") + ".temp")) {
        configValue = readFileSync(global.client.configPath.replace(/\.json/g,"") + ".temp");
        configValue = JSON.parse(configValue);
        logger.loader(`Found: ${global.client.configPath.replace(/\.json/g,"") + ".temp"}`);
    }

}

try {
    for (const key in configValue) global.config[key] = configValue[key];
}
catch { logger.loader("Không đọc được config.json (sai định dạng JSON?). Hãy kiểm tra dấu phẩy/ngoặc rồi chạy lại.", "error"); process.exit(4); }
if (!configValue || typeof configValue !== 'object') { logger.loader("config.json trống hoặc sai định dạng.", "error"); process.exit(4); }

global.config.commandDisabled = Array.isArray(global.config.commandDisabled) ? global.config.commandDisabled : [];
global.config.eventDisabled = Array.isArray(global.config.eventDisabled) ? global.config.eventDisabled : [];
global.config.ADMINBOT = Array.isArray(global.config.ADMINBOT) ? global.config.ADMINBOT.filter(Boolean).map(String) : [];
global.config.NDH = Array.isArray(global.config.NDH) ? global.config.NDH.filter(Boolean).map(String) : [];

if (process.env.TATSU_MOCK_LOGIN) global.config.ADMINBOT = [...new Set([...global.config.ADMINBOT, '200'])]; // người dùng giả của selftest là admin (qua cổng thuê bot)
if (process.env.TATSU_MOCK_LOGIN) global.config.DATABASE = { sqlite: { storage: 'Horizon_Database/selftest.sqlite' } }; // selftest không đụng dữ liệu thật

const { Sequelize, sequelize } = require("./includes/database");

if (!process.env.TATSU_MOCK_LOGIN) writeFileSync(global.client.configPath + ".temp", JSON.stringify(global.config, null, 4), 'utf8');

/////////////////////////////////////////
//========= Load language use =========//
/////////////////////////////////////////

const langFile = (readFileSync(`${__dirname}/languages/${global.config.language || "en"}.lang`, { encoding: 'utf-8' })).split(/\r?\n|\r/);
const langData = langFile.filter(item => item.indexOf('#') != 0 && item != '');
for (const item of langData) {
    const getSeparator = item.indexOf('=');
    const itemKey = item.slice(0, getSeparator);
    const itemValue = item.slice(getSeparator + 1, item.length);
    const head = itemKey.slice(0, itemKey.indexOf('.'));
    const key = itemKey.replace(head + '.', '');
    const value = itemValue.replace(/\\n/gi, '\n');
    if (typeof global.language[head] == "undefined") global.language[head] = new Object();
    global.language[head][key] = value;
}

global.getText = function (...args) {
    const langText = global.language;    
    if (!langText.hasOwnProperty(args[0])) throw `${__filename} - Not found key language: ${args[0]}`;
    var text = langText[args[0]][args[1]];
    for (var i = args.length - 1; i > 0; i--) {
        const regEx = RegExp(`%${i}`, 'g');
        text = text.replace(regEx, args[i + 1]);
    }
    return text;
}

var appStateFile = resolve(join(global.client.mainPath, global.config.APPSTATEPATH || "appstate.json"));
var appState = [];
if (!process.env.TATSU_MOCK_LOGIN) {
    try { appState = JSON.parse(readFileSync(appStateFile, 'utf8')); }
    catch (e) {
        logger.loader(global.getText("mirai", "notFoundPathAppstate") + ` (${e && e.code === 'ENOENT' ? 'không có file ' + appStateFile : 'file không phải JSON hợp lệ'})`, "error");
        process.exit(3);
    }
    if (!Array.isArray(appState) || appState.length === 0) { logger.loader("appstate.json trống hoặc sai định dạng (cần là mảng cookie).", "error"); process.exit(3); }
}

////////////////////////////////////////////////////////////
//========= Login account and start Listen Event =========//
////////////////////////////////////////////////////////////


// Tín hiệu "còn sống" gửi cho index.js (giám sát) mỗi 30 giây: để phát hiện treo / tốn RAM
if (typeof process.send === 'function') {
    setInterval(() => { try { process.send({ type: 'hb', rss: process.memoryUsage().rss }); } catch (_) { } }, 30000).unref();
    try { process.send({ type: 'hb', rss: process.memoryUsage().rss }); } catch (_) { }
}
//////////////////////////////////////////////////////////////
//========= Xử lý lỗi toàn cục (không còn nuốt lỗi) =========//
//////////////////////////////////////////////////////////////
const ERROR_LOG = join(__dirname, 'Horizon_Database', 'error.log');
let _errBurst = [];
function logErrorToFile(kind, err) {
    try {
        mkdirSync(join(__dirname, 'Horizon_Database'), { recursive: true });
        // Lỗi dạng đối tượng thường (VD lỗi trả về từ Facebook) trước đây bị ghi thành "[object Object]" → in đầy đủ nội dung
        const text = (err && err.stack) ? err.stack : (typeof err === 'string' ? err : require('util').inspect(err, { depth: 4, breakLength: 220 }));
        const line = `[${moment.tz("Asia/Ho_Chi_Minh").format("DD/MM/YYYY HH:mm:ss")}] ${kind}: ${text}\n`;
        // xoay vòng log: > 2MB thì đổi tên .old
        try { if (existsSync(ERROR_LOG) && require('fs').statSync(ERROR_LOG).size > 2 * 1024 * 1024) renameSync(ERROR_LOG, ERROR_LOG + '.old'); } catch (_) { }
        require('fs').appendFileSync(ERROR_LOG, line);
    } catch (_) { }
}
process.on('unhandledRejection', (err) => {
    logErrorToFile('unhandledRejection', err);
    if (global.config.DeveloperMode === true) console.log('[unhandledRejection]', err);
});
process.on('uncaughtException', (err) => {
    logErrorToFile('uncaughtException', err);
    logger('Lỗi chưa bắt (đã ghi vào Horizon_Database/error.log): ' + (err && err.message || err), 'error');
    // Chống vòng lặp lỗi: > 8 lỗi trong 60 giây thì thoát để index.js khởi động lại sạch
    const now = Date.now();
    _errBurst = _errBurst.filter(t => now - t < 60000); _errBurst.push(now);
    if (_errBurst.length > 8) { logger('Quá nhiều lỗi liên tiếp, khởi động lại tiến trình...', 'error'); process.exit(1); }
});

////////////////////////////////////////////////////
//========= Cài tự động thư viện còn thiếu =========//
////////////////////////////////////////////////////
function ensureDependency(dep, version, owner) {
    if (Object.prototype.hasOwnProperty.call(global.nodemodule, dep)) return global.nodemodule[dep];
    if (listbuiltinModules.includes(dep)) return (global.nodemodule[dep] = require(dep));
    try { return (global.nodemodule[dep] = require(dep)); }
    catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND' || global.config.autoInstallMissing === false) throw e; }
    // chống chèn lệnh: chỉ cho phép tên gói npm hợp lệ
    if (!/^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(dep)) throw new Error('Tên thư viện không hợp lệ: ' + dep);
    const ver = version && version !== '*' ? '@' + String(version).replace(/[^\w.^~<>=*-]/g, '') : '';
    logger.loader(`Thiếu thư viện "${dep}" (cho "${owner}") → đang tự cài, chờ chút...`, 'warn');
    const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', dep + ver, '--save', '--no-audit', '--no-fund'], { cwd: __dirname, stdio: 'inherit', shell: process.platform === 'win32' });
    if (r.status !== 0) throw new Error(`Không cài được "${dep}" (npm thoát mã ${r.status}). Thử chạy tay: npm install ${dep}`);
    return (global.nodemodule[dep] = require(dep));
}

/////////////////////////////////////////////////////////
//========= Nạp lệnh + sự kiện, BÁO LỖI RÕ RÀNG =========//
/////////////////////////////////////////////////////////
function mergeEnvConfig(mod) {
    if (!mod.config.envConfig) return;
    const name = mod.config.name;
    if (typeof global.configModule[name] == 'undefined') global.configModule[name] = {};
    if (typeof global.config[name] == 'undefined') global.config[name] = {};
    for (const key in mod.config.envConfig) {
        if (typeof global.config[name][key] !== 'undefined') global.configModule[name][key] = global.config[name][key];
        else global.configModule[name][key] = mod.config.envConfig[key] || '';
        if (typeof global.config[name][key] == 'undefined') global.config[name][key] = mod.config.envConfig[key] || '';
    }
}

function loadModules(kind, api, botModel) {
    const isCmd = kind === 'commands';
    const dir = join(global.client.mainPath, 'modules', kind);
    const disabled = isCmd ? global.config.commandDisabled : global.config.eventDisabled;
    const files = readdirSync(dir).filter(f => f.endsWith('.js') && (!isCmd || !f.includes('example')) && !disabled.includes(f));
    const registry = isCmd ? global.client.commands : global.client.events;
    const failed = [];
    for (const f of files) {
        try {
            const mod = require(join(dir, f));
            if (!mod || !mod.config || typeof mod.run !== 'function' || (isCmd && !mod.config.commandCategory)) {
                throw new Error(global.getText('mirai', 'errorFormat') + ' (cần config.name, config.commandCategory và hàm run)');
            }
            if (!mod.config.name) throw new Error('Thiếu config.name');
            if (registry.has(mod.config.name)) throw new Error(global.getText('mirai', 'nameExist') + ': ' + mod.config.name);
            if (mod.config.dependencies && typeof mod.config.dependencies == 'object') {
                for (const dep in mod.config.dependencies) ensureDependency(dep, mod.config.dependencies[dep], mod.config.name);
            }
            try { mergeEnvConfig(mod); } catch (_) { }
            if (typeof mod.onLoad === 'function') {
                try {
                    const r = mod.onLoad({ api, models: botModel });
                    if (r && typeof r.catch === 'function') r.catch(err => { logger.loader(`onLoad (${f}) lỗi: ${err && err.message || err}`, 'warn'); logErrorToFile('onLoad ' + f, err); });
                } catch (err) { throw new Error('onLoad lỗi: ' + (err && err.message || err)); }
            }
            if (isCmd && mod.handleEvent) global.client.eventRegistered.push(mod.config.name);
            registry.set(mod.config.name, mod);
        } catch (error) {
            const msg = String(error && error.message || error).split('\n')[0];
            failed.push({ file: `${kind}/${f}`, error: msg });
            logErrorToFile('loadModule ' + kind + '/' + f, error);
        }
    }
    return failed;
}

function writeAppStateSafe(file, api) {
    try {
        const state = api.getAppState();
        if (!Array.isArray(state) || state.length === 0) return false; // không ghi đè bằng dữ liệu rỗng
        const tmp = file + '.tmp';
        writeFileSync(tmp, JSON.stringify(state, null, '\t'));
        renameSync(tmp, file);
        return true;
    } catch (e) { logErrorToFile('writeAppState', e); return false; }
}

// Hàng đợi gửi tin: giãn cách các lần gửi để không "xả" hàng loạt (giảm nguy cơ bị Facebook coi là spam)
function installSendThrottle(api) {
    const gap = Number(global.config.SEND_DELAY_MS == null ? 500 : global.config.SEND_DELAY_MS);
    if (!(gap > 0)) return;
    let nextSlot = 0, pending = 0;
    // Lệnh nào gọi api.sendMessage(...) mà không đợi/không bắt lỗi thì khi Facebook từ chối (bị chặn, nhóm đã rời...) sẽ thành unhandledRejection.
    // Gắn sẵn bộ bắt lỗi (chỉ ghi log, giới hạn 5 dòng/phút) — người gọi vẫn nhận được lỗi nếu họ tự .catch().
    let noteWindow = 0, noteCount = 0, noteSkipped = 0;
    const noteSendError = (name, e) => {
        const now = Date.now();
        if (now - noteWindow > 60000) { if (noteSkipped) logErrorToFile('sendError', `(đã bỏ qua ${noteSkipped} lỗi gửi tin tương tự trong phút trước)`); noteWindow = now; noteCount = 0; noteSkipped = 0; }
        if (noteCount++ < 5) logErrorToFile(`${name}`, e); else noteSkipped++;
    };
    const guard = (name, p) => { if (p && typeof p.then === 'function') p.then(null, (e) => noteSendError(name, e)); return p; };
    for (const name of ['sendMessage', 'setMessageReaction', 'unsendMessage']) {
        const original = api[name];
        if (typeof original !== 'function') continue;
        api[name] = function (...args) {
            const now = Date.now();
            const wait = Math.max(0, nextSlot - now);
            nextSlot = Math.max(now, nextSlot) + gap + Math.floor(Math.random() * gap * 0.3);
            if (wait === 0) return guard(name, original.apply(api, args));
            pending++;
            if (pending === 100) logger('Hàng đợi gửi tin đang dài (>100) — có lệnh đang gửi quá dày.', 'warn');
            return guard(name, new Promise((resolve, reject) => {
                setTimeout(() => { pending--; try { resolve(original.apply(api, args)); } catch (e) { reject(e); } }, wait);
            }));
        };
    }
    logger.loader(`Đã bật giãn cách gửi tin: ~${gap}ms/tin (đổi bằng SEND_DELAY_MS trong config.json, 0 = tắt)`);
}

function checkBan(checkban) {
    // Tính năng "Global Ban" của Mirai gốc: tải danh sách từ GitHub của bên thứ ba và CÓ THỂ ép bot tự thoát.
    // Mặc định TẮT. Bật bằng "GLOBAL_BAN": true trong config.json nếu bạn thực sự muốn.
    if (global.config.GLOBAL_BAN !== true) return Promise.resolve();
    return axios.get('https://raw.githubusercontent.com/devnguyenit/GbanMirai/mainV2/listgban.json', { timeout: 15000 }).then(dataGban => {
        for (const id of global.data.allUserID)
            if (dataGban.data.hasOwnProperty(id) && !global.data.userBanned.has(id)) global.data.userBanned.set(id, { reason: dataGban.data[id]['reason'], dateAdded: dataGban.data[id]['dateAdded'] });
        for (const thread of global.data.allThreadID)
            if (dataGban.data.hasOwnProperty(thread) && !global.data.threadBanned.has(thread)) global.data.threadBanned.set(thread, { reason: dataGban.data[thread]['reason'], dateAdded: dataGban.data[thread]['dateAdded'] });
    }).catch(() => { });
}

function onBot({ models: botModel }) {
    const loginData = {};
    loginData['appState'] = appState;
    login(loginData, async (loginError, loginApiData) => {
        if (loginError) {
            logErrorToFile('login', JSON.stringify(loginError));
            logger(JSON.stringify(loginError), `ERROR`);
            // Mã 3 = lỗi đăng nhập: index.js sẽ KHÔNG tự đăng nhập lại liên tục (tránh bị Facebook khóa)
            return process.exit(3);
        }
        loginApiData.setOptions(global.config.FCAOption)
        writeAppStateSafe(appStateFile, loginApiData);
        // Lưu lại cookie mới định kỳ (30 phút) để phiên đăng nhập sống lâu hơn
        setInterval(() => writeAppStateSafe(appStateFile, loginApiData), 30 * 60 * 1000).unref();
        installSendThrottle(loginApiData);
        // Chống rò rỉ bộ nhớ: handleReply/handleReaction chỉ ngày một phình ra (mỗi lệnh có "chọn số" đều thêm 1 mục không bao giờ xoá)
        setInterval(() => {
            for (const key of ['handleReply', 'handleReaction']) {
                const arr = global.client[key];
                if (Array.isArray(arr) && arr.length > 400) arr.splice(0, arr.length - 300);
            }
        }, 10 * 60 * 1000).unref();
        global.client.api = loginApiData
        global.config.version = '2.0.0'
        global.client.timeStart = new Date().getTime();

        const failedCmds = loadModules('commands', loginApiData, botModel);
        const failedEvents = loadModules('events', loginApiData, botModel);
        const failed = [...failedCmds, ...failedEvents];

        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        logger.loader(global.getText('mirai', 'finishLoadModule', global.client.commands.size, global.client.events.size))
        if (failed.length) {
            logger.loader(`⚠ ${failed.length} module KHÔNG nạp được (chi tiết: Horizon_Database/load-errors.json):`, 'warn');
            for (const f of failed.slice(0, 15)) logger.loader(`   ✗ ${f.file} → ${f.error}`, 'error');
            if (failed.length > 15) logger.loader(`   ... và ${failed.length - 15} module khác`, 'warn');
            try { writeFileSync(join(__dirname, 'Horizon_Database', 'load-errors.json'), JSON.stringify(failed, null, 2)); } catch (_) { }
        } else {
            // Không còn lỗi nạp: xoá nội dung cũ (trước đây file giữ nguyên danh sách lỗi của lần chạy trước gây hiểu nhầm)
            try { writeFileSync(join(__dirname, 'Horizon_Database', 'load-errors.json'), '[]'); } catch (_) { }
        }
        logger.loader(`Thời gian khởi động: ${((Date.now() - global.client.timeStart) / 1000).toFixed()}s`)
        if (!process.env.TATSU_MOCK_LOGIN) {
            try { writeFileSync(global.client['configPath'], JSON['stringify'](global.config, null, 4), 'utf8'); } catch (e) { logErrorToFile('writeConfig', e); }
            try { unlinkSync(global['client']['configPath'] + '.temp'); } catch (_) { }
        }

        const listener = require('./includes/listen')({ api: loginApiData, models: botModel });

        function listenerCallback(error, message) {
            if (error) return logger(global.getText('mirai', 'handleListenError', JSON.stringify(error)), 'error');
            if (!message || ['presence', 'typ', 'read_receipt'].some(data => data == message.type)) return;
            if (global.config.DeveloperMode == true) console.log(message);
            try { return listener(message); } catch (e) { logErrorToFile('listener', e); }
        };
        global.handleListen = loginApiData.listenMqtt(listenerCallback);
        if (process.env.TATSU_MOCK_LOGIN && typeof loginApiData.__ready === 'function') loginApiData.__ready({ listener });
        try { await checkBan(loginApiData); } catch (_) { }
    });
}
//////////////////////////////////////////////
//========= Connecting to Database =========//
//////////////////////////////////////////////

(async () => {
    try {
        try {
            global.client.loggedMongoose = true;
            const { Model, DataTypes, Sequelize } = require("sequelize");
            const sequelize2 = new Sequelize({
                dialect: "sqlite",
                host: __dirname + '/includes/data.sqlite',
                storage: __dirname + '/includes/data.sqlite',
                logging: false
            });
            class dataModel extends Model { }
            dataModel.init({
                threadID: { type: DataTypes.STRING, primaryKey: true },
                data: { type: DataTypes.JSON, defaultValue: {} }
            }, { sequelize: sequelize2, modelName: "antists" });

            dataModel.findOneAndUpdate = async function (filter, update) {
                const doc = await this.findOne({ where: filter });
                if (!doc) return null;
                Object.keys(update).forEach(key => doc[key] = update[key]);
                await doc.save();
                return doc;
            }
            global.modelAntiSt = dataModel;
            await sequelize2.sync({ force: false });
        }
        catch (error) {
            global.client.loggedMongoose = false;
            logger.loader('Không thể kết nối dữ liệu ANTI SETTING', '[ CONNECT ]');
            console.log(error);
        }

        await sequelize.authenticate();
        const authentication = {};
        authentication.Sequelize = Sequelize;
        authentication.sequelize = sequelize;
        const models = require('./includes/database/model')(authentication);
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
        const botData = {};
        botData.models = models
        onBot(botData);
    } catch (error) {
        logErrorToFile('database', error);
        logger(global.getText('mirai', 'successConnectDatabase', (error && error.message) || JSON.stringify(error)), '[ DATABASE ]');
        process.exit(2);
    }
})();
