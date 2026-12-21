// Generates the Malay narration with Google Cloud Text-to-Speech, one WAV per line.
//
//   GOOGLE_TTS_API_KEY=... npm run tts        (or let the network proxy add the key)
//   npm run tts -- --voices                   list the ms-MY voices on your account
//   npm run tts -- --force                    regenerate every line
//
// Then run `npm run analyze` to measure the clips (timing + lip-sync) before rendering.
// The key is read from the environment only — never write it into this repo.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public/audio/voice')
const API = 'https://texttospeech.googleapis.com/v1'
const KEY = process.env.GOOGLE_TTS_API_KEY ?? 'injected-by-proxy'

// Voice per character. Change names here after checking `--voices`.
export const VOICES = {
  ayah: { name: process.env.VOICE_AYAH ?? 'ms-MY-Wavenet-B', speakingRate: 1.0, pitch: -1.0 },
  mama: { name: process.env.VOICE_MAMA ?? 'ms-MY-Wavenet-A', speakingRate: 1.04, pitch: 0.5 },
  aiman: { name: process.env.VOICE_AIMAN ?? 'ms-MY-Wavenet-D', speakingRate: 1.08, pitch: 5.0 },
}

async function call(pathname, body) {
  const res = await fetch(`${API}/${pathname}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Google TTS ${res.status}: ${json?.error?.message ?? res.statusText}`)
  return json
}

/** Reads the lines from src/data/script.ts without a TS toolchain. */
function readLines() {
  const src = fs.readFileSync(path.join(ROOT, 'src/data/script.ts'), 'utf8')
  const re = /\{ id: '([^']+)', speaker: '([^']+)', say: '((?:[^'\\]|\\.)*)'/g
  const lines = []
  for (let m = re.exec(src); m; m = re.exec(src)) lines.push({ id: m[1], speaker: m[2], say: m[3].replace(/\\'/g, "'") })
  return lines
}

const args = process.argv.slice(2)
if (args.includes('--voices')) {
  const { voices } = await call('voices?languageCode=ms-MY')
  for (const v of voices ?? []) console.log(v.name.padEnd(28), v.ssmlGender)
  process.exit(0)
}

fs.mkdirSync(OUT, { recursive: true })
const manifestPath = path.join(OUT, 'manifest.json')
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {}
const force = args.includes('--force')
const lines = readLines()
if (!lines.length) throw new Error('No lines found in src/data/script.ts')

for (const line of lines) {
  const voice = VOICES[line.speaker]
  const hash = crypto.createHash('sha1').update(JSON.stringify([line.say, voice])).digest('hex').slice(0, 12)
  const file = path.join(OUT, `${line.id}.wav`)
  if (!force && manifest[line.id] === hash && fs.existsSync(file)) {
    console.log('cached', line.id)
    continue
  }
  const res = await call('text:synthesize', {
    input: { text: line.say },
    voice: { languageCode: 'ms-MY', name: voice.name },
    audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 48000, speakingRate: voice.speakingRate, pitch: voice.pitch, effectsProfileId: ['headphone-class-device'] },
  })
  fs.writeFileSync(file, Buffer.from(res.audioContent, 'base64'))
  manifest[line.id] = hash
  console.log('voiced', line.id, voice.name)
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
console.log(`done: ${lines.length} lines → public/audio/voice. Next: npm run analyze`)
