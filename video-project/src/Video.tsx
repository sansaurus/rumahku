import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from 'remotion'
import { Audio } from '@remotion/media'
import { BoilFilters } from './components/PaperBackground'
import { PaperTransition } from './components/Paper'
import { CaptionCard } from './components/Text'
import { SPEAKER_LABEL } from './data/script'
import { ALL_LINES, FPS, TIMELINE, TOTAL_FRAMES } from './data/timeline'
import { SceneAppIntro } from './scenes/SceneAppIntro'
import { SceneConclusion } from './scenes/SceneConclusion'
import { SceneDemo } from './scenes/SceneDemo'
import { SceneIntro } from './scenes/SceneIntro'
import { SceneProblem } from './scenes/SceneProblem'

const SCENE_COMPONENTS = { intro: SceneIntro, problem: SceneProblem, appIntro: SceneAppIntro, demo: SceneDemo, conclusion: SceneConclusion }
const TAG_COLOR = { ayah: '#ffffff', mama: '#fbe0c4', aiman: '#dbe9fb' }

const ENDING_FRAMES = Math.round(3.2 * FPS)

/**
 * false: no voice-over; the original soundtrack (public/audio/music/soundtrack.mp3, made by
 * `npm run soundtrack` to fit the scene timings) carries the video and the captions tell the story.
 * true: the Speechma narration plays with the quiet music bed under it.
 */
const VOICEOVER = false

/** Music sits low and dips further while someone is talking; it hands over to the ending chord. */
function musicVolume(f: number) {
  const talking = ALL_LINES.some((l) => f >= l.from - 6 && f < l.from + l.frames + 6)
  const base = talking ? 0.07 : 0.16
  const fadeIn = Math.min(1, f / 20)
  const fadeOut = Math.min(1, (TOTAL_FRAMES - ENDING_FRAMES + 12 - f) / 24)
  return base * fadeIn * Math.max(0, fadeOut)
}

function Captions() {
  const frame = useCurrentFrame()
  return (
    <>
      {ALL_LINES.filter((l) => frame >= l.from - 2 && frame < l.from + l.frames + 12).map((l) => (
        <CaptionCard key={l.id} chunks={l.chunks} speaker={SPEAKER_LABEL[l.speaker]} start={l.from} frames={l.frames} tagColor={TAG_COLOR[l.speaker]} />
      ))}
    </>
  )
}

export function RumahKuPromo() {
  return (
    <AbsoluteFill style={{ backgroundColor: '#f3eee0' }}>
      <BoilFilters />
      {TIMELINE.map((s) => {
        const Comp = SCENE_COMPONENTS[s.id]
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.frames + 14} name={`scene ${s.id}`}>
            <Comp />
          </Sequence>
        )
      })}
      <Captions />
      {TIMELINE.slice(1).map((s, i) => (
        <PaperTransition key={s.id} at={s.from} variant={i === 2 ? 'page' : 'tear'} />
      ))}
      {/* narration: each line is a slice of an uploaded Speechma MP3 (src/data/narration.json) */}
      {VOICEOVER && ALL_LINES.filter((l) => l.audio).map((l) => (
        <Sequence key={l.id} from={l.from} durationInFrames={l.frames} layout="none" name={`narration ${l.id}`}>
          <Audio
            src={staticFile(l.audio!.src)}
            trimBefore={Math.floor(l.audio!.start * FPS)}
            trimAfter={Math.floor(l.audio!.start * FPS) + l.frames}
            volume={(f) => Math.min(1, (f + 1) / 2, (l.frames - f) / 2)}
          />
        </Sequence>
      ))}
      {VOICEOVER ? (
        <>
          {/* music bed (long, original) fades out; the closing chord lands at the very end */}
          <Audio src={staticFile('audio/music/bed.mp3')} volume={musicVolume} />
          <Sequence from={Math.max(0, TOTAL_FRAMES - ENDING_FRAMES)} layout="none" name="music ending">
            <Audio src={staticFile('audio/music/ending.wav')} volume={0.2} />
          </Sequence>
        </>
      ) : (
        // original soundtrack, composed to the scene timings (sections change with the scenes)
        <Audio src={staticFile('audio/music/soundtrack.mp3')} volume={0.8} />
      )}
    </AbsoluteFill>
  )
}
