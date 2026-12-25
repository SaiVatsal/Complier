import {readFile,writeFile,readdir} from 'node:fs/promises'
export async function notices(meta) {
  const dirs = new Set(['node_modules/@fontsource-variable/inter','node_modules/@fontsource-variable/jetbrains-mono',
    'node_modules/@antonz/lua-wasi','node_modules/@antonz/python-wasi'])
  for (const input of Object.keys(meta.inputs)) {
    const dir = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]
    if (dir) dirs.add(dir)
  }
  const content = ['Complierz third-party notices','See docs/DEPENDENCIES.md for runtime and build details.']
  for (const dir of [...dirs].sort()) {
    const pkg = JSON.parse(await readFile(dir + '/package.json'))
    content.push(pkg.name + ' ' + pkg.version + ' | ' + pkg.license)
    for (const file of await readdir(dir)) {
      if (/^(licen[cs]e|copying|notice)(\..*|-.*)?$/i.test(file))
        content.push(await readFile(dir + '/' + file,'utf8'))
    }
  }
  for (const file of await readdir('licenses')) {
    content.push(file, await readFile('licenses/' + file,'utf8'))
  }
  await writeFile('dist/THIRD-PARTY.txt',content.join('\n\n'))
}
