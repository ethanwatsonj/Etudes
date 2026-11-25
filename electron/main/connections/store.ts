import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  CONNECTION_PROVIDERS,
  type ConnectionActionResult,
  type ConnectionProviderId,
  type ConnectionStatus
} from '../../../src/types/connections'

interface ConnectionRecord {
  connected: boolean
  /** Local stub until real Google OAuth lands */
  stub: boolean
  accountLabel: string | null
  connectedAt: string | null
}

type ConnectionIndex = Partial<Record<ConnectionProviderId, ConnectionRecord>>

function connectionsDir(): string {
  return join(app.getPath('userData'), 'connections')
}

function indexPath(): string {
  return join(connectionsDir(), 'index.json')
}

function ensureConnectionsDir(): void {
  mkdirSync(connectionsDir(), { recursive: true })
}

function readIndex(): ConnectionIndex {
  try {
    return JSON.parse(readFileSync(indexPath(), 'utf8')) as ConnectionIndex
  } catch {
    return {}
  }
}

function writeIndex(index: ConnectionIndex): void {
  ensureConnectionsDir()
  writeFileSync(indexPath(), JSON.stringify(index, null, 2), 'utf8')
}

/** Electron: ETUDES_GOOGLE_CLIENT_ID enables real OAuth wiring later. */
export function isGoogleOauthConfigured(): boolean {
  const id = process.env.ETUDES_GOOGLE_CLIENT_ID?.trim()
  return Boolean(id)
}

function oauthConfiguredFor(id: ConnectionProviderId): boolean {
  if (id === 'google') return isGoogleOauthConfigured()
  return false
}

function detailFor(id: ConnectionProviderId, record: ConnectionRecord | undefined): string {
  const oauth = oauthConfiguredFor(id)
  if (record?.connected) {
    if (!oauth) {
      return 'Local stub — not a real Google account. Set ETUDES_GOOGLE_CLIENT_ID to enable OAuth.'
    }
    return 'Local stub session — full Google OAuth flow not wired yet.'
  }
  if (!oauth) {
    return 'OAuth client not configured — Connect uses a local stub until ETUDES_GOOGLE_CLIENT_ID is set.'
  }
  return 'Ready for Google sign-in once the OAuth flow is wired.'
}

function toStatus(id: ConnectionProviderId, record: ConnectionRecord | undefined): ConnectionStatus {
  const connected = Boolean(record?.connected)
  return {
    id,
    connected,
    oauthConfigured: oauthConfiguredFor(id),
    accountLabel: connected ? (record?.accountLabel ?? 'Google (stub)') : null,
    connectedAt: connected ? (record?.connectedAt ?? null) : null,
    detail: detailFor(id, record)
  }
}

export function listConnectionStatuses(): ConnectionStatus[] {
  const index = readIndex()
  return CONNECTION_PROVIDERS.map((id) => toStatus(id, index[id]))
}

export function getConnectionStatus(id: ConnectionProviderId): ConnectionStatus {
  if (!CONNECTION_PROVIDERS.includes(id)) {
    return {
      id,
      connected: false,
      oauthConfigured: false,
      accountLabel: null,
      connectedAt: null,
      detail: `Unknown connection provider: ${id}`
    }
  }
  const index = readIndex()
  return toStatus(id, index[id])
}

/**
 * Stub connect — persists a local session marker. Real Google OAuth replaces this
 * when ETUDES_GOOGLE_CLIENT_ID is set and the browser/PKCE flow is wired.
 */
export function connectProvider(id: ConnectionProviderId): ConnectionActionResult {
  if (!CONNECTION_PROVIDERS.includes(id)) {
    return {
      ok: false,
      reason: `Unknown connection provider: ${id}`,
      status: getConnectionStatus(id)
    }
  }

  const now = new Date().toISOString()
  const oauth = oauthConfiguredFor(id)
  const record: ConnectionRecord = {
    connected: true,
    stub: true,
    accountLabel: oauth ? 'Google (stub)' : 'Google (stub — OAuth not configured)',
    connectedAt: now
  }

  const index = readIndex()
  index[id] = record
  writeIndex(index)

  const status = toStatus(id, record)
  return { ok: true, status }
}

export function disconnectProvider(id: ConnectionProviderId): ConnectionActionResult {
  if (!CONNECTION_PROVIDERS.includes(id)) {
    return {
      ok: false,
      reason: `Unknown connection provider: ${id}`,
      status: getConnectionStatus(id)
    }
  }

  const index = readIndex()
  delete index[id]
  if (existsSync(indexPath()) || Object.keys(index).length > 0) {
    writeIndex(index)
  } else {
    writeIndex({})
  }

  return { ok: true, status: toStatus(id, undefined) }
}
