import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate } from '../engine/generate.mjs'
import { execute } from '../server/execute.mjs'

for (const [language, code] of Object.entries({
  javascript: 'console.log(readline())',
  typescript: 'const msg: string = readline(); console.log(msg)',
  python: 'print(input())',
  lua: 'print(io.read())'
})) {
  test(language + ' input and output', async () => {
    const result = await execute({ language, code, stdin: 'hello world\n' })
    assert.equal(result.ok, true, result.stderr)
    assert.equal(result.stdout.trim(), 'hello world')
  })
  test(language + ' syntax error', async () => {
    const result = await execute({ language, code: 'if )' })
    assert.equal(result.ok, false)
    assert.match(result.stderr, /syntax|unexpected|expected|near/i)
  })
  test(language + ' offline prompts', async () => {
    for (const [prompt, answer] of [
      ['Print the first 7 Fibonacci numbers', '0 1 1 2 3 5 8'],
      ['Get the factorial of 6', '720'],
      ['List primes up to 20', '2 3 5 7 11 13 17 19'],
      ['Sort the numbers 9, -3, 1, 2', '-3 1 2 9'],
      ['Print Hello World', 'Hello World'],
      ['Sum 1 to 100', '5050']
    ]) {
      const result = await execute({ language, code: generate(language, prompt) })
      assert.equal(result.ok, true, result.stderr)
      assert.equal(result.stdout.trim(), answer)
    }
  })
}
test('JavaScript has no host bindings', async () => {
  const r = await execute({language:'javascript',code:'console.log(typeof process, typeof require, typeof fetch)'})
  assert.equal(r.stdout.trim(), 'undefined undefined undefined')
})
test('output is bounded', async () => {
  const r = await execute({language:'javascript',code:'console.log("a".repeat(60000))'})
  assert.match(r.stderr, /output limit/i)
})
test('deadline stops a runaway job', async () => {
  const r = await execute({language:'lua',code:'while true do end'}, 400)
  assert.match(r.stderr, /time limit/i)
})
test('Python cannot read a host file', async () => {
  const r = await execute({language:'python',code:'print(open("package.json").read())'})
  assert.equal(r.ok, false)
  assert.match(r.stderr, /error/i)
})
test('unknown prompts fail explicitly', () => {
  assert.throws(() => generate('javascript','Create a drawing'), /example/i)
})
for (const language of ['javascript','typescript']) {
  test(language + ' drains queued promise jobs', async () => {
    const r = await execute({language,code:'Promise.resolve(42).then(value => console.log(value))'})
    assert.equal(r.stdout, '42\n')
  })
}
