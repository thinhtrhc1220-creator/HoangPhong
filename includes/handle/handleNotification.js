/**
 * @warn Do not edit code or edit credits
 * @author D-Jukie
 * @source Disme Project
 * (đã vá: không còn sập khi Facebook trả về rỗng / sai định dạng)
 */
module.exports = function ({ api }) {
    const moment = require("moment-timezone");
    let botID;
    try { botID = api.getCurrentUserID(); } catch (_) { return; }
    const form = {
        av: botID,
        fb_api_req_friendly_name: "CometNotificationsDropdownQuery",
        fb_api_caller_class: "RelayModern",
        doc_id: "5025284284225032",
        variables: JSON.stringify({
            "count": 5,
            "environment": "MAIN_SURFACE",
            "menuUseEntryPoint": true,
            "scale": 1
        })
    };
    try {
        api.httpPost("https://www.facebook.com/api/graphql/", form, (e, i) => {
            // Lỗi mạng / Facebook trả về rỗng thì bỏ qua lượt này (1 phút sau thử lại)
            if (e || !i) return;
            try {
                var a = typeof i === 'string' ? JSON.parse(i) : i;
                var data = a && a.data && a.data.viewer;
                if (!data || !data.notifications_page || !Array.isArray(data.notifications_page.edges)) return;
                const get_minutes_of_time = (d1, d2) => Math.ceil((d2.getTime() - d1.getTime()) / (60 * 1000));
                for (let it of data.notifications_page.edges) {
                    if (!it || !it.node || it.node.row_type !== 'NOTIFICATION' || !it.node.notif) continue;
                    var body = it.node.notif.body && it.node.notif.body.text;
                    var link = it.node.notif.url;
                    var timestemp = it.node.notif.creation_time && it.node.notif.creation_time.timestamp;
                    if (!body || !timestemp) continue;
                    var time = moment.tz("Asia/Ho_Chi_Minh").format("HH:mm:ss DD/MM/YYYY");
                    if (get_minutes_of_time(new Date(timestemp * 1000), new Date()) <= 1) {
                        var msg = "" +
                            "=== 『 🌸 𝗡𝗢𝗧𝗜𝗙𝗜𝗖𝗔𝗧𝗜𝗢𝗡 🌸 』 ===" +
                            "\n\n『⏱️』→ 𝗧𝗶𝗺𝗲: " + time +
                            "\n『💬』→ 𝗠𝗲𝘀𝘀𝗮𝗴𝗲: " + body +
                            "\n『🔗』→ 𝗟𝗶𝗻𝗸:\n" + link;
                        if (global.config.ADMINBOT && global.config.ADMINBOT[0]) api.sendMessage(msg, global.config.ADMINBOT[0]);
                    }
                }
            } catch (err) {
                console.log(`Đã xảy ra lỗi khi xử lý thông báo: ${err && err.message || err}`);
            }
        });
    }
    catch (e) {
        console.log(`Đã xảy ra lỗi khi gửi thông báo: ${e}`)
    }
}
