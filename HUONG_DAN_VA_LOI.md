# Bản vá TatsuYTB — đọc trước khi chép đè

## Cách áp dụng (khoảng 3 phút)
1. **Tắt bot** (đóng cửa sổ cmd đang chạy).
2. Giải nén file zip này, **chép đè** vào thư mục bot (thư mục chứa `main.js`, `package.json`). Chọn "Replace/Thay thế" cho mọi file.
   Zip chỉ có 17 file code — **không đụng** `config.json`, `appstate.json`, dữ liệu, database.
3. Mở cmd **trong thư mục bot**, chạy:
   `npm install`
   (cập nhật `@distube/ytdl-core` lên bản 5 để lệnh `sing` hoạt động; các cảnh báo `install-scripts` của npm là bình thường).
4. (Tuỳ chọn) xoá 6 file `*-base.js` ở thư mục gốc (bộ nhớ đệm trình phát YouTube cũ, ~2,4 MB/file).
5. Chạy bot như thường lệ (`run.bat` hoặc `npm start`).

> Nếu sau khi giải nén thấy xuất hiện **hai** file `ghép.js` / tên lạ (lỗi mã hoá tên file của Windows), xoá file cũ — file đúng nằm ở `modules\commands\`.

## Kiểm tra đã chạy đúng
- Dòng khởi động phải có: `Đã tải thành công 199 module commands và 10 module events` và **không còn** mục "KHÔNG nạp được".
- Nhắn `/help` trong nhóm → bot phải trả lời ngay.
- Kiểm tra cú pháp file lõi: `node --check includes/listen.js` (không in gì = đúng).
- Chạy `npm run check-media` → kiểm tra thật YouTube / SoundCloud / TikTok / sqlite3 / canvas / jimp, kết quả lưu ở `Horizon_Database\check-media.txt`.
- Chạy `npm run audit` và `npm run selftest` (bản sao tạm, không ghi vào dữ liệu thật).

## Nếu còn lỗi, gửi cho mình
1. `Horizon_Database\check-media.txt`
2. 40 dòng cuối của `Horizon_Database\error.log`
3. `Horizon_Database\load-errors.json`
4. Ảnh chụp cmd lúc khởi động
(Tuyệt đối **không** gửi `appstate.json` / `config.json`.)

## Đã sửa những gì
| File | Vấn đề | Cách sửa |
|---|---|---|
| `includes/listen.js` | Cuối file bị dán lẫn lời của chatbot (` ```[cite: 3] ` + câu văn) → lỗi cú pháp → bot đăng nhập xong **không đọc tin nhắn** | Cắt phần rác; thêm chống lỗi (thiếu dữ liệu, JSON hỏng, thiếu thư mục lịch hẹn, bắt lỗi từng sự kiện) |
| `modules/commands/checktt.js` | Nội dung bị ghi đè bằng `listen.js` | Khôi phục bản gốc từ `generated-artifacts/bot-windows.zip` (có `checktt auto`) |
| `modules/commands/money.js` | Dính rác chatbot ở cuối | Cắt phần rác |
| `modules/commands/ghép.js` | Trộn hai phiên bản lệnh, thiếu `)`, thiếu biến `fs` | Viết lại sạch; thêm **ảnh ghép đôi** (2 avatar + tim + %), tự lùi về gửi avatar rời |
| `main.js` | Lỗi nạp `listen.js` bị nuốt im; npm chạy qua shell (cảnh báo DEP0190); tự cài `jimp` xong không nhận | Báo lỗi rõ + thoát mã 6; cài thư viện **trước khi đăng nhập**, không qua shell, tự chạy lại 1 lần nếu cần; hiện lỗi ngầm trên màn hình |
| `index.js`, `run.bat` | Mã thoát 4 bị hiểu là lỗi config | Thêm mã 6 (lỗi mã nguồn, dừng), mã 10 (vừa cài thư viện, chạy lại ngay) |
| `includes/handle/handleEvent.js` | Chứa hàm bẫy `eventDisme()`: nếu `main.js` > 500 dòng thì chạy `rm -fr` xoá cả thư mục bot | **Gỡ bỏ** |
| `modules/commands/sing.js` + `lib/ytaudio.js` (mới) | Lỗi tải YouTube không được bắt → treo mãi + file `.mp3` 0 byte | Viết lại: có timeout, giới hạn 25MB, tự dọn file, báo lý do; dự phòng yt-dlp nếu máy có |
| `modules/commands/scl.js` | Báo lỗi chung chung; mã dự phòng cũ | Nhận diện `client_id` nhiều mẫu hơn; báo đúng nguyên nhân (mạng/401/404/429/bài nghe thử) |
| `modules/commands/tiktok.js` | Báo lỗi chung chung | Nêu rõ lý do (mạng/DNS/HTTP) |
| `modules/commands/bolac.js` | Lấy avatar không token (hay ra ảnh mặc định) | Dùng `net.getAvatar` trước, lùi về cách cũ |
| `modules/commands/console.js`, `tc.js` | Lỗi ngầm khi nhóm mới chưa có dữ liệu | Thêm kiểm tra rỗng |
| `package.json` | `@distube/ytdl-core` 4.x cũ (deprecated) | Nâng lên `^5.2.1`; thêm script `check-media` |
| `tools/check-media.js` (mới) | — | Công cụ kiểm tra thật các dịch vụ ngoài |

## Lưu ý bảo mật
`appstate.json` là **cookie đăng nhập Facebook** — ai có file này vào được tài khoản. Nếu bạn đã gửi zip chứa nó cho bất kỳ ai/ở đâu (kể cả AI), hãy **đăng xuất tất cả thiết bị / đổi mật khẩu rồi lấy appstate mới**.
