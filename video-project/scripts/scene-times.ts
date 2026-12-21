// Prints the scene start times (seconds) and the total length, for scripts/make_soundtrack.py.
import { FPS, TIMELINE, TOTAL_FRAMES } from '../src/data/timeline'

console.log(JSON.stringify({ total: TOTAL_FRAMES / FPS, scenes: TIMELINE.map((s) => ({ id: s.id, start: s.from / FPS })) }))
