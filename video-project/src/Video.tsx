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

/** Music sits low and dips further while someone is talking. */
function musicVolume(f: number) {
  const talking = ALL_LINES.some((l) => f >= l.from - 6 && f < l.from + l.frames + 6)
  const base = talking ? 0.07 : 0.16
  const fadeIn = Math.min(1, f / 20)
  const fadeOut = Math.min(1, (TOTAL_FRAMES - f) / (FPS * 2))
  return base * fadeIn * Math.max(0, fadeOut)
}

function Captions() {
  const frame = useCurrentFrame()
  return (
    <>
      {ALL_LINES.filter((l) => frame >= l.from - 2 && frame < l.from + l.frames + 12).map((l) => (
        <CaptionCard key={l.id} text={l.caption} speaker={SPEAKER_LABEL[l.speaker]} start={l.from} frames={l.frames} tagColor={TAG_COLOR[l.speaker]} />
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
      {/* narration */}
      {ALL_LINES.filter((l) => l.hasVoice && l.voiceFile).map((l) => (
        <Sequence key={l.id} from={l.from} durationInFrames={l.frames + 4} layout="none" name={`voice ${l.id}`}>
          <Audio src={staticFile(l.voiceFile!)} volume={1} />
        </Sequence>
      ))}
      <Audio src={staticFile('audio/music/bed.wav')} volume={musicVolume} />
    </AbsoluteFill>
  )
}
