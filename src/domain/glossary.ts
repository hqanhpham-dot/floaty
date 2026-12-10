/** Giải thích thuật ngữ bằng lời thường. Hiện khi người dùng bấm vào chữ có gạch chấm. */
export const GLOSSARY: Record<string, { term: string; text: string }> = {
  'lai-uu-dai': { term: 'Lãi ưu đãi', text: 'Mức lãi thấp, thường cố định, trong vài tháng hoặc vài năm đầu. Hết thời gian này lãi chuyển sang thả nổi.' },
  'tha-noi': { term: 'Lãi thả nổi', text: 'Lãi sau ưu đãi, thay đổi theo lãi cơ sở của ngân hàng ở mỗi kỳ điều chỉnh. Có thể lên hoặc xuống.' },
  'lai-co-so': { term: 'Lãi cơ sở', text: 'Mức lãi ngân hàng tự công bố từng thời kỳ, dùng làm gốc để tính lãi thả nổi. Mỗi ngân hàng gọi một tên và tính một kiểu.' },
  'bien-do': { term: 'Biên độ', text: 'Số điểm % cộng thêm vào lãi cơ sở. Ví dụ lãi cơ sở 9% + biên độ 3,5% = 12,5%. Biên độ thường cố định suốt hợp đồng, nên rất đáng hỏi rõ.' },
  'lai-san': { term: 'Lãi sàn', text: 'Mức lãi thấp nhất ngân hàng áp dụng, kể cả khi lãi cơ sở giảm. Không phải hợp đồng nào cũng có.' },
  'chu-ky': { term: 'Chu kỳ điều chỉnh', text: 'Bao lâu ngân hàng xem lại lãi một lần, ví dụ 3 tháng hoặc 6 tháng.' },
  'goc-deu': { term: 'Gốc đều', text: 'Mỗi tháng trả cùng một phần gốc, cộng lãi tính trên số còn nợ. Tháng đầu trả nhiều nhất rồi giảm dần.' },
  'tra-deu': { term: 'Trả đều', text: 'Mỗi tháng trả một số tiền gần bằng nhau (gồm gốc và lãi), tính lại khi lãi đổi.' },
  'phi-tra-truoc': { term: 'Phí trả nợ trước hạn', text: 'Phí khi bạn trả bớt hoặc trả hết sớm hơn lịch, thường là % trên số tiền trả trước và giảm dần theo năm.' },
  'tat-toan': { term: 'Tất toán', text: 'Trả hết số còn nợ để đóng khoản vay.' },
  'giai-chap': { term: 'Giải chấp', text: 'Ngân hàng trả lại giấy tờ tài sản thế chấp sau khi bạn trả hết nợ. Muốn chuyển sang ngân hàng khác thường phải giải chấp trước.' },
  'du-no': { term: 'Dư nợ', text: 'Số gốc bạn còn nợ ngân hàng.' },
  'ty-le-tra-no': { term: 'Tỷ lệ trả nợ trên thu nhập', text: 'Tiền trả nợ mỗi tháng chia cho thu nhập mỗi tháng. Càng thấp thì càng có khoảng thở khi có chuyện bất ngờ.' },
}
