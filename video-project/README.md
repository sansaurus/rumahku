# RumahKu promo video (Remotion)

A 1080×1920, 30 fps, roughly 2:30 hand-drawn scrapbook explainer for RumahKu, narrated in Bahasa Melayu. It's a separate project from the app: nothing here is imported by, or changes, the RumahKu web app.

See **STORYBOARD.md** for the scene-by-scene plan.

## Layout

```
video-project/
├── src/
│   ├── data/script.ts        ← narration + captions (edit words here)
│   ├── data/timeline.ts      ← frame timing built from the voice clips
│   ├── data/screens.json     ← real screenshots + positions of UI elements
│   ├── data/voice.json       ← generated: clip lengths + lip-sync envelopes
│   ├── components/           ← PaperBackground, CartoonCharacter, CaptionCard/DialogueBubble/StickyNote/Stamp,
│   │                            HandwrittenText, AnimatedArrow/ScribbleCircle/MarkerHighlight, PhoneMockup,
│   │                            PhotoCard, PaperTransition, LogoCard, Prop (hand-drawn illustrations)
│   ├── scenes/               ← SceneIntro, SceneProblem, SceneAppIntro, SceneDemo, SceneConclusion
│   ├── styles/theme.ts       ← colours + fonts
│   └── Video.tsx             ← puts scenes, captions, transitions, voice and music together
├── public/{images,textures,audio,fonts}
├── scripts/                  ← textures, music/SFX, TTS, voice analysis, stills, screenshot tooling
└── output/                   ← rendered MP4s
```

## Commands

```bash
npm install
npm run studio        # preview and scrub in the browser
npm run voice         # Google TTS → measure clips → resize music (needs the key, see below)
npm run render        # → output/rumahku-promo.mp4
```

Other commands:
- `npm run stills -- d1@0.9 p3@0.5`: renders half-size frames at a point in a line.
- `npm run textures`: regenerates the paper textures.
- `npm run music`: regenerates the music bed and SFX.

### Narration (Google Cloud Text-to-Speech)

The key is never stored in this project. Provide it in one of two ways:
- as the environment variable `GOOGLE_TTS_API_KEY`
- through a network proxy that adds the `X-Goog-Api-Key` header for `texttospeech.googleapis.com`

Voices are set in `scripts/tts.mjs`. Run `npm run tts -- --voices` to list the ms-MY voices on your account, and override them with the `VOICE_AYAH`, `VOICE_MAMA` and `VOICE_AIMAN` environment variables.

Changed a line? Run `npm run voice`. Only changed lines are re-voiced, and the scene timing follows the new clip lengths automatically.

Until voice clips exist, line lengths are estimated from word counts. The video still renders, with captions, music and SFX.

### Re-shooting app screenshots

`scripts/screens/` holds the two scripts:
- `seed-demo.mjs` seeds a Malaysian demo household on the **local** Supabase stack.
- `shoot-demo.cjs` captures phone-size screens and element positions into `public/images/screens` and `src/data/screens.json`.

Run the app's dev server against the local stack first.

### Rendering here

If Remotion cannot download its own headless Chrome, set `REMOTION_BROWSER` to a `chrome-headless-shell` binary (see `remotion.config.ts`).

## Assets and licences

- **Screenshots:** the real RumahKu app with demo data. **Logo:** the app's own SVG.
- **Characters, props, textures, music and SFX:** made for this project (code-generated), with no third-party art or audio.
- **Fonts (SIL Open Font License):** Caveat, Patrick Hand, Gochi Hand, Permanent Marker, Archivo Black, Anton, Plus Jakarta Sans (the app's font).
