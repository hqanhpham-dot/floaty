import { Top } from '../ui/parts'

/** Floaty là gì, không là gì, dữ liệu đi đâu, con số tính thế nào. Trang công khai, không cần dữ liệu. */
export function About() {
  return (
    <>
      <Top where="Về Floaty" />
      <h1>Floaty làm gì và không làm gì</h1>
      <p className="lead">
        Floaty giúp bạn hiểu khoản vay mua nhà hoặc mua xe của mình: tháng tới trả bao nhiêu, hết ưu đãi thì tăng bao nhiêu, trả bớt hay chuyển ngân hàng có đáng không.
      </p>

      <section className="sec">
        <h2>Floaty không phải ngân hàng</h2>
        <ul className="tips">
          <li>Floaty không cho vay, không duyệt hồ sơ, không giới thiệu ngân hàng và không nhận tiền từ ngân hàng nào.</li>
          <li>Floaty không kết nối với tài khoản ngân hàng của bạn. Mọi con số do bạn nhập, hoặc AI đọc từ ảnh rồi bạn kiểm lại.</li>
          <li>Kết quả là số ước tính để bạn hiểu và chuẩn bị, không phải sao kê chính thức và không phải lời khuyên tài chính cho riêng bạn. Trước khi quyết định trả bớt hay chuyển khoản vay, bạn hỏi lại ngân hàng con số chính xác.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Dữ liệu của bạn nằm ở đâu</h2>
        <ul className="tips">
          <li>Mọi thứ bạn nhập nằm trong bộ nhớ trình duyệt trên máy này. Floaty không có tài khoản, không đồng bộ giữa các máy, và không có máy chủ lưu khoản vay của bạn.</li>
          <li>Xoá dữ liệu trình duyệt hay dùng chế độ ẩn danh thì dữ liệu mất. Muốn giữ lại hoặc chuyển máy, bạn xuất file sao lưu ở mục Dữ liệu.</li>
          <li>Floaty không hỏi tên, số điện thoại, số tài khoản hay số hợp đồng. Bạn cũng không cần nhập những thông tin đó.</li>
          <li>Floaty đếm vài số đo sử dụng (ví dụ đã thêm mấy khoản vay) ngay trên máy này để tự cải thiện. Các số này không gửi đi đâu, bạn xem và xoá được ở mục Dữ liệu.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Khi bạn dùng AI đọc hợp đồng</h2>
        <ul className="tips">
          <li>Chỉ khi bạn chọn ảnh và bấm đọc, ảnh đó mới được gửi qua máy chủ của Floaty tới Gemini API của Google, đặt ở nước ngoài.</li>
          <li>Floaty không lưu ảnh và không ghi nội dung ảnh vào nhật ký. Google xử lý ảnh theo điều khoản của Gemini API.</li>
          <li>Trước khi chụp, bạn có thể che số CCCD, số tài khoản và chữ ký. Floaty chỉ cần các con số về khoản vay.</li>
          <li>Ô nào do AI đọc đều có nhãn riêng và chưa được dùng để tính cho tới khi bạn kiểm. Không dùng AI thì bạn vẫn nhập tay được mọi thứ.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Con số được tính thế nào</h2>
        <ul className="tips">
          <li>Lãi mỗi kỳ = dư nợ đầu kỳ × lãi năm × số ngày thực tế của kỳ ÷ 365. Tháng 31 ngày lãi nhiều hơn tháng 28 ngày.</li>
          <li>Kỳ trả thứ k rơi vào ngày giải ngân cộng k tháng. Ngày đó không có trong tháng (ví dụ 31/2) thì lấy ngày cuối tháng.</li>
          <li>Trả gốc đều: gốc mỗi kỳ bằng nhau, lãi giảm dần. Trả đều mỗi kỳ: tiền trả tính theo công thức niên kim với lãi tháng = lãi năm ÷ 12, tính lại khi lãi đổi. Vì lãi thật tính theo ngày, phần gốc mỗi kỳ hơi lên xuống và kỳ cuối có thể chênh vài trăm nghìn đến khoảng một triệu.</li>
          <li>Sau ưu đãi, Floaty dùng mức lãi bạn đã ghi. Chưa ghi thì dùng lãi cơ sở + biên độ trong hợp đồng, không thấp hơn lãi sàn nếu có. Lãi cơ sở thay đổi theo ngân hàng, nên số sau ưu đãi luôn là giả định.</li>
          <li>Ngân hàng có thể làm tròn khác, tính ngày khác hoặc đổi cách tính khi lãi đổi. Vì vậy số của Floaty có thể lệch vài nghìn đến vài trăm nghìn đồng mỗi kỳ so với lịch của ngân hàng.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Nhắc lịch</h2>
        <p className="hint">
          Floaty không tự gửi thông báo. Muốn được nhắc, bạn mở “Mốc và nhắc” trong một khoản vay và thêm các mốc vào lịch trên điện thoại.
        </p>
      </section>

      <p className="note">Floaty là sản phẩm cá nhân để giới thiệu cách làm sản phẩm. Số liệu mẫu dựng từ các câu chuyện người vay đã kể trên báo và bảng lãi ngân hàng công bố, có ghi nguồn.</p>
    </>
  )
}
