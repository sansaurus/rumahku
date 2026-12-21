// ─────────────────────────────────────────────────────────────────────────────
// RumahKu promo — narration script (Bahasa Melayu).
// Edit the words here. `say` is what the voice reads; `caption` is what appears
// on screen. In captions: *word* = red, _word_ = blue, ~word~ = orange.
// Timing comes from the generated voice files (src/data/voice.json). When a
// line has no voice file yet, its length is estimated from the word count.
// ─────────────────────────────────────────────────────────────────────────────

export type Speaker = 'ayah' | 'mama' | 'aiman'
export type Paper = 'notebook' | 'graph' | 'recycled' | 'blue' | 'peach' | 'sage'

export interface Line {
  id: string
  speaker: Speaker
  say: string
  caption: string
}

export interface SceneDef {
  id: 'intro' | 'problem' | 'appIntro' | 'demo' | 'conclusion'
  lines: Line[]
  /** seconds of breathing room before the first line and after the last */
  padStart: number
  padEnd: number
}

export const GAP_SECONDS = 0.35 // pause between lines

export const SPEAKER_LABEL: Record<Speaker, string> = { ayah: 'AYAH', mama: 'MAMA', aiman: 'AIMAN' }

export const CTA = {
  tagline: 'Urus rumah, sama-sama.',
  url: 'rumahku-app1.netlify.app',
}

export const SCENES: SceneDef[] = [
  {
    id: 'intro',
    padStart: 0.6,
    padEnd: 0.4,
    lines: [
      { id: 'i1', speaker: 'ayah', say: 'Pernah tak, rumah korang rasa macam pejabat... tapi takde bos?', caption: 'Pernah tak rumah korang rasa macam *PEJABAT*... tapi takde _BOS_?' },
      { id: 'i2', speaker: 'ayah', say: 'Semua orang sibuk. Tapi takde siapa tahu, siapa kena buat apa.', caption: 'Semua orang *SIBUK*. Tapi takde siapa tahu siapa kena buat ~APA~.' },
      { id: 'i3', speaker: 'ayah', say: 'Saya Ayah. Jom tengok rumah kami, sebelum dan selepas.', caption: 'Saya _AYAH_. Jom tengok rumah kami — *SEBELUM* & ~SELEPAS~.' },
    ],
  },
  {
    id: 'problem',
    padStart: 0.3,
    padEnd: 0.5,
    lines: [
      { id: 'p1', speaker: 'mama', say: 'Ayah! Bil TNB dah bayar ke belum?', caption: 'Ayah! *BIL TNB* dah bayar ke belum?' },
      { id: 'p2', speaker: 'ayah', say: 'Errr... rasanya dah. Eh, ke bulan lepas?', caption: 'Errr... rasanya dah. Eh, ke _BULAN LEPAS_?' },
      { id: 'p3', speaker: 'ayah', say: 'Bil bertampal kat peti ais. Peringatan dalam kepala. Kalendar pulak, ada tiga versi.', caption: 'Bil tampal kat *PETI AIS*. Peringatan dalam ~KEPALA~. Kalendar ada _3 VERSI_.' },
      { id: 'p4', speaker: 'mama', say: 'Hari ni giliran siapa buang sampah?', caption: 'Hari ni giliran *SIAPA* buang sampah?' },
      { id: 'p5', speaker: 'aiman', say: 'Aiman ke? Tak pasti la.', caption: '_AIMAN_ ke? Tak pasti la...' },
      { id: 'p6', speaker: 'mama', say: 'Susu habis lagi! Siapa habiskan, tak beli balik?', caption: 'Susu *HABIS* lagi! Siapa habiskan, tak beli ~BALIK~?' },
      { id: 'p7', speaker: 'mama', say: 'Aircond tu, dah berapa lama tak servis?', caption: '_AIRCOND_ tu dah berapa lama tak *SERVIS*?' },
      { id: 'p8', speaker: 'ayah', say: 'Duit barang dapur pulak. Siapa hutang siapa? Semua main agak-agak je.', caption: 'Duit dapur? Siapa *HUTANG* siapa? Semua main ~AGAK-AGAK~ je.' },
      { id: 'p9', speaker: 'ayah', say: 'Penat. Bukan sebab kerja rumah banyak, tapi sebab semuanya bersepah.', caption: 'Penat. Bukan sebab kerja banyak... tapi sebab semua *BERSEPAH*.' },
    ],
  },
  {
    id: 'appIntro',
    padStart: 0.4,
    padEnd: 0.4,
    lines: [
      { id: 'a1', speaker: 'ayah', say: 'Sampailah kami jumpa... RumahKu.', caption: 'Sampailah kami jumpa... _RUMAHKU_.' },
      { id: 'a2', speaker: 'ayah', say: 'Satu app untuk urus seluruh rumah, dan dikongsi dengan semua orang dalam keluarga.', caption: '*SATU APP* urus seluruh rumah — dikongsi dengan ~SEMUA ORANG~.' },
      { id: 'a3', speaker: 'ayah', say: 'Benda yang dulu bersepah, sekarang duduk dalam satu tempat. Jom saya tunjuk.', caption: 'Yang dulu bersepah, sekarang dalam _SATU TEMPAT_. Jom tengok!' },
    ],
  },
  {
    id: 'demo',
    padStart: 0.3,
    padEnd: 0.4,
    lines: [
      { id: 'd1', speaker: 'ayah', say: 'Buka je app, terus nampak apa yang penting hari ni. Kerja rumah, bil, belanja, semua ada.', caption: 'Buka app, terus nampak apa *PENTING* hari ni — kerja, bil, belanja.' },
      { id: 'd2', speaker: 'ayah', say: 'Senarai barang dapur dikongsi. Mama tambah kat rumah, Ayah kat kedai terus nampak.', caption: 'Senarai barang _DIKONGSI_. Mama tambah, Ayah kat kedai terus *NAMPAK*.' },
      { id: 'd3', speaker: 'ayah', say: 'Kerja rumah ada giliran. Buang sampah, Aiman, setiap hari. Takde lagi alasan tak tahu.', caption: 'Kerja rumah ada *GILIRAN*. Buang sampah: _AIMAN_, setiap hari!' },
      { id: 'd4', speaker: 'ayah', say: 'Kalendar keluarga. Mesyuarat PIBG, kenduri, latihan bola, semua dalam satu kalendar.', caption: 'PIBG, kenduri, latihan bola — semua dalam *SATU KALENDAR*.' },
      { id: 'd5', speaker: 'ayah', say: 'Stok dapur pun ada tarikh luput. App bagi tahu mana kena guna dulu, sebelum terbuang.', caption: 'Stok dapur ada *TARIKH LUPUT*. Tahu mana nak ~GUNA DULU~.' },
      { id: 'd6', speaker: 'ayah', say: 'Barang rumah dan waranti tersimpan elok. Servis aircond? Dia ingatkan sebelum sampai tarikh.', caption: '_WARANTI_ tersimpan elok. Servis aircond? Dia *INGATKAN*.' },
      { id: 'd7', speaker: 'ayah', say: 'Bil TNB, Air Selangor, Unifi. Semua ada tarikh akhir. Dah bayar? Tekan je, siap.', caption: 'TNB, Air Selangor, Unifi — semua ada *TARIKH AKHIR*. Tekan, ~SIAP~.' },
      { id: 'd8', speaker: 'ayah', say: 'Belanja barang dapur? Bahagi sama rata. App kira siapa hutang siapa, sampai ke sen.', caption: 'Belanja dapur dibahagi _SAMA RATA_. Siapa hutang siapa — *SAMPAI KE SEN*.' },
      { id: 'd9', speaker: 'ayah', say: 'Nak ajak Tok Wan join? Hantar kod jemputan je.', caption: 'Nak ajak Tok Wan? Hantar *KOD JEMPUTAN* je.' },
      { id: 'd10', speaker: 'ayah', say: 'Dan bila ada benda perlu perhatian, loceng kecil ni akan ingatkan.', caption: 'Ada benda perlu perhatian? _LOCENG_ ni akan *INGATKAN*.' },
    ],
  },
  {
    id: 'conclusion',
    padStart: 0.4,
    padEnd: 2.2,
    lines: [
      { id: 'c1', speaker: 'mama', say: 'Ayah, bil TNB?', caption: 'Ayah, *BIL TNB*?' },
      { id: 'c2', speaker: 'ayah', say: 'Dah bayar, semalam. Tengok dalam app.', caption: '_DAH BAYAR_, semalam. Tengok dalam app!' },
      { id: 'c3', speaker: 'ayah', say: 'Kurang lupa. Kurang gaduh. Lebih masa untuk keluarga.', caption: 'Kurang *LUPA*. Kurang *GADUH*. Lebih masa untuk ~KELUARGA~.' },
      { id: 'c4', speaker: 'ayah', say: 'RumahKu. Urus rumah, sama-sama. Cuba hari ni!', caption: '_RUMAHKU_. Urus rumah, *SAMA-SAMA*.' },
    ],
  },
]
