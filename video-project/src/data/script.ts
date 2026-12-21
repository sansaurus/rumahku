// ─────────────────────────────────────────────────────────────────────────────
// RumahKu promo — narration script (Bahasa Melayu).
//
// `text` is exactly what the narrator says AND what the subtitles show, so the
// two always match. Highlight words for the subtitles with:
//   *word* = red   _word_ = blue   ~word~ = orange
// (the marks are removed from the text you paste into Speechma).
//
// Narration voice: Speechma › Syafiq (Bahasa Melayu, Malaysia). Get the text to
// paste with `npm run narration:script` (writes SPEECHMA_SCRIPT.md) or from the
// Narration Manager (`npm run narration`). Timing follows the uploaded MP3s.
// ─────────────────────────────────────────────────────────────────────────────

export type Speaker = 'ayah' | 'mama' | 'aiman'
export type Paper = 'notebook' | 'graph' | 'recycled' | 'blue' | 'peach' | 'sage'
export type SceneId = 'intro' | 'problem' | 'appIntro' | 'demo' | 'conclusion'

export interface Line {
  id: string
  speaker: Speaker
  text: string
}

export interface SceneDef {
  id: SceneId
  title: string
  lines: Line[]
  /** default seconds of breathing room before the first line and after the last (adjustable per scene) */
  padStart: number
  padEnd: number
}

/** default pause between lines, seconds (adjustable per scene) */
export const GAP_SECONDS = 0.35

export const SPEAKER_LABEL: Record<Speaker, string> = { ayah: 'AYAH', mama: 'MAMA', aiman: 'AIMAN' }

export const NARRATOR = { provider: 'Speechma', voice: 'Syafiq', language: 'Bahasa Melayu (Malaysia)' }

export const CTA = {
  tagline: 'Urus rumah, sama-sama.',
  url: 'rumahku-app1.netlify.app',
}

export const SCENES: SceneDef[] = [
  {
    id: 'intro',
    title: 'Babak 1 — Pembuka (hook)',
    padStart: 0.6,
    padEnd: 0.5,
    lines: [
      { id: 'i1', speaker: 'ayah', text: 'Pernah tak, rumah korang rasa macam *pejabat*... tapi takde _bos_?' },
      { id: 'i2', speaker: 'ayah', text: 'Semua orang *sibuk*. Tapi takde siapa tahu, siapa kena buat ~apa~.' },
      { id: 'i3', speaker: 'ayah', text: 'Saya _Ayah_. Jom tengok rumah kami, *sebelum* dan ~selepas~.' },
    ],
  },
  {
    id: 'problem',
    title: 'Babak 2 — Masalah di rumah',
    padStart: 0.5,
    padEnd: 0.5,
    lines: [
      { id: 'p1', speaker: 'mama', text: 'Ayah! *Bil TNB* dah bayar ke belum?' },
      { id: 'p2', speaker: 'ayah', text: 'Errr... rasanya dah. Eh, ke _bulan lepas_?' },
      { id: 'p3', speaker: 'ayah', text: 'Bil bertampal kat *peti ais*. Peringatan dalam ~kepala~. Kalendar pulak, ada _tiga versi_.' },
      { id: 'p4', speaker: 'mama', text: 'Hari ni giliran *siapa* buang sampah?' },
      { id: 'p5', speaker: 'aiman', text: '_Aiman_ ke? Tak pasti la.' },
      { id: 'p6', speaker: 'mama', text: 'Susu *habis* lagi! Siapa habiskan, tak beli ~balik~?' },
      { id: 'p7', speaker: 'mama', text: '_Aircond_ tu, dah berapa lama tak *servis*?' },
      { id: 'p8', speaker: 'ayah', text: 'Duit barang dapur pulak. Siapa *hutang* siapa? Semua main ~agak-agak~ je.' },
      { id: 'p9', speaker: 'ayah', text: 'Penat. Bukan sebab kerja rumah banyak, tapi sebab semuanya *bersepah*.' },
    ],
  },
  {
    id: 'appIntro',
    title: 'Babak 3 — Kenali RumahKu',
    padStart: 0.5,
    padEnd: 0.5,
    lines: [
      { id: 'a1', speaker: 'ayah', text: 'Sampailah kami jumpa... _RumahKu_.' },
      { id: 'a2', speaker: 'ayah', text: '*Satu app* untuk urus seluruh rumah, dan dikongsi dengan ~semua orang~ dalam keluarga.' },
      { id: 'a3', speaker: 'ayah', text: 'Benda yang dulu bersepah, sekarang duduk dalam _satu tempat_. Jom saya tunjuk.' },
    ],
  },
  {
    id: 'demo',
    title: 'Babak 4 — Demo aplikasi',
    padStart: 0.5,
    padEnd: 0.5,
    lines: [
      { id: 'd1', speaker: 'ayah', text: 'Buka je app, terus nampak apa yang *penting* hari ni. Kerja rumah, bil, belanja, semua ada.' },
      { id: 'd2', speaker: 'ayah', text: 'Senarai barang dapur _dikongsi_. Mama tambah kat rumah, Ayah kat kedai terus *nampak*.' },
      { id: 'd3', speaker: 'ayah', text: 'Kerja rumah ada *giliran*. Buang sampah, _Aiman_, setiap hari. Takde lagi alasan tak tahu.' },
      { id: 'd4', speaker: 'ayah', text: 'Kalendar keluarga. Mesyuarat PIBG, kenduri, latihan bola, semua dalam *satu kalendar*.' },
      { id: 'd5', speaker: 'ayah', text: 'Stok dapur pun ada *tarikh luput*. App bagi tahu mana kena ~guna dulu~, sebelum terbuang.' },
      { id: 'd6', speaker: 'ayah', text: 'Barang rumah dan _waranti_ tersimpan elok. Servis aircond? Dia *ingatkan* sebelum sampai tarikh.' },
      { id: 'd7', speaker: 'ayah', text: 'Bil TNB, Air Selangor, Unifi. Semua ada *tarikh akhir*. Dah bayar? Tekan je, ~siap~.' },
      { id: 'd8', speaker: 'ayah', text: 'Belanja barang dapur? Bahagi _sama rata_. App kira siapa hutang siapa, *sampai ke sen*.' },
      { id: 'd9', speaker: 'ayah', text: 'Nak ajak Tok Wan join? Hantar *kod jemputan* je.' },
      { id: 'd10', speaker: 'ayah', text: 'Dan bila ada benda perlu perhatian, _loceng_ kecil ni akan *ingatkan*.' },
    ],
  },
  {
    id: 'conclusion',
    title: 'Babak 5 — Penutup',
    padStart: 0.5,
    padEnd: 2.4,
    lines: [
      { id: 'c1', speaker: 'mama', text: 'Ayah, *bil TNB*?' },
      { id: 'c2', speaker: 'ayah', text: '_Dah bayar_, semalam. Tengok dalam app.' },
      { id: 'c3', speaker: 'ayah', text: 'Kurang *lupa*. Kurang *gaduh*. Lebih masa untuk ~keluarga~.' },
      { id: 'c4', speaker: 'ayah', text: '_RumahKu_. Urus rumah, *sama-sama*. Cuba hari ni!' },
    ],
  },
]

/** Spoken text without highlight marks — what gets pasted into Speechma. */
export function spoken(text: string): string {
  return text.replace(/[*_~]/g, '')
}
