import { modelCode } from '../server/model.mjs'
import { execute } from '../server/execute.mjs'
import assert from 'node:assert/strict'

const language = 'javascript'
const prompt = 'Compute the sum of the squares of the integers from 1 through 5 using a loop and print only the number.'
const code = await modelCode(language, prompt)
console.log({ language, prompt, code })
const result = await execute({language, code})
console.log(result)
assert.equal(result.stdout.trim(), '55')
assert.equal(result.ok, true)
