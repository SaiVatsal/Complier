import { chromium } from 'playwright-core'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'

let connected
for(let i=0;i<60;i++) {
  try {
    const targets = await (await fetch('http://127.0.0.1:9339/json')).json()
    if (targets.some(target=>target.url === 'complierz://app/index.html')) {
      connected = await chromium.connectOverCDP('http://127.0.0.1:9339')
      break
    }
  } catch {}
  await wait(500)
}
assert.ok(connected,'The portable app did not expose a test page')
try {
  const page = connected.contexts().flatMap(c=>c.pages()).find(p=>p.url()==='complierz://app/index.html')
  await page.locator('#result.success').waitFor({timeout:10000})
  console.log('Portable',await page.evaluate(()=>navigator.userAgent))
  await page.selectOption('#language','python')
  await page.fill('#prompt','Calculate the factorial of 6')
  await page.click('#generate')
  await page.click('#run')
  await page.locator('#result.success').waitFor({timeout:12000})
  assert.equal((await page.locator('#stdout').textContent()).trim(),'720')
  console.log('Portable Python result verified')
  if (process.env.OLLAMA_MODEL) {
    await page.selectOption('#language','javascript')
    await page.selectOption('#engine','ai')
    await page.fill('#prompt','Compute the sum of the squares of the integers from 1 through 5 using a loop and print only the number.')
    await page.click('#generate')
    await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:100000})
    assert.equal(await page.locator('#message').isVisible(),false,await page.locator('#message').textContent())
    await page.click('#run')
    await page.locator('#result.success').waitFor({timeout:10000})
    assert.equal((await page.locator('#stdout').textContent()).trim(),'55')
    console.log('Portable AI result verified')
  }
} finally {
  const page = connected.contexts().flatMap(c=>c.pages()).find(p=>p.url()==='complierz://app/index.html')
  await page?.close()
  await connected.close()
}
