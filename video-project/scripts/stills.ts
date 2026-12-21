// Renders test stills at key moments (half size) for checking layout:  npx tsx scripts/stills.ts [lineId@fraction ...]
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import fs from 'node:fs'
import path from 'node:path'
import { ALL_LINES } from '../src/data/timeline'

const browser = process.env.REMOTION_BROWSER ?? '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
const out = path.resolve('output/stills')
fs.mkdirSync(out, { recursive: true })
const args = process.argv.slice(2)
const picks = args.length ? args : ['i1@0.9', 'i3@0.8', 'p1@0.7', 'p3@0.9', 'p5@0.8', 'p8@0.9', 'p9@0.95', 'a1@0.9', 'a2@0.9', 'a3@0.6', 'd1@0.9', 'd2@0.9', 'd3@0.9', 'd4@0.9', 'd5@0.9', 'd6@0.35', 'd6@0.95', 'd7@0.95', 'd8@0.9', 'd9@0.9', 'd10@0.9', 'c2@0.6', 'c3@0.95', 'c4@1.4']
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') })
const composition = await selectComposition({ serveUrl, id: 'RumahKuPromo', browserExecutable: browser })
for (const p of picks) {
  const [id, f] = p.split('@')
  const l = ALL_LINES.find((x) => x.id === id)!
  const frame = Math.min(composition.durationInFrames - 1, l.from + Math.round(l.frames * Number(f)))
  await renderStill({ serveUrl, composition, frame, output: `${out}/${p.replace('@', '_')}.jpg`, imageFormat: 'jpeg', scale: 0.5, browserExecutable: browser })
  console.log('still', p, frame)
}
