// Kiểm thử luồng chính bằng trình duyệt thật. Chạy: npx vite preview --port 4173, rồi npm run smoke.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const errs = []
const out = process.env.SHOTS ?? '/tmp/shots'
import { mkdirSync } from 'node:fs'
mkdirSync(out, { recursive: true })
const base = 'http://localhost:4173/?hom-nay=2026-12-10'
const ok = (c, m) => { if (!c) { errs.push('FAIL ' + m); console.log('FAIL', m) } else console.log('ok', m) }
async function page(w, h, expectFailedRequests = false) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  p.on('pageerror', (e) => errs.push(String(e)))
  // Màn thử lỗi AI cố ý trả 4xx/5xx: trình duyệt ghi "Failed to load resource", không phải lỗi của app.
  p.on('console', (m) => m.type() === 'error' && !(expectFailedRequests && m.text().startsWith('Failed to load resource')) && errs.push(m.text()))
  return p
}
const seen = (p, sel) => p.locator(sel).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
const store = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('floaty.v1') ?? 'null'))
const go = async (p, h) => { await p.goto(base + h); await p.waitForTimeout(120) }

// 1. Người mới: tổng quan trống
let p = await page(390, 860)
await go(p, '#/')
ok(await seen(p, 'text=Nhập nhanh 6 con số'), 'tổng quan trống có lối vào nhập nhanh')
await p.screenshot({ path: `${out}/01-empty.png`, fullPage: true })

// 2. Nhập nhanh, bấm tạo khi thiếu ô thì báo lỗi
await p.click('text=Nhập nhanh 6 con số')
await p.click('text=Tạo khoản vay')
ok(await seen(p, 'text=Còn 4 ô cần sửa ở trên'), 'nhập nhanh báo ô thiếu')
await p.fill('#q-amt', '1,2 tỷ')
await p.click('button:has-text("20 năm")')
await p.fill('input[aria-label="Lãi ưu đãi, % mỗi năm"]', '8,5')
await p.fill('input[aria-label="Số tháng ưu đãi"]', '24')
await p.fill('#q-date', '2025-06-15')
await p.click('button:has-text("Gốc đều")')
await p.screenshot({ path: `${out}/02-quick.png`, fullPage: true })
await p.click('text=Tạo khoản vay')
await p.waitForURL(/#\/vay\//)
let d = await store(p)
ok(d.loans.length === 1 && d.loans[0].sources.principal === 'self' && d.loans[0].fields.method === 'confirmed', 'tạo khoản vay nhanh, nguồn tự nhập')
await p.screenshot({ path: `${out}/03-loan.png`, fullPage: true })

// 3. Sức khoẻ khi chưa có thu nhập: chưa đủ dữ liệu, không đoán
await p.click('text=Sức khoẻ khoản vay')
await p.waitForURL(/suc-khoe/)
await seen(p, 'h1:has-text("Sức khoẻ")')
ok((await p.locator('.lv-unknown').count()) >= 2, 'sức khoẻ: tiêu chí thiếu dữ liệu ghi "Chưa đủ số"')
await p.screenshot({ path: `${out}/04-health.png`, fullPage: true })

// 4. Thu chi: nhập, thử biến động
await go(p, '#/thu-chi')
ok(await seen(p, 'text=Chưa đủ số'), 'thu chi trống: chưa đủ số')
await p.fill('#cf-monthlyIncome', '40 triệu')
await p.fill('#cf-livingCosts', '15 triệu')
await p.fill('#cf-emergencyFund', '60 triệu')
await p.waitForTimeout(100)
ok(await seen(p, 'text=Tổng thu nhập'), 'thu chi có kết quả')
await p.click('button:has-text("−20%")')
await p.click('button:has-text("+2 điểm")')
ok(await seen(p, 'text=Nếu có chuyện'), 'thử biến động')
await p.screenshot({ path: `${out}/05-cashflow.png`, fullPage: true })

// 5. Tổng quan có dữ liệu
await go(p, '#/')
ok(await seen(p, 'text=Dư nợ ước tính'), 'tổng quan: dư nợ ghi là ước tính')
ok(await seen(p, 'text=30 ngày tới cần trả'), 'tổng quan: tiền trả 30 ngày tới, không cộng kỳ khác ngày')
ok(await seen(p, 'h2:has-text("Việc cần làm")') && await seen(p, 'h2:has-text("6 tháng tới")'), 'tổng quan: việc cần làm + dự báo')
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
ok(await seen(p, 'text=Tổng tiền bạn sẽ chi ra từ kỳ 17 (08/02/2027)'), 'so lựa chọn: đã tới 15 kỳ thì giả định hành động sau kỳ trả tới (16), so từ kỳ 17')
await p.fill('#cmp-rate', '')
ok(await seen(p, '#cmp-rate-err'), 'so lựa chọn: lãi trống thì báo lỗi, không tính với 0%')
ok((await p.locator('.cmp').count()) === 0, 'so lựa chọn: lãi trống thì không hiện kết quả')
await p.fill('#cmp-rate', '-5')
ok(await seen(p, 'text=Nhập một mức từ 0 tới 40%/năm'), 'so lựa chọn: lãi âm bị từ chối')
await p.screenshot({ path: `${out}/07b-compare-err.png`, fullPage: true })
await p.fill('#cmp-rate', '18')
ok(await seen(p, 'text=Còn thiếu: Phí trả nợ trước hạn'), 'so lựa chọn mẫu: thiếu phí thì báo, không tự điền 0')
await p.screenshot({ path: `${out}/07c-compare.png`, fullPage: true })
await go(p, '#/vay/mau-xe/lich-tra')
ok(await seen(p, 'text=dư nợ theo lịch, coi như mọi kỳ trước bạn đều trả đủ'), 'lịch trả: ghi rõ giả định trả đúng hạn')
await p.screenshot({ path: `${out}/07d-schedule.png`, fullPage: true })
// Sprint 3: ghi lần trả
await go(p, '#/vay/mau-nha/da-tra')
ok(await seen(p, 'text=Chưa ghi lần trả nào'), 'lần trả: chưa ghi thì không coi là quá hạn')
ok((await p.locator('.lv:has-text("Qua hạn")').count()) === 0, 'lần trả: không tự đánh dấu quá hạn')
await p.click('button:has-text("Ghi lại")')
ok(await seen(p, '#pay-err-amount'), 'lần trả: thiếu số tiền thì báo lỗi gắn với ô')
await p.click('button:has-text("Điền số ước tính")')
await p.click('button:has-text("Ghi lại")')
await p.waitForTimeout(150)
d = await store(p)
ok(d.loans.find((l) => l.id === 'mau-nha').payments.length === 1, 'lần trả: đã lưu bản ghi')
ok(d.loans.find((l) => l.id === 'mau-nha').history.some((h) => h.field === 'payments'), 'lần trả: có trong lịch sử sửa')
ok(await seen(p, '.li >> text=Đã trả'), 'lần trả: kỳ hiện "Đã trả"')
await p.screenshot({ path: `${out}/30-payments.png`, fullPage: true })
// Sprint 3: trả thêm gốc
await go(p, '#/vay/mau-xe/tra-them')
await p.fill('#wi-m', '5 triệu')
ok(await seen(p, 'text=tiền lãi'), 'trả thêm: có kết quả bớt lãi')
ok(await seen(p, 'text=Phí trả trước hạn'), 'trả thêm: có dòng phí')
await p.fill('#wi-m', '-3')
ok(await seen(p, 'text=Chưa tính được'), 'trả thêm: số âm bị từ chối')
await p.fill('#wi-m', '5 triệu')
await p.screenshot({ path: `${out}/31-whatif.png`, fullPage: true })
// Sprint 3: nhìn lại, báo cáo
await go(p, '#/vay/mau-xe/bao-cao')
ok(await seen(p, 'text=Bạn đã trả bớt được bao nhiêu nợ'), 'nhìn lại: có điểm chính')
ok(await seen(p, 'text=Floaty ước tính'), 'nhìn lại: ghi rõ nguồn số')
ok((await p.locator('.report >> text=anh N.T.K.').count()) === 0, 'báo cáo: mặc định không in tên khoản vay')
await p.emulateMedia({ media: 'print' })
ok(!(await p.locator('.tabs').isVisible()), 'báo cáo: khi in ẩn thanh điều hướng')
await p.screenshot({ path: `${out}/32-report-print.png`, fullPage: true })
await p.emulateMedia({ media: 'screen' })
await go(p, '#/goi-vay/so')
ok(await seen(p, 'text=Mỗi gói lợi ở đâu, tốn ở đâu'), 'so gói vay mẫu')
ok(!(await p.locator('text=tốt nhất').count()), 'không xếp hạng tốt nhất')
await p.screenshot({ path: `${out}/08-offers.png`, fullPage: true })
// thiếu dữ liệu
await go(p, '#/goi-vay')
await p.click('button:has-text("Thêm gói vay")')
await p.waitForURL(/goi-vay\/\w+/)
await p.fill('#bank', 'Ngân hàng thử')
await p.fill('input[aria-label="Số tiền vay"]', '1 tỷ')
await p.screenshot({ path: `${out}/09-offer-edit.png`, fullPage: true })
await p.click('text=Xem bảng so')
ok(await seen(p, 'text=Còn thiếu vài số để so'), 'gói thiếu ô: còn thiếu số để so')

// 7. AI đọc hợp đồng mẫu, xác nhận, nguồn = hợp đồng
await go(p, '#/them')
ok(await seen(p, 'text=Tôi đang chuẩn bị vay'), 'thêm khoản vay: hỏi đang chuẩn bị hay đã có')
await p.click('text=Tôi đã có khoản vay')
await p.click('text=Mua xe')
await p.click('text=Chụp hợp đồng hoặc bảng đề nghị vay')
ok(await seen(p, 'text=Gemini API'), 'thông tin xử lý AI ghi rõ Gemini API')
await p.click('text=Thử với hợp đồng mẫu')
await p.waitForURL(/nhap\/0/, { timeout: 5000 })
await p.waitForSelector('.steps')
ok(await seen(p, 'text=AI chưa tìm thấy'), 'AI: liệt kê ô AI chưa tìm thấy')
for (let s = 0; s < 6; s++) {
  await p.waitForURL(new RegExp('nhap/' + s + '$'))
  await p.waitForSelector('.steps')
  await p.waitForTimeout(120)
  while ((await p.locator('button:has-text("Đúng rồi")').count()) > 0) await p.locator('button:has-text("Đúng rồi")').first().click()
  if (s === 2) await p.locator('.fld').nth(3).locator('text=Hợp đồng không ghi').click()
  if (s === 3) await p.locator('.fld').nth(1).locator('input').fill('0')
  await p.click(s < 5 ? 'a.btn:has-text("Tiếp")' : 'a.btn:has-text("Xong")')
}
d = await store(p)
const car = d.loans.at(-1)
ok(car.sources.margin === 'contract' && car.history.length > 0, 'AI: nguồn hợp đồng, có lịch sử sửa')
ok(d.events.some((e) => e.name === 'ai_fields_proposed'), 'đo: ai_fields_proposed')
await p.click('text=Kiểm hợp đồng')
ok(await seen(p, 'text=Thông tin quan trọng'), 'kiểm hợp đồng chia nhóm')
await p.locator('details.clause').first().click()
await p.screenshot({ path: `${out}/10-contract.png`, fullPage: true })

// 8. Ghi lãi mới
await go(p, `#/vay/${car.id}/lai-moi`)
await p.fill('input[placeholder="ví dụ 13,2"]', '12,9')
await p.fill('input[placeholder="ví dụ 18,7 triệu"]', '15 triệu')
await p.click('button:has-text("Ghi lại")')
await p.waitForTimeout(100)
ok(await seen(p, 'text=Lịch sử lãi'), 'lịch sử lãi')
await p.screenshot({ path: `${out}/11-rate.png`, fullPage: true })

// 9. Xoá và hoàn tác
await go(p, `#/vay/${car.id}`)
await p.click('text=Xoá khoản vay này khỏi máy')
await p.click('.warn-box button:has-text("Xoá")')
await p.waitForTimeout(100)
ok(await seen(p, '.undo'), 'có nút hoàn tác')
await p.click('.undo button')
await p.waitForTimeout(100)
d = await store(p)
ok(d.loans.some((l) => l.id === car.id), 'hoàn tác khôi phục khoản vay')

// 9b. Đọc ảnh bằng AI: mọi lỗi đều có câu dễ hiểu, không lưu gì
{
  const ap = await page(390, 844, true)
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex')
  const cases = [
    [503, 'chưa bật tính năng đọc ảnh'],
    [429, 'gửi nhiều ảnh trong 10 phút'],
    [413, 'không đúng định dạng hoặc quá lớn'],
    [504, 'đọc quá lâu'],
    [500, 'AI đang gặp lỗi'],
    ['abort', 'Chưa gửi được ảnh'],
  ]
  for (const [st, msg] of cases) {
    await ap.unroute('**/api/read').catch(() => {})
    await ap.route('**/api/read', (r) => (st === 'abort' ? r.abort() : r.fulfill({ status: st, contentType: 'application/json', body: '{}' })))
    await go(ap, '#/them/anh/nha')
    await ap.check('input[type=checkbox]')
    await ap.setInputFiles('input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: png })
    ok(await seen(ap, `text=${msg}`), `AI lỗi ${st}: báo rõ`)
    ok((await store(ap)).loans.length === 0, `AI lỗi ${st}: không tạo khoản vay`)
  }
  await go(ap, '#/them/anh/nha')
  await ap.check('input[type=checkbox]')
  await ap.setInputFiles('input[type=file]', { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  ok(await seen(ap, 'text=chỉ đọc được ảnh JPG, PNG hoặc WebP'), 'AI: file không phải ảnh bị chặn ở máy')
  await ap.close()
}

// 9c. Kiểm tra hằng tháng và đi thử với dữ liệu mẫu
{
  const cp = await page(390, 844)
  await go(cp, '#/mau')
  ok(await seen(cp, 'text=Bạn đang xem dữ liệu mẫu'), 'mẫu: có hướng dẫn đi thử')
  ok((await cp.locator('.sample-tag').count()) >= 2, 'mẫu: khoản vay có nhãn Mẫu')
  await go(cp, '#/vay/mau-nha/thang-nay')
  ok(await seen(cp, 'text=Kiểm tra tháng này'), 'kiểm tra tháng: mở được')
  ok(await seen(cp, 'text=Dư nợ theo lịch khoảng'), 'kiểm tra tháng: ghi rõ dư nợ là theo lịch')
  await go(cp, '#/vay/mau-nha/da-tra')
  await cp.fill('#bb-amt', '1,8 tỷ')
  await cp.click('text=Lưu dư nợ')
  ok(await seen(cp, 'text=cao hơn dư nợ theo lịch'), 'dư nợ ngân hàng báo: lưu được và báo lệch so với lịch')
  await go(cp, '#/vay/mau-nha')
  ok(await seen(cp, '.status-strip >> text=Ngân hàng báo dư nợ'), 'màn khoản vay: hiện dư nợ ngân hàng báo')
  await go(cp, '#/vay/mau-nha/thang-nay')
  await cp.click('button:has-text("Xong tháng này")')
  await cp.waitForTimeout(150)
  ok((await store(cp)).loans.find((l) => l.id === 'mau-nha').lastCheckIn === '2026-12-10', 'kiểm tra tháng: lưu ngày kiểm tra')
  await go(cp, '#/')
  const nBefore = (await store(cp)).loans.length
  await cp.click('button:has-text("Đặt lại mẫu như ban đầu")')
  await cp.waitForTimeout(150)
  const afterReset = await store(cp)
  ok(afterReset.loans.length === nBefore && !afterReset.loans.find((l) => l.id === 'mau-nha').lastCheckIn, 'mẫu: đặt lại về như ban đầu, không nhân đôi')
  await go(cp, '#/ve-floaty')
  ok(await seen(cp, 'text=Floaty không phải ngân hàng'), 'về Floaty: nói rõ không phải ngân hàng')
  ok(await seen(cp, 'text=Con số được tính thế nào'), 'về Floaty: giải thích cách tính')
  await go(cp, '#/')
  await cp.click('button:has-text("Xoá mẫu và bắt đầu")')
  await cp.waitForTimeout(150)
  ok((await store(cp)).loans.length === 0 && cp.url().includes('#/them'), 'mẫu: xoá một chạm rồi sang thêm khoản vay')
  await cp.close()
}

// 10. Dữ liệu: sao lưu, xoá hết, hoàn tác
await go(p, '#/cai-dat')
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click('button:has-text("Xuất file sao lưu")')])
const file = await dl.path()
ok(!!file, 'xuất file sao lưu')
await p.click('text=Xoá toàn bộ dữ liệu trên máy này')
await p.click('button:has-text("Xoá hết")')
await p.waitForTimeout(100)
ok((await store(p)).loans.length === 0, 'xoá hết')
await p.setInputFiles('input[type=file]', file)
await p.waitForTimeout(200)
ok((await store(p)).loans.length === 4, 'nhập lại file sao lưu')
await p.setInputFiles('input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') })
await p.waitForTimeout(100)
ok(await seen(p, 'text=không đọc được file này'), 'file sai: báo lỗi, không đổi dữ liệu')
{
  const d = await store(p)
  const badFile = JSON.parse(JSON.stringify(d))
  badFile.loans[0].principal = -5
  badFile.loans[1].baseRate = 400
  await p.setInputFiles('input[type=file]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(badFile)) })
  await p.waitForTimeout(150)
  ok(await seen(p, 'text=File có số không dùng được'), 'file có số âm, lãi 400%: không nhập')
  ok(JSON.stringify((await store(p)).loans) === JSON.stringify(d.loans), 'file có số sai: dữ liệu giữ nguyên')
  ok(await seen(p, 'button:has-text("Lấy lại")'), 'sau khi nhập file: có nút lấy lại dữ liệu cũ')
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
ok(await p.evaluate(() => document.activeElement?.textContent === 'Đã hiểu'), 'bàn phím: focus vào trong hộp thoại')
await p.keyboard.press('Escape')
ok((await p.locator('[role=dialog]').count()) === 0, 'bàn phím: Esc đóng hộp thoại')
ok(await p.evaluate(() => document.activeElement?.classList.contains('term')), 'bàn phím: focus quay lại chữ đã bấm')
// Nháp không mất khi chuyển tab
await p.fill('#q-amt', '2 tỷ')
await go(p, '#/thu-chi')
await go(p, '#/them/nhanh/nha')
ok((await p.inputValue('#q-amt')) === '2 tỷ', 'chuyển tab rồi quay lại: chữ đang nhập vẫn còn')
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
const banned = [...readFileSync(new URL('../src/domain/format.ts', import.meta.url), 'utf8').split('BANNED_PHRASES = [')[1].split(']')[0].matchAll(/'([^']+)'/g)].map((m) => m[1])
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
