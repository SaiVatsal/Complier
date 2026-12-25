import { Worker } from 'node:worker_threads'

export function execute(job, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
      workerData: job, env: {}, execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 96, stackSizeMb: 4 }
    })
    const timer = setTimeout(() => finish({ ok: false, stdout: '', stderr: 'Time limit exceeded.' }), timeout)
    let done = false
    function finish(result) {
      if (done) return
      done = true
      clearTimeout(timer)
      worker.terminate().then(() => resolve(result), reject)
    }
    worker.once('message', finish)
    worker.once('error', () => finish({ ok: false, stdout: '', stderr: 'Worker failed.' }))
    worker.once('exit', () => finish({ ok: false, stdout: '', stderr: 'Worker stopped.' }))
  })
}
