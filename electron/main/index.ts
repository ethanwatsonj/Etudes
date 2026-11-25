import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { registerIpc } from './ipc'
import { readPrefs, ensureSchema } from './fs/data-root'
import { startWatching, stopWatching } from './fs/watcher'
import {
  registerMediaProtocolHandler,
  registerMediaSchemePrivileged
} from './media-protocol'

// Custom media scheme privileges must be registered before ready.
registerMediaSchemePrivileged()

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 800,
    minHeight: 560,
    // Cursor-style: hide the native titlebar strip under traffic lights so
    // content is flush to the window top. Real macOS lights stay; drag via
    // unused rail chrome (app-drag), not an empty full-width bar.
    title: '',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 18 },
    backgroundColor: '#f7f7f5',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // Keep the native bar title blank if the document <title> tries to set it.
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault()
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  registerMediaProtocolHandler()
  registerIpc()

  const prefs = readPrefs()
  if (prefs.dataRoot) {
    try {
      ensureSchema(prefs.dataRoot)
      startWatching(prefs.dataRoot)
    } catch {
      // first-run / missing folder handled in renderer onboarding
    }
  }

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  stopWatching()
  if (process.platform !== 'darwin') app.quit()
})
