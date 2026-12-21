// Prints the video length in seconds (used to size the music bed).
import { FPS, TOTAL_FRAMES } from '../src/data/timeline'
console.log((TOTAL_FRAMES / FPS).toFixed(2))
