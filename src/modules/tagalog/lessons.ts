/** Bundled Tagalog listen/speak lessons — local, no network. */

export interface LessonItem {
  id: string
  /** Phrase to hear and say aloud. */
  tl: string
  /** Meaning — hidden until the learner peeks. */
  en: string
}

export interface Lesson {
  id: string
  title: string
  /** One short line — keep the UI quiet. */
  blurb: string
  items: LessonItem[]
}

export const TAGALOG_LESSONS: Lesson[] = [
  {
    id: 'greetings',
    title: 'Greetings',
    blurb: 'Hello, thanks, goodbye — say them out loud.',
    items: [
      { id: 'g1', tl: 'Kumusta?', en: 'How are you? / Hello' },
      { id: 'g2', tl: 'Magandang umaga.', en: 'Good morning.' },
      { id: 'g3', tl: 'Magandang hapon.', en: 'Good afternoon.' },
      { id: 'g4', tl: 'Magandang gabi.', en: 'Good evening.' },
      { id: 'g5', tl: 'Salamat.', en: 'Thank you.' },
      { id: 'g6', tl: 'Maraming salamat.', en: 'Thank you very much.' },
      { id: 'g7', tl: 'Walang anuman.', en: "You're welcome." },
      { id: 'g8', tl: 'Paalam.', en: 'Goodbye.' },
      { id: 'g9', tl: 'Ingat.', en: 'Take care.' },
      { id: 'g10', tl: 'Oo.', en: 'Yes.' },
      { id: 'g11', tl: 'Hindi.', en: 'No.' },
      { id: 'g12', tl: 'Pasensya na.', en: 'Sorry / excuse me.' }
    ]
  },
  {
    id: 'grocery',
    title: 'Grocery talk',
    blurb: 'Short lines for the store.',
    items: [
      { id: 'm1', tl: 'Magkano ito?', en: 'How much is this?' },
      { id: 'm2', tl: 'Magkano ang kilo?', en: 'How much per kilo?' },
      { id: 'm3', tl: 'Paki-abot nga.', en: 'Please hand that over.' },
      { id: 'm4', tl: 'Mayroon ba kayong kanin?', en: 'Do you have rice?' },
      { id: 'm5', tl: 'Gusto ko nito.', en: 'I want this.' },
      { id: 'm6', tl: 'Konti lang.', en: 'Just a little.' },
      { id: 'm7', tl: 'Sobra na.', en: "That's enough." },
      { id: 'm8', tl: 'Bayad po.', en: 'Here’s payment (polite).' },
      { id: 'm9', tl: 'Sukli ko po.', en: 'My change, please.' },
      { id: 'm10', tl: 'Wala nang sukli?', en: 'No more change?' },
      { id: 'm11', tl: 'Saan ang gulay?', en: 'Where are the vegetables?' },
      { id: 'm12', tl: 'Fresh ba ito?', en: 'Is this fresh?' }
    ]
  },
  {
    id: 'everyday',
    title: 'Everyday asks',
    blurb: 'Where, what, how — speak the question.',
    items: [
      { id: 'e1', tl: 'Ano ito?', en: 'What is this?' },
      { id: 'e2', tl: 'Saan ka pupunta?', en: 'Where are you going?' },
      { id: 'e3', tl: 'Saan ang CR?', en: 'Where is the restroom?' },
      { id: 'e4', tl: 'Anong oras na?', en: 'What time is it?' },
      { id: 'e5', tl: 'Naiintindihan ko.', en: 'I understand.' },
      { id: 'e6', tl: 'Hindi ko naiintindihan.', en: "I don't understand." },
      { id: 'e7', tl: 'Pakiulit nga.', en: 'Please say that again.' },
      { id: 'e8', tl: 'Bagalhunina mo.', en: 'Please speak slowly.' },
      { id: 'e9', tl: 'Tulungan mo ako.', en: 'Help me.' },
      { id: 'e10', tl: 'Okay lang.', en: "It's okay." },
      { id: 'e11', tl: 'Sandali lang.', en: 'Just a moment.' },
      { id: 'e12', tl: 'Tama ba?', en: 'Is that right?' }
    ]
  },
  {
    id: 'food',
    title: 'Food & drink',
    blurb: 'Order and prefer — listen, then say.',
    items: [
      { id: 'f1', tl: 'Gutom na ako.', en: "I'm hungry." },
      { id: 'f2', tl: 'Uhaw ako.', en: "I'm thirsty." },
      { id: 'f3', tl: 'Gusto ko ng tubig.', en: 'I want water.' },
      { id: 'f4', tl: 'Masarap!', en: 'Delicious!' },
      { id: 'f5', tl: 'Ang anghang!', en: "It's spicy!" },
      { id: 'f6', tl: 'Hindi ako kumakain ng karne.', en: "I don't eat meat." },
      { id: 'f7', tl: 'May peanut ba?', en: 'Does it have peanut?' },
      { id: 'f8', tl: 'Isa pang kanin.', en: 'One more rice, please.' },
      { id: 'f9', tl: 'Bill please.', en: 'Bill please. (common mix)' },
      { id: 'f10', tl: 'Kain tayo.', en: "Let's eat." },
      { id: 'f11', tl: 'Busog na ako.', en: "I'm full." },
      { id: 'f12', tl: 'Sarap ng kape.', en: 'The coffee is good.' }
    ]
  },
  {
    id: 'numbers',
    title: 'Numbers out loud',
    blurb: 'Count and pay — hear the rhythm.',
    items: [
      { id: 'n1', tl: 'Isa.', en: 'One.' },
      { id: 'n2', tl: 'Dalawa.', en: 'Two.' },
      { id: 'n3', tl: 'Tatlo.', en: 'Three.' },
      { id: 'n4', tl: 'Apat.', en: 'Four.' },
      { id: 'n5', tl: 'Lima.', en: 'Five.' },
      { id: 'n6', tl: 'Anim.', en: 'Six.' },
      { id: 'n7', tl: 'Pito.', en: 'Seven.' },
      { id: 'n8', tl: 'Walo.', en: 'Eight.' },
      { id: 'n9', tl: 'Siyam.', en: 'Nine.' },
      { id: 'n10', tl: 'Sampu.', en: 'Ten.' },
      { id: 'n11', tl: 'Isang daan.', en: 'One hundred.' },
      { id: 'n12', tl: 'Limang piso.', en: 'Five pesos.' }
    ]
  }
]

export function getLesson(id: string): Lesson | undefined {
  return TAGALOG_LESSONS.find((lesson) => lesson.id === id)
}
