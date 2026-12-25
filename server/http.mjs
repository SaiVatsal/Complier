import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { execute } from './execute.mjs'
import { generate, languages } from '../engine/generate.mjs'
import { modelCode } from './model.mjs'

const types = {js:'text/javascript', css:'text/css', html:'text/html', png:'image/png',
  wasm:'application/wasm', woff2:'font/woff2', txt:'text/plain'}
const fault = (status, message) => Object.assign(new Error(message), {status})
const string = (value, max) => typeof value === 'string' && value.length <= max && !value.includes('\0')

async function body(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw fault(415, 'Send application/json.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 98304) throw fault(413, 'Request exceeds 96 KiB.')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) }
  catch { throw fault(400, 'Invalid JSON.') }
}

async function serveFile(path, res) {
  const filename = path === '/' ? 'index.html' : path.slice(1)
  const ext = filename.split('.').pop()
  if (!/^[\w-]+\.[a-z0-9]+$/.test(filename) || !Object.hasOwn(types, ext))
    throw fault(404, 'Not found.')
  const data = await readFile(new URL('../dist/' + filename, import.meta.url))
    .catch(() => { throw fault(404, 'Not found.') })
  res.writeHead(200, { 'Content-Type': types[ext], 'Cache-Control':'no-cache' })
  res.end(data)
}

export function createApp({ token = '', tokens = [], model = '', origin = '', rate = 60, concurrency = 3, allowRun = true } = {}) {
  const secrets = (token ? [token] : tokens).map(value => Buffer.from('Bearer ' + value))
  let busy = 0
  const clients = new Map()
  const server = createServer({requestTimeout:15000, headersTimeout:10000}, async (req, res) => {
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','no-store')
    const json = (status, value) => {
      res.writeHead(status, {'Content-Type':'application/json'})
      res.end(JSON.stringify(value))
    }
    try {
      const host = req.headers.host
      const local = ['127.0.0.1', 'localhost'].some(h => host === h + ':' + server.address().port)
      if (!local && (!origin || new URL(origin).host !== host))
        throw fault(403, 'Unrecognized Host. Configure PUBLIC_ORIGIN.')
      const path = req.url.split('?')[0]
      if (path === '/health' && req.method === 'GET') return json(200,{status:'ok'})
      if (!path.startsWith('/api/') && req.method === 'GET') return await serveFile(path, res)
      const from = req.headers.origin
      if (from) {
        const allowed = [origin, 'complierz://app','https://appassets.androidplatform.net']
        if (local) allowed.push('http://' + host)
        if (!allowed.includes(from)) throw fault(403, 'Origin denied.')
        res.setHeader('Access-Control-Allow-Origin', from)
        res.setHeader('Vary', 'Origin')
        res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization')
        res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS')
      }
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
      const now = Date.now()
      const actual = Buffer.from(req.headers.authorization || '')
      let user = -1
      for (let i = 0; i < secrets.length; i++) {
        if (secrets[i].length === actual.length && timingSafeEqual(secrets[i],actual)) user = i
      }
      // Separate authenticated client quotas without keeping raw tokens in the counters.
      const quota = tokens.length && user >= 0 ? 'user-' + user : req.socket.remoteAddress
      if (clients.size >= 4096) {
        for (const [addr, value] of clients) if (value.until <= now) clients.delete(addr)
        if (clients.size >= 4096 && !clients.has(quota)) throw fault(429, 'Service busy.')
      }
      if (!clients.has(quota) || clients.get(quota).until <= now)
        clients.set(quota, {count: 0, until: now + 60000})
      if (++clients.get(quota).count > rate) throw fault(429,'Please try again in a minute.')
      if (secrets.length && user < 0) throw fault(401, 'A valid server access token is required.')
      if (path === '/api/status' && req.method === 'GET')
        return json(200, {model: model || null, languages: Object.keys(languages),serverExecution:allowRun})
      if (path === '/api/run' && !allowRun) throw fault(403,'Server execution disabled. Run code on your device.')
      if (req.method !== 'POST' || !['/api/generate','/api/run'].includes(path))
        throw fault(404,'Unknown API route.')
      const data = await body(req)
      if (typeof data?.language !== 'string' || !Object.hasOwn(languages, data.language))
        throw fault(400, 'Choose a supported language.')
      const {language, prompt, code, stdin = '', engine = 'offline'} = data
      if (busy >= concurrency) throw fault(503,'All workers are busy. Try again shortly.')
      busy++
      try {
        if (path === '/api/run') {
          if (!string(code,16384) || !code.trim() || !string(stdin,8192))
            throw fault(400,'Check code and standard input lengths.')
          const start = performance.now()
          const result = await execute({language,code,stdin})
          return json(200, {...result, ms:Math.round(performance.now() - start)})
        }
        if (!string(prompt,2000) || !prompt.trim() || !['offline','ai'].includes(engine))
          throw fault(400,'Check the prompt and engine.')
        if (engine === 'offline') {
          try { return json(200,{code:generate(language,prompt),engine}) }
          catch (err) { throw fault(422,err.message) }
        }
        if (!model) throw fault(503,'Set OLLAMA_MODEL on the server to enable AI.')
        const controller = new AbortController()
        res.on('close', () => controller.abort())
        const generated = await modelCode(language,prompt,{model,signal:controller.signal})
          .catch(() => { throw fault(502,'Model request failed. Check Ollama and the configured model.') })
        return json(200,{code:generated,engine,model})
      } finally { busy-- }
    } catch (err) {
      if (!res.headersSent && !res.destroyed)
        json(err.status || 500, {error:err.status ? err.message : 'Service unavailable.'})
    }
  })
  server.maxConnections = 128
  return server
}
