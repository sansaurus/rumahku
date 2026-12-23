// Every word of the film, in both languages. Pick one with ?lang=ms (default en).
// The app's own interface is English and stays that way; only what the family typed changes.
const en = {
  hook: ['Who finished', 'the milk?'], hookSize: 116, no: 'Not me.', noSize: 88, had: 'We had milk?',
  tag: ['Run your home', 'together.'],
  list: ['One list.', 'Everyone’s phone.'], home: 'at home', shop: 'at the shop',
  chore: ['The rubbish has', 'a name on it.'], bill: ['Split the TNB bill', 'with one tick.'], each: 'RM 46.50 each', eachX: 450,
  still: ['Still no idea', 'who finished', 'the milk.'], but: ['But Ayah', 'bought more.'], start: 'Start a household. Share the code.',
  type: '2 L milk', milk: 'Milk', bread: 'Bread', loaf: 'loaf', rice: 'Rice', soap: 'Dish soap',
  rubbish: 'Take out the rubbish', dishes: 'Wash the dishes', plants: 'Water the plants', fans: 'Clean the fans',
}
const ms: typeof en = {
  hook: ['Siapa habiskan', 'susu?'], hookSize: 104, no: 'Bukan saya.', noSize: 78, had: 'Eh, ada susu ke?',
  tag: ['Urus rumah,', 'sama-sama.'],
  list: ['Satu senarai,', 'semua nampak.'], home: 'di rumah', shop: 'di kedai',
  chore: ['Buang sampah?', 'Dah ada nama.'], bill: ['Kongsi bil TNB,', 'tanda sekali je.'], each: 'RM 46.50 seorang', eachX: 385,
  still: ['Masih tak tahu', 'siapa habiskan', 'susu.'], but: ['Tapi Ayah', 'dah beli baru.'], start: 'Daftar rumah. Kongsi kod.',
  type: '2 L susu', milk: 'Susu', bread: 'Roti', loaf: 'pack', rice: 'Beras', soap: 'Sabun pinggan',
  rubbish: 'Buang sampah', dishes: 'Basuh pinggan', plants: 'Siram pokok', fans: 'Cuci kipas',
}
export const LANG = new URLSearchParams(location.search).get('lang') === 'ms' ? 'ms' : 'en'
export const L = LANG === 'ms' ? ms : en
