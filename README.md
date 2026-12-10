# Floaty

Web chạy trên điện thoại giúp người vay mua nhà, mua xe biết trước tiền trả mỗi tháng khi hết lãi ưu đãi, kiểm hợp đồng còn thiếu gì, được nhắc trước các mốc, và so các lựa chọn giữ nguyên / trả bớt / chuyển ngân hàng.

- Không tài khoản, dữ liệu chỉ nằm trong trình duyệt (localStorage, khoá `floaty.v1`).
- Phần tính dùng công thức cố định (`src/domain/calc.ts`), không qua AI. Lãi tính theo số ngày thực tế, năm 365 ngày.
- AI chỉ đọc ảnh hợp đồng (`api/read.ts`, Gemini) và đề xuất giá trị từng ô; người dùng phải xác nhận từng ô thì ô đó mới được dùng để tính.
- Bản mẫu: `#/mau` thêm hai khoản vay mẫu; "Thử với hợp đồng mẫu" dùng kết quả đọc chuẩn bị sẵn, không gọi AI.
- Không phải tư vấn tài chính, không giới thiệu khoản vay, không kết nối ngân hàng.

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # kiểm thử bộ tính, câu chữ cấm, kết quả AI
npm run build
```

Thêm `?hom-nay=2026-12-10` vào địa chỉ để cố định ngày hôm nay khi demo.

## Biến môi trường (Vercel)

| Tên | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `GEMINI_API_KEY` | Không | Bật đọc ảnh bằng AI. Thiếu thì `/api/read` trả 503 và app mời nhập tay hoặc dùng hợp đồng mẫu. |
| `GEMINI_MODEL` | Không | Mặc định `gemini-3.8-flash`. |

## Cấu trúc

- `src/domain/`: kiểu dữ liệu, bộ tính, mốc và file lịch .ics, trạng thái ô, kết quả AI, lưu trữ.
- `src/screens/`: các màn hình. `src/ui/parts.tsx`: linh vật, thanh điều hướng, các phần dùng chung.
- `tools/flow.mjs`: bấm thử cả luồng bằng Playwright (cần `vite preview` đang chạy ở cổng 4173).
