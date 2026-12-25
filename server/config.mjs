export function serviceOptions(env) {
  const {HOST = '127.0.0.1', PUBLIC_ORIGIN = '', API_TOKEN = '', API_TOKENS = '',
    SERVER_EXECUTION, OLLAMA_MODEL = ''} = env
  const remote = HOST !== '127.0.0.1' || Boolean(PUBLIC_ORIGIN)
  if (PUBLIC_ORIGIN && (!PUBLIC_ORIGIN.startsWith('https://') || new URL(PUBLIC_ORIGIN).origin !== PUBLIC_ORIGIN))
    throw new Error('PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash.')
  if (API_TOKEN && API_TOKENS) throw new Error('Choose either API_TOKEN or API_TOKENS.')
  const tokens = API_TOKENS ? API_TOKENS.split(',') : []
  const credentials = API_TOKEN ? [API_TOKEN] : tokens
  if ((remote && !credentials.length) || credentials.length > 128 ||
      credentials.some(value => !/^[!-~]{32,256}$/.test(value)) ||
      new Set(credentials).size !== credentials.length)
    throw new Error('Use unique access tokens, 32 to 256 printable ASCII characters each.')
  if (SERVER_EXECUTION !== undefined && !['true','false'].includes(SERVER_EXECUTION))
    throw new Error('SERVER_EXECUTION must be true or false.')
  return {token:API_TOKEN,tokens,model:OLLAMA_MODEL,origin:PUBLIC_ORIGIN,
    allowRun:SERVER_EXECUTION === undefined ? !remote : SERVER_EXECUTION === 'true'}
}
