/**
 * Ethan-specific Tagalog listen/speak path.
 * Phrases are original lesson copy for Etudes — not Duolingo text.
 * Vocabulary checked against free references (cited per lesson):
 * - Wiktionary Tagalog entries (CC BY-SA)
 * - Tagalog.com free word lists / phrase notes
 * - TagalogLang.com free grammar/phrase pages
 * Audio: prefer system TTS; Forvo can be opened from Resources for native clips.
 */

export type LessonKind = 'listen' | 'speak'

export interface LessonSource {
  label: string
  url: string
}

export interface LessonItem {
  id: string
  /** Phrase to hear and say aloud. */
  tl: string
  /** Meaning — hidden until the learner peeks. */
  en: string
  /** Light “wondering” cue — conversational prompt, not a quiz. */
  wonder?: string
}

export interface Lesson {
  id: string
  unitId: string
  title: string
  blurb: string
  kind: LessonKind
  items: LessonItem[]
  sources: LessonSource[]
}

export interface PathUnit {
  id: string
  sectionId: string
  order: number
  title: string
  /** Short goal line for the unit banner. */
  goal: string
  lessonIds: string[]
}

export interface PathSection {
  id: string
  order: number
  title: string
  blurb: string
}

const SRC = {
  wiktionary: (page: string): LessonSource => ({
    label: `Wiktionary · ${page}`,
    url: `https://en.wiktionary.org/wiki/${encodeURIComponent(page)}`
  }),
  tagalogCom: (path: string, label: string): LessonSource => ({
    label: `Tagalog.com · ${label}`,
    url: `https://www.tagalog.com/${path}`
  }),
  tagalogLang: (path: string, label: string): LessonSource => ({
    label: `TagalogLang · ${label}`,
    url: `https://www.tagaloglang.com/${path}`
  }),
  forvo: {
    label: 'Forvo · Tagalog pronunciations (optional native audio)',
    url: 'https://forvo.com/languages/tl/'
  }
} as const

export const TAGALOG_SECTIONS: PathSection[] = [
  {
    id: 's1',
    order: 1,
    title: 'With people',
    blurb: 'Greet, care, family — Ethan’s everyday voice.'
  },
  {
    id: 's2',
    order: 2,
    title: 'Out in the PH',
    blurb: 'Market, rides, pesos — travel & daily life.'
  }
]

export const TAGALOG_UNITS: PathUnit[] = [
  {
    id: 'u1',
    sectionId: 's1',
    order: 1,
    title: 'Hello & care',
    goal: 'Open a day with warm Tagalog',
    lessonIds: ['u1-listen', 'u1-speak']
  },
  {
    id: 'u2',
    sectionId: 's1',
    order: 2,
    title: 'Family circle',
    goal: 'Talk about people at home',
    lessonIds: ['u2-listen', 'u2-speak']
  },
  {
    id: 'u3',
    sectionId: 's1',
    order: 3,
    title: 'Soft asks',
    goal: 'Slow down, clarify, thank',
    lessonIds: ['u3-listen', 'u3-speak']
  },
  {
    id: 'u4',
    sectionId: 's2',
    order: 4,
    title: 'Food & market',
    goal: 'Order, price, taste',
    lessonIds: ['u4-listen', 'u4-speak']
  },
  {
    id: 'u5',
    sectionId: 's2',
    order: 5,
    title: 'Getting around',
    goal: 'Jeep, grab, directions',
    lessonIds: ['u5-listen', 'u5-speak']
  },
  {
    id: 'u6',
    sectionId: 's2',
    order: 6,
    title: 'Numbers & pesos',
    goal: 'Count and pay out loud',
    lessonIds: ['u6-listen', 'u6-speak']
  }
]

export const TAGALOG_LESSONS: Lesson[] = [
  {
    id: 'u1-listen',
    unitId: 'u1',
    title: 'Hear greetings',
    blurb: 'Listen first — feel the rhythm of kumusta.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('kumusta'),
      SRC.wiktionary('salamat'),
      SRC.tagalogLang('magandang-umaga/', 'Magandang umaga'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u1l1',
        tl: 'Kumusta?',
        en: 'How are you? / Hi',
        wonder: 'Wondering how to open any chat in Tagalog?'
      },
      { id: 'u1l2', tl: 'Magandang umaga.', en: 'Good morning.' },
      { id: 'u1l3', tl: 'Magandang hapon.', en: 'Good afternoon.' },
      { id: 'u1l4', tl: 'Magandang gabi.', en: 'Good evening.' },
      { id: 'u1l5', tl: 'Salamat.', en: 'Thank you.' },
      { id: 'u1l6', tl: 'Walang anuman.', en: "You're welcome." },
      { id: 'u1l7', tl: 'Ingat.', en: 'Take care.' },
      { id: 'u1l8', tl: 'Paalam.', en: 'Goodbye.' }
    ]
  },
  {
    id: 'u1-speak',
    unitId: 'u1',
    title: 'Say hello aloud',
    blurb: 'Same warmth — your voice this time.',
    kind: 'speak',
    sources: [
      SRC.wiktionary('pasensya'),
      SRC.tagalogCom('', 'Tagalog.com free reference'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u1s1',
        tl: 'Kumusta ka?',
        en: 'How are you?',
        wonder: 'Wondering what you’d say to a friend after landing?'
      },
      { id: 'u1s2', tl: 'Mabuti naman.', en: "I'm fine." },
      { id: 'u1s3', tl: 'Maraming salamat.', en: 'Thank you very much.' },
      { id: 'u1s4', tl: 'Oo.', en: 'Yes.' },
      { id: 'u1s5', tl: 'Hindi.', en: 'No.' },
      { id: 'u1s6', tl: 'Pasensya na.', en: 'Sorry / excuse me.' },
      { id: 'u1s7', tl: 'Sige.', en: 'Okay / go ahead.' },
      { id: 'u1s8', tl: 'Hanggang sa muli.', en: 'Until next time.' }
    ]
  },
  {
    id: 'u2-listen',
    unitId: 'u2',
    title: 'Hear family words',
    blurb: 'Nanay, tatay, kapatid — listen for the soft a.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('nanay'),
      SRC.wiktionary('tatay'),
      SRC.wiktionary('kapatid'),
      SRC.tagalogLang('family-members/', 'Family members'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u2l1',
        tl: 'Ito ang nanay ko.',
        en: 'This is my mom.',
        wonder: 'Wondering how you’d introduce your mom?'
      },
      { id: 'u2l2', tl: 'Ito ang tatay ko.', en: 'This is my dad.' },
      { id: 'u2l3', tl: 'Kapatid ko siya.', en: 'That’s my sibling.' },
      { id: 'u2l4', tl: 'Ate.', en: 'Older sister (also polite to women).' },
      { id: 'u2l5', tl: 'Kuya.', en: 'Older brother (also polite to men).' },
      { id: 'u2l6', tl: 'Lola.', en: 'Grandmother.' },
      { id: 'u2l7', tl: 'Lolo.', en: 'Grandfather.' },
      { id: 'u2l8', tl: 'Pamilya.', en: 'Family.' }
    ]
  },
  {
    id: 'u2-speak',
    unitId: 'u2',
    title: 'Talk family',
    blurb: 'Say who is who — keep it gentle.',
    kind: 'speak',
    sources: [SRC.wiktionary('asawa'), SRC.wiktionary('anak'), SRC.forvo],
    items: [
      {
        id: 'u2s1',
        tl: 'May asawa ka ba?',
        en: 'Do you have a spouse?',
        wonder: 'Wondering how to ask about someone’s home life politely?'
      },
      { id: 'u2s2', tl: 'Anak ko ito.', en: 'This is my child.' },
      { id: 'u2s3', tl: 'Mahal ko ang pamilya ko.', en: 'I love my family.' },
      { id: 'u2s4', tl: 'Nasa bahay sila.', en: 'They are at home.' },
      { id: 'u2s5', tl: 'Tito ko.', en: 'My uncle.' },
      { id: 'u2s6', tl: 'Tita ko.', en: 'My aunt.' },
      { id: 'u2s7', tl: 'Pinsan.', en: 'Cousin.' },
      { id: 'u2s8', tl: 'Masaya ang bahay.', en: 'The house is happy / lively.' }
    ]
  },
  {
    id: 'u3-listen',
    unitId: 'u3',
    title: 'Hear soft asks',
    blurb: 'Please, again, slower — survival politeness.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('paki'),
      SRC.tagalogLang('please/', 'Please / paki-'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u3l1',
        tl: 'Pakiulit nga.',
        en: 'Please say that again.',
        wonder: 'Wondering what to say when you missed a word?'
      },
      { id: 'u3l2', tl: 'Bagalhunina mo.', en: 'Please speak slowly.' },
      { id: 'u3l3', tl: 'Hindi ko naiintindihan.', en: "I don't understand." },
      { id: 'u3l4', tl: 'Naiintindihan ko.', en: 'I understand.' },
      { id: 'u3l5', tl: 'Sandali lang.', en: 'Just a moment.' },
      { id: 'u3l6', tl: 'Tulungan mo ako.', en: 'Help me.' },
      { id: 'u3l7', tl: 'Tama ba?', en: 'Is that right?' },
      { id: 'u3l8', tl: 'Okay lang.', en: "It's okay." }
    ]
  },
  {
    id: 'u3-speak',
    unitId: 'u3',
    title: 'Ask softly',
    blurb: 'Your turn to slow the room down.',
    kind: 'speak',
    sources: [SRC.wiktionary('ano'), SRC.wiktionary('saan'), SRC.forvo],
    items: [
      {
        id: 'u3s1',
        tl: 'Ano ito?',
        en: 'What is this?',
        wonder: 'Wondering how to point at something without fuss?'
      },
      { id: 'u3s2', tl: 'Saan ang CR?', en: 'Where is the restroom?' },
      { id: 'u3s3', tl: 'Anong oras na?', en: 'What time is it?' },
      { id: 'u3s4', tl: 'Pwede ba?', en: 'Is it okay / may I?' },
      { id: 'u3s5', tl: 'Salamat sa tulong.', en: 'Thanks for the help.' },
      { id: 'u3s6', tl: 'Hindi ko alam.', en: "I don't know." },
      { id: 'u3s7', tl: 'Pakiusap.', en: 'Please (a request).' },
      { id: 'u3s8', tl: 'Sige na.', en: 'Come on / alright then.' }
    ]
  },
  {
    id: 'u4-listen',
    unitId: 'u4',
    title: 'Hear food talk',
    blurb: 'Kanin, tubig, anghang — market ears.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('kanin'),
      SRC.wiktionary('masarap'),
      SRC.tagalogLang('food/', 'Food words'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u4l1',
        tl: 'Gutom na ako.',
        en: "I'm hungry.",
        wonder: 'Wondering how to say you need lunch after a long flight?'
      },
      { id: 'u4l2', tl: 'Uhaw ako.', en: "I'm thirsty." },
      { id: 'u4l3', tl: 'Gusto ko ng tubig.', en: 'I want water.' },
      { id: 'u4l4', tl: 'Masarap!', en: 'Delicious!' },
      { id: 'u4l5', tl: 'Ang anghang!', en: "It's spicy!" },
      { id: 'u4l6', tl: 'Isa pang kanin.', en: 'One more rice, please.' },
      { id: 'u4l7', tl: 'Kain tayo.', en: "Let's eat." },
      { id: 'u4l8', tl: 'Busog na ako.', en: "I'm full." }
    ]
  },
  {
    id: 'u4-speak',
    unitId: 'u4',
    title: 'Order out loud',
    blurb: 'Prices and plates — speak at the stall.',
    kind: 'speak',
    sources: [SRC.wiktionary('magkano'), SRC.tagalogCom('', 'Tagalog.com'), SRC.forvo],
    items: [
      {
        id: 'u4s1',
        tl: 'Magkano ito?',
        en: 'How much is this?',
        wonder: 'Wondering what you’d ask at a wet market stall?'
      },
      { id: 'u4s2', tl: 'Magkano ang kilo?', en: 'How much per kilo?' },
      { id: 'u4s3', tl: 'Gusto ko nito.', en: 'I want this.' },
      { id: 'u4s4', tl: 'Konti lang.', en: 'Just a little.' },
      { id: 'u4s5', tl: 'Sobra na.', en: "That's enough." },
      { id: 'u4s6', tl: 'Bayad po.', en: 'Here’s payment (polite).' },
      { id: 'u4s7', tl: 'May peanut ba?', en: 'Does it have peanut?' },
      { id: 'u4s8', tl: 'Hindi ako kumakain ng karne.', en: "I don't eat meat." }
    ]
  },
  {
    id: 'u5-listen',
    unitId: 'u5',
    title: 'Hear travel lines',
    blurb: 'Saan, kaliwa, kanan — move through the city.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('saan'),
      SRC.wiktionary('kaliwa'),
      SRC.wiktionary('kanan'),
      SRC.forvo
    ],
    items: [
      {
        id: 'u5l1',
        tl: 'Saan ka pupunta?',
        en: 'Where are you going?',
        wonder: 'Wondering how to ask a jeepney route without English?'
      },
      { id: 'u5l2', tl: 'Papunta ako sa…', en: "I'm headed to…" },
      { id: 'u5l3', tl: 'Kaliwa.', en: 'Left.' },
      { id: 'u5l4', tl: 'Kanan.', en: 'Right.' },
      { id: 'u5l5', tl: 'Diretso.', en: 'Straight ahead.' },
      { id: 'u5l6', tl: 'Malapit ba?', en: 'Is it near?' },
      { id: 'u5l7', tl: 'Malayo.', en: 'Far.' },
      { id: 'u5l8', tl: 'Para!', en: 'Stop! (to alight)' }
    ]
  },
  {
    id: 'u5-speak',
    unitId: 'u5',
    title: 'Ask for the way',
    blurb: 'Grab, jeep, walk — your lines.',
    kind: 'speak',
    sources: [SRC.wiktionary('sakay'), SRC.tagalogLang('transportation/', 'Transport'), SRC.forvo],
    items: [
      {
        id: 'u5s1',
        tl: 'Saan ang istasyon?',
        en: 'Where is the station?',
        wonder: 'Wondering how you’d find MRT without pointing at a map app?'
      },
      { id: 'u5s2', tl: 'Magkano ang pamasahe?', en: 'How much is the fare?' },
      { id: 'u5s3', tl: 'May bakante?', en: 'Is there a free seat / vacancy?' },
      { id: 'u5s4', tl: 'Dito lang.', en: 'Just here / this far.' },
      { id: 'u5s5', tl: 'Hintay sandali.', en: 'Wait a moment.' },
      { id: 'u5s6', tl: 'Nasaan ang exit?', en: 'Where is the exit?' },
      { id: 'u5s7', tl: 'Traffic ba?', en: 'Is there traffic?' },
      { id: 'u5s8', tl: 'Salamat, driver.', en: 'Thanks, driver.' }
    ]
  },
  {
    id: 'u6-listen',
    unitId: 'u6',
    title: 'Hear numbers',
    blurb: 'Isa to sampu — then pesos.',
    kind: 'listen',
    sources: [
      SRC.wiktionary('isa'),
      SRC.wiktionary('sampu'),
      SRC.tagalogLang('numbers/', 'Numbers'),
      SRC.forvo
    ],
    items: [
      { id: 'u6l1', tl: 'Isa.', en: 'One.', wonder: 'Wondering if pesos feel easier out loud first?' },
      { id: 'u6l2', tl: 'Dalawa.', en: 'Two.' },
      { id: 'u6l3', tl: 'Tatlo.', en: 'Three.' },
      { id: 'u6l4', tl: 'Apat.', en: 'Four.' },
      { id: 'u6l5', tl: 'Lima.', en: 'Five.' },
      { id: 'u6l6', tl: 'Anim.', en: 'Six.' },
      { id: 'u6l7', tl: 'Pito.', en: 'Seven.' },
      { id: 'u6l8', tl: 'Walo.', en: 'Eight.' },
      { id: 'u6l9', tl: 'Siyam.', en: 'Nine.' },
      { id: 'u6l10', tl: 'Sampu.', en: 'Ten.' }
    ]
  },
  {
    id: 'u6-speak',
    unitId: 'u6',
    title: 'Pay in Tagalog',
    blurb: 'Piso lines — speak the amount.',
    kind: 'speak',
    sources: [SRC.wiktionary('piso'), SRC.wiktionary('daan'), SRC.forvo],
    items: [
      {
        id: 'u6s1',
        tl: 'Limang piso.',
        en: 'Five pesos.',
        wonder: 'Wondering how you’d say a small fare out loud?'
      },
      { id: 'u6s2', tl: 'Sampung piso.', en: 'Ten pesos.' },
      { id: 'u6s3', tl: 'Isang daan.', en: 'One hundred.' },
      { id: 'u6s4', tl: 'Dalawang daan.', en: 'Two hundred.' },
      { id: 'u6s5', tl: 'Walang sukli.', en: 'No change.' },
      { id: 'u6s6', tl: 'Sukli ko po.', en: 'My change, please.' },
      { id: 'u6s7', tl: 'Tama ang bilang?', en: 'Is the count right?' },
      { id: 'u6s8', tl: 'Bayad ko na.', en: "I've paid / here's my payment." }
    ]
  }
]

export function getLesson(id: string): Lesson | undefined {
  return TAGALOG_LESSONS.find((lesson) => lesson.id === id)
}

export function getUnit(id: string): PathUnit | undefined {
  return TAGALOG_UNITS.find((unit) => unit.id === id)
}

export function getSection(id: string): PathSection | undefined {
  return TAGALOG_SECTIONS.find((section) => section.id === id)
}

/** Flat ordered lesson list for the path. */
export function orderedLessons(): Lesson[] {
  const byId = new Map(TAGALOG_LESSONS.map((l) => [l.id, l]))
  const out: Lesson[] = []
  for (const unit of [...TAGALOG_UNITS].sort((a, b) => a.order - b.order)) {
    for (const id of unit.lessonIds) {
      const lesson = byId.get(id)
      if (lesson) out.push(lesson)
    }
  }
  return out
}
