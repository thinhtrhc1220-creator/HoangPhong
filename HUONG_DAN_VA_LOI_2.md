# Bản vá số 2 — thẻ ảnh, tự thu hồi tin dài, TikTok 403

## Cách áp dụng
1. Tắt bot, giải nén zip này **chép đè** vào thư mục bot (nơi có `main.js`). Chỉ có 21 file code, không đụng `config.json`, `appstate.json`, dữ liệu.
2. Mở cmd trong thư mục bot, chạy: `npm install`
   (cài thêm gói tuỳ chọn `impit` để vượt chặn 403 của TikTok. Nếu `impit` cài lỗi thì kệ nó — bot vẫn chạy bình thường.)
3. Chạy lại bot. Dòng khởi động phải báo `Đã tải thành công 200 module commands`.
4. (Tuỳ chọn) xoá các file `*-player-script.js` và `*-base.js` ở thư mục gốc: đó là bộ nhớ đệm trình phát YouTube, xoá an toàn.

## 1) Tự thu hồi tin nhắn dài của bot — lệnh `autounsend`
**Mặc định TẮT** cho tới khi bạn bật. Gõ trong nhóm:

| Gõ | Tác dụng |
|---|---|
| `autounsend` | xem trạng thái + cài đặt hiện tại |
| `autounsend all on` / `all off` | bật/tắt cho **mọi nhóm** (admin bot) |
| `autounsend on` / `off` | bật/tắt riêng **nhóm này** (QTV) — ưu tiên hơn cài đặt chung |
| `autounsend time 90s` | thu hồi sau bao lâu: `45`, `90s`, `2m`, `1h` (từ 5 giây đến 24 giờ) |
| `autounsend len 300` / `lines 8` | thế nào là tin "dài": từ 300 ký tự hoặc từ 8 dòng |
| `autounsend img on/off` | tin có ảnh có tính là "dài" không |
| `autounsend add tx` / `del tx` | lệnh **luôn** bị thu hồi (kể cả tin ngắn) |
| `autounsend ignore sing` / `unignore sing` | lệnh **không bao giờ** bị thu hồi |
| `autounsend reset nhom` | nhóm này quay về theo cài đặt chung |

Mặc định: thu hồi sau 60 giây; luôn thu hồi `tx`, `thayboi`, `dodeptrai`, `dodepgai`; không bao giờ thu hồi `sing`, `scl`, `tiktok`.
**Nhạc / voice / video luôn được giữ lại**; tin ngắn (chào thành viên, trả lời ngắn) không bị đụng tới.
Cài đặt lưu ở `modules/commands/data/autounsend.json`. Lưu ý: hẹn giờ nằm trong bộ nhớ — nếu bot khởi động lại trước giờ hẹn thì tin đó sẽ không tự thu hồi nữa.

## 2) Thẻ ảnh mới: `dodeptrai`, `dodepgai`, `money`, `checktt` (hồ sơ cá nhân)
- Nền đêm sao, avatar viền phát sáng, thanh % chuyển màu, câu nhận xét in nghiêng, phông Be Vietnam Pro (tiếng Việt đủ dấu).
- `money`: biệt danh trong nhóm ở **trên** avatar → avatar → số tiền → câu cảm thán theo cấp bậc. Chưa đặt biệt danh thì dùng tên Facebook.
- `checktt` (không tham số / @tag / reply): thẻ hồ sơ với hạng, % nhóm, 4 ô Hôm nay / Tuần / Tháng / Tổng kèm xu hướng và thanh so với người nhắn nhiều nhất.
- Nếu vẽ ảnh lỗi, bot tự gửi lại **bản chữ** — không bao giờ im lặng.
- Chỉnh nhanh ở đầu `dodeptrai.js` / `dodepgai.js`:
  `USE_AVATAR = true` (false: chỉ hiện chữ cái đầu của tên) · `SHOW_EXTRA_TEXT = false` (true: gửi kèm "tính cách" + "thơ tặng riêng" dưới ảnh như bản cũ).

## 3) TikTok bị 403
Nguyên nhân khả dĩ nhất: tikwm.com (Cloudflare) chặn kiểu kết nối của Node. Đã thêm:
1. `impit` — giả lập Chrome thật (cần `npm install`), dùng cho cả tìm kiếm lẫn tải video từ tikwm.
2. Header giống trình duyệt cho đường `axios`.
3. Với **link TikTok trực tiếp**: dự phòng bằng `yt-dlp` nếu máy có (`winget install yt-dlp`).
Tìm kiếm theo từ khoá chỉ chạy được qua tikwm. Sau khi chép đè, chạy `npm run check-media` — dòng `[TikTok]` sẽ cho biết bên nào bị chặn.

## 4) Lỗi trong error.log đã sửa
- `autoban`, `uid`, `upt1`: lỗi `toLowerCase/startsWith` của `undefined` khi có người **thu hồi tin nhắn** (sự kiện không có chữ). Sửa tận gốc ở `handleCommandEvent.js` (cũng sửa lỗi gõ `messengeID` và lỗi async không bị bắt).
- `handleNotification`: lỗi `"undefined" is not valid JSON`.
- Lỗi dạng `[object Object]` giờ được ghi đầy đủ nội dung để biết là lỗi gì.
- `load-errors.json` cũ giờ tự bị xoá khi mọi module nạp tốt (trước đây nằm lại và báo lỗi cũ mãi).

## Nếu còn lỗi, gửi lại
`Horizon_Database\check-media.txt` (sau `npm run check-media`) · 40 dòng cuối `error.log` · ảnh chụp cmd lúc khởi động. Không gửi `appstate.json`/`config.json`.
