import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-cjs-release-sync'
import { runWasi } from './wasi.mjs'

async function javascript(code, stdin, write) {
  const engine = await newQuickJSWASMModuleFromVariant(variant.default || variant)
  const vm = engine.newContext()
  vm.runtime.setMemoryLimit(24 * 1024 * 1024)
  vm.runtime.setMaxStackSize(512 * 1024)
  const deadline = Date.now() + 2000
  vm.runtime.setInterruptHandler(() => Date.now() > deadline)
  let exceeded = false
  try {
    const log = vm.newFunction('print', (line) => {
      if (exceeded) return
      try { write(vm.getString(line) + '\n') }
      catch { exceeded = true; vm.runtime.setInterruptHandler(() => true) }
    })
    vm.setProp(vm.global, 'print', log)
    log.dispose()
    const init = vm.evalCode(`
      globalThis.console = {log: (...args) => print(args.map(item =>
        typeof item === 'object' ? JSON.stringify(item) : String(item)).join(' '))}
      globalThis.readline = (() => {
        const lines = ${JSON.stringify(stdin.split(/\r?\n/))}
        return () => lines.shift() ?? ''
      })()`, 'setup.js')
    vm.unwrapResult(init).dispose()
    const result = vm.evalCode(code, 'main.js', { type: 'global' })
    if (result.error) {
      const error = vm.dump(result.error)
      result.error.dispose()
      if (exceeded) throw new Error('Output limit exceeded.')
      if (error?.message === 'interrupted') throw new Error('Time limit exceeded.')
      throw new Error(error?.message ? `${error.name}: ${error.message}\n${error.stack || ''}` : String(error))
    }
    result.value.dispose()
    const jobs = vm.runtime.executePendingJobs(10000)
    if (jobs.error) {
      const error = vm.dump(jobs.error)
      jobs.error.dispose()
      throw new Error(error?.message || 'Promise job failed.')
    }
    if (vm.runtime.hasPendingJob()) throw new Error('Promise job limit exceeded.')
    if (exceeded) throw new Error('Output limit exceeded.')
  } finally {
    vm.dispose()
  }
}

export async function run({language, code, stdin = ''}, load) {
  let stdout = ''
  function write(chunk) {
    if (stdout.length + chunk.length > 32768) throw new Error('Output limit exceeded.')
    stdout += chunk
  }
  try {
    if (language === 'python' || language === 'lua') {
      return await runWasi(language, code, stdin, await load(language))
    }
    if (language === 'typescript') {
      const { transform } = await import('sucrase')
      code = transform(code, {transforms: ['typescript'], disableESTransforms: true}).code
    } else if (language !== 'javascript') throw new Error('Unsupported language.')
    await javascript(code, stdin, write)
    return { ok: true, stdout, stderr: '' }
  } catch (err) {
    return { ok: false, stdout, stderr: String(err.message).slice(0, 4096) }
  }
}
