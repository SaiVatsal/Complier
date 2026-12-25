import { WASI, OpenFile, File, ConsoleStdout } from '@bjorn3/browser_wasi_shim'

// Restrict the single defined wasm32 memory of each pinned interpreter.
// Reject other layouts instead of running with an unknown cap.
export function limitMemory(bytes) {
  const data = new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength)
  let pos = 8
  function read() {
    let n = 0
    for (let shift = 0; shift <= 28 && pos < data.length; shift += 7) {
      const b = data[pos++]
      n += (b & 127) * 2 ** shift
      if (b < 128) return n
    }
    throw new Error('Invalid runtime section.')
  }
  while (pos < data.length) {
    const type = data[pos++]
    const offset = pos
    const length = read()
    const end = pos + length
    if (type !== 5) { pos = end; continue }
    if (read() !== 1) break
    const flags = read()
    const start = pos
    const min = read()
    const minimum = data.subarray(start, pos)
    const max = flags === 1 ? Math.min(read(), 1536) : 1536
    if (flags > 1 || min > max || end !== pos || max < 128) break
    const memory = [minimum.length + 4, 1, 1, ...minimum, (max & 127) | 128, max >> 7]
    const result = new Uint8Array(data.length + memory.length - (end - offset))
    result.set(data.subarray(0, offset))
    result.set(memory, offset)
    result.set(data.subarray(end), offset + memory.length)
    return result
  }
  throw new Error('Unexpected runtime memory layout.')
}

export async function runWasi(language, code, stdin, bytes) {
  let remaining = 32768
  const streams = ['', '']
  const output = i => {
    const decoder = new TextDecoder()
    return new ConsoleStdout(chunk => {
      remaining -= chunk.byteLength
      if (remaining < 0) throw new Error('Output limit exceeded.')
      streams[i] += decoder.decode(chunk, { stream: true })
    })
  }
  const args = language === 'python' ? ['python', '-B', '-c', code] : ['lua', '-e', code]
  const input = new File(new TextEncoder().encode(stdin), { readonly: true })
  const wasi = new WASI(args, [], [new OpenFile(input), output(0), output(1)], {debug:false})
  const module = await WebAssembly.compile(limitMemory(bytes))
  const instance = await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: wasi.wasiImport, wasi_unstable: wasi.wasiImport
  })
  let status
  try {
    status = wasi.start(instance)
  } catch (err) {
    if (!streams[1] || !(err instanceof WebAssembly.RuntimeError)) throw err
    if (language === 'lua') {
      streams[1] = streams[1].replace('throw, errcode=3', 'Lua syntax error. Check the structure of your statements.')
        .replace('throw, errcode=2', 'Lua runtime error.')
    }
    status = 1
  }
  return {
    ok: status === 0, stdout: streams[0],
    stderr: streams[1] || (status ? 'Exit status ' + status : '')
  }
}
