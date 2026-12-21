// Writes SPEECHMA_SCRIPT.md: the narration, scene by scene, ready to paste into Speechma.
//   npm run narration:script
import fs from 'node:fs'
import path from 'node:path'
import { NARRATOR, SCENES, SPEAKER_LABEL, spoken } from '../../src/data/script'
import { isVoicedLine } from '../../src/data/timeline'
import { readSettings, ROOT, speechmaText } from './lib/store'

const settings = readSettings()
const out: string[] = []
out.push('# RumahKu — narration script for Speechma')
out.push('')
out.push(`**Voice:** ${NARRATOR.provider} › **${NARRATOR.voice}** · ${NARRATOR.language} · natural Malaysian male: mature, warm, confident and conversational (bapak-bapak style).`)
out.push('')
out.push('## How to use')
out.push('')
out.push('1. Open Speechma, choose **Malay (Malaysia)** and the voice **Syafiq**.')
out.push('2. For each scene below, copy the text in the box and paste it into Speechma. Paste only the box — headings or numbers would be read aloud.')
out.push('3. Paste the text exactly as it is (blank lines included). Speechma usually runs the lines together with almost no pause; that is fine, because the Narration Manager splits them by their syllables, and the video adds a short pause between lines.')
out.push('4. Speed: normal, or a little slower (about 0.9–0.95) for a more mature delivery. Pitch: normal or slightly lower, if Speechma offers it.')
out.push('5. Download the MP3 (e.g. name it `1-intro.mp3`) and upload it to that scene in the Narration Manager (`npm run narration`), or send it to Claude to import.')
out.push('')
out.push(`> Other characters: ${settings.otherCharacters === 'voiced' ? "**MAMA**'s and **AIMAN**'s lines are also read by Syafiq (Ayah telling the story), so they are included below." : "**MAMA**'s and **AIMAN**'s lines are subtitles only, so they are **not** included below."} You can switch this in the Narration Manager.`)
out.push('')
out.push('> You can also put **several scenes in one MP3** (for example Babak 4 + 5: upload it under "Several scenes in one MP3"), or make **one MP3 for the whole script** (last section). One MP3 per scene is easiest to fix later.')
out.push('')
SCENES.forEach((s, i) => {
  out.push(`## ${i + 1}. ${s.title}  \`(${s.id})\``)
  out.push('')
  out.push('| Line | Character | Words |')
  out.push('|---|---|---|')
  for (const l of s.lines) out.push(`| ${l.id} | ${SPEAKER_LABEL[l.speaker]}${isVoicedLine(l, settings) ? '' : ' (subtitle only)'} | ${spoken(l.text)} |`)
  out.push('')
  out.push('Paste into Speechma:')
  out.push('')
  out.push('```text')
  out.push(speechmaText(s.id, settings))
  out.push('```')
  out.push('')
})
out.push('## Optional: the whole script in one MP3')
out.push('')
out.push('```text')
out.push(speechmaText('all', settings))
out.push('```')
out.push('')
const file = path.join(ROOT, 'SPEECHMA_SCRIPT.md')
fs.writeFileSync(file, out.join('\n'))
console.log(`wrote ${path.relative(process.cwd(), file)} (${speechmaText('all', settings).length} characters of narration)`)
