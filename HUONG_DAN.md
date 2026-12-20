# TatsuYTB v2 — Hướng dẫn nâng cấp & chạy lâu dài trên Windows (cmd)

## 1. Cài đặt (3 bước)

1. Cài **Node.js LTS mới nhất** từ https://nodejs.org (bản LTS; đã thử Node 22, 24, 26).
2. Giải nén gói này **đè lên thư mục bot hiện tại** (gói chỉ chứa file code đã sửa/thêm — không đụng `appstate.json`, `config.json`, `FastConfigFca.json`, database, dữ liệu thuê bot…).
3. Bấm đúp **`setup.bat`** → tự cài thư viện, chạy `doctor` (kiểm tra máy) và `selftest` (thử cả bot bằng đăng nhập giả).

Chạy bot thật: bấm **`run.bat`** (hoặc `node index.js`).
Tự chạy cùng Windows: **`install-autostart.bat`**. Hủy: `remove-autostart.bat`.

> Sau khi đè file, xóa thư mục `node_modules` và `package-lock.json` CŨ (nếu có) rồi chạy `setup.bat` để tránh lẫn thư viện bản cũ.

## 2. Các lệnh kiểm tra (chạy trong cmd, trong thư mục bot)

| Lệnh | Tác dụng |
|---|---|
| `npm run doctor` | Kiểm tra Node, thư viện native (canvas, sqlite…), font, cấu hình, appstate, mạng |
| `npm run selftest` | Khởi động **bot thật** với đăng nhập giả, bơm tin nhắn thử vào các lệnh chính. Không đụng Facebook/dữ liệu thật |
| `npm run audit` | Nạp thử từng lệnh/sự kiện, báo file nào lỗi cú pháp/thiếu thư viện |
| `npm run smoke` | Chạy thử `run()` của từng lệnh với dữ liệu giả (**cần mạng** để thấy lệnh nào dính API chết) → `Horizon_Database/smoke-report.json` |

Bot khi chạy sẽ ghi lỗi ngầm vào `Horizon_Database/error.log` và danh sách module nạp lỗi vào `Horizon_Database/load-errors.json` (trước đây lỗi bị nuốt im lặng).

## 3. Những gì đã sửa ở lõi

- **Thiếu thư viện**: `package.json` cũ thiếu rất nhiều gói (vd. `gradient-string` → bot sập ngay khi khởi động; `better-sqlite3`, `deasync`, `mqtt`, `ws`, `got`… cho thư viện đăng nhập) và chứa gói rác. Đã viết lại.
- **Canvas trên Node mới**: `canvas` (node-canvas) rất hay lỗi biên dịch trên Windows/Node mới. Đã thay bằng `@napi-rs/canvas` qua lớp tương thích `vendor/canvas` → mọi lệnh cũ vẫn `require("canvas")` như cũ (đã thêm `registerFont`, `toBuffer()` không đối số, `createPNGStream`). Font tiếng Việt **Be Vietnam Pro** đi kèm (`utils/fonts.js`).
- **Lỗi bị nuốt**: `catch {}` rỗng khi nạp lệnh → giờ báo rõ file nào lỗi, vì sao. `unhandledRejection` không còn là hàm rỗng.
- **`masoi` làm sập cả bot lúc khởi động** nếu `thuthuatchoi.com` không truy cập được (tải ảnh không bắt lỗi). Đã sửa; còn đọc sai đường dẫn dữ liệu ở mọi tin nhắn.
- **`handleCommand`**: không tìm thấy lệnh thì vẫn chạy tiếp rồi lỗi ngầm; biến `commandName` toàn cục (xung đột khi nhiều tin cùng lúc); tải 2 ảnh imgur mỗi lần gõ sai lệnh; ghi `usages.json` mỗi lệnh. Đã sửa. Gõ gần đúng chỉ tự chạy lệnh quyền thường, không bao giờ tự chạy lệnh admin.
- **Tự cài gói thiếu** (`npm install` trong `main.js`) trước đây gõ sai cú pháp → không bao giờ chạy. Đã sửa (có kiểm tra tên gói).
- **Global Ban từ GitHub của người khác** (có thể ép bot tự thoát): mặc định **TẮT** (`"GLOBAL_BAN": true` để bật).
- **appstate**: ghi nguyên tử (không hỏng khi mất điện), lưu lại định kỳ 30 phút, không bao giờ ghi đè bằng dữ liệu rỗng.

## 4. Chạy ổn định lâu dài

`index.js` giờ là **tiến trình giám sát**:
- Bot crash → chạy lại **có giãn cách** (5s, 10s, 20s… tối đa 5 phút). Đăng nhập dồn dập là thứ Facebook ghét nhất.
- Bot **treo** (3 phút không phản hồi) hoặc **RAM > 1200MB** (đổi bằng `MAX_RSS_MB`) → khởi động lại sạch.
- Lỗi đăng nhập/appstate (mã 3), lỗi config (mã 4), chết liên tục 8 lần (mã 5) → **dừng hẳn**, không đập vào Facebook thêm.
- Trang kiểm tra sống: http://127.0.0.1:2006/health (chỉ máy bạn truy cập được).
- **Giãn cách gửi tin** ~500ms/tin (`SEND_DELAY_MS`), tránh xả tin hàng loạt.
- Rò rỉ bộ nhớ: danh sách `handleReply`/`handleReaction` (cứ có lệnh "chọn số" là thêm 1 mục, không bao giờ xoá) giờ được cắt gọn mỗi 10 phút; giám sát RAM ở trên là lưới an toàn.

Mẹo cho cmd/Windows:
- Tắt Sleep: `powercfg /change standby-timeout-ac 0` (cắm điện), tắt tự cập nhật khởi động lại ngoài giờ.
- Đặt bot ở thư mục **không** nằm trong OneDrive/Desktop đồng bộ (hay khóa file → lỗi ghi).
- Đừng bấm vào cửa sổ cmd khi đang chạy (QuickEdit làm treo tiến trình) — nếu lỡ, nhấn Enter. Có thể tắt QuickEdit trong Properties của cmd.
- Cần chạy 24/7 thật sự: dùng một máy luôn bật (mini PC/laptop cũ) hoặc VPS; PM2: `npm i -g pm2` → `pm2 start ecosystem.config.js`.

## 5. Về "môi trường ảo để Facebook không checkpoint / không ban" — nói thẳng

**Không có môi trường nào (VPS, hosting, máy ảo, proxy) đảm bảo được điều đó, và mình không làm công cụ lẩn tránh hệ thống phát hiện của Facebook.** Bot đăng nhập bằng cookie (thư viện không chính thức) vốn trái điều khoản của Meta; rủi ro bị checkpoint luôn tồn tại. Những việc **thực sự** giúp giảm rủi ro:

1. Dùng **tài khoản phụ**, không dùng tài khoản chính/quan trọng.
2. **Một phiên – một nơi**: lấy appstate ở đâu thì chạy bot ở đúng mạng/thiết bị đó, đừng chạy cùng cookie trên 2 máy, đừng đổi IP liên tục. Cookie lấy ở nhà rồi đem lên VPS ở nước khác dễ bị khóa hơn.
3. Không spam: giữ `SEND_DELAY_MS`, tránh lệnh gửi hàng loạt (`noti`, `sendmsg`…) tới nhiều nhóm.
4. Không khởi động lại liên tục (giám sát ở trên đã lo).
5. Khi bị checkpoint: vào Facebook bằng trình duyệt/app thường để xác minh, đổi mật khẩu, lấy appstate mới. Đừng cố "bypass" tự động.

Hướng **bền vững và hợp lệ**: chuyển sang **Messenger Platform API chính thức** (bot gắn với một Fanpage, dùng webhook + Page Access Token). Hạn chế: bot chỉ nhắn được người đã nhắn Page, không "vào nhóm chat" như hiện nay — nhưng không bị ban kiểu này. Nếu bạn muốn, mình có thể dựng phiên bản đó.

## 6. Bảo mật — QUAN TRỌNG

Gói bạn gửi chứa các thứ nhạy cảm; hãy coi như **đã lộ** nếu đã đưa lên GitHub/gửi cho người khác:
- `appstate.json` (phiên đăng nhập Facebook), `FastConfigFca.json` (`PreKey`, `AuthString`…), khóa API trong `config.json` (WolframAlpha…).
- Thư mục `.git` của bạn **đang theo dõi** `appstate.json` và `config.json`. Nếu repo công khai: đổi mật khẩu Facebook (đăng xuất mọi thiết bị), tạo lại khóa API, và gỡ khỏi git: `git rm --cached appstate.json FastConfigFca.json` (file `.gitignore` đã kèm). Lịch sử cũ vẫn còn nên cần xoay (thay) toàn bộ khóa.
- Thư mục `attached_assets/` có file `Pasted--key-datr-value-…txt` chứa **cookie Facebook dạng chữ thô** — hãy xóa file đó.
- Đừng gửi `appstate.json` cho bất kỳ ai (kể cả khi nhờ sửa lỗi — gửi log là đủ).

## 7. Lệnh mới

`qr` • `ship` • `meme` • `chon` • `nhacviec` • `botstatus` — xem `help` trong bot. Lệnh đã viết lại: `help` (theo nhóm, có reply số), `tiktok` (tìm ra ảnh lưới 3×3, tải theo link, mp3, hồ sơ), `thoitiet` (thẻ ảnh Open-Meteo, không cần key), `wiki`, `cat`, `factcat`; `scl` đã gia cố.

## 8. Còn lỗi? Gửi gì để được sửa tiếp

Chạy `npm run doctor`, `npm run audit` và gửi **toàn bộ chữ** in ra; kèm 30 dòng cuối của `Horizon_Database/error.log`. Với lệnh cụ thể: tên lệnh + chữ bạn gõ + thông báo lỗi. **Không** gửi `appstate.json`/`FastConfigFca.json`.

Lưu ý: nhiều lệnh cũ gọi API cá nhân/miễn phí của người khác (`*.onrender.com`, `api.phamvandien.xyz`, `api.mocky.io`, ảnh imgur…) có thể đã chết — `npm run smoke` trên máy có mạng sẽ liệt kê lệnh nào.
