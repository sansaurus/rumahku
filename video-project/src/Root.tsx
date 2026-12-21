import { Composition, continueRender, delayRender } from 'remotion'
import { useEffect, useState } from 'react'
import { CharacterSheet } from './dev/CharacterSheet'
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from './data/timeline'
import { loadFonts } from './styles/theme'
import { RumahKuPromo } from './Video'

function useFonts() {
  const [handle] = useState(() => delayRender('fonts'))
  useEffect(() => {
    loadFonts().then(() => continueRender(handle))
  }, [handle])
}

export function RemotionRoot() {
  useFonts()
  return (
    <>
      <Composition id="RumahKuPromo" component={RumahKuPromo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="CharacterSheet" component={CharacterSheet} durationInFrames={60} fps={FPS} width={WIDTH} height={HEIGHT} />
    </>
  )
}
