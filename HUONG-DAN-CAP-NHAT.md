# Bản vá TatsuYTB – hướng dẫn cài & dùng

## 1. Cài đặt (2 phút)
1. **Sao lưu** thư mục bot (nhất là `modules/commands/tuongtac/checktt/` – dữ liệu thống kê).
2. Giải nén file zip này **đè vào thư mục gốc của bot** (thư mục có `main.js`, `index.js`). Giữ nguyên cấu trúc thư mục, chọn "Thay thế".
3. Khởi động lại bot. Không cần `npm install` thêm gói nào.
4. Kiểm tra nhanh (không cần mạng, không đụng dữ liệu thật): mở terminal tại thư mục bot, chạy `node tools/verify-fixes.js`.
   Kết quả đúng: `KẾT QUẢ: 112/112 đạt`.

## 2. Báo cáo tự động checktt (MẶC ĐỊNH TẮT)
Chỉ **Admin bot, NDH, QTV nhóm** được bật/tắt. Thành viên thường chỉ xem được trạng thái.

| Lệnh | Tác dụng |
|---|---|
| `checktt auto on` / `off` | Bật / tắt cả 3 loại báo cáo |
| `checktt auto day on` / `week off` / `month on` | Chỉnh riêng ngày / tuần / tháng |
| `checktt auto status` | Xem trạng thái (ai cũng xem được) |
| `checktt auto test` | Gửi 1 báo cáo mẫu để xem giao diện (chỉ Admin/NDH/QTV) |
| `checktt auto` (trơn) | Đảo trạng thái (giống thói quen cũ) |

- Báo cáo ngày gửi lúc 00:00 (tổng kết hôm qua), báo cáo tuần gửi sáng thứ Hai, báo cáo tháng gửi ngày 1.
- Mỗi kỳ chỉ gửi **đúng 1 lần**, kể cả khi bot khởi động lại. Kỳ không có ai nhắn thì không gửi.
- Nhóm bị cấm hoặc hết hạn thuê bot (`thuebot.json`) sẽ không nhận báo cáo.
- Các lệnh khác: `checktt`, `checktt @tag`, `checktt day|week|month|all`, `checktt box`, `checktt locmem <số>`, `checktt reset`, `checktt help`.

## 3. Lưu ý quan trọng
- **8 nhóm đã bật báo cáo tự động từ trước** (trong dữ liệu cũ có `autoReport: {day,week,month}` = true) sẽ bắt đầu nhận báo cáo sau khi cập nhật. Muốn tắt: vào nhóm đó gõ `checktt auto off`.
- File dữ liệu của nhóm **1644134577204914** đã bị hỏng từ trước (toàn byte 0, do bot bị tắt đột ngột lúc đang ghi) nên không khôi phục được. Từ giờ dữ liệu được ghi an toàn (ghi file tạm rồi đổi tên + có bản `.bak`), lỗi này không tái diễn.
- `sing` (YouTube): nếu YouTube chặn IP máy chủ (báo "yêu cầu xác minh"), dùng lệnh `scl`, hoặc đặt file `youtube-cookies.json` (cookie YouTube xuất từ trình duyệt, dạng JSON mảng) ở thư mục gốc bot. Nếu báo "thư viện đã cũ" thì chạy `npm i @distube/ytdl-core@latest`.
- Lệnh `batgiam`, `ghep`, `money`, `totinh`, `ôm`, `uid`, `contact`, `checktt`: nhận **tag thật, tag ảo (gõ tay @Tên), reply, UID, hoặc tên/biệt danh**. Nếu nhiều người trùng tên, bot sẽ liệt kê để bạn chọn chính xác thay vì đoán bừa.
- **Bảo mật:** file zip bạn gửi có chứa `appstate.json` (phiên đăng nhập Facebook) và các khóa API trong `config.json`. Đừng chia sẻ bản đó công khai; nên đăng xuất/đổi mật khẩu để làm mới appstate và đổi các khóa API nếu đã lỡ gửi cho người khác.

## 4. Nếu vẫn còn lỗi
Gửi cho mình: (1) dòng lệnh bạn gõ, (2) 20 dòng cuối trong console/`Horizon_Database/error.log`. `scl` in lỗi dạng `[SCL SEARCH ERROR]` / `[SCL STREAM ERROR]`, `sing` in `[sing] Lỗi tải:` kèm nguyên nhân.
