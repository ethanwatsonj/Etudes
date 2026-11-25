/// <reference types="vite/client" />

import type { EtudesApi } from './lib/ipc'

declare global {
  interface Window {
    etudes: EtudesApi
  }
}

export {}
