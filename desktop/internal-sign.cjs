const { execFileSync } = require('node:child_process')
const { join } = require('node:path')

exports.sign = async ({path}) => {
  execFileSync(process.env.COMPLIERZ_PYTHON, [
    join(__dirname, '../scripts/windows-internal.py'), '--sign', path
  ], {stdio: 'inherit',windowsHide:true})
}
