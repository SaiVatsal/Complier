import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron } from 'playwright-core'

const executablePath = fileURLToPath(new URL('../release/win-unpacked/Complierz.exe', import.meta.url))
assert.ok(existsSync(executablePath), 'Build the Windows app with npm run windows first')

// A clean profile keeps saved prompts and model settings out of this test.
const profile = await mkdtemp(join(tmpdir(), 'complierz-smoke-'))
let app
try {
  app = await _electron.launch({ executablePath, args: [`--user-data-dir=${profile}`] })
  const page = await app.firstWindow()
  page.on('pageerror', error => console.error(error))
  await page.waitForURL('complierz://app/index.html', { waitUntil: 'networkidle' })
  await page.locator('#generate').click()
  await page.locator('#run').click()
  const expected = '0 1 1 2 3 5 8 13 21 34'
  const output = page.locator('#stdout')
  await output.filter({ hasText: expected }).waitFor({ timeout: 15000 })
  assert.ok((await output.textContent()).includes(expected))
  console.log('Windows offline generation and execution passed', expected)
  for (const language of ['typescript','python','lua']) {
    await page.selectOption('#language',language)
    await page.fill('#prompt','Compute the factorial of 6')
    await page.click('#generate')
    await page.click('#run')
    await output.filter({hasText:'720'}).waitFor({timeout:15000})
    console.log('Windows',language,await output.textContent())
  }
} finally {
  await app?.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 5 })
}
