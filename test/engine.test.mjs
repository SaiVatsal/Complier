import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../engine/generate.mjs'
import { execute } from '../server/execute.mjs'

test('prompt to editable JS to compiled output', async () => {
  const language = 'javascript'
  const code = generate(language, 'Print the first 10 Fibonacci numbers')
  assert.match(code, /for/)
  const result = await execute({ language, code })
  assert.equal(result.ok, true, result.stderr)
  assert.equal(result.stdout.trim(), '0 1 1 2 3 5 8 13 21 34')
})
