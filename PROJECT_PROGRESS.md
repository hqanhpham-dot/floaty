# Floaty: tiến độ chuẩn bị ra mắt

Cập nhật: 12/12/2026. File này để tiếp tục công việc mà không làm lại phần đã xong.

## Đã xong (trước brief "Autonomous end-to-end", đã lên production)
- Sprint 1–3 (PR 1–3): sửa các lỗi tính P0, CI, ghi lần trả, thử trả thêm, tóm tắt/in PDF.
- PR 4: rà soát vòng 2 (quá hạn, trả một phần, kỳ trả tới theo số đã ghi).
- PR 5: chuyển gói vay giữ đủ lãi sau ưu đãi/bảo hiểm/chi phí một lần; kiểm số khi nhập file sao lưu + bản trước khi nhập; nguồn từng con số; kiểm tra hằng tháng; so đã trả với ước tính; PWA (manifest, icon, service worker, offline); đi thử với dữ liệu mẫu; viết lại chữ toàn app.

## Phase 0: soát lại theo brief mới (12/12/2026)
| Mục | Hiện trạng | Việc làm |
|---|---|---|
| Hành trình người dùng | Đủ các bước, nhưng tổng quan để số dư lên trước kỳ trả tới | Đưa "Tháng này bạn cần trả" lên đầu, sau đó dư nợ, đổi lãi, việc cần làm |
| Lịch trả nợ | Cột "Lãi" là % chứ không phải tiền lãi; không có cột gốc | Hiện gốc, tiền lãi, tiền trả, còn nợ; % lãi đưa xuống dòng phụ |
| Đã trả so với ước tính | Thẻ tổng hợp, chưa có bảng từng kỳ (ngày ghi, ghi chú) | Bảng từng kỳ: ước tính, đã trả, chênh, ngày trả, ghi chú; cho nhập ghi chú |
| Lịch cá nhân | Màn "Các mốc" chỉ có mốc hợp đồng | Gộp kỳ trả sắp tới vào dòng thời gian; nói rõ nhắc chỉ qua lịch điện thoại (.ics) |
| AI đọc hợp đồng | Đã có xác nhận từng ô, trích dẫn | Liệt kê ô AI không tìm thấy để người dùng tự nhập |
| Cách tính | 24+ ca test tính tay | Thêm ca đối chiếu với cách tính độc lập (ngày 31, nhiều bậc, gốc đều, đổi lãi giữa chừng) |
| Quyền riêng tư | Có trong tab Dữ liệu và màn chụp ảnh | Thêm trang "Quyền riêng tư và giới hạn" riêng, link từ tổng quan và Dữ liệu |
| Bản thử | Tải/xoá mẫu được | Thêm "Đặt lại dữ liệu mẫu" để bắt đầu lại phần thử |
| Ra mắt | Thiếu robots.txt, README cũ | robots.txt, README đầy đủ |

## Quyết định
- Không đổi công thức tính. Lãi mỗi kỳ = dư nợ × lãi năm × số ngày thực tế / 365, làm tròn đồng. Trả đều: số tiền mỗi kỳ tính bằng lãi tháng = lãi năm / 12, tính lại khi lãi đổi; phần gốc = tiền trả − lãi theo ngày; kỳ cuối trả hết phần còn lại.
- Hệ quả: tháng 31 ngày trả ít gốc hơn tháng 28 ngày; năm nhuận thêm một ngày lãi; kỳ cuối có thể lệch so với các kỳ khác (ví dụ 1 tỷ, 20 năm, 10%: 9.650.216 đ/kỳ, kỳ cuối ~10,93 triệu). Ngân hàng có thể làm khác (ví dụ chia đều 30/360), nên Floaty luôn ghi là ước tính.
- Kỳ k đến hạn vào ngày giải ngân + k tháng (ngày 31 lùi về cuối tháng).
- Giữ phong cách giao diện đã được duyệt (kem, đỏ cà chua, phao), chỉ sửa bố cục/thứ bậc chỗ yếu.
- Không thêm thông báo đẩy, không kết nối ngân hàng, không tài khoản.

## Còn lại / vấn đề đã biết
- Chưa thử trên điện thoại thật (cần người dùng).
- `GEMINI_API_KEY` trên Vercel chưa rõ đã đặt.

## Việc tiếp theo
- Xem phần "Phase 0" ở trên, làm theo thứ tự bảng.
