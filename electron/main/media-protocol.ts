import { protocol } from 'electron'
import { createReadStream, existsSync, statSync } from 'fs'
import { extname } from 'path'
import { Readable } from 'stream'
import {
  MEDIA_SCHEME,
  resolveICloudAbsolute,
  resolveMediaAbsolute
} from './fs/media-io'

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff',
  '.caf': 'audio/x-caf',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo'
}

/** Must run before app.whenReady(). */
export function registerMediaSchemePrivileged(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        bypassCSP: true,
        corsEnabled: true
      }
    }
  ])
}

function relativeFromRequestUrl(requestUrl: string): string | null {
  try {
    const u = new URL(requestUrl)
    if (u.protocol !== `${MEDIA_SCHEME}:`) return null
    const host = decodeURIComponent(u.hostname)
    const rest = u.pathname
      .split('/')
      .filter(Boolean)
      .map((s) => decodeURIComponent(s))
      .join('/')
    if (!host) return rest || null
    return rest ? `${host}/${rest}` : host
  } catch {
    return null
  }
}

function resolveServableAbsolute(rel: string): string | null {
  // Prefer iCloud Drive (primary Media browser). Fall back to data-root media/ for organize.
  const icloud = resolveICloudAbsolute(rel)
  if (icloud) return icloud
  try {
    return resolveMediaAbsolute(rel)
  } catch {
    return null
  }
}

/** Register file handler after app ready. Serves under iCloud root or `{dataRoot}/media/`. */
export function registerMediaProtocolHandler(): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    const rel = relativeFromRequestUrl(request.url)
    if (!rel) {
      return new Response('Bad request', { status: 400 })
    }
    let abs: string | null
    try {
      abs = resolveServableAbsolute(rel)
    } catch {
      return new Response('Root not ready', { status: 503 })
    }
    if (!abs || !existsSync(abs)) {
      return new Response('Not found', { status: 404 })
    }
    try {
      const st = statSync(abs)
      if (!st.isFile()) {
        return new Response('Not a file', { status: 404 })
      }
      const mime = MIME[extname(abs).toLowerCase()] ?? 'application/octet-stream'
      // Streaming a cloud-only file triggers File Provider download for this file only.
      const nodeStream = createReadStream(abs)
      const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream
      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Type': mime,
          'Content-Length': String(st.size),
          'Cache-Control': 'no-cache'
        }
      })
    } catch {
      return new Response('Read error', { status: 500 })
    }
  })
}
