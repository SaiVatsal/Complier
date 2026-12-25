import { chromium } from 'playwright-core'
import { createApp } from '../server/http.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const app = createApp()
await new Promise(resolve => app.listen(0,'127.0.0.1',resolve))
const url = 'http://127.0.0.1:' + app.address().port
const browser = await chromium.launch({channel: process.env.BROWSER || 'chrome'})
await mkdir('.local',{recursive:true})
try {
  for (const [width,height] of [[1440,900],[390,844],[768,1024],[320,640],[844,390]]) {
    const page = await browser.newPage({viewport:{width,height}})
    page.setDefaultTimeout(7000)
    const errors = []
    page.on('pageerror', e => { console.log(e); errors.push(e.message) })
    page.on('console', msg => { if (msg.type() === 'error') console.log(msg.text().slice(0,280)) })
    const res = await page.goto(url)
    assert.equal(res.status(),200)
    await page.locator('#generate').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(()=>document.querySelector('#result').className === 'success')
    await page.waitForTimeout(200)
    await page.screenshot({path:'.local/view-' + width + '.png'})
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true)
    for (const language of width === 1440 ? ['javascript','typescript','lua','python'] : ['javascript']) {
      if (await page.locator('[data-view="generate"]').isVisible()) await page.click('[data-view="generate"]')
      await page.selectOption('#language',language)
      await page.fill('#prompt','Calculate the factorial of 6')
      await page.click('#generate')
      await page.click('#run')
      await page.locator('#stdout').filter({hasText:'720'}).waitFor()
    }
    await page.click('#history')
    assert.ok(await page.locator('#runs button').count())
    await page.keyboard.press('Escape')
    await page.click('#settings')
    await page.locator('#server').waitFor()
    await page.keyboard.press('Escape')
    if (width === 1440) {
      await page.selectOption('#language','javascript')
      await page.click('#expand')
      await page.click('#run')
      await page.locator('#result.success').waitFor()
      await page.click('#inputTab')
      await page.fill('#stdin','new input')
      await page.click('#outputTab')
      assert.equal(await page.locator('#stdout').innerText(),'')
      await page.locator('.cm-content').click()
      await page.keyboard.press('Control+a')
      await page.keyboard.insertText('console.log(readline())')
      await page.click('#run')
      await page.locator('#stdout').filter({hasText:'new input'}).waitFor()
      await page.locator('.cm-content').click()
      await page.keyboard.press('Control+a')
      await page.keyboard.insertText('while(true){}')
      await page.click('#run')
      await page.click('#stop')
      await page.locator('#stderr').filter({hasText:'Cancelled'}).waitFor()
    }
    assert.deepEqual(errors,[])
    console.log('Passed', width,height)
    await page.close()
  }
} finally {
  await browser.close()
  app.close()
}
