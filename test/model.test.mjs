import {test} from 'node:test'
import assert from 'node:assert/strict'
import {boundedJSON} from '../engine/json.mjs'
import {modelCode} from '../server/model.mjs'
import {createServer} from 'node:http'

test('response size cap applies even without Content-Length', async () => {
  await assert.rejects(boundedJSON(new Response('x'.repeat(150000))), /128 KiB/)
})
test('model adapter parses fenced source and rejects incomplete output', async t => {
  let reason = 'stop'
  const service = createServer((req,res)=>{
    res.end(JSON.stringify({message:{content:'```js\nconsole.log(42)\n```'},done_reason:reason}))
  })
  await new Promise(resolve=>service.listen(0,'127.0.0.1',resolve))
  t.after(()=>service.close())
  const options = {model:'example', url:'http://127.0.0.1:'+service.address().port}
  assert.equal(await modelCode('javascript','test',options),'console.log(42)')
  reason = 'length'
  await assert.rejects(modelCode('javascript','test',options),/Incomplete/)
})
