# Floaty: tiến độ chuẩn bị ra mắt

Cập nhật: 16/12/2026. File này để tiếp tục công việc mà không làm lại phần đã xong.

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

## Phase 1–7 (nhánh `polish`, 12–13/12/2026): đã làm hết bảng trên
- Tổng quan: kỳ trả tới lên đầu; "Sắp đổi lãi" nói rõ số dùng mức lãi đã ghi hay công thức.
- Lịch trả: cột gốc, lãi, tiền trả, còn nợ; ghi chú vì sao gốc lên xuống. Sửa câu "lãi 0%" khi đã ghi lãi sau ưu đãi.
- Đã trả: bảng từng kỳ (ngày trả, ước tính, đã trả, chênh, ghi chú); nhập ghi chú ≤120 ký tự; file nhập kiểm ghi chú.
- Lịch khoản vay `#/moc` + tab Lịch (5 tab).
- AI: banner liệt kê ô AI chưa tìm thấy.
- `src/domain/reference.test.ts`: 6 ca đối chiếu với cách tính viết riêng, khớp từng đồng.
- Trang `#/ve-floaty` (không phải ngân hàng, dữ liệu, AI, cách tính, nhắc lịch); link từ màn trống, ghi chú ước tính, Dữ liệu.
- "Đặt lại mẫu như ban đầu" (giữ dữ liệu thật, có hoàn tác).
- robots.txt, canonical, og:url, og:image tuyệt đối, X-Frame-Options; README viết lại đủ mục.

## Quyết định
- Không đổi công thức tính. Lãi mỗi kỳ = dư nợ × lãi năm × số ngày thực tế / 365, làm tròn đồng. Trả đều: số tiền mỗi kỳ tính bằng lãi tháng = lãi năm / 12, tính lại khi lãi đổi; phần gốc = tiền trả − lãi theo ngày; kỳ cuối trả hết phần còn lại.
- Hệ quả: tháng 31 ngày trả ít gốc hơn tháng 28 ngày; năm nhuận thêm một ngày lãi; kỳ cuối có thể lệch so với các kỳ khác (ví dụ 1 tỷ, 20 năm, 10%: 9.650.216 đ/kỳ, kỳ cuối ~10,93 triệu). Ngân hàng có thể làm khác (ví dụ chia đều 30/360), nên Floaty luôn ghi là ước tính.
- Kỳ k đến hạn vào ngày giải ngân + k tháng (ngày 31 lùi về cuối tháng).
- Giữ phong cách giao diện đã được duyệt (kem, đỏ cà chua, phao), chỉ sửa bố cục/thứ bậc chỗ yếu.
- Không thêm thông báo đẩy, không kết nối ngân hàng, không tài khoản.

## PM review 14/12/2026 (nhánh `floaty-portfolio-ready`)
- Xem `docs/pm-review-2026-12-14.md`. P0: `planningFloatRate` cho mọi màn khi còn ưu đãi mà đã ghi lãi mới; model Gemini mặc định `gemini-3.6-flash` + dự phòng `gemini-3.5-flash-lite`; bảng tóm tắt trên điện thoại; câu "kỳ đầu sau ưu đãi".
- Case study: `docs/case-study.md`.

## Vòng 3, 14/12/2026 (nhánh `floaty-round-3`)
P0, độ chính xác:
- So giữ/trả bớt/chuyển và trả thêm một lần bắt đầu sớm nhất **ngay sau kỳ trả tới** (`nextActionPeriod`), không còn đặt hành động vào một kỳ đã qua. Trước kỳ trả đầu tiên thì so từ sau kỳ 1. Trước đây trả thêm một lần có thể rơi vào kỳ đã qua: tiền trả thêm không vào tổng chi nhưng phần lãi tiết kiệm vẫn được tính.
- `paidStatus`/`paidAssumption`: tách số kỳ đã tới hạn với số kỳ người dùng đã ghi trả (đủ, thiếu, quá hạn, chưa ghi). Mọi màn nói "dư nợ theo lịch" và nói rõ đang giả định trả đủ, đúng hạn khi chưa ghi.
- `src/domain/assumptions.ts`: mỗi mô phỏng ghi lãi dùng là bao nhiêu, lấy từ đâu (lãi đã ghi, công thức, người dùng nhập), giữ nguyên tới hết hạn, chu kỳ điều chỉnh, lãi sàn; cảnh báo khi mức thử thấp hơn lãi sàn đã kiểm. Kịch bản không còn số 13/14/16% cứng.
- Không đổi công thức tính. `src/domain/round3.test.ts` (19 ca) khoá các trường hợp biên của tổng chi phí: tất toán có phí, chuyển ngân hàng, bảo hiểm chưa kiểm vào mục "chưa tính".
P1, trải nghiệm:
- Tổng quan: "Việc cần làm" lên trước lịch trả; cảnh báo từng khoản có kỳ trả thiếu/quá hạn.
- Màn khoản vay: dải trạng thái (dư nợ theo lịch, kỳ trả tới, giả định đã trả) và ba nhóm Hiểu / Theo dõi / Thử trước khi quyết.
- Nhập: tiến độ "đã kiểm X/Y ô AI đọc", link tới bước còn ô chờ kiểm.
- "So các gói vay mới" và "So giữ, trả bớt, chuyển" ghi rõ khác nhau và trỏ sang nhau.
- Sức khoẻ khoản vay: xếp mục cần chú ý lên trước, tóm tắt nên xem gì trước, thiếu số gì.
- Trợ năng: màu chữ phụ, đỏ cà chua và xanh "đã kiểm" đạt tương phản 4,5:1; ô nhập có nhãn; axe-core (WCAG 2 A/AA) 0 lỗi trên 21 màn ở 390px và 1280px. Màn từ 1280px rộng 860px.

## Còn lại / vấn đề đã biết
- Chưa thử trên điện thoại thật (cần người dùng).
- `GEMINI_API_KEY` có tên trên Vercel (`floaty-ibow`) nhưng giá trị trống: thử trên bản live 14/12/2026 trả 503 `not_configured`. Chủ tài khoản cần tạo khoá miễn phí ở Google AI Studio và dán vào Vercel; app vẫn chạy đủ, phần AI mời nhập tay.
- `GEMINI_API_KEY` đã đặt trên Vercel (14/12/2026). Thử trên bản live: hợp đồng mẫu nhà đọc đúng 10 ô trong 14 giây, hợp đồng mẫu xe 10 ô trong 29 giây; lần gọi đầu có thể chậm hơn, nên chờ tối đa 45 giây.
- Dư nợ vẫn là "theo lịch": các lần trả ghi lại chỉ dùng để cảnh báo, chưa tính lại dư nợ (cần quy tắc phạt/thứ tự trừ nợ của từng ngân hàng).
- Thẻ kịch bản giữ một mức lãi tới hết hạn, chưa dùng từng mức lãi đã ghi theo kỳ.
- Repo nối vào hai project Vercel (`floaty`, `floaty-ibow`); chủ tài khoản nên gỡ `floaty`.
## Trước launch, 14/12/2026
- Kịch bản lãi: kỳ thả nổi đã bắt đầu trước hôm nay dùng mức lãi đã ghi, mức thử chỉ áp dụng từ hôm nay (`scenario(..., { rateLog, today })`).
- Dư nợ ngân hàng báo (`bankBalance`): người dùng ghi ở "Các lần trả"; Floaty so với dư nợ theo lịch cùng ngày, báo lệch trên màn khoản vay, so sánh, kiểm tra tháng. Không sửa lịch.
- Gemini hết hạn mức miễn phí (429) được báo riêng (`ai_quota`), không còn là "lỗi AI".
- Kiểm: vitest 179, smoke (thêm luồng dư nợ ngân hàng), pwa-check, axe 0 lỗi, Lighthouse mobile bản build: hiệu năng 94, trợ năng 100, best practices 100, SEO 100. Vercel: không có lỗi runtime trong 7 ngày.

## Chuyển sang tiếng Anh, 14/12/2026
- Người dùng chọn "Chỉ tiếng Anh": toàn bộ giao diện, số tiền (₫18.5M, ₫18,516,438), ngày (15 Jan 2027), báo cáo, lịch nhắc .ics, manifest, `lang="en"`.
- Câu AI trích từ hợp đồng giữ nguyên tiếng Việt; prompt Gemini vẫn tiếng Việt vì hợp đồng tiếng Việt. Đường dẫn hash giữ slug cũ để không gãy link.
- `parseAmount` nhận cả `1.5b`, `700m`, `500k`, `₫950,000` và `1,5 tỷ`, `700 triệu`. Danh sách câu cấm viết lại bằng tiếng Anh.
- Công thức tính không đổi. Kiểm: vitest 180, smoke, pwa-check, axe 0 lỗi.

## Rà soát tiếng Anh lần 2, 14/12/2026
- Hợp đồng mẫu (ảnh và câu trích) vẽ lại bằng tiếng Anh; prompt Gemini viết bằng tiếng Anh, vẫn trích nguyên văn theo ngôn ngữ của hợp đồng.
- Thống nhất thuật ngữ: "post-promo rate", nguồn "From the contract / From the bank / Entered by you", "Keep, prepay or refinance?". Số nhiều đúng khi bằng 1 (`plural`). Tên file tải về: floaty-backup-*.json, floaty-*-loan-reminders.ics.

## Rà soát chỉ đọc, 16/12/2026
- `main` = `46618cc` (PR 20). Cả 20 PR đã squash-merge; nội dung đầu mỗi nhánh (`polish`, `floaty-portfolio-ready`, `floaty-round-3`, `floaty-prelaunch`...) trùng khớp với commit tương ứng trên `main`. Không nhánh nào còn việc chưa merge; các mục ghi "nhánh ..." ở trên là lịch sử.
- URL chính: https://floaty-ibow.vercel.app (project Vercel `floaty-ibow`, có khoá Gemini).
- https://floaty-seven.vercel.app là project Vercel trùng `floaty`, build cùng `main` nhưng không có khoá Gemini nên AI đọc hợp đồng báo `not_configured`. Không dùng link này.
- Kiểm: vitest 183, lint 0 lỗi (11 cảnh báo), build ra đúng bundle đang chạy production (`index-BjNVYNyr.js`). Vercel: không có lỗi runtime trong 7 ngày.

## Còn lại / vấn đề đã biết
- Chưa thử với người dùng thật trên điện thoại thật; nhân vật lấy từ báo chí.
- Dư nợ vẫn là "theo lịch"; dư nợ ngân hàng báo chỉ để đối chiếu (thiếu quy tắc trừ nợ của từng ngân hàng để tính lại).
- Giới hạn lượt AI theo máy là giới hạn mềm; giới hạn cứng là hạn mức miễn phí của Gemini.
- Project Vercel trùng `floaty` (floaty-seven, không có khoá AI) cần chủ tài khoản xoá; link About trên GitHub cần đổi sang floaty-ibow.

## Việc tiếp theo
- Thử với 3–5 người đang vay thả nổi trên điện thoại thật, ghi lại chỗ họ dừng hoặc hiểu sai.
