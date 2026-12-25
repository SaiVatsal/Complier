const thumbprint = process.env.COMPLIERZ_PUBLISHER_THUMBPRINT || ''
const timestamp = process.env.COMPLIERZ_TIMESTAMP_URL
if (!/^[A-Fa-f0-9]{40}$/.test(thumbprint) || !timestamp || new URL(timestamp).protocol !== 'https:')
  throw new Error('Configure a Windows certificate thumbprint and HTTPS timestamp URL.')

module.exports = {
  extends: './desktop/builder.yml',
  directories: {output:'release/publisher'},
  forceCodeSigning: true,
  win: {signExecutable: true, signtoolOptions:{
    signingHashAlgorithms:['sha256'], certificateSha1:thumbprint,
    rfc3161TimeStampServer:timestamp, timeStampServer:timestamp
  }}
}
