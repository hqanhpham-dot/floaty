/** Giải thích thuật ngữ bằng lời thường. Hiện khi người dùng bấm vào chữ có gạch chấm. */
export const GLOSSARY: Record<string, { term: string; text: string }> = {
  'lai-uu-dai': { term: 'Promo rate', text: 'A low, usually fixed rate for the first months or years. When it ends, the rate becomes floating.' },
  'tha-noi': { term: 'Floating rate', text: 'The rate after the promo. It follows the bank\'s base rate at each reset and can go up or down.' },
  'lai-co-so': { term: 'Base rate', text: 'A rate the bank publishes from time to time and uses as the base for floating rates. Each bank names and sets it differently.' },
  'bien-do': { term: 'Margin', text: 'The percentage points added to the base rate. For example, a 9% base rate + 3.5% margin = 12.5%. The margin is usually fixed for the whole contract, so it is worth confirming.' },
  'lai-san': { term: 'Floor rate', text: 'The lowest rate the bank will charge, even if the base rate falls. Not every contract has one.' },
  'chu-ky': { term: 'Reset period', text: 'How often the bank reviews your rate, for example every 3 or 6 months.' },
  'goc-deu': { term: 'Equal principal', text: 'You repay the same principal each month plus interest on what you still owe. The first payment is the largest, then payments fall.' },
  'tra-deu': { term: 'Annuity', text: 'You pay roughly the same amount each month (principal plus interest), recalculated when the rate changes.' },
  'phi-tra-truoc': { term: 'Prepayment fee', text: 'The fee for paying part or all of the loan ahead of schedule, usually a % of the amount prepaid that falls each year.' },
  'tat-toan': { term: 'Payoff', text: 'Paying everything you still owe to close the loan.' },
  'giai-chap': { term: 'Collateral release', text: 'The bank returns your property papers after you pay off the loan. To move to another bank you usually need this first.' },
  'du-no': { term: 'Balance', text: 'The principal you still owe the bank.' },
  'ty-le-tra-no': { term: 'Debt-to-income ratio', text: 'Monthly loan payments divided by monthly income. The lower it is, the more room you have when something unexpected happens.' },
}

/** Bản tiếng Việt cho các thuật ngữ xuất hiện ở màn song ngữ. */
export const GLOSSARY_VI: Record<string, { term: string; text: string }> = {
  'lai-uu-dai': { term: 'Lãi ưu đãi', text: 'Mức lãi thấp, thường cố định, trong vài tháng hoặc vài năm đầu. Hết thời gian này, khoản vay chuyển sang lãi thả nổi.' },
  'lai-co-so': { term: 'Lãi cơ sở', text: 'Mức lãi ngân hàng công bố theo từng thời kỳ và dùng làm gốc để tính lãi thả nổi. Mỗi ngân hàng đặt tên và cách tính khác nhau.' },
  'bien-do': { term: 'Biên độ', text: 'Số điểm % cộng thêm vào lãi cơ sở. Ví dụ lãi cơ sở 9% + biên độ 3,5% = 12,5%. Biên độ thường giữ nguyên suốt hợp đồng, nhưng bạn cần xem lại trong hợp đồng của mình.' },
  'goc-deu': { term: 'Gốc đều', text: 'Mỗi tháng trả một phần gốc bằng nhau, cộng lãi tính trên số còn nợ. Kỳ đầu trả nhiều nhất, sau đó giảm dần nếu lãi không đổi.' },
  'tra-deu': { term: 'Trả góp đều', text: 'Mỗi tháng trả một khoản gần bằng nhau, gồm cả gốc và lãi. Khi lãi thay đổi, khoản này được tính lại.' },
}
