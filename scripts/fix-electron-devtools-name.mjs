#!/usr/bin/env node
/**
 * Unpackaged `npm run dev` launches node_modules/.../Electron.app, so macOS Dock
 * shows "Electron" from Info.plist regardless of app.setName / productName.
 * Patch CFBundleName + CFBundleDisplayName to the electron-builder productName.
 *
 * Safe: does not rename the binary or CFBundleExecutable (electron path stays valid).
 * Re-run after every electron install (postinstall) and before dev.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const pkg = require('../package.json')
const productName = pkg.build?.productName || 'Etudes'

if (process.platform !== 'darwin') {
  process.exit(0)
}

let electronBinary
try {
  electronBinary = require('electron')
} catch {
  console.warn('[fix-electron-name] electron not installed — skip')
  process.exit(0)
}

if (typeof electronBinary !== 'string' || !electronBinary) {
  console.warn('[fix-electron-name] unexpected electron export — skip')
  process.exit(0)
}

const appBundle = resolve(dirname(electronBinary), '../..')
const plist = join(appBundle, 'Contents', 'Info.plist')

if (!existsSync(plist) || !appBundle.endsWith('.app')) {
  console.warn('[fix-electron-name] Electron.app Info.plist missing — skip')
  process.exit(0)
}

function plistGet(key) {
  try {
    return execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plist], {
      encoding: 'utf8'
    }).trim()
  } catch {
    return null
  }
}

function plistSet(key, value) {
  const current = plistGet(key)
  if (current === null) {
    execFileSync('/usr/libexec/PlistBuddy', ['-c', `Add :${key} string ${value}`, plist])
    return
  }
  if (current === value) return
  execFileSync('/usr/libexec/PlistBuddy', ['-c', `Set :${key} ${value}`, plist])
}

plistSet('CFBundleName', productName)
plistSet('CFBundleDisplayName', productName)

// Nudge Launch Services so Dock picks up the new display name.
try {
  execFileSync(
    '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister',
    ['-f', appBundle],
    { stdio: 'ignore' }
  )
} catch {
  // lsregister path can vary; patch still applies on next launch.
}

console.log(`[fix-electron-name] ${appBundle} → ${productName}`)
