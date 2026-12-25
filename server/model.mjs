import { boundedJSON } from '../engine/json.mjs'

const rules = `Generate one self-contained program in the requested language.
Reply ONLY with source code, no markdown or commentary. Print the answer.
No files, packages, network, timers or dynamic imports.
JavaScript and TypeScript use plain scripts with console.log and readline().
Python 3.12 supports builtins. Lua 5.4 supports standard input and print.`

export async function modelCode(language, prompt, {
  url = process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  model = process.env.OLLAMA_MODEL,
  signal
} = {}) {
  if (!model) throw new Error('No model configured.')
  const res = await fetch(new URL('/api/chat', url), {
    method: 'POST', redirect: 'error',
    signal: AbortSignal.any([AbortSignal.timeout(90000), ...(signal ? [signal] : [])]),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model, stream: false, think: false,
      options: { temperature: 0.1, num_predict: 1500, num_ctx: 4096 },
      messages: [{ role: 'system', content: rules },
        { role: 'user', content: language + '\n' + prompt }]
    })
  })
  if (!res.ok) throw new Error('Model service unavailable.')
  const reply = await boundedJSON(res)
  const body = reply.message?.content?.trim()
  const code = body?.match(/```[a-z0-9]*\s*\n([\s\S]*?)```/i)?.[1]?.trim() ?? body
  if (!code || code.length > 16384 || code.includes('\0') || reply.done_reason === 'length')
    throw new Error('Incomplete model response.')
  return code
}
