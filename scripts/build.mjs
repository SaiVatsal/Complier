import { build } from 'esbuild'
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { Resvg } from '@resvg/resvg-js'
import { notices } from './licenses.mjs'

await mkdir('dist',{recursive:true})
await mkdir('desktop',{recursive:true})
const png = new Resvg(await readFile('web/icon.svg')).render().asPng()
const header = Buffer.from('00000100010000000000010020000000000016000000','hex')
header.writeUInt32LE(png.length,14)
await writeFile('desktop/icon.ico',Buffer.concat([header,png]))
await writeFile('dist/icon.png',png)
await copyFile('web/index.html','dist/index.html')
for (const lang of ['lua','python'])
  await copyFile('node_modules/@antonz/' + lang + '-wasi/dist/' + lang + '.wasm','dist/' + lang + '.wasm')
for (const font of ['inter','jetbrains-mono'])
  await copyFile('node_modules/@fontsource-variable/' + font + '/files/' + font + '-latin-wght-normal.woff2','dist/' + font + '.woff2')
const bundle = await build({
  entryPoints:['web/app.mjs','web/worker.mjs'],outdir:'dist',bundle:true,format:'iife',
  minify:true,metafile:true,platform:'browser',target:'chrome110',logLevel:'info',
  define:{'process.env.NODE_ENV':'"production"'},
  external:['fs','path','node:fs','node:path','*.woff2'], legalComments:'inline'
})
await notices(bundle.metafile)
