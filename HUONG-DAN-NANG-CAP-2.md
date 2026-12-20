# Bản vá #2 – hướng dẫn

## Cài đặt
1. Sao lưu bot. 2. Giải nén zip này **đè vào thư mục gốc bot** (nơi có `main.js`). 3. Khởi động lại bot.
Kiểm tra (không cần mạng, không đụng dữ liệu thật): `node tools/verify-fixes.js` → phải ra `145/145 đạt`.

## `scl` – nếu vẫn lỗi
Bản này không đoán mò nữa mà **tự báo nguyên nhân**:
- Mọi lỗi hiện kèm **mã lỗi** (SC1…SC9) và được ghi vào `Horizon_Database/error.log` (dòng bắt đầu `scl/...`).
- Admin/NDH gõ **`scl test`** → bot chẩn đoán từng bước (mạng → client_id → tìm kiếm → link nhạc → tải thử) và chỉ ra bước nào hỏng. Gửi kết quả này cho mình nếu vẫn lỗi.
- SoundCloud lỗi (SC1/SC2/SC3/SC5, hoặc không tải được bài) thì bot **tự chuyển sang tìm trên YouTube** (`sing`). Tắt bằng `"SCL_FALLBACK_SING": false` trong config.json.
- Bot không tự lấy được client_id: dán thủ công vào config.json: `"SOUNDCLOUD_CLIENT_ID": "..."` (mở soundcloud.com → F12 → Network → lọc `client_id=` → copy giá trị).

## Bảng xếp hạng checktt
`checktt all|day|week|month`: mỗi người 1 dòng, có khung + chữ đậm, có hạng của bạn và phần mô tả chức năng.
Bản chi tiết (thanh tiến độ, top 10, MVP, so với kỳ trước) dành cho **báo cáo tổng kết cuối ngày/tuần/tháng**.

## Thưởng top tương tác (mới, mặc định TẮT)
`checktt auto thuong on|off` (Admin/NDH/QTV). Khi bật, top 3 mỗi kỳ được cộng tiền ngay khi báo cáo gửi đi (đúng 1 lần/kỳ).
Mặc định: ngày 30.000/20.000/10.000 • tuần 150.000/100.000/50.000 • tháng 600.000/400.000/200.000 VND.
Đổi trong config.json: `"CHECKTT_REWARD": { "day": [30000,20000,10000], "week": [...], "month": [...] }`.

## Lệnh mới
| Lệnh | Mô tả |
|---|---|
| `duel @tag <cược>` / `duel top` | Thách đấu tay đôi ăn tiền (50/50, phí 5%, đối thủ reply "ok", hết hạn 60s) |
| `dua <cược> [ngựa 1-5]` / `dua status` / `dua huy` | Đua ngựa nhiều người, cược trúng chia nhau tiền (tiền chỉ trừ lúc xuất phát) |
| `warn @tag [lý do]` / `warn list` / `undo` / `clear` / `limit <số>` | Cảnh cáo, đủ ngưỡng (mặc định 3) tự kick nếu bot là QTV. Chỉ Admin/NDH/QTV |
| `noiquy` / `noiquy add|del|set|clear` | Nội quy nhóm (ai cũng xem, QTV sửa) |
| `vote <câu hỏi> \| A \| B ...` / `vote <số>` / `vote kq` / `vote end` | Bình chọn trong nhóm |

Tiền trong game dùng khoá chống lỗi mất/nhân đôi tiền khi nhiều người chơi cùng lúc (`utils/economy.js`).

## Đã sửa thêm
- Sập tiến trình khi file nhạc bị xoá trước lúc gửi (luồng đọc file không bắt lỗi) → `utils/safefs.js`.
- `2fa` sập khi chưa có/nhập sai mã khoá; thiếu biến `e` khi báo lỗi gửi tin.
- Lệnh `cuop` có sẵn của bạn **được giữ nguyên** (không bị thay đổi).
