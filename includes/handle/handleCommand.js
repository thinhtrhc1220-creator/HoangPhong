module.exports = function ({ api, models, Users, Threads, Currencies }) {
  const fs = require("fs");
  const stringSimilarity = require('string-similarity'),escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),logger = require("../../utils/log.js");
  const axios = require('axios');
  const request = require('request');
  const path = require('path')
  const moment = require("moment-timezone");
  // VIP cooldown reduction helper
  function getVipCooldownReduction(uid) {
    try {
      const vip = require(__dirname + "/../../../modules/commands/vip.js");
      if (vip.getCooldownReduction) return vip.getCooldownReduction(uid);
      const vipData = vip.getVIP ? vip.getVIP(uid) : { tier: 0 };
      const tiers = {0:0, 1:10, 2:25, 3:40, 4:60, 5:90};
      return tiers[vipData.tier] || 0;
    } catch { return 0; }
  }
  return async function ({ event }) {
    const dateNow = Date.now()  //ping
    const time = moment.tz("Asia/Ho_Chi_minh").format("HH:mm:ss DD/MM/YYYY"); // giờ
    const times = process.uptime(),hours = Math.floor(times / (60 * 60)),minutes = Math.floor((times % (60 * 60)) / 60),seconds = Math.floor(times % 60);  //upt
         const { allowInbox, PREFIX, ADMINBOT, NDH, DeveloperMode, adminOnly, keyAdminOnly, ndhOnly,adminPaseOnly } = global.config;
         const { userBanned, threadBanned, threadInfo, threadData, commandBanned } = global.data;
         const { commands, cooldowns } = global.client;
         var { body, senderID, threadID, messageID } = event;
         var senderID = String(senderID),threadID = String(threadID);
         const threadSetting = threadData.get(threadID) || {}
         const prefixRegex = new RegExp(`^(<@!?${senderID}>|${escapeRegex((threadSetting.hasOwnProperty("PREFIX")) ? threadSetting.PREFIX : PREFIX)})\\s*`);
         if (!prefixRegex.test(body)) return;
         const adminbot = require('./../../config.json');
         let getDay = moment.tz("Asia/Ho_Chi_Minh").day();

   if(!global.data.allThreadID.includes(threadID) && !ADMINBOT.includes(senderID) && adminbot.adminPaseOnly == true) {
 return api.sendMessage("Admin bot mới dùng bot trong đoạn chat riêng!!", threadID, messageID)
}    
   if (!ADMINBOT.includes(senderID) && adminbot.adminOnly == true) {
     if (!ADMINBOT.includes(senderID) && adminbot.adminOnly == true) return api.sendMessage('Admin bot mới sử dụng được!!', threadID, messageID)
   }
    if (!NDH.includes(senderID) && !ADMINBOT.includes(senderID) && adminbot.ndhOnly == true) { 
         return api.sendMessage('NDH mới có thể sử dụng bot', threadID, messageID)

       }
let dataAdbox = { adminbox: {} };
   try { dataAdbox = require('./../../modules/commands/cache/data.json'); if (!dataAdbox.adminbox) dataAdbox.adminbox = {}; } catch (_) { }
   var threadInf = (threadInfo.get(threadID) || await Threads.getInfo(threadID));
   const findd = ((threadInf && threadInf.adminIDs) || []).find(el => el.id == senderID);
  if (dataAdbox.adminbox.hasOwnProperty(threadID) && dataAdbox.adminbox[threadID] == true && !ADMINBOT.includes(senderID) && !findd && event.isGroup == true && !NDH.includes(senderID) && !findd && event.isGroup == true) return api.sendMessage('Quản trị viên mới sử dụng được!!', event.threadID, event.messageID)
   if (userBanned.has(senderID) || threadBanned.has(threadID) || allowInbox == ![] && senderID == threadID) {
     if (!ADMINBOT.includes(senderID.toString()) && !NDH.includes(senderID.toString())) {
       if (userBanned.has(senderID)) {
         const { reason, dateAdded } = userBanned.get(senderID) || {};
         return api.sendMessage(global.getText("handleCommand", "userBanned", reason, dateAdded), threadID, async (err, info) => {
           await new Promise(resolve => setTimeout(resolve, 5 * 1000));
           return api.unsendMessage(info.messageID);
         }, messageID);
       } else {
         if (threadBanned.has(threadID)) {
           const { reason, dateAdded } = threadBanned.get(threadID) || {};
           return api.sendMessage(global.getText("handleCommand", "threadBanned", reason, dateAdded), threadID, async (err, info) => {
             await new Promise(resolve => setTimeout(resolve, 5 * 1000));
             return api.unsendMessage(info.messageID);
           }, messageID);
         }
       }
     }
   }
   const [matchedPrefix] = body.match(prefixRegex),
     args = body.slice(matchedPrefix.length).trim().split(/ +/);
   const commandName = (args.shift() || '').toLowerCase();
   var command = commands.get(commandName);


   if (!command) {
     if (!commandName) return;
     const allCommandName = Array.from(commands.keys());
     if (allCommandName.length === 0) return;
     const checker = stringSimilarity.findBestMatch(commandName, allCommandName);
     const best = commands.get(checker.bestMatch.target);
     // Gõ gần đúng (>= 0.6) và là lệnh quyền thường -> chạy luôn; còn lại chỉ gợi ý (không bao giờ tự chạy lệnh admin)
     if (best && checker.bestMatch.rating >= 0.6 && !(best.config.hasPermssion > 0)) command = best;
     else {
       if (checker.bestMatch.rating >= 0.3) {
         api.sendMessage(`${global.getText("handleCommand", "commandNotExist", checker.bestMatch.target)}`, event.threadID, async (err, info) => {
           if (err || !info) return;
           await new Promise(resolve => setTimeout(resolve, 8 * 1000));
           try { api.unsendMessage(info.messageID); } catch (_) { }
         }, event.messageID);
       }
       return;
     }
   }

   if (commandBanned.get(threadID) || commandBanned.get(senderID)) {
     if (!ADMINBOT.includes(senderID)) {
       const banThreads = commandBanned.get(threadID) || [],
         banUsers = commandBanned.get(senderID) || [];
       if (banThreads.includes(command.config.name))
         return api.sendMessage(global.getText("handleCommand", "commandThreadBanned", command.config.name), threadID, async (err, info) => {
           await new Promise(resolve => setTimeout(resolve, 5 * 1000))
           return api.unsendMessage(info.messageID);
         }, messageID);
       if (banUsers.includes(command.config.name))
         return api.sendMessage(global.getText("handleCommand", "commandUserBanned", command.config.name), threadID, async (err, info) => {
           await new Promise(resolve => setTimeout(resolve, 5 * 1000));
           return api.unsendMessage(info.messageID);
         }, messageID);
     }
   }
   if (command.config.commandCategory.toLowerCase() == 'nsfw' && !global.data.threadAllowNSFW.includes(threadID) && !ADMINBOT.includes(senderID))
     return api.sendMessage(global.getText("handleCommand", "threadNotAllowNSFW"), threadID, async (err, info) => {

       await new Promise(resolve => setTimeout(resolve, 5 * 1000))
       return api.unsendMessage(info.messageID);
     }, messageID);
   var threadInfo2;
   if (event.isGroup == !![])
     try {
       threadInfo2 = (threadInfo.get(threadID) || await Threads.getInfo(threadID))
       if (Object.keys(threadInfo2).length == 0) throw new Error();
     } catch (err) {
       logger(global.getText("handleCommand", "cantGetInfoThread", "error"));
     }
      var permssion = 0;
   var threadInfoo = (threadInfo.get(threadID) || await Threads.getInfo(threadID));
   const find = ((threadInfoo && threadInfoo.adminIDs) || []).find(el => el.id == senderID);
   if (ADMINBOT.includes(senderID.toString())) permssion = 3;
   else if (NDH.includes(senderID.toString())) permssion = 2;
   else if (!ADMINBOT.includes(senderID) && find) permssion = 1;
   var quyenhan = ""
   if (command.config.hasPermssion == 1 ){
     quyenhan = "Quản Trị Viên"
   } else if (command.config.hasPermssion == 2 ) {
     quyenhan = "SUPPORTBOT"
   } else if(command.config.hasPermssion == 3) {
     quyenhan = "ADMINBOT"
   } 
   if (command.config.hasPermssion > permssion) return api.sendMessage(`Quyền hạn của lệnh ${command.config.name} là: ${quyenhan}`, event.threadID, event.messageID);
      if (!client.cooldowns.has(command.config.name)) client.cooldowns.set(command.config.name, new Map());
       const timestamps = client.cooldowns.get(command.config.name);
       const baseCooldown = (command.config.cooldowns || 1) * 1000;
       const vipReduction = getVipCooldownReduction(senderID);
       const expirationTime = baseCooldown * (1 - vipReduction / 100);
       if (timestamps.has(senderID) && dateNow < timestamps.get(senderID) + expirationTime)
     return api.setMessageReaction('😼', event.messageID, err => (err) ? logger('Đã có lỗi xảy ra khi thực thi setMessageReaction', 2) : '', !![]);
   var getText2;
   if (command.languages && typeof command.languages == 'object' && command.languages.hasOwnProperty(global.config.language))
     getText2 = (...values) => {
       var lang = command.languages[global.config.language][values[0]] || '';
       for (var i = values.length; i > 0x2533 + 0x1105 + -0x3638; i--) {
         const expReg = RegExp('%' + i, 'g');
         lang = lang.replace(expReg, values[i]);
       }
       return lang;
     };
    else getText2 = () => { };
   try {
     const Obj = {};
     Obj.api = api
     Obj.event = event
     Obj.args = args
     Obj.models = models
     Obj.Users = Users
     Obj.Threads = Threads
     Obj.Currencies = Currencies
     Obj.permssion = permssion
     Obj.getText = getText2
        await command.run(Obj);
     timestamps.set(senderID, dateNow);
     if (DeveloperMode == !![])
       logger(global.getText("handleCommand", "executeCommand", time, commandName, senderID, threadID, args.join(" "), (Date.now()) - dateNow), "MODE");
     return;
   } catch (e) {
     logger(`Lệnh "${commandName}" lỗi: ${(e && e.stack) || e}`, 'error');
     return api.sendMessage(global.getText("handleCommand", "commandError", commandName, (e && e.message) || e), threadID);
   }
 };
};
