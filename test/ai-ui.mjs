import {chromium} from 'playwright-core'
import {createApp} from '../server/http.mjs'
import assert from 'node:assert/strict'

const model = process.env.OLLAMA_MODEL
assert.ok(model,'Configure OLLAMA_MODEL first.')
const app = createApp({model})
await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
const browser = await chromium.launch({channel:process.env.BROWSER || 'chrome'})
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:'+app.address().port)
  await page.locator('#result.success').waitFor()
  await page.selectOption('#engine','ai')
  await page.fill('#prompt','Compute the sum of the squares of the integers from 1 through 5 using a loop and print only the number.')
  const response = page.waitForResponse(res=>res.url().endsWith('/api/generate'), {timeout:95000})
  const start = performance.now()
  await page.click('#generate')
  const reply = await (await response).json()
  console.log(model,reply,Math.round(performance.now()-start)+'ms')
  assert.equal(reply.engine,'ai')
  await page.waitForFunction(()=>document.querySelector('#stdout').textContent === '')
  await page.click('#run')
  await page.locator('#result.success').waitFor({timeout:8000})
  assert.equal((await page.locator('#stdout').innerText()).trim(),'55')
  console.log('Live model -> editor -> sandbox -> 55 passed')
} finally {
  await browser.close()
  app.close()
}
