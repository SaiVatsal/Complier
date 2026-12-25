import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server/http.mjs'

async function connect(t, options = {}) {
  const app = createApp(options)
  await new Promise(resolve => app.listen(0, '127.0.0.1', resolve))
  t.after(() => app.close())
  const base = 'http://127.0.0.1:' + app.address().port
  const post = (path, data, headers) => fetch(base + '/api/' + path, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(data)
  })
  return {post, base}
}

test('generation and execution APIs compose', async t => {
  const {post} = await connect(t)
  const language = 'javascript'
  const gen = await post('generate', {language, prompt:'factorial of 5', engine:'offline'})
  const {code} = await gen.json()
  const result = await post('run', {language, code})
  assert.equal((await result.json()).stdout, '120\n')
})

test('invalid payloads, hostile origins and file traversal are rejected', async t => {
  const {post, base} = await connect(t)
  assert.equal((await post('run', {language:'constructor',code:'test'})).status,400)
  assert.equal((await post('run', {language:'python',code:42})).status,400)
  assert.equal((await post('run', null)).status,400)
  assert.equal((await post('run', {}, {'content-type':'text/plain'})).status,415)
  assert.equal((await post('run', {}, {origin:'https://untrusted.example'})).status,403)
  assert.equal((await post('run', {code:'a'.repeat(110000)})).status,413)
  assert.equal((await fetch(base + '/..%2Fserver%2Fmodel.mjs')).status,404)
})

test('bearer token and request quota are enforced', async t => {
  const {post} = await connect(t, {token:'sample-token', rate:2})
  const data = {language:'lua', code:'print(42)'}
  assert.equal((await post('run',data)).status,401)
  assert.equal((await post('run',data,{authorization:'Bearer sample-token'})).status,200)
  assert.equal((await post('run',data)).status,429)
})

test('missing local AI never silently switches engine', async t => {
  const {post} = await connect(t,{model:''})
  assert.equal((await post('generate',{language:'python',prompt:'hello',engine:'ai'})).status,503)
})

test('remote profile keeps execution on the client and separates user quotas', async t => {
  const {post, base} = await connect(t, {
    allowRun:false, tokens:['person-a','person-b'], rate:2
  })
  const auth = {authorization:'Bearer person-a'}
  const data = {language:'python',prompt:'Print Hello World'}
  assert.equal((await post('generate',data)).status,401)
  assert.equal((await post('generate',data,auth)).status,200)
  assert.equal((await post('run',{language:'python',code:'print(1)'},auth)).status,403)
  assert.equal((await post('generate',data,auth)).status,429)
  const second = {authorization:'Bearer person-b'}
  assert.equal((await post('generate',data,second)).status,200)
  const status = await fetch(base+'/api/status',{headers:second})
  assert.equal((await status.json()).serverExecution,false)
})

test('public origin requires credentials even when proxying to loopback', async () => {
  const {serviceOptions} = await import('../server/config.mjs')
  assert.throws(()=>serviceOptions({PUBLIC_ORIGIN:'https://app.example'}),/token/i)
  assert.throws(()=>serviceOptions({HOST:'0.0.0.0',API_TOKENS:'bad'}),/token/i)
  const options = serviceOptions({PUBLIC_ORIGIN:'https://app.example',API_TOKEN:'a'.repeat(36)})
  assert.equal(options.allowRun,false)
  assert.equal(serviceOptions({}).allowRun,true)
  assert.equal(serviceOptions({HOST:'0.0.0.0',API_TOKEN:'a'.repeat(36),SERVER_EXECUTION:'true'}).allowRun,true)
})
