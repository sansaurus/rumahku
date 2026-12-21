# RumahKu promo video (Remotion)

A 1080×1920, 30 fps, about 2:30–2:55 hand-drawn scrapbook explainer for RumahKu, set to an **original soundtrack** with on-screen Malay captions. A Bahasa Melayu voice-over by **AYAH** (Speechma's Syafiq voice) is also wired in and can be switched back on (`VOICEOVER` in `src/Video.tsx`). It's a separate project from the app: nothing here is imported by, or changes, the RumahKu web app.

See **STORYBOARD.md** for the scene-by-scene plan, and **SPEECHMA_SCRIPT.md** for the narration text to paste into Speechma.

## Layout

```
video-project/
├── src/
│   ├── data/script.ts                ← the narration = the subtitles (edit words here)
│   ├── data/timeline.ts              ← frame timing, built from the uploaded narration
│   ├── data/narration.json           ← generated on upload: which part of which MP3 is each line
│   ├── data/narration-settings.json  ← your timing adjustments
│   ├── data/screens.json             ← real screenshots + positions of UI elements
│   ├── narration/types.ts            ← shapes of the two narration files
│   ├── components/                   ← PaperBackground, CartoonCharacter, CaptionCard/DialogueBubble/StickyNote/Stamp,
│   │                                    HandwrittenText, AnimatedArrow/ScribbleCircle/MarkerHighlight, PhoneMockup,
│   │                                    PhotoCard, PaperTransition, LogoCard, Prop (hand-drawn illustrations)
│   ├── scenes/                       ← SceneIntro, SceneProblem, SceneAppIntro, SceneDemo, SceneConclusion
│   ├── styles/theme.ts               ← colours + fonts
│   └── Video.tsx                     ← puts scenes, subtitles, transitions, narration and music together
├── tools/narration-manager/          ← the Narration Manager (local web page + CLI)
├── public/audio/narration/           ← your uploaded Speechma MP3s (kept in the project)
├── public/{images,textures,audio,fonts}
├── scripts/                          ← textures, music/SFX, stills, screenshot tooling
└── output/                           ← rendered MP4s
```

## Commands

```bash
npm install
npm run narration     # Narration Manager → http://localhost:3344 (upload / replace / listen / adjust)
npm run studio        # preview and scrub the video in the browser
npm run render        # → output/rumahku-promo.mp4
```

Other commands:
- `npm run narration:script`: rewrites SPEECHMA_SCRIPT.md from `src/data/script.ts`.
- `npm run narration:import -- intro ~/Downloads/1-intro.mp3`: imports an MP3 without the web page (`--remove intro` removes it). Slots: `intro`, `problem`, `appIntro`, `demo`, `conclusion`, or `all` for one MP3 of the whole script.
- `npm run narration:import -- demo+conclusion ~/Downloads/demo__conclusion.mp3`: one MP3 holding several scenes in a row; it's cut at the scene breaks and each part goes to its scene.
- `npm run stills -- d1@0.9 p3@0.5`: renders half-size frames at a point in a line.
- `npm run textures`: regenerates the paper textures.
- `npm run soundtrack`: composes the soundtrack again to fit the current scene timings (`scripts/make_soundtrack.py`). Run it after the timing changes.
- `npm run music`: regenerates the quiet music bed (used with the voice-over) and SFX.

## Narration with Speechma (free, offline after download)

1. Open **SPEECHMA_SCRIPT.md** (or the Narration Manager, which shows the same text with a Copy button).
2. On Speechma choose **Malay (Malaysia)** → **Syafiq**. Paste one scene's text and download the MP3. Repeat for the five scenes, or put several scenes (or the whole script) in one MP3.
3. Run `npm run narration`, open http://localhost:3344 and upload each MP3 to its scene (or under **Several scenes in one MP3**). It is split into lines automatically. You can see the waveform, play the whole file or any single line, and:
   - **Replace MP3** or **Remove** it at any time;
   - nudge a line's start/end cut, or add a pause before a line;
   - change a scene's pause before/after and the gap between lines;
   - choose whether Mama's and Aiman's lines are read by Syafiq or shown as subtitles only.
   Each line is tagged: **pause found** (split at a clear pause), **estimated – check** (no clear pause there: listen with ▶ Play and nudge if a word is clipped or belongs to the next line), or **checked ✓** (verified word by word).
4. `npm run studio` to watch, `npm run render` to export.

Everything is stored in the project (`public/audio/narration/`, `src/data/narration*.json`), so the narration is still there when you reopen it, and the render needs no internet and no API key. Decoding uses the ffmpeg that ships with Remotion.

How the split works: Speechma reads a scene in one go and usually leaves almost no pause between lines, so the split can't rely on silence. Malay is spelled the way it is spoken, so the script says how many syllables come before each line break; the loudness beats in the recording (about one per syllable) say when they were spoken. Line breaks are placed where the two agree, on the nearest dip between words.

How the sync works:
- Each line plays its own slice of the MP3, and each scene is exactly as long as its lines plus pauses, so the animations, sticky notes, arrows and characters' mouths follow the real voice.
- Subtitles are the narration text itself, shown a phrase at a time. Phrases switch on the syllable beats of the voice, or exactly on the words when the line has been checked word by word.
- No line can sit under a scene transition: lines keep at least 0.55 s clear of every cut, so the voice is never cut off.
- Scenes without an MP3 still render, using an estimated length from the word count, with subtitles only.

Changed a line in `src/data/script.ts`? Run `npm run narration:script`, record that scene again on Speechma and replace its MP3.

Please check Speechma's current terms for commercial use of its voices before publishing.

### Re-shooting app screenshots

`scripts/screens/` holds the two scripts:
- `seed-demo.mjs` seeds a Malaysian demo household on the **local** Supabase stack.
- `shoot-demo.cjs` captures phone-size screens and element positions into `public/images/screens` and `src/data/screens.json`.

Run the app's dev server against the local stack first.

### Rendering here

If Remotion cannot download its own headless Chrome, set `REMOTION_BROWSER` to a `chrome-headless-shell` binary (see `remotion.config.ts`).

## Assets and licences

- **Soundtrack:** composed and synthesised in code for this project (`scripts/make_soundtrack.py`): no samples, no third-party or copyrighted music.
- **Narration (optional, off by default):** your Speechma (Syafiq) recordings.
- **Screenshots:** the real RumahKu app with demo data. **Logo:** the app's own SVG.
- **Characters, props, textures, music and SFX:** made for this project (code-generated), with no third-party art or audio.
- **Fonts (SIL Open Font License):** Caveat, Patrick Hand, Gochi Hand, Permanent Marker, Archivo Black, Anton, Plus Jakarta Sans (the app's font).
