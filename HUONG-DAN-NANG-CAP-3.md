# Bản vá #3 – sửa `sing` / `scl` tận gốc + nâng cấp độ ổn định

## Nguyên nhân thật (đã xác minh bằng dữ liệu trên máy bạn)
- **sing**: các file `*-watch.html` do thư viện YouTube tự lưu trong thư mục bot cho thấy trang YouTube hiện tại **không còn trả link tải trực tiếp cho bất kỳ định dạng nào** (22/22 định dạng không có `url`, chỉ còn luồng SABR). Vì vậy `@distube/ytdl-core` **không thể tải được nữa, cập nhật phiên bản cũng vô ích** ("Video này không có luồng âm thanh tải được", "Error when parsing watch.html").
- **scl**: `error.log` ghi `http=404` ở link luồng HLS của bài (SC6): bot chỉ thử đúng 1 luồng rồi bỏ cuộc, trong khi bài còn luồng khác / thông tin luồng trong kết quả tìm kiếm đã cũ.

## Đã làm
1. **sing dùng `yt-dlp`** (công cụ tải nhạc mã nguồn mở, cập nhật theo YouTube trong vài ngày). Lần đầu bot tự tải **bản chính thức** từ github.com/yt-dlp/yt-dlp vào thư mục `bin/` (khoảng 18–40MB), **kiểm SHA-256 theo file SHA2-256SUMS của chính bản phát hành** rồi mới cho chạy. Gặp lỗi kiểu "YouTube đổi cách phát" thì tự cập nhật rồi thử lại (tối đa 1 lần/6 giờ).
   - Không muốn tự tải: đặt `"SING_USE_YTDLP": false` trong config.json, hoặc tự đặt `yt-dlp.exe` vào thư mục `bin/`.
   - Bot tự dọn các file rác `*-watch.html` / `*-player-script.js` ở thư mục gốc (mỗi file 1–3MB).
2. **scl**: thử lần lượt MỌI luồng của bài; 404 thì làm mới thông tin bài rồi thử lại; vẫn không được thì **tải bằng yt-dlp** (bộ trích xuất SoundCloud của yt-dlp).
3. **Khi tải lỗi, bảng chọn vẫn giữ nguyên** → reply số khác để thử bài khác, không phải tìm lại. Chỉ xoá bảng khi tải thành công. Bấm trả lời nhiều lần liên tiếp chỉ tải 1 lần.
4. Mọi lỗi có **mã** (`YT-…` / `SC…`) và được ghi vào `Horizon_Database/error.log`.
5. `main.js`: lỗi dạng đối tượng của Facebook không còn ghi thành `[object Object]`; lệnh gọi `api.sendMessage` mà không bắt lỗi không còn tạo `unhandledRejection`; `load-errors.json` tự xoá nội dung cũ khi hết lỗi nạp lệnh.

## Lệnh mới / lệnh dùng để chẩn đoán
| Lệnh | Ai dùng | Tác dụng |
|---|---|---|
| `sing test` | Admin/NDH | Chẩn đoán: yt-dlp, trích xuất YouTube thật, tìm kiếm, tình trạng thư viện cũ, cookies |
| `sing update` | Admin/NDH | Cập nhật yt-dlp ngay |
| `scl test` | Admin/NDH | Chẩn đoán SoundCloud từng bước |
| `health` | Admin/NDH | Sức khoẻ bot: thời gian chạy, RAM, số lệnh, yt-dlp, báo cáo tự động, lỗi 24 giờ qua |
| `health errors [n]` | Admin/NDH | Các lỗi gần nhất (gộp trùng) |
| `health clean` | Admin/NDH | Dọn file tạm cũ |

## Nếu YouTube đòi "xác nhận bạn không phải bot" (mã `YT-BOT_CHECK`)
Thêm cookies đã đăng nhập YouTube: đặt file `youtube-cookies.txt` (định dạng Netscape, xuất bằng tiện ích trình duyệt "Get cookies.txt LOCALLY") ở thư mục gốc bot, hoặc trong config.json: `"SING_COOKIES_FROM_BROWSER": "firefox"`. Nên dùng tài khoản phụ.

## Cài đặt
Sao lưu bot → giải nén zip đè vào thư mục có `main.js` → khởi động lại. Kiểm tra không cần mạng: `node tools/verify-fixes.js` → `181/181 đạt`.
Lần chạy đầu bot sẽ tải yt-dlp (xem console: `[sing] Đang cài yt-dlp...` → `[sing] Đã cài yt-dlp ...`). Nếu phần mềm diệt virus chặn file trong `bin/`, hãy cho phép thư mục đó.
