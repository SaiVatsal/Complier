const { app, BrowserWindow, dialog, Menu, nativeTheme, net, protocol, session } = require('electron')
const { readdirSync } = require('node:fs')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')

const startURL = 'complierz://app/index.html'
app.setName('Complierz')
protocol.registerSchemesAsPrivileged([{
  scheme: 'complierz',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}])

function serveAssets() {
  // Only exact URLs from the flat build directory can resolve to files.
  const dist = join(app.getAppPath(), 'dist')
  const assets = new Map()
  for (const entry of readdirSync(dist, { withFileTypes: true })) {
    if (entry.isFile()) {
      assets.set('/' + encodeURIComponent(entry.name), pathToFileURL(join(dist, entry.name)).href)
    }
  }
  protocol.handle('complierz', request => {
    const url = new URL(request.url)
    const asset = assets.get(url.pathname)
    if (request.method !== 'GET' || url.host !== 'app' || url.username || url.password || !asset) {
      return new Response(null, { status: 404 })
    }
    return net.fetch(asset)
  })
}

function restrictPermissions() {
  // Copy and the optional API connection still require the renderer's CSP and CORS checks.
  const allowed = new Set(['clipboard-sanitized-write', 'loopback-network', 'local-network-access', 'local-network'])
  const canUse = (contents, permission) => contents?.getURL() === startURL && allowed.has(permission)
  session.defaultSession.setPermissionCheckHandler(canUse)
  session.defaultSession.setPermissionRequestHandler((contents, permission, respond, details) => {
    respond(details.isMainFrame && canUse(contents, permission))
  })
}

app.whenReady().then(async () => {
  app.setAppUserModelId('app.complierz.desktop')
  nativeTheme.themeSource = 'dark'
  Menu.setApplicationMenu(null)
  serveAssets()
  restrictPermissions()

  const window = new BrowserWindow({
    title: 'Complierz',
    icon: join(__dirname, 'icon.ico'),
    backgroundColor: '#111216',
    width: 1380,
    height: 900,
    minWidth: 640,
    minHeight: 480,
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  window.once('ready-to-show', () => window.show())
  await window.loadURL(startURL)
}).catch(error => {
  dialog.showErrorBox('Could not open Complierz', error.message)
  app.exit(1)
})

app.on('window-all-closed', () => app.quit())
