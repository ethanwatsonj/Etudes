/** Local Tagalog TTS via the system speech synthesizer (no network). */

function voices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !window.speechSynthesis) return []
  return window.speechSynthesis.getVoices()
}

/** Prefer Filipino/Tagalog system voices when the OS has one. */
export function pickTagalogVoice(): SpeechSynthesisVoice | null {
  const list = voices()
  const exact = list.find((v) => /^fil(-|$)/i.test(v.lang) || /^tl(-|$)/i.test(v.lang))
  if (exact) return exact
  const named = list.find((v) => /filipino|tagalog/i.test(v.name))
  return named ?? null
}

export function isSpeechAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined'
}

export function stopSpeaking(): void {
  if (!isSpeechAvailable()) return
  window.speechSynthesis.cancel()
}

/**
 * Speak a Tagalog phrase. Resolves when utterance ends (or immediately if unsupported).
 * Mac often lacks a fil/tl voice — we still set lang so the engine can approximate.
 */
export function speakTagalog(text: string, opts?: { rate?: number }): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed) return Promise.resolve()
  if (!isSpeechAvailable()) return Promise.resolve()

  return new Promise((resolve) => {
    window.speechSynthesis.cancel()

    // Chrome/Electron sometimes return [] until voiceschanged.
    const run = (): void => {
      const utterance = new SpeechSynthesisUtterance(trimmed)
      const voice = pickTagalogVoice()
      if (voice) {
        utterance.voice = voice
        utterance.lang = voice.lang
      } else {
        utterance.lang = 'fil-PH'
      }
      utterance.rate = opts?.rate ?? 0.92
      utterance.pitch = 1
      utterance.onend = () => resolve()
      utterance.onerror = () => resolve()
      window.speechSynthesis.speak(utterance)
    }

    if (voices().length === 0) {
      const once = (): void => {
        window.speechSynthesis.removeEventListener('voiceschanged', once)
        run()
      }
      window.speechSynthesis.addEventListener('voiceschanged', once)
      // Fallback if voiceschanged never fires.
      window.setTimeout(() => {
        window.speechSynthesis.removeEventListener('voiceschanged', once)
        run()
      }, 250)
      return
    }
    run()
  })
}
