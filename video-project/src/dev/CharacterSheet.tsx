import { AbsoluteFill } from 'remotion'
import { CartoonCharacter, type Pose } from '../components/CartoonCharacter'
import { BoilFilters, PaperBackground } from '../components/PaperBackground'

const poses: Pose[] = ['idle', 'talk', 'wave', 'point', 'think', 'shrug', 'cheer', 'phone', 'tired']
/** Dev-only: every character in every pose, for checking the drawing. */
export function CharacterSheet() {
  return (
    <AbsoluteFill>
      <PaperBackground paper="graph" />
      <BoilFilters />
      {(['ayah', 'mama', 'aiman'] as const).map((who, r) =>
        poses.map((pose, i) => (
          <CartoonCharacter key={who + pose} who={who} x={70 + (i % 5) * 230} y={380 + r * 640 + Math.floor(i / 5) * 320} size={0.5} poses={[{ at: 0, pose }]} />
        )),
      )}
    </AbsoluteFill>
  )
}
