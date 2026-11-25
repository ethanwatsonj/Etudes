import { app, BrowserWindow, nativeImage, shell } from 'electron'
import { existsSync } from 'fs'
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

/** App icon for Dock (dev) and BrowserWindow; packaged macOS uses resources/icon.icns. */
function resolveAppIconPath(): string | null {
  const candidates = [
    join(__dirname, '../../resources/icon.png'),
    join(process.resourcesPath, 'icon.png'),
    join(app.getAppPath(), 'resources/icon.png')
  ]
  return candidates.find((p) => existsSync(p)) ?? null
}

function createWindow(): void {
  const iconPath = resolveAppIconPath()
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 800,
    minHeight: 560,
    // No titlebar strip, no traffic lights — content flush to the window top.
    // Window drag via unused rail chrome (app-drag); close/minimize via shortcuts.
    title: '',
    titleBarStyle: 'hidden',
    backgroundColor: '#f7f7f5',
    show: false,
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // Hide the red/yellow/green buttons entirely (macOS).
  mainWindow.setWindowButtonVisibility(false)

  // Keep the native bar title blank if the document <title> tries to set it.
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault()
  })

  mainWindow.on('ready-to-show', () => {
    // Dev launches as "Electron" in the Dock — steal focus so the window isn't buried.
    if (process.platform === 'darwin') {
      app.focus({ steal: true })
      app.dock?.bounce('informational')
    }
    mainWindow?.show()
    mainWindow?.focus()
    mainWindow?.moveTop()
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

  // Dev Dock icon (packaged apps use the .icns in the app bundle).
  // Menu bar may still say "Electron" in unpackaged dev — Dock tile uses this icon.
  if (process.platform === 'darwin') {
    app.setName('Etudes')
    const iconPath = resolveAppIconPath()
    if (iconPath) {
      const img = nativeImage.createFromPath(iconPath)
      if (!img.isEmpty()) app.dock?.setIcon(img)
    }
    app.dock?.show()
  }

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
