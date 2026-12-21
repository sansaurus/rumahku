import { loadFont } from '@remotion/fonts'
import { staticFile } from 'remotion'

/** Ink and paper colours. Brand colours come from the RumahKu app. */
export const C = {
  ink: '#22283a', // navy pencil line used for every outline
  navy: '#2c3a63',
  red: '#d9483b',
  orange: '#e48a3c',
  blue: '#3a6fc4',
  teal: '#2f8f85',
  cream: '#fbf6e9',
  white: '#ffffff',
  sage: '#789780',
  sageDark: '#365B46',
  sageLight: '#A6BDAB',
  accent: '#E9A66A',
  appBg: '#F8F8F4',
  text: '#252B27',
  muted: '#858B86',
  stickyYellow: '#fbe69a',
  stickyGreen: '#cfe8c3',
  stickyBlue: '#c9def5',
  stickyPink: '#f7cfd6',
  stickyPeach: '#fbd7b5',
  skin: '#e7b48c',
  skinShade: '#d39b72',
}

export const F = {
  hand: 'Caveat', // handwriting
  print: 'Patrick Hand', // neat print handwriting
  marker: 'Permanent Marker', // stamps
  gochi: 'Gochi Hand', // sticky notes
  bold: 'Archivo Black', // caption statements
  condensed: 'Anton', // big condensed statements
  brand: 'Plus Jakarta Sans', // RumahKu wordmark (same as the app)
}

const fonts: [string, string, string?][] = [
  [F.hand, 'caveat-latin-700-normal.woff2', '700'],
  [F.print, 'patrick-hand-latin-400-normal.woff2'],
  [F.marker, 'permanent-marker-latin-400-normal.woff2'],
  [F.gochi, 'gochi-hand-latin-400-normal.woff2'],
  [F.bold, 'archivo-black-latin-400-normal.woff2'],
  [F.condensed, 'anton-latin-400-normal.woff2'],
  [F.brand, 'plus-jakarta-sans-latin-wght-normal.woff2', '200 800'],
]

let loaded: Promise<unknown> | null = null
export function loadFonts() {
  loaded ??= Promise.all(fonts.map(([family, file, weight]) => loadFont({ family, url: staticFile(`fonts/${file}`), weight: weight ?? '400' })))
  return loaded
}
