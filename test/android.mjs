import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const [target] = await (await fetch('http://127.0.0.1:9268/json')).json()
assert.equal(target.url,'https://appassets.androidplatform.net/index.html')
const browser = await chromium.connectOverCDP('http://127.0.0.1:9268',{noDefaults:true})
try {
  const page = browser.contexts()[0].pages()[0]
  page.setDefaultTimeout(12000)
  page.on('console',m=>console.log(m.type(),m.text().slice(0,130)))
  console.log('Initial',await page.locator('#output').innerText())
  for (const language of ['javascript','typescript','python','lua']) {
    await page.click('[data-view="generate"]')
    await page.selectOption('#language',language)
    await page.fill('#prompt','List primes up to 10')
    await page.click('#generate')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#result').className !== '')
    const output = await page.locator('#output').innerText()
    console.log(language,output)
    assert.match(output, /2 3 5 7/)
  }
} finally {
  await browser.close()
}
