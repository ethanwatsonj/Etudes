import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  SECRET_SLOTS,
  type SecretSlotId,
  type SecretStatus,
  type SecretsEncryptionInfo
} from '../../../src/types/secrets'

interface SecretIndexEntry {
  updatedAt: string
}

type SecretIndex = Partial<Record<SecretSlotId, SecretIndexEntry>>

function secretsDir(): string {
  return join(app.getPath('userData'), 'secrets')
}

function indexPath(): string {
  return join(secretsDir(), 'index.json')
}

function blobPath(id: SecretSlotId): string {
  // Slot ids use dots; flatten for filesystem safety
  const safe = id.replace(/[^a-zA-Z0-9._-]/g, '_')
  return join(secretsDir(), `${safe}.bin`)
}

function ensureSecretsDir(): void {
  mkdirSync(secretsDir(), { recursive: true })
}

function readIndex(): SecretIndex {
  try {
    return JSON.parse(readFileSync(indexPath(), 'utf8')) as SecretIndex
  } catch {
    return {}
  }
}

function writeIndex(index: SecretIndex): void {
  ensureSecretsDir()
  writeFileSync(indexPath(), JSON.stringify(index, null, 2), 'utf8')
}

export function getEncryptionInfo(): SecretsEncryptionInfo {
  try {
    if (!safeStorage.isEncryptionAvailable()) {
      return {
        available: false,
        reason: 'OS encryption (safeStorage) is unavailable on this machine'
      }
    }
    return { available: true, reason: null }
  } catch {
    return { available: false, reason: 'safeStorage could not be initialized' }
  }
}

export function listSecretStatuses(): SecretStatus[] {
  const index = readIndex()
  return SECRET_SLOTS.map((id) => {
    const entry = index[id]
    const configured = Boolean(entry && existsSync(blobPath(id)))
    return {
      id,
      configured,
      updatedAt: configured ? (entry?.updatedAt ?? null) : null
    }
  })
}

export function hasSecret(id: SecretSlotId): boolean {
  if (!SECRET_SLOTS.includes(id)) return false
  const index = readIndex()
  return Boolean(index[id] && existsSync(blobPath(id)))
}

/**
 * Persist a secret with Electron safeStorage. Never write plaintext to disk.
 * Returns false when encryption is unavailable or the slot id is unknown.
 */
export function setSecret(id: SecretSlotId, value: string): { ok: true } | { ok: false; reason: string } {
  if (!SECRET_SLOTS.includes(id)) {
    return { ok: false, reason: `Unknown secret slot: ${id}` }
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return { ok: false, reason: 'Secret value is empty' }
  }
  const enc = getEncryptionInfo()
  if (!enc.available) {
    return { ok: false, reason: enc.reason ?? 'Encryption unavailable' }
  }

  ensureSecretsDir()
  const encrypted = safeStorage.encryptString(trimmed)
  writeFileSync(blobPath(id), encrypted)

  const index = readIndex()
  index[id] = { updatedAt: new Date().toISOString() }
  writeIndex(index)
  return { ok: true }
}

export function deleteSecret(id: SecretSlotId): { ok: true } | { ok: false; reason: string } {
  if (!SECRET_SLOTS.includes(id)) {
    return { ok: false, reason: `Unknown secret slot: ${id}` }
  }
  const path = blobPath(id)
  if (existsSync(path)) {
    unlinkSync(path)
  }
  const index = readIndex()
  delete index[id]
  writeIndex(index)
  return { ok: true }
}

/**
 * Main-process only — decrypt for future provider adapters.
 * Never expose over IPC to the renderer.
 */
export function readSecret(id: SecretSlotId): string | null {
  if (!hasSecret(id)) return null
  const enc = getEncryptionInfo()
  if (!enc.available) return null
  try {
    const buf = readFileSync(blobPath(id))
    return safeStorage.decryptString(buf)
  } catch {
    return null
  }
}
