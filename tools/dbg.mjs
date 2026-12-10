import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const p = await b.newPage({ viewport: { width: 400, height: 900 } })
const base = 'http://localhost:4173/?hom-nay=2026-12-10'
await p.goto(base + '#/them/anh/xe')
await p.click('text=Thử với hợp đồng mẫu')
await p.waitForURL(/nhap\/0/)
const st = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('floaty.v1'))).loans.at(-1).fields
console.log('after read', await st())
await p.click('a.btn:has-text("Tiếp")')
console.log('step1 before', (await st()).promo)
await p.locator('button:has-text("Đúng rồi")').first().click()
console.log('step1 after', (await st()).promo)
await p.screenshot({ path: '/tmp/shots/dbg.png', fullPage: true })
await b.close()
