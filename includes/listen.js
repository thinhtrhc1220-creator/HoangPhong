module.exports = function ({ api, models }) {
  setInterval(function () {
    if(global.config.NOTIFICATION) {
      require("./handle/handleNotification.js")({ api });
    }
  }, 1000*60);
    const fs = require("fs");
    const Users = require("./controllers/users")({ models, api }),
        Threads = require("./controllers/threads")({ models, api }),
        Currencies = require("./controllers/currencies")({ models });
    const logger = require("../utils/log.js");
    const moment = require('moment-timezone');
    const axios = require("axios");
    var day = moment.tz("Asia/Ho_Chi_Minh").day();


    // ═══════════ CHECKTT: BÁO CÁO TỰ ĐỘNG NGÀY / TUẦN / THÁNG ═══════════
    // Mặc định TẮT cho mọi nhóm. Admin bot / NDH / QTV bật bằng:  checktt auto on  (xem: checktt auto status)
    // Toàn bộ xử lý (đọc dữ liệu, xoay kỳ, dựng giao diện, gửi đúng 1 lần mỗi kỳ) nằm trong includes/checkttCore.js
    try {
        require('./checkttCore').startAutoReport({ api, Users, Currencies });
    } catch (e) {
        console.error('[checktt-auto] Không khởi động được báo cáo tự động (kiểm tra file includes/checkttCore.js):', e && e.message || e);
    }
    //////////////////////////////////////////////////////////////////////
    //========= Push all variable from database to environment =========//
    //////////////////////////////////////////////////////////////////////

    (async function () {

        try {
            logger(global.getText('listen', 'startLoadEnvironment'), '[ Dữ liệu ]');
            let threads = await Threads.getAll(),
                users = await Users.getAll(['userID', 'name', 'data']),
                currencies = await Currencies.getAll(['userID']);
            for (const data of threads) {
                const idThread = String(data.threadID);
                global.data.allThreadID.push(idThread),
                    global.data.threadData.set(idThread, data['data'] || {}),
                    global.data.threadInfo.set(idThread, data.threadInfo || {});
                if (data['data'] && data['data']['banned'] == !![])
                    global.data.threadBanned.set(idThread,
                        {
                            'reason': data['data']['reason'] || '',
                            'dateAdded': data['data']['dateAdded'] || ''
                        });
                if (data['data'] && data['data']['commandBanned'] && data['data']['commandBanned']['length'] != 0)
                    global['data']['commandBanned']['set'](idThread, data['data']['commandBanned']);
                if (data['data'] && data['data']['NSFW']) global['data']['threadAllowNSFW']['push'](idThread);
            }
            logger.loader(global.getText('listen', 'loadedEnvironmentThread'));
            for (const dataU of users) {
                const idUsers = String(dataU['userID']);
                global.data['allUserID']['push'](idUsers);
                if (dataU.name && dataU.name['length'] != 0) global.data.userName['set'](idUsers, dataU.name);
                if (dataU.data && dataU.data.banned == 1) global.data['userBanned']['set'](idUsers, {
                    'reason': dataU['data']['reason'] || '',
                    'dateAdded': dataU['data']['dateAdded'] || ''
                });
                if (dataU['data'] && dataU.data['commandBanned'] && dataU['data']['commandBanned']['length'] != 0)
                    global['data']['commandBanned']['set'](idUsers, dataU['data']['commandBanned']);
            }
            for (const dataC of currencies) global.data.allCurrenciesID.push(String(dataC['userID']));
            logger.loader(global.getText('listen', 'loadedEnvironmentUser')), logger(global.getText('listen', 'successLoadEnvironment'), '[ Dữ liệu ]');
        } catch (error) {
            return logger.loader(global.getText('listen', 'failLoadEnvironment', error), 'error');
        }
    }());
    logger(`[ ${global.config.PREFIX} ] • ${(!global.config.BOTNAME) ? "𝙍𝘼𝙉 𝘽𝙊𝙏" : global.config.BOTNAME}`, "[ Thông tin Bot ]");

    ///////////////////////////////////////////////
    //========= Require all handle need =========//
    //////////////////////////////////////////////

    const handleCommand = require("./handle/handleCommand")({ api, models, Users, Threads, Currencies });
    const handleCommandEvent = require("./handle/handleCommandEvent")({ api, models, Users, Threads, Currencies });
    const handleReply = require("./handle/handleReply")({ api, models, Users, Threads, Currencies });
    const handleReaction = require("./handle/handleReaction")({ api, models, Users, Threads, Currencies });
    const handleRefresh = require("./handle/handleRefresh")({  api, Threads, Users, Currencies, models });
    const handleEvent = require("./handle/handleEvent")({ api, models, Users, Threads, Currencies });
    const handleCreateDatabase = require("./handle/handleCreateDatabase")({ api, Threads, Users, Currencies, models });

    //DEFINE DATLICH PATH
    const datlichPath = __dirname + "/../modules/commands/cache/data/datlich.json";

    //FUNCTION HOẠT ĐỘNG NHƯ CÁI TÊN CỦA NÓ, CRE: DUNGUWU
    const monthToMSObj = {
        1: 31 * 24 * 60 * 60 * 1000,
        2: 28 * 24 * 60 * 60 * 1000,
        3: 31 * 24 * 60 * 60 * 1000,
        4: 30 * 24 * 60 * 60 * 1000,
        5: 31 * 24 * 60 * 60 * 1000,
        6: 30 * 24 * 60 * 60 * 1000,
        7: 31 * 24 * 60 * 60 * 1000,
        8: 31 * 24 * 60 * 60 * 1000,
        9: 30 * 24 * 60 * 60 * 1000,
        10: 31 * 24 * 60 * 60 * 1000,
        11: 30 * 24 * 60 * 60 * 1000,
        12: 31 * 24 * 60 * 60 * 1000
    };
    const checkTime = (time) => new Promise((resolve) => {
        time.forEach((e, i) => time[i] = parseInt(String(e).trim()));
        const getDayFromMonth = (month) => (month == 0) ? 0 : (month == 2) ? (time[2] % 4 == 0) ? 29 : 28 : ([1, 3, 5, 7, 8, 10, 12].includes(month)) ? 31 : 30;
        if (time[1] > 12 || time[1] < 1) resolve("Tháng của bạn có vẻ không hợp lệ");
        if (time[0] > getDayFromMonth(time[1]) || time[0] < 1) resolve("Ngày của bạn có vẻ không hợp lệ");
        if (time[2] < 2022) resolve("Bạn sống ở kỷ nguyên nào thế");
        if (time[3] > 23 || time[3] < 0) resolve("Giờ của bạn có vẻ không hợp lệ");
        if (time[4] > 59 || time[3] < 0) resolve("Phút của bạn có vẻ không hợp lệ");
        if (time[5] > 59 || time[3] < 0) resolve("Giây của bạn có vẻ không hợp lệ");
        let yr, yearToMS, monthToMS, dayToMS, hourToMS, minuteToMS, secondToMS, oneDayToMS, timeMs;   // trước đây là biến toàn cục ngầm → chạy đồng thời sẽ ghi đè lẫn nhau
        yr = time[2] - 1970;
        yearToMS = (yr) * 365 * 24 * 60 * 60 * 1000;
        yearToMS += ((yr - 2) / 4).toFixed(0) * 24 * 60 * 60 * 1000;
        monthToMS = 0;
        for (let i = 1; i < time[1]; i++) monthToMS += monthToMSObj[i];
        if (time[2] % 4 == 0) monthToMS += 24 * 60 * 60 * 1000;
        dayToMS = time[0] * 24 * 60 * 60 * 1000;
        hourToMS = time[3] * 60 * 60 * 1000;
        minuteToMS = time[4] * 60 * 1000;
        secondToMS = time[5] * 1000;
        oneDayToMS = 24 * 60 * 60 * 1000;
        timeMs = yearToMS + monthToMS + dayToMS + hourToMS + minuteToMS + secondToMS - oneDayToMS;
        resolve(timeMs);
    });


    const tenMinutes = 10 * 60 * 1000;

    const checkAndExecuteEvent = async () => {

        /*smol check*/
        if (!fs.existsSync(datlichPath)) fs.writeFileSync(datlichPath, JSON.stringify({}, null, 4));
        var data = JSON.parse(fs.readFileSync(datlichPath));

        //GET CURRENT TIME
        var timeVN = moment().tz('Asia/Ho_Chi_Minh').format('DD/MM/YYYY_HH:mm:ss');
        timeVN = timeVN.split("_");
        timeVN = [...timeVN[0].split("/"), ...timeVN[1].split(":")];

        let temp = [];
        let vnMS = await checkTime(timeVN);

        // Tối ưu hóa vòng lặp tránh lỗi rò rỉ biến cục bộ boxID toàn cục
        for (let boxID in data) {
            for (let e of Object.keys(data[boxID])) {
                let getTimeMS = await checkTime(e.split("_"));
                if (getTimeMS < vnMS) {
                    if (vnMS - getTimeMS < tenMinutes) {
                        data[boxID][e]["TID"] = boxID;
                        temp.push(data[boxID][e]); delete data[boxID][e];
                    } else delete data[boxID][e];
                    fs.writeFileSync(datlichPath, JSON.stringify(data, null, 4));
                }
            }
        }

        for (let el of temp) {
            try {
                var all = (await Threads.getInfo(el["TID"])).participantIDs;
                all.splice(all.indexOf(api.getCurrentUserID()), 1);
                var body = el.REASON || "🥰🥰🥰", mentions = [], index = 0;

                for (let i = 0; i < all.length; i++) {
                    if (i == body.length) body += " ‍ ";
                    mentions.push({
                        tag: body[i],
                        id: all[i],
                        fromIndex: i - 1
                    });
                }
            } catch (e) { console.log(e); continue; }
            var out = {
                body, mentions
            }
            if ("ATTACHMENT" in el) {
                out.attachment = [];
                for (let a of el.ATTACHMENT) {
                    try {
                        let getAttachment = (await axios.get(encodeURI(a.url), { responseType: "arraybuffer" })).data;
                        fs.writeFileSync(__dirname + `/../modules/commands/cache/${a.fileName}`, Buffer.from(getAttachment, 'utf-8'));
                        out.attachment.push(fs.createReadStream(__dirname + `/../modules/commands/cache/${a.fileName}`));
                    } catch(err) { console.log(err); }
                }
            }
            console.log(out);
            if ("BOX" in el) await api.setTitle(el["BOX"], el["TID"]);
            api.sendMessage(out, el["TID"], () => ("ATTACHMENT" in el) ? el.ATTACHMENT.forEach(a => { try { fs.unlinkSync(__dirname + `/../modules/commands/cache/${a.fileName}`) } catch(ce){} }) : "");
        }

    }
    setInterval(checkAndExecuteEvent, tenMinutes / 10);
    //////////////////////////////////////////////////
    //========= Send event to handle need =========//
    /////////////////////////////////////////////////

    // Chạy 1 handle và bắt MỌI lỗi (đồng bộ lẫn Promise bị từ chối) → chỉ ghi log, không đổ cả bot
    const safeRun = (name, fn) => {
        try {
            const r = fn();
            if (r && typeof r.catch === 'function') r.catch((e) => logger(`${name} lỗi: ${(e && e.stack) || e}`, 'error'));
        } catch (e) {
            logger(`${name} lỗi: ${(e && e.stack) || e}`, 'error');
        }
    };

    return async (event) => {
      try {

        if (event.type == "change_thread_image") api.sendMessage(`» [ 𝐂𝐀̣̂𝐏 𝐍𝐇𝐀̣̂𝐓 𝐍𝐇𝐎́𝐌 ]\n»  ${event.snippet}`, event.threadID);
        switch (event.type) {
            case "message":
            case "message_reply":
            case "message_unsend":
                safeRun('handleCreateDatabase', () => handleCreateDatabase({ event }));

                // ================== LOGIC KIỂM TRA THUÊ BOT THEO PREFIX NHÓM ==================
                const thuebotPath = __dirname + "/../modules/commands/data/thuebot.json";
                if (fs.existsSync(thuebotPath)) {
                    try {
                        // Lấy chuẩn prefix thực tế của nhóm từ database thay vì ép xài dấu mặc định hệ thống
                        let threadData = global.data.threadData.get(event.threadID) || {};
                        let prefix = threadData.PREFIX || global.config.PREFIX || "/";

                        if (event.body && event.body.startsWith(prefix)) {
                            const args = event.body.slice(prefix.length).trim().split(/ +/);
                            const commandName = args.shift().toLowerCase();
                            const adminIDs = [...(global.config.ADMINBOT || []), ...(global.config.NDH || [])];

                            // Nếu gọi đúng lệnh hệ thống thuê bot hoặc là admin tối cao thì được bỏ qua kiểm tra chặn
                            if (commandName !== "thuebot" && !adminIDs.includes(event.senderID)) {
                                const thuebotData = JSON.parse(fs.readFileSync(thuebotPath, "utf-8"));
                                const groupCheck = thuebotData.find(i => i.t_id == event.threadID);

                                if (groupCheck) {
                                    const [d, m, y] = groupCheck.time_end.split("/").map(Number);
                                    const endDate = new Date(y, m - 1, d);
                                    endDate.setHours(23, 59, 59, 999);

                                    const today = new Date();
                                    if (today > endDate) {
                                        return api.sendMessage("❌ Thời hạn dùng dịch vụ Bot tại nhóm này đã kết thúc!\n👉 Vui lòng sử dụng lệnh: /thuebot active [mã key] để gia hạn dịch vụ.", event.threadID, event.messageID);
                                    }
                                } else {
                                    return api.sendMessage("⚠️ Nhóm này chưa đăng ký thuê bot để mở khóa quyền năng sử dụng hệ thống lệnh.\n👉 Vui lòng sử dụng lệnh: /thuebot active [mã key] để kích hoạt.", event.threadID, event.messageID);
                                }
                            }
                        }
                    } catch (e) {
                        console.error("[THUEBOT] Lỗi hệ thống kiểm tra thuê bot:", e);
                    }
                }
                // ==============================================================================

                safeRun('handleCommand', () => handleCommand({ event }));
                safeRun('handleReply', () => handleReply({ event }));
                safeRun('handleCommandEvent', () => handleCommandEvent({ event }));

                break;
            case "change_thread_image":
            case "event":
                safeRun('handleEvent', () => handleEvent({ event }));
                safeRun('handleRefresh', () => handleRefresh({ event }));

                // ================== TỰ ĐỘNG ĐỒNG BỘ BIỆT DANH CHUẨN KHI VÀO NHÓM MỚI ==================
                if (event.logMessageType === 'log:subscribe') {
                    const addedParticipants = (event.logMessageData && event.logMessageData.addedParticipants) || [];
                    if (addedParticipants.some(i => String(i.userFbId) === String(api.getCurrentUserID()))) {
                        const botName = global.config.BOTNAME || "Bot";
                        let threadData = global.data.threadData.get(event.threadID) || {};
                        let prefix = threadData.PREFIX || global.config.PREFIX || "/";

                        let statusText = "";
                        const thuebotPathJoin = __dirname + "/../modules/commands/data/thuebot.json";
                        if (fs.existsSync(thuebotPathJoin)) {
                            try {
                                const thuebotData = JSON.parse(fs.readFileSync(thuebotPathJoin, "utf-8"));
                                const groupThue = thuebotData.find(i => i.t_id == event.threadID);
                                if (groupThue) {
                                    const nowMoment = moment.tz("Asia/Ho_Chi_Minh").startOf('day');
                                    const endDateMoment = moment.tz(groupThue.time_end, "DD/MM/YYYY", "Asia/Ho_Chi_Minh").startOf('day');
                                    const diffDaysMoment = endDateMoment.diff(nowMoment, 'days');
                                    if (diffDaysMoment >= 0) {
                                        statusText = ` [ Hạn dùng: ${diffDaysMoment} ngày ]`;
                                    } else {
                                        statusText = ` [ Quá hạn: ${Math.abs(diffDaysMoment)} ngày ]`;
                                    }
                                }
                            } catch(e) { console.error(e); }
                        }

                        // Cấu hình định dạng chuẩn xác: [Prefix] TÊN BOT [Hạn dùng]
                        const botNicknameJoin = `${prefix} ${botName}${statusText}`;
                        api.changeNickname(botNicknameJoin, event.threadID, api.getCurrentUserID(), (err) => {
                            if (err) console.error("[NICKNAME] Lỗi set biệt danh ban đầu:", err);
                        });
                    }
                }
                // =====================================================================================

                if (event.type != "change_thread_image" && global.config.notiGroup) {
                    var msg = '» [ 𝐂𝐀̣̂𝐏 𝐍𝐇𝐀̣̂𝐓 𝐍𝐇𝐎́𝐌 ]\n» ';
                    msg += event.logMessageBody;
                    if(event.author == api.getCurrentUserID()) {
                        msg = msg.replace('Bạn ', (global.config.BOTNAME || "Bot") + ' ');
                    }
                    api.sendMessage(msg, event.threadID);
                }
                break;
            case "message_reaction":
                var { iconUnsend } = global.config;
                if(iconUnsend && iconUnsend.status && event.senderID == api.getCurrentUserID() && event.reaction == iconUnsend.icon) {
                    api.unsendMessage(event.messageID);
                }
                safeRun('handleReaction', () => handleReaction({ event }));
                break;
            default:
                break;
        }
      } catch (e) {
        logger(`listener lỗi: ${(e && e.stack) || e}`, 'error');
      }
    };
};