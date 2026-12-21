# RumahKu promo — storyboard

Vertical 1080×1920, 30 fps, about 2:30–2:55 (the length follows the recorded narration). Hand-drawn scrapbook explainer narrated in Bahasa Melayu by **AYAH** (dad), with **MAMA** and **AIMAN** cutting in.
The narration text lives in `src/data/script.ts`. Every timing below follows the uploaded Speechma narration (see `src/data/timeline.ts`); the times shown are approximate.

| # | Scene | Paper | Lines | What happens on screen |
|---|-------|-------|-------|------------------------|
| 1 | **Intro** (0:00–0:15) | cream notebook | i1–i3 | "Rumah… atau **PEJABAT?**" writes itself. A house is drawn and the **TAKDE BOS!** stamp slams down. Sticky notes drop in: *Bil? Sampah? Susu? Servis?* Ayah walks in and waves; "ini saya!" plus an arrow. |
| 2 | **Problem** (0:15–0:52) | soft peach grid | p1–p9 | Mama pops up: the TNB bill with question marks. Ayah thinks: calendar, "bulan lepas??", **LUPA!**. Fridge covered in notes, a worried head, 3 calendars, **3 VERSI**. Bin, Aiman shrugs "Saya ke??", **TAK PASTI**. Empty milk carton, **HABIS!**. Dusty aircond, "Servis terakhir: ???". Receipt and coins with dashed arrows, **AGAK-AGAK JE**. Everything scatters: **BERSEPAH!**, and everyone looks tired. |
| 3 | **App intro** (0:52–1:07) | sage grid | a1–a3 | Real RumahKu logo card with sparkles; Ayah points. A phone slides up with the real dashboard. Ayah, Mama and Aiman avatars link to it. The mess flies into the phone: **SATU TEMPAT**, "jom tengok!". |
| 4 | **Demo** (1:07–2:10) | pastel blue → peach → graph (page turns) | d1–d10 | Ten mini-scenes on real screenshots in an illustrated phone, each with a numbered label, sticky notes, self-drawing arrows, scribble circles and highlights placed on the real UI elements: ① Dashboard ② Shared groceries (two phones, Ayah + Mama, **LIVE!**) ③ Chores (Aiman: "Ok la, ok la…") ④ Calendar (taped photos: PIBG, Kenduri, Bola) ⑤ Pantry expiry (**LUPUT!**, "Guna dulu!") ⑥ Warranty → maintenance ("Ingatkan 7 hari awal") ⑦ Bills (tap Mark paid, ✓ **SIAP!**) ⑧ Expenses split (**SAMPAI KE SEN**) ⑨ Invite code for Tok Wan ⑩ Notifications (bell ding). |
| 5 | **Conclusion** (2:10–2:30) | cream notebook | c1–c4 | Mama: "Ayah, bil TNB?" Ayah shows his phone: **DAH BAYAR ✓**. Checklist ticks itself: Kurang lupa · Kurang gaduh · Lebih masa untuk keluarga. RumahKu logo + "Urus rumah, sama-sama." + sticky with the web address. Both wave as the music resolves. |

**Every scene:**
- The top caption card (cream, thick navy border, hard shadow, speaker tag) shows the words being spoken, a short phrase at a time. Phrases change at the pauses in the narration, words pop in with the voice, and key words are red, blue or orange. The subtitle text is the narration text, so they always match.
- Transitions are a torn navy sheet sweeping across, or a cream page turn.
- Characters' lines "boil" (hand-drawn wobble), they blink, and their mouths follow the voice loudness.

## Audio

- **Voice:** Speechma, voice **Syafiq**, Bahasa Melayu (Malaysia): one natural Malaysian male voice for AYAH (mature, warm, confident, conversational). By default Syafiq also reads Mama's and Aiman's short lines, as Ayah telling the story; they can be switched to subtitles only. The MP3s are made by hand on Speechma (free) and uploaded with the Narration Manager. No TTS API is used.
- **Scene changes:** every line ends at least 0.55 s before a transition and starts at least 0.55 s after one, so the voice is never cut by a cut.
- **Music:** original, synthesised by `scripts/make_audio.py` (ukulele-style plucks, bass, light percussion, glockenspiel). Kept low and dipped further under speech.
- **SFX:** synthesised paper rustle, swoosh, page turn, pencil scribble, stamp, pop, tap, sparkle and notification ding. Each one is triggered by the element it belongs to.
