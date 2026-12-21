// Import a Speechma MP3 from the command line (same as uploading it in the manager).
//   npm run narration:import -- <scene> <file.mp3>
//   scene = intro | problem | appIntro | demo | conclusion | all
//   npm run narration:import -- --remove <scene>
import fs from 'node:fs'
import path from 'node:path'
import type { SlotId } from '../../src/narration/types'
import { importRecording, removeRecording, SLOTS } from './lib/store'

const args = process.argv.slice(2)
if (args[0] === '--remove' && args[1]) {
  await removeRecording(args[1] as SlotId)
  console.log(`removed narration for ${args[1]}`)
  process.exit(0)
}
const [slot, file] = args
if (!slot || !file || !SLOTS.includes(slot as SlotId)) {
  console.error(`usage: npm run narration:import -- <${SLOTS.join('|')}> <file.mp3>`)
  process.exit(1)
}
const { result } = await importRecording(slot as SlotId, fs.readFileSync(file), path.basename(file))
console.log(`imported ${path.basename(file)} → ${slot}: speech ${result.speech[0].toFixed(2)}–${result.speech[1].toFixed(2)} s, ${result.pauses} pauses`)
for (const l of result.lines) console.log(`  ${l.id.padEnd(4)} ${l.start.toFixed(2).padStart(6)} → ${l.end.toFixed(2).padStart(6)} s  ${l.confidence === 'pause' ? '' : '(estimated — check in the manager)'}`)
