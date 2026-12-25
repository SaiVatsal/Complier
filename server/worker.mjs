import { parentPort, workerData } from 'node:worker_threads'
import { readFile } from 'node:fs/promises'
import { run } from '../engine/run.mjs'
parentPort.postMessage(await run(workerData, language =>
  readFile(new URL(`../node_modules/@antonz/${language}-wasi/dist/${language}.wasm`, import.meta.url))))
