module.exports = function ({ api, models, Users, Threads, Currencies }) {
    return function ({ event }) {
        if (!event.messageReply) return;
        const { handleReply, commands } = global.client
        const { messageID, threadID, messageReply } = event;
        if (handleReply.length !== 0) {
            const indexOfHandle = handleReply.findIndex(e => e.messageID == messageReply.messageID);
            if (indexOfHandle < 0) return;
            const indexOfMessage = handleReply[indexOfHandle];
            const handleNeedExec = commands.get(indexOfMessage.name);
            if (!handleNeedExec) return api.sendMessage(global.getText('handleReply', 'missingValue'), threadID, messageID);
            if (typeof handleNeedExec.handleReply !== 'function') return;

            // Lỗi trong handleReply (kể cả lỗi async) -> báo lại cho người dùng 1 câu gọn, không rơi vào unhandledRejection
            const onError = (error) => {
                try {
                    require("../../utils/log.js")(`handleReply của lệnh "${handleNeedExec.config && handleNeedExec.config.name}" lỗi: ${(error && error.stack) || error}`, 'error');
                } catch (_) { }
                try { api.sendMessage(global.getText('handleReply', 'executeError', (error && error.message) || error), threadID, messageID); } catch (_) { }
            };
            try {
                var getText2;
                if (handleNeedExec.languages && typeof handleNeedExec.languages == 'object')
                    getText2 = (...value) => {
                        const reply = handleNeedExec.languages || {};
                        if (!reply.hasOwnProperty(global.config.language))
                            return api.sendMessage(global.getText('handleCommand', 'notFoundLanguage', handleNeedExec.config.name), threadID, messageID);
                        var lang = handleNeedExec.languages[global.config.language][value[0]] || '';
                        for (var i = value.length; i > -0x4 * 0x4db + 0x6d * 0x55 + -0x597 * 0x3; i--) {
                            const expReg = RegExp('%' + i, 'g');
                            lang = lang.replace(expReg, value[i]);
                        }
                        return lang;
                    };
                else getText2 = () => { };
                const Obj = {};
                Obj.api = api
                Obj.event = event
                Obj.models = models
                Obj.Users = Users
                Obj.Threads = Threads
                Obj.Currencies = Currencies
                Obj.handleReply = indexOfMessage
                Obj.getText = getText2
                const result = handleNeedExec.handleReply(Obj);
                if (result && typeof result.catch === 'function') result.catch(onError);
                return;
            } catch (error) {
                return onError(error);
            }
        }
    };
}
