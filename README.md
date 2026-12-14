# Floaty

**Hiểu khoản vay của bạn. Biết trước điều sắp tới.**

Floaty là web app (cài được lên điện thoại) cho người ở Việt Nam đang vay mua nhà hoặc mua xe. Nó giúp bạn biết tháng tới trả bao nhiêu, hết lãi ưu đãi thì tăng bao nhiêu, dư nợ còn khoảng bao nhiêu, và trả bớt hay chuyển ngân hàng có đáng không.

Bản chạy: https://floaty-ibow.vercel.app

Floaty **không** phải ngân hàng hay đơn vị môi giới. Nó không cho vay, không giới thiệu khoản vay, không kết nối tài khoản ngân hàng, và không đưa lời khuyên tài chính cho riêng ai. Mọi kết quả là số ước tính.

## Người dùng

Người đang có khoản vay mua nhà hoặc mua xe, sắp hết thời gian lãi ưu đãi, chưa chắc sau đó trả bao nhiêu, đang cân nhắc trả bớt hoặc chuyển ngân hàng, và thấy hợp đồng, lịch trả của ngân hàng khó đọc.

Hai nhân vật mẫu dựng từ chuyện người vay kể trên báo (CafeF, Tiền Phong, 10/2026): chị Hà vay nhà 1,8 tỷ, lãi 6% 18 tháng rồi lên 12%; anh K. vay xe 353 triệu, 8,2% 12 tháng rồi 18%.

## Hành trình chính

1. Mở app, đọc Floaty làm gì, xem thử với dữ liệu mẫu (có hướng dẫn 4 bước, xoá hoặc đặt lại mẫu bằng một nút).
2. Thêm khoản vay: nhập nhanh 6 con số, nhập đủ theo 6 bước, hoặc chụp hợp đồng cho AI đọc.
3. Kiểm từng ô. Ô AI đọc có nhãn riêng, không được dùng để tính cho tới khi bạn kiểm. Ô AI không tìm thấy được liệt kê để bạn điền tay.
4. Tổng quan: kỳ trả tới, tiền trả 30 ngày tới, dư nợ theo lịch, khoản nào sắp đổi lãi, việc cần làm.
5. Chuẩn bị khi lãi đổi: thử lãi lên xuống, ghi lãi mới ngân hàng báo, xem lịch trả có gốc, lãi, còn nợ từng kỳ.
6. Thử lựa chọn: trả thêm, giữ / trả bớt / chuyển ngân hàng (có phí), so các gói vay.
7. Mỗi tháng: kiểm tra tháng này, ghi lần trả thật, so đã trả với ước tính từng kỳ.
8. Theo dõi theo thời gian: lịch khoản vay (kỳ trả và mốc), sức khoẻ khoản vay, tóm tắt in ra PDF.

## Tính năng

| Màn | Đường dẫn |
| --- | --- |
| Tổng quan | `#/` |
| Lịch khoản vay (kỳ trả và mốc 3 tháng tới) | `#/moc` |
| Khoản vay, nhập và kiểm | `#/vay/:id`, `#/vay/:id/nhap/:bước` |
| Lịch trả | `#/vay/:id/lich-tra` |
| Thử lãi lên xuống | `#/vay/:id/kich-ban` |
| Giữ, trả bớt hay chuyển | `#/vay/:id/so-sanh` |
| Trả thêm thì sao | `#/vay/:id/tra-them` |
| Ghi lãi mới | `#/vay/:id/lai-moi` |
| Đã trả so với ước tính | `#/vay/:id/da-tra` |
| Kiểm tra tháng này | `#/vay/:id/thang-nay` |
| Mốc và nhắc (.ics) | `#/vay/:id/moc` |
| Tóm tắt khoản vay | `#/vay/:id/bao-cao` |
| So gói vay | `#/goi-vay` |
| Thu chi và quỹ dự phòng | `#/thu-chi` |
| Dữ liệu: sao lưu, khôi phục, xoá, cài app | `#/cai-dat` |
| Về Floaty, quyền riêng tư, cách tính | `#/ve-floaty` |

## Cách tính (cố định, không qua AI)

Mã ở `src/domain/calc.ts`.

- Lãi mỗi kỳ = dư nợ đầu kỳ × lãi năm × số ngày thực tế ÷ 36.500, làm tròn tới đồng.
- Kỳ k rơi vào ngày giải ngân + k tháng; ngày không tồn tại thì lùi về cuối tháng.
- Gốc đều: gốc = dư nợ ÷ số kỳ còn lại.
- Trả đều: tiền trả theo công thức niên kim với lãi tháng = lãi năm ÷ 12, tính lại khi lãi đổi hoặc sau khi trả bớt; gốc = tiền trả − lãi theo ngày; kỳ cuối trả hết dư nợ.
- Sau ưu đãi: mức lãi người dùng đã ghi, nếu không có thì lãi cơ sở + biên độ (+ biên độ cộng thêm nếu không mua bảo hiểm qua ngân hàng), không thấp hơn lãi sàn.

Trả đều kết hợp hai quy ước (niên kim theo tháng, lãi theo ngày), nên gốc mỗi kỳ hơi lên xuống và kỳ cuối có thể chênh. Ví dụ 1 tỷ, 20 năm, 10%: tiền trả 9.650.216 đ/kỳ, tổng lãi lệch khoảng 0,1% so với công thức tháng, kỳ cuối khoảng 10,93 triệu do năm nhuận. Floaty không khẳng định khớp lịch của ngân hàng nào. `src/domain/reference.test.ts` đối chiếu bộ tính với một cách tính viết riêng cho 6 ca (gốc đều, trả đều, ưu đãi nhiều bậc, ngày 31, lãi đổi giữa chừng, trả bớt có phí, thiếu số).

## Kiến trúc

- Vite + React 19 + TypeScript, không thư viện UI. Định tuyến bằng hash (`src/App.tsx`).
- Dữ liệu: `localStorage` khoá `floaty.v1` (schema v2, có nâng cấp từ v1). Trước khi nhập file sao lưu, bản hiện tại được giữ ở `floaty.truoc-khi-nhap` để lấy lại. File nhập được kiểm từng số trước khi áp dụng.
- AI: `api/read.ts` (Vercel Function) gửi ảnh tới Gemini API. Khoá API chỉ nằm ở máy chủ. Có kiểm cùng nguồn, giới hạn mềm 10 lần / 10 phút, giới hạn kích thước ảnh, không ghi nhật ký nội dung. Không có khoá thì trả 503 và app mời nhập tay.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (danh sách file được chèn lúc build), dùng được khi mất mạng trừ phần AI. Floaty không gửi thông báo nền.
- `src/domain/`: kiểu dữ liệu, bộ tính, dự báo, mốc và .ics, trạng thái ô, việc cần làm, sức khoẻ, đã trả so với ước tính, lưu trữ, câu cấm.
- `src/screens/`: các màn. `src/ui/parts.tsx`: phần dùng chung.

## Chạy trên máy

```bash
npm ci
npm run dev          # http://localhost:5173
```

Thêm `?hom-nay=2026-12-10` vào địa chỉ để cố định ngày khi demo. `#/mau` nạp dữ liệu mẫu.

Muốn thử AI trên máy: `npx vercel dev` với `GEMINI_API_KEY` trong `.env.local` (không commit file này).

## Biến môi trường

| Tên | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `GEMINI_API_KEY` | Không | Bật đọc ảnh hợp đồng. Thiếu thì app vẫn chạy đủ, chỉ phần AI báo "chưa bật". |
| `GEMINI_MODEL` | Không | Mặc định thử `gemini-3.6-flash`, nếu model không còn (404) thì `gemini-3.5-flash-lite`. Cả hai có gói miễn phí của Gemini API (kiểm 14/12/2026). |

## Kiểm thử

```bash
npm test             # Vitest: bộ tính, đối chiếu độc lập, nhập sao lưu, câu chữ cấm, kết quả AI
npm run lint         # oxlint
npm run build        # tsc + vite build
npx vite preview --port 4173 &
npm run smoke        # bấm thử cả luồng trong Chrome (tools/flow.mjs), gồm lỗi AI, mất mạng, màn hẹp 360px
node tools/pwa-check.cjs
```

GitHub Actions (`.github/workflows/ci.yml`) chạy tất cả các bước trên cho mỗi lần đẩy code và kiểm bản build không chứa khoá API.

## Triển khai

1. Vercel, Import repo, framework Vite. Không cần cấu hình build thêm.
2. (Tuỳ chọn) Settings → Environment Variables: thêm `GEMINI_API_KEY` cho Production, rồi Redeploy.
3. Mỗi lần merge vào `main`, Vercel tự triển khai. `vercel.json` đặt header bảo mật và cache cho `sw.js`.

## Giới hạn đã biết

- Dữ liệu chỉ ở một trình duyệt, không đồng bộ, không mã hoá. Mất nếu xoá dữ liệu trình duyệt; cần tự xuất sao lưu.
- Số là ước tính, có thể lệch so với lịch của ngân hàng (cách làm tròn, cách tính ngày, thời điểm đổi lãi).
- Lãi cơ sở sau ưu đãi là giả định, Floaty không tự cập nhật lãi cơ sở của ngân hàng.
- Không gửi thông báo; nhắc lịch bằng file .ics thêm vào lịch điện thoại.
- Trên iPhone, app cài ra màn hình chính có bộ nhớ riêng với Safari.
- Đọc ảnh bằng AI cần mạng và khoá Gemini. Mỗi máy được tối đa vài lượt trong 10 phút (đếm trong bộ nhớ máy chủ, nên chỉ là giới hạn mềm). Giới hạn cứng là hạn mức miễn phí của Gemini: khoá không bật thanh toán nên không phát sinh phí; khi hết lượt, người dùng được báo và vẫn tự nhập được.
- Dư nợ trên các màn là dư nợ theo lịch. Người dùng ghi dư nợ ngân hàng báo ở "Các lần trả" để thấy lịch lệch bao nhiêu; Floaty không tự sửa lịch theo số đó vì cách ngân hàng trừ nợ trả thiếu, trả trễ khác nhau.
- Chưa kiểm trên điện thoại thật bởi người dùng thật; nhân vật và số mẫu lấy từ báo chí, không phỏng vấn.
