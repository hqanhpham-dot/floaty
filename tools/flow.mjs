import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 400, height: 900 } })
const errs = []
p.on('pageerror', (e) => errs.push(String(e)))
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
const base = 'http://localhost:4173/?hom-nay=2026-12-10'
await p.goto(base + '#/')
await p.click('text=Thêm khoản vay')
await p.click('text=Mua xe')
await p.click('text=Chụp hợp đồng hoặc bảng đề nghị vay')
await p.screenshot({ path: '/tmp/shots/20-consent.png', fullPage: true })
await p.click('text=Thử với hợp đồng mẫu')
await p.waitForURL(/nhap\/0/, { timeout: 5000 })
await p.screenshot({ path: '/tmp/shots/21-ai.png', fullPage: true })
// confirm all AI fields across steps
for (let s = 0; s < 6; s++) {
  await p.waitForURL(new RegExp('nhap/' + s + '$'))
  await p.waitForSelector('.steps')
  await p.waitForTimeout(150)
  while ((await p.locator('button:has-text("Đúng rồi")').count()) > 0) await p.locator('button:has-text("Đúng rồi")').first().click()
  if (s === 2) await p.locator('.fld').nth(3).locator('text=Hợp đồng không ghi').click()
  if (s === 3) { await p.locator('.fld').nth(1).locator('input').fill('0') }
  if (s === 4) {}
  console.log('step', s, JSON.stringify(JSON.parse(await p.evaluate(() => localStorage.getItem('floaty.v1'))).loans.at(-1).fields))
  await p.click(s < 5 ? 'a.btn:has-text("Tiếp")' : 'a.btn:has-text("Xong")')
}
await p.screenshot({ path: '/tmp/shots/22-newcar.png', fullPage: true })
console.log('url', p.url())
console.log(await p.locator('.big').innerText())
await p.click('text=So các lựa chọn')
await p.fill('input[placeholder="ví dụ 300 triệu"]', '200 triệu')
await p.screenshot({ path: '/tmp/shots/23-cmp.png', fullPage: true })
console.log((await p.locator('main').innerText()).slice(0, 900))
console.log('errors', errs)
await b.close()
