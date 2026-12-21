// Malay is spelled almost exactly as it is spoken, so counting syllables from the
// text is reliable: one per vowel, a word-final ai/au/oi is one, and acronyms
// (TNB, PIBG) are spelled out letter by letter. Used to time line breaks and
// subtitles against the syllable beats heard in the recording.

export function syllables(word: string): number {
  const w = word.replace(/[^A-Za-z0-9']/g, '')
  if (!w) return 0
  if (w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)) return w.length + (w.match(/W/g)?.length ?? 0)
  const l = w.toLowerCase()
  const v = (l.match(/[aeiou]/g)?.length ?? 0) - (/(ai|au|oi)$/.test(l) ? 1 : 0)
  return Math.max(1, v)
}

/** Syllables in a piece of text (markup ignored). */
export function textSyllables(text: string): number {
  return text.replace(/[*_~]/g, '').split(/\s+/).reduce((n, w) => n + syllables(w), 0)
}

/**
 * Time of the gap after syllable k (0..K) of a stretch of speech that has K
 * syllables, given the beats heard in it (seconds) and its start/end. Averages
 * the beat count with a steady rate, which is the most reliable of the two.
 */
export function syllableTime(k: number, K: number, beats: number[], start: number, end: number): number {
  const linear = start + ((end - start) * k) / Math.max(1, K)
  const M = beats.length
  if (M < 3 || K < 1) return linear
  const u = (k * M) / K - 0.5
  let t: number
  if (u <= 0) t = start + (beats[0] - start) * Math.max(0, u + 0.5) * 2
  else if (u >= M - 1) t = beats[M - 1] + (end - beats[M - 1]) * Math.min(1, (u - (M - 1)) * 2)
  else {
    const i = Math.floor(u)
    t = beats[i] + (beats[i + 1] - beats[i]) * (u - i)
  }
  return (linear + t) / 2
}
