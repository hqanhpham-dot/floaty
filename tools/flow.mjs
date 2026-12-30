// Kiểm thử luồng chính bằng trình duyệt thật. Chạy: npx vite preview --port 4173, rồi npm run smoke.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const errs = []
const out = process.env.SHOTS ?? '/tmp/shots'
import { mkdirSync } from 'node:fs'
mkdirSync(out, { recursive: true })
const base = 'http://localhost:4173/?hom-nay=2026-12-10'
const ok = (c, m) => { if (!c) { errs.push('FAIL ' + m); console.log('FAIL', m) } else console.log('ok', m) }
async function page(w, h, expectFailedRequests = false, lang = 'en') {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  // Mặc định của app là tiếng Việt; phần lớn kịch bản dưới đây đọc chữ tiếng Anh nên đặt sẵn.
  if (lang) await p.addInitScript((l) => localStorage.getItem('floaty.lang') ?? localStorage.setItem('floaty.lang', l), lang)
  p.on('pageerror', (e) => errs.push(String(e)))
  // Màn thử lỗi AI cố ý trả 4xx/5xx: trình duyệt ghi "Failed to load resource", không phải lỗi của app.
  p.on('console', (m) => m.type() === 'error' && !(expectFailedRequests && m.text().startsWith('Failed to load resource')) && errs.push(m.text()))
  return p
}
const seen = (p, sel) => p.locator(sel).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
const store = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('floaty.v1') ?? 'null'))
const go = async (p, h) => { await p.goto(base + h); await p.waitForTimeout(120) }

// 1. Người mới: tổng quan trống
let p = await page(390, 860, false, null)
await go(p, '#/')
ok(await seen(p, 'text=Tính cho khoản vay của tôi'), 'trang đầu: mặc định tiếng Việt, có một nút chính')
ok(await seen(p, 'text=Ví dụ, không phải số của bạn'), 'trang đầu: có ví dụ kết quả, ghi rõ là ví dụ')
ok((await p.locator('[lang=vi] .ex-row >> text=12,9 triệu').count()) > 0 && (await p.locator('.ex-row >> text=19,4 triệu').count()) > 0, 'trang đầu: ví dụ 12,9 triệu thành 19,4 triệu')
ok(await p.locator('a.btn:has-text("Tính cho khoản vay của tôi")').evaluate((e) => e.getBoundingClientRect().bottom < innerHeight - 70), 'trang đầu: nút chính thấy ngay, không cần cuộn')
await p.screenshot({ path: `${out}/01-empty.png`, fullPage: true })
await p.click('button:has-text("English")')
ok(await seen(p, 'text=Work it out for my loan'), 'trang đầu: chuyển sang tiếng Anh')
await go(p, '#/')
ok(await seen(p, 'text=Work it out for my loan'), 'trang đầu: nhớ lựa chọn ngôn ngữ')
await p.click('button:has-text("Tiếng Việt")')
ok(await seen(p, 'text=Lãi sau ưu đãi lấy từ đâu'), 'trang đầu: giải thích lãi sau ưu đãi')
await p.click('text=Điều khoản và liên hệ')
ok(await seen(p, 'text=Terms and contact') && (await p.locator('a[href="https://github.com/hqanhpham-dot/floaty/issues"]').count()) > 0, 'điều khoản: có liên hệ qua GitHub')
await go(p, '#/')

// 2. Nhập nhanh, bấm tạo khi thiếu ô thì báo lỗi
await p.click('text=Tính cho khoản vay của tôi')
await p.click('button.btn:has-text("Xem tiền trả sau ưu đãi")')
ok(await seen(p, 'text=Còn 4 ô ở trên cần sửa'), 'nhập nhanh báo ô thiếu')
ok(await seen(p, 'text=Đây không phải số bạn còn nợ hôm nay'), 'nhập nhanh: giải thích số tiền vay ban đầu')
await p.fill('#q-amt', '1,2 tỷ')
ok(await seen(p, 'text=1.200.000.000 đồng'), 'nhập nhanh: đọc lại số tiền kiểu Việt Nam')
await p.click('button:has-text("20 năm")')
await p.fill('input[aria-label="Lãi ưu đãi, % một năm"]', '8,5')
await p.fill('input[aria-label="Số tháng ưu đãi"]', '24')
await p.fill('#q-date', '2025-06-15')
await p.click('button:has-text("English")')
ok((await p.inputValue('#q-amt')) === '1,2 tỷ' && (await seen(p, 'text=Original loan amount')), 'nhập nhanh: đổi ngôn ngữ không mất số đã nhập')
await p.click('button:has-text("Tiếng Việt")')
await p.click('.seg button:has-text("Gốc đều")')
await p.screenshot({ path: `${out}/02-quick.png`, fullPage: true })
await p.click('button.btn:has-text("Xem tiền trả sau ưu đãi")')
await p.waitForURL(/#\/vay\/.+\/kich-ban$/)
ok(await seen(p, 'text=Còn thiếu một số: lãi sau ưu đãi'), 'sau 6 số: sang thẳng bước tiền trả sau ưu đãi, nói rõ còn thiếu gì')
ok((await p.inputValue('input[aria-label="Mức lãi thử 1"]')) === '', 'sau 6 số: không tự đặt mức lãi')
await p.screenshot({ path: `${out}/02b-after-empty.png`, fullPage: true })
await p.fill('input[aria-label="Mức lãi thử 1"]', '12,5')
ok(await seen(p, '.sc .pay >> text=triệu') && (await seen(p, 'text=Nhiều hơn kỳ đầu tiên')), 'thử lãi: có tiền trả sau ưu đãi, so với kỳ đầu')
await p.screenshot({ path: `${out}/02c-after.png`, fullPage: true })
await p.click('button:has-text("English")')
ok(await seen(p, 'text=more than the first payment') && (await p.inputValue('input[aria-label="Test rate 1"]')) === '12,5', 'thử lãi: có bản tiếng Anh, giữ mức đang thử')
await p.click('a.btn:has-text("Go to the loan page")')
await p.waitForURL(/#\/vay\/[^/]+$/)
let d = await store(p)
ok(d.loans.length === 1 && d.loans[0].sources.principal === 'self' && d.loans[0].fields.method === 'confirmed', 'tạo khoản vay nhanh, nguồn tự nhập')
await p.screenshot({ path: `${out}/03-loan.png`, fullPage: true })

// 2b. Nhắc sao lưu: có khoản vay thật mà chưa sao lưu thì tổng quan hiện thẻ, bấm là tải file
await go(p, '#/')
ok(await seen(p, 'text=Back up your data'), 'sao lưu: tổng quan nhắc sau khoản vay đầu tiên')
{
  const [bk] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('button:has-text("Save backup file")')])
  ok(/^floaty-backup-\d{4}-\d{2}-\d{2}\.json$/.test(bk.suggestedFilename()), 'sao lưu: bấm thẻ là tải file luôn')
  await p.waitForTimeout(150)
  ok((await p.locator('text=Back up your data').count()) === 0 && !!(await p.evaluate(() => localStorage.getItem('floaty.backupAt'))), 'sao lưu: thẻ ẩn và nhớ lần sao lưu')
  await p.evaluate(() => localStorage.setItem('floaty.backupAt', new Date(Date.now() - 31 * 86400000).toISOString()))
  await go(p, '#/')
  ok(await seen(p, 'text=Your last backup was on'), 'sao lưu: quá 30 ngày thì nhắc lại')
  await p.click('button:has-text("Not now")')
  await p.waitForTimeout(100)
  ok((await p.locator('text=Back up your data').count()) === 0, 'sao lưu: "Not now" ẩn thẻ')
  await go(p, `#/vay/${d.loans[0].id}`)
}

// 3. Sức khoẻ khi chưa có thu nhập: chưa đủ dữ liệu, không đoán
await p.click('text=Loan health check')
await p.waitForURL(/suc-khoe/)
await seen(p, 'h1:has-text("Loan health")')
ok((await p.locator('.lv-unknown').count()) >= 2, 'sức khoẻ: tiêu chí thiếu dữ liệu ghi "Chưa đủ số"')
await p.screenshot({ path: `${out}/04-health.png`, fullPage: true })

// 4. Thu chi: nhập, thử biến động
await go(p, '#/thu-chi')
ok(await seen(p, 'text=Not enough data'), 'thu chi trống: chưa đủ số')
await p.fill('#cf-monthlyIncome', '40m')
await p.fill('#cf-livingCosts', '15m')
await p.fill('#cf-emergencyFund', '60m')
await p.waitForTimeout(100)
ok(await seen(p, 'text=Total income'), 'thu chi có kết quả')
await p.click('button:has-text("−20%")')
await p.click('button:has-text("+2 pts")')
ok(await seen(p, 'text=If something unexpected happens'), 'thử biến động')
await p.screenshot({ path: `${out}/05-cashflow.png`, fullPage: true })

// 5. Tổng quan có dữ liệu
await go(p, '#/')
ok(await seen(p, 'text=Scheduled balance'), 'tổng quan: dư nợ ghi là ước tính')
ok(await seen(p, 'text=Due in the next 30 days'), 'tổng quan: tiền trả 30 ngày tới, không cộng kỳ khác ngày')
ok(await seen(p, 'h2:has-text("To do")') && await seen(p, 'h2:has-text("Next 6 months")'), 'tổng quan: việc cần làm + dự báo')
await p.screenshot({ path: `${out}/06-dash-own.png`, fullPage: true })

// 6. Dữ liệu mẫu, so gói vay
await go(p, '#/mau')
await p.waitForURL(/#\/$/)
await p.waitForTimeout(150)
await p.screenshot({ path: `${out}/07-dash-sample.png`, fullPage: true })
d = await store(p)
ok(d.loans.length === 3 && d.offers.length === 2 && !d.profile.isSample, 'mẫu không ghi đè thu chi của người dùng')
ok((await p.locator('section[aria-labelledby="next-h"] .li').count()) >= 2, 'tổng quan: kỳ trả tới của từng khoản, có ngày')
// Sprint 1: so lựa chọn bắt đầu đúng kỳ, báo lỗi lãi trống, ghi rõ khoản chưa tính
await go(p, '#/vay/mau-xe/so-sanh')
ok(await seen(p, 'text=Total you will pay from payment 17 (8 Feb 2027)'), 'so lựa chọn: đã tới 15 kỳ thì giả định hành động sau kỳ trả tới (16), so từ kỳ 17')
await p.fill('#cmp-rate', '')
ok(await seen(p, '#cmp-rate-err'), 'so lựa chọn: lãi trống thì báo lỗi, không tính với 0%')
ok((await p.locator('.cmp').count()) === 0, 'so lựa chọn: lãi trống thì không hiện kết quả')
await p.fill('#cmp-rate', '-5')
ok(await seen(p, 'text=Enter a rate from 0 to 40% a year'), 'so lựa chọn: lãi âm bị từ chối')
await p.screenshot({ path: `${out}/07b-compare-err.png`, fullPage: true })
await p.fill('#cmp-rate', '18')
ok(await seen(p, 'text=Missing: Prepayment fees'), 'so lựa chọn mẫu: thiếu phí thì báo, không tự điền 0')
await p.screenshot({ path: `${out}/07c-compare.png`, fullPage: true })
await go(p, '#/vay/mau-xe/lich-tra')
ok(await seen(p, 'text=scheduled balance, assuming every earlier payment was made in full'), 'lịch trả: ghi rõ giả định trả đúng hạn')
await p.screenshot({ path: `${out}/07d-schedule.png`, fullPage: true })
// Sprint 3: ghi lần trả
await go(p, '#/vay/mau-nha/da-tra')
ok(await seen(p, 'text=logged any payments'), 'lần trả: chưa ghi thì không coi là quá hạn')
ok((await p.locator('.lv:has-text("Past due")').count()) === 0, 'lần trả: không tự đánh dấu quá hạn')
await p.click('button:has-text("Save payment")')
ok(await seen(p, '#pay-err-amount'), 'lần trả: thiếu số tiền thì báo lỗi gắn với ô')
await p.click('button:has-text("Use the estimate")')
await p.click('button:has-text("Save payment")')
await p.waitForTimeout(150)
d = await store(p)
ok(d.loans.find((l) => l.id === 'mau-nha').payments.length === 1, 'lần trả: đã lưu bản ghi')
ok(d.loans.find((l) => l.id === 'mau-nha').history.some((h) => h.field === 'payments'), 'lần trả: có trong lịch sử sửa')
ok(await seen(p, '.li >> text=Paid'), 'lần trả: kỳ hiện "Đã trả"')
await p.screenshot({ path: `${out}/30-payments.png`, fullPage: true })
// Sprint 3: trả thêm gốc
await go(p, '#/vay/mau-xe/tra-them')
await p.fill('#wi-m', '5m')
ok(await seen(p, 'text=in interest'), 'trả thêm: có kết quả bớt lãi')
ok(await seen(p, 'text=Prepayment fee'), 'trả thêm: có dòng phí')
await p.fill('#wi-m', '-3')
ok(await seen(p, 'text=Can’t work this out yet'), 'trả thêm: số âm bị từ chối')
await p.fill('#wi-m', '5m')
await p.screenshot({ path: `${out}/31-whatif.png`, fullPage: true })
// Sprint 3: nhìn lại, báo cáo
await go(p, '#/vay/mau-xe/bao-cao')
ok(await seen(p, 'text=How much you have paid down'), 'nhìn lại: có điểm chính')
ok(await seen(p, 'text=Floaty estimate'), 'nhìn lại: ghi rõ nguồn số')
ok((await p.locator('.report >> text=Mr N.T.K.').count()) === 0, 'báo cáo: mặc định không in tên khoản vay')
await p.emulateMedia({ media: 'print' })
ok(!(await p.locator('.tabs').isVisible()), 'báo cáo: khi in ẩn thanh điều hướng')
await p.screenshot({ path: `${out}/32-report-print.png`, fullPage: true })
await p.emulateMedia({ media: 'screen' })
await go(p, '#/goi-vay/so')
ok(await seen(p, 'text=Where each offer saves and where it costs'), 'so gói vay mẫu')
ok(!(await p.locator('text=best option').count()), 'không xếp hạng tốt nhất')
await p.screenshot({ path: `${out}/08-offers.png`, fullPage: true })
// thiếu dữ liệu
await go(p, '#/goi-vay')
await p.click('button:has-text("Add an offer")')
await p.waitForURL(/goi-vay\/\w+/)
await p.fill('#bank', 'Test bank')
await p.fill('input[aria-label="Loan amount"]', '1b')
await p.screenshot({ path: `${out}/09-offer-edit.png`, fullPage: true })
await p.click('text=See comparison')
ok(await seen(p, 'text=A few numbers are missing'), 'gói thiếu ô: còn thiếu số để so')

// 7. AI đọc hợp đồng mẫu, xác nhận, nguồn = hợp đồng
await go(p, '#/them')
ok(await seen(p, 'text=I\'m getting ready to borrow'), 'thêm khoản vay: hỏi đang chuẩn bị hay đã có')
await p.click('text=I already have a loan')
await p.click('text=Car')
await p.click('text=See AI read a sample contract')
ok(await seen(p, 'text=Gemini API'), 'thông tin xử lý AI ghi rõ Gemini API')
ok(await seen(p, 'text=Sample contracts only'), 'AI: bản public chỉ đọc hợp đồng mẫu')
ok((await p.locator('input[type=file]').count()) === 0, 'AI: không có chỗ chọn ảnh hợp đồng thật')
await p.click('text=Use the prepared reading')
await p.waitForURL(/nhap\/0/, { timeout: 5000 })
await p.waitForSelector('.steps')
ok(await seen(p, 'text=The AI didn\'t find'), 'AI: liệt kê ô AI chưa tìm thấy')
for (let s = 0; s < 6; s++) {
  await p.waitForURL(new RegExp('nhap/' + s + '$'))
  await p.waitForSelector('.steps')
  await p.waitForTimeout(120)
  while ((await p.locator('button:has-text("Correct")').count()) > 0) await p.locator('button:has-text("Correct")').first().click()
  if (s === 2) await p.locator('.fld').nth(3).locator('text=Not in contract').click()
  if (s === 3) await p.locator('.fld').nth(1).locator('input').fill('0')
  await p.click(s < 5 ? 'a.btn:has-text("Next")' : 'a.btn:has-text("Done")')
}
d = await store(p)
const car = d.loans.at(-1)
ok(car.sources.margin === 'contract' && car.history.length > 0, 'AI: nguồn hợp đồng, có lịch sử sửa')
ok(d.events.some((e) => e.name === 'ai_fields_proposed'), 'đo: ai_fields_proposed')
ok(!Number.isNaN(Date.parse(car.ai.margin?.confirmedAt ?? '')) && !Number.isNaN(Date.parse(car.ai.principal?.confirmedAt ?? '')), 'AI: lưu lúc người dùng xác nhận từng ô')
await p.click('text=Contract check')
ok(await seen(p, 'text=Key terms'), 'kiểm hợp đồng chia nhóm')
ok((await p.locator('.ai-at:has-text("You confirmed it on")').count()) >= 3, 'kiểm hợp đồng: hiện lúc xác nhận ô AI đọc')
await p.locator('details.clause').first().click()
await p.screenshot({ path: `${out}/10-contract.png`, fullPage: true })

// 8. Ghi lãi mới
await go(p, `#/vay/${car.id}/lai-moi`)
await p.fill('input[placeholder="e.g. 13.2"]', '12.9')
await p.fill('input[placeholder="e.g. 18.7m"]', '15m')
await p.click('button:has-text("Save")')
await p.waitForTimeout(100)
ok(await seen(p, 'text=Rate history'), 'lịch sử lãi')
await p.screenshot({ path: `${out}/11-rate.png`, fullPage: true })

// 9. Xoá và hoàn tác
await go(p, `#/vay/${car.id}`)
await p.click('text=Delete this loan from this device')
await p.click('.warn-box button:has-text("Delete")')
await p.waitForTimeout(100)
ok(await seen(p, '.undo'), 'có nút hoàn tác')
await p.click('.undo button')
await p.waitForTimeout(100)
d = await store(p)
ok(d.loans.some((l) => l.id === car.id), 'hoàn tác khôi phục khoản vay')

// 9b. AI đọc hợp đồng mẫu: gửi đúng ảnh mẫu, mọi lỗi đều có câu dễ hiểu, không lưu gì
{
  const ap = await page(390, 844, true)
  const cases = [
    [503, 'switched on right now'],
    [429, 'several times in the last 10 minutes'],
    [504, 'took too long'],
    [500, 'The AI hit an error'],
    ['abort', 'couldn\'t be sent'],
  ]
  for (const [st, msg] of cases) {
    let sent = null
    await ap.unroute('**/api/read').catch(() => {})
    await ap.route('**/api/read', (r) => {
      sent = r.request().postDataJSON()
      return st === 'abort' ? r.abort() : r.fulfill({ status: st, contentType: 'application/json', body: '{}' })
    })
    await go(ap, '#/them/anh/nha')
    await ap.click('text=Read the sample contract with AI')
    ok(await seen(ap, `text=${msg}`), `AI lỗi ${st}: báo rõ`)
    ok(sent && sent.mime === 'image/png' && sent.image.length > 1000, `AI lỗi ${st}: đã gửi ảnh mẫu`)
    ok((await store(ap)).loans.length === 0, `AI lỗi ${st}: không tạo khoản vay`)
  }
  await ap.unroute('**/api/read').catch(() => {})
  await ap.route('**/api/read', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fields: { termMonths: { value: 240, quote: 'Term: 240 months' } } }) }),
  )
  await go(ap, '#/them/anh/nha')
  await ap.click('text=Read the sample contract with AI')
  await ap.waitForURL(/nhap\/0/, { timeout: 5000 })
  ok((await store(ap)).loans.length === 1, 'AI đọc mẫu thành công: tạo khoản vay chờ kiểm')
  await ap.close()
}

// 9b2. Link chia sẻ #/mau: nội dung mẫu bằng tiếng Anh nên menu cũng tiếng Anh, trừ khi người xem đã tự chọn tiếng Việt
{
  const np = await page(390, 844, false, null)
  await go(np, '#/mau')
  ok(await seen(np, 'nav a:has-text("Overview")'), 'link mẫu: người mới thấy menu tiếng Anh')
  await np.close()
  const vp = await page(390, 844, false, 'vi')
  await go(vp, '#/mau')
  ok(await seen(vp, 'nav a:has-text("Tổng quan")'), 'link mẫu: giữ tiếng Việt nếu người xem đã chọn')
  await vp.close()
}

// 9c. Kiểm tra hằng tháng và đi thử với dữ liệu mẫu
{
  const cp = await page(390, 844)
  await go(cp, '#/mau')
  ok(await seen(cp, 'text=You are viewing sample data'), 'mẫu: có hướng dẫn đi thử')
  ok((await cp.locator('.sample-tag').count()) >= 2, 'mẫu: khoản vay có nhãn Mẫu')
  await go(cp, '#/vay/mau-nha/thang-nay')
  ok(await seen(cp, 'text=This month\'s check-in'), 'kiểm tra tháng: mở được')
  ok(await seen(cp, 'text=Scheduled balance about'), 'kiểm tra tháng: ghi rõ dư nợ là theo lịch')
  await go(cp, '#/vay/mau-nha/da-tra')
  await cp.fill('#bb-amt', '1.8b')
  await cp.click('text=Save balance')
  ok(await seen(cp, 'text=higher than the scheduled balance'), 'dư nợ ngân hàng báo: lưu được và báo lệch so với lịch')
  await go(cp, '#/vay/mau-nha')
  ok(await seen(cp, '.status-strip >> text=Your bank reported a balance'), 'màn khoản vay: hiện dư nợ ngân hàng báo')
  await go(cp, '#/vay/mau-nha/thang-nay')
  await cp.click('button:has-text("Done for this month")')
  await cp.waitForTimeout(150)
  ok((await store(cp)).loans.find((l) => l.id === 'mau-nha').lastCheckIn === '2026-12-10', 'kiểm tra tháng: lưu ngày kiểm tra')
  await go(cp, '#/')
  const nBefore = (await store(cp)).loans.length
  await cp.click('button:has-text("Reset the sample")')
  await cp.waitForTimeout(150)
  const afterReset = await store(cp)
  ok(afterReset.loans.length === nBefore && !afterReset.loans.find((l) => l.id === 'mau-nha').lastCheckIn, 'mẫu: đặt lại về như ban đầu, không nhân đôi')
  await go(cp, '#/ve-floaty')
  ok(await seen(cp, 'text=Floaty is not a bank'), 'về Floaty: nói rõ không phải ngân hàng')
  ok(await seen(cp, 'text=How the numbers are calculated'), 'về Floaty: giải thích cách tính')
  await go(cp, '#/')
  await cp.click('button:has-text("Clear sample and start")')
  await cp.waitForTimeout(150)
  ok((await store(cp)).loans.length === 0 && cp.url().includes('#/them'), 'mẫu: xoá một chạm rồi sang thêm khoản vay')
  await cp.close()
}

// 10. Dữ liệu: sao lưu, xoá hết, hoàn tác
await go(p, '#/cai-dat')
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('button:has-text("Export backup file")')])
const file = await dl.path()
ok(!!file, 'xuất file sao lưu')
await p.click('text=Delete all data on this device')
await p.click('button:has-text("Delete all")')
await p.waitForTimeout(100)
ok((await store(p)).loans.length === 0, 'xoá hết')
await p.setInputFiles('input[type=file]', file)
await p.waitForTimeout(200)
ok((await store(p)).loans.length === 4, 'nhập lại file sao lưu')
await p.setInputFiles('input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') })
await p.waitForTimeout(100)
ok(await seen(p, 'text=can’t read this file'), 'file sai: báo lỗi, không đổi dữ liệu')
{
  const d = await store(p)
  const badFile = JSON.parse(JSON.stringify(d))
  badFile.loans[0].principal = -5
  badFile.loans[1].baseRate = 400
  await p.setInputFiles('input[type=file]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(badFile)) })
  await p.waitForTimeout(150)
  ok(await seen(p, 'text=numbers Floaty can’t use'), 'file có số âm, lãi 400%: không nhập')
  ok(JSON.stringify((await store(p)).loans) === JSON.stringify(d.loans), 'file có số sai: dữ liệu giữ nguyên')
  ok(await seen(p, 'button:has-text("Restore")'), 'sau khi nhập file: có nút lấy lại dữ liệu cũ')
}
await p.screenshot({ path: `${out}/12-settings.png`, fullPage: true })
await p.close()

// 11. Màn hình rộng
p = await page(1280, 900)
await go(p, '#/mau')
await p.waitForTimeout(200)
await p.screenshot({ path: `${out}/20-desktop-dash.png`, fullPage: false })
await go(p, '#/goi-vay/so')
await p.screenshot({ path: `${out}/21-desktop-offers.png`, fullPage: false })
const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
ok(!overflow, 'không tràn ngang trên màn hình rộng')
await go(p, '#/')
const side = await p.evaluate(() => { const r = document.querySelector('.tabs').getBoundingClientRect(); return r.left === 0 && r.height > 600 && r.width < 300 })
ok(side, 'màn rộng: điều hướng là thanh bên')
const overlap = await p.evaluate(() => document.querySelector('.page').getBoundingClientRect().left >= document.querySelector('.tabs').getBoundingClientRect().right)
ok(overlap, 'màn rộng: nội dung không bị thanh bên che')
await go(p, '#/vay/mau-nha')
await p.screenshot({ path: `${out}/22-desktop-loan.png`, fullPage: false })
// Bàn phím: mở giải thích thuật ngữ, Esc để đóng, focus quay về chữ vừa bấm
await go(p, '#/them/nhanh/nha')
await p.locator('button.term').first().focus()
await p.keyboard.press('Enter')
ok(await seen(p, '[role=dialog]'), 'bàn phím: Enter mở hộp giải thích')
ok(await p.evaluate(() => document.activeElement?.textContent === 'Got it'), 'bàn phím: focus vào trong hộp thoại')
await p.keyboard.press('Escape')
ok((await p.locator('[role=dialog]').count()) === 0, 'bàn phím: Esc đóng hộp thoại')
ok(await p.evaluate(() => document.activeElement?.classList.contains('term')), 'bàn phím: focus quay lại chữ đã bấm')
// Nháp không mất khi chuyển tab
await p.fill('#q-amt', '2b')
await go(p, '#/thu-chi')
await go(p, '#/them/nhanh/nha')
ok((await p.inputValue('#q-amt')) === '2b', 'chuyển tab rồi quay lại: chữ đang nhập vẫn còn')
p = await page(768, 1024)
for (const h of ['#/mau', '#/vay/mau-nha', '#/vay/mau-xe/so-sanh']) {
  await go(p, h)
  await p.waitForTimeout(150)
  const o = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  ok(!o, `không tràn ngang trên 768px: ${h}`)
}
await p.screenshot({ path: `${out}/23-tablet-compare.png`, fullPage: false })
p = await page(360, 740)
for (const h of ['#/mau', '#/goi-vay/so', '#/thu-chi', '#/cai-dat', '#/vay/mau-nha', '#/vay/mau-nha/suc-khoe', '#/vay/mau-xe/lich-tra', '#/them', '#/vay/mau-nha/da-tra', '#/vay/mau-xe/tra-them', '#/vay/mau-xe/bao-cao']) {
  await go(p, h)
  await p.waitForTimeout(150)
  const o = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  ok(!o, `không tràn ngang trên 360px: ${h}`)
}
// Quét mọi màn của hai khoản mẫu: không lỗi, không tràn ngang, không có câu chữ cấm
import { readFileSync } from 'node:fs'
const banned = [...readFileSync(new URL('../src/domain/format.ts', import.meta.url), 'utf8').split('BANNED_PHRASES = [')[1].split(']')[0].matchAll(/'((?:[^'\\]|\\.)+)'/g)].map((m) => m[1].replace(/\\'/g, "'"))
const subs = ['', 'thang-nay', 'kiem', 'suc-khoe', 'lich-tra', 'moc', 'lai-moi', 'lich-su', 'da-tra', 'kich-ban', 'tra-them', 'so-sanh', 'bao-cao']
for (const w of [360, 1280]) {
  p = await page(w, 900)
  await go(p, '#/mau')
  for (const id of ['mau-nha', 'mau-xe']) {
    for (const sub of subs) {
      const h = `#/vay/${id}${sub ? '/' + sub : ''}`
      await go(p, h)
      const txt = (await p.locator('main').innerText()).toLowerCase()
      const hit = banned.filter((b) => txt.includes(b))
      if (hit.length) ok(false, `câu chữ cấm ở ${h}: ${hit.join(', ')}`)
      if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) ok(false, `tràn ngang ${w}px: ${h}`)
      if (txt.includes('nan') && /\bnan\b/.test(txt)) ok(false, `hiện NaN ở ${h}`)
      if (/undefined/.test(txt)) ok(false, `hiện undefined ở ${h}`)
    }
  }
  ok(true, `quét ${subs.length * 2} màn ở ${w}px`)
}
console.log('errors', errs)
await b.close()
process.exit(errs.length ? 1 : 0)
