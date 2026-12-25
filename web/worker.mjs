import { run } from '../engine/run.mjs'

self.onmessage = async ({data}) => {
  const result = await run(data, () => data.runtime)
  self.postMessage(result)
}
