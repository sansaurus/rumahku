// Shapes of the narration data files. Shared by the video and the Narration Manager.

/** A slot is where an uploaded MP3 goes: one per scene, or one for the whole script. */
export type SlotId = 'intro' | 'problem' | 'appIntro' | 'demo' | 'conclusion' | 'all'

/** src/data/narration.json — written by the analyser after an upload. */
export interface NarrationData {
  version: 1
  files: Partial<Record<SlotId, NarrationFile>>
  /** where each line was found in an uploaded file */
  lines: Record<string, LineSlice>
}

export interface NarrationFile {
  /** path under public/, e.g. audio/narration/intro-1a2b3c4d.mp3 */
  file: string
  /** the name of the file you uploaded */
  originalName: string
  uploadedAt: string
  duration: number
  /** loudness 0..1 at 30 fps (drives the mouths) */
  env: number[]
  /** silent stretches [start, end] in seconds */
  silences: [number, number][]
  /** syllable beats heard in the recording (s), used to time subtitles */
  beats?: number[]
  /** waveform peaks for the manager's display */
  peaks: number[]
  /** line ids this file was analysed for, in order */
  lineIds: string[]
}

export interface LineSlice {
  slot: SlotId
  start: number
  end: number
  /**
   * 'pause' = split at a clear pause; 'estimated' = no clear pause, placed by the
   * syllable count (listen and nudge if needed); 'checked' = placed by hand or
   * checked word by word against the recording.
   */
  confidence: 'pause' | 'estimated' | 'checked'
  /** start time (s, in the file) of each word of the line, when checked word by word; subtitles then switch exactly on the words */
  words?: number[]
}

/** src/data/narration-settings.json — your timing adjustments (edit here or in the manager). */
export interface NarrationSettings {
  /** 'voiced': Syafiq also reads Mama's and Aiman's lines; 'textOnly': those lines are subtitles only */
  otherCharacters: 'voiced' | 'textOnly'
  scenes: Partial<Record<Exclude<SlotId, 'all'>, SceneTiming>>
  lines: Record<string, LineTiming>
}

export interface SceneTiming {
  /** seconds before the first line (after the transition) */
  padStart?: number
  /** seconds after the last line (before the transition) */
  padEnd?: number
  /** seconds of silence between lines */
  gap?: number
}

export interface LineTiming {
  /** move the cut at the start of this line within the MP3, seconds (+ later / - earlier) */
  trimStart?: number
  /** move the cut at the end of this line within the MP3, seconds */
  trimEnd?: number
  /** extra pause before this line, seconds */
  hold?: number
}
