module.exports = function ({ api, models, Users, Threads, Currencies }) {
    const logger = require("../../utils/log.js");

    // Mọi lỗi (đồng bộ lẫn bất đồng bộ) của handleEvent trong 1 lệnh chỉ ghi log lệnh đó,
    // KHÔNG làm đổ các lệnh khác và KHÔNG thành "unhandledRejection".
    const reportError = (cmd, error) => {
        try {
            logger(`handleEvent của lệnh "${cmd && cmd.config && cmd.config.name}" lỗi: ${(error && error.stack) || error}`, 'error');
        } catch (_) { }
    };

    return function ({ event }) {
        const { allowInbox } = global.config;
        const { userBanned, threadBanned } = global.data;
        const { commands, eventRegistered } = global.client;
        var senderID = String(event.senderID);
        var threadID = String(event.threadID);
        if (userBanned.has(senderID) || threadBanned.has(threadID) || allowInbox == !![] && senderID == threadID) return;

        // Nhiều lệnh viết event.body.toLowerCase()/startsWith()... nhưng sự kiện chỉ có ảnh/sticker/biểu cảm thì body = undefined
        // -> TypeError lặp lại hàng trăm lần trong error.log. Chuẩn hoá body thành chuỗi rỗng cho handleEvent của lệnh.
        let evt = event;
        if (typeof event.body !== 'string') {
            evt = Object.assign(Object.create(Object.getPrototypeOf(event)), event, { body: '' });
        }

        for (const eventReg of eventRegistered) {
            const cmd = commands.get(eventReg);
            if (!cmd || typeof cmd.handleEvent !== 'function') continue;

            var getText2;
            if (cmd.languages && typeof cmd.languages == 'object')
                getText2 = (...values) => {
                    const commandModule = cmd.languages || {};
                    if (!commandModule.hasOwnProperty(global.config.language))
                        return api.sendMessage(global.getText('handleCommand', 'notFoundLanguage', cmd.config.name), threadID, event.messageID);
                    var lang = cmd.languages[global.config.language][values[0]] || '';
                    for (var i = values.length; i > 0x16c0 + -0x303 + -0x1f * 0xa3; i--) {
                        const expReg = RegExp('%' + i, 'g');
                        lang = lang.replace(expReg, values[i]);
                    }
                    return lang;
                };
            else getText2 = () => { };
            try {
                const Obj = {};
                Obj.event = evt;
                Obj.api = api;
                Obj.models = models;
                Obj.Users = Users;
                Obj.Threads = Threads;
                Obj.Currencies = Currencies;
                Obj.getText = getText2;
                const result = cmd.handleEvent(Obj);
                if (result && typeof result.catch === 'function') result.catch((error) => reportError(cmd, error));
            } catch (error) {
                reportError(cmd, error);
            }
        }
    };
};
