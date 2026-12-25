import {cpus, platform, release, arch} from 'node:os'
import {writeFile, mkdir} from 'node:fs/promises'
import {createApp} from '../server/http.mjs'
import {languages} from '../engine/generate.mjs'
import assert from 'node:assert/strict'

const server = createApp({rate:1000})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port
async function post(route,data) {
  const res = await fetch(url + '/api/' + route, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal(res.status,200)
  return res.json()
}
const lines = [
  '# Local API benchmark', '',
  new Date().toISOString() + ' · ' + [platform(),release(),arch(),process.version,cpus()[0].model].join(' · '),
  '', 'Each sample covers two sequential loopback HTTP requests. Offline generation produced a ten-term Fibonacci program, followed by a fresh execution worker. Every sample had to return the exact ten numbers. One warm-up per language was excluded. The table shows milliseconds for 20 sequential samples per language, rounded to one decimal place. Percentiles use nearest rank.',
  '', '| Language | Minimum | Median | p95 | Maximum |', '|---|---:|---:|---:|---:|'
]
try {
  for (const [language,info] of Object.entries(languages)) {
    const timings = []
    for (let i=0;i<=20;i++) {
      const start = performance.now()
      const {code} = await post('generate',{language,prompt:'Print the first 10 Fibonacci numbers'})
      const result = await post('run',{language,code})
      const elapsed = performance.now() - start
      assert.equal(result.ok,true,result.stderr)
      assert.equal(result.stdout.trim(),'0 1 1 2 3 5 8 13 21 34')
      if (i) timings.push(elapsed)
    }
    timings.sort((a,b) => a-b)
    lines.push('| ' + info.name + ' | ' + [0,9,18,19].map(i=>timings[i].toFixed(1)).join(' | ') + ' |')
  }
  lines.push('','Run `npm run bench` to regenerate. Results are specific to this workstation and its current load. The benchmark excludes AI inference, external network latency, rendering and sustained concurrent load. It does not establish a production latency target.','')
  await mkdir('reports',{recursive:true})
  await writeFile('reports/PERFORMANCE.md',lines.join('\n'))
  console.log(lines.join('\n'))
} finally {server.close()}
