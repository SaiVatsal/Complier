import { createApp } from './http.mjs'

import { serviceOptions } from './config.mjs'

const { HOST = '127.0.0.1', PORT = '8787' } = process.env
createApp(serviceOptions(process.env))
  .listen(Number(PORT), HOST, () => console.log('Complierz listening on http://' + HOST + ':' + PORT))
