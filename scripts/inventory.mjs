import { readFile,writeFile } from 'node:fs/promises'
const {packages} = JSON.parse(await readFile('package-lock.json'))
const rows = ['Package\tVersion\tManifest license\tInstallation path\tSource']
for(const [dir,pkg] of Object.entries(packages)) {
  if (!dir) continue
  rows.push([dir.split('node_modules/').pop(),pkg.version,pkg.license || 'See package',dir,pkg.resolved].join('\t'))
}
await writeFile('docs/dependencies.tsv',rows.join('\n')+'\n')
console.log('Lockfile entries:',rows.length-1)
