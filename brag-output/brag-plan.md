# RumahKu brag plan

**What it is:** a shared home app: groceries, chores, bills, calendar and more, live between everyone in the house.
**Who for:** families, couples and housemates (Malaysian by default: RM, TNB, Unifi).
**What sets it apart:** it really is live. Add an item at home and it is on the other phone in the shop.
**Angle:** every house has a "who finished the milk?" argument. RumahKu can't solve that. It can get more milk.
**Hook:** the question, huge, then three people saying "Not me."
**Highlights:** (1) one grocery list on two phones, (2) the overdue rubbish has a name on it, (3) split the TNB bill with one tick.
**Punchline:** "Still no idea who finished the milk. But Ayah bought more."
**Tone:** default (punchy, playful, clean). **Format:** vertical 1080x1920, 30 fps, 24 s (this goes to phones and family chats).
**Identity:** the app's own tokens: canvas #F8F8F4, sage #365B46, accent #E9A66A, Plus Jakarta Sans, the real LogoMark.

**Real product:** the app's own pages (GroceriesPage, ChoresPage, BillsPage) run in iframes at phone width, driven by real clicks and typing. Only the Supabase client is replaced, by an in-memory one that also sends the realtime events.
**Placeholder data:** household "Rumah Kita"; Mama, Ayah, Kakak, Aiman; invented items and amounts. Nothing from the real database.

## Storyboard (120 BPM, 1 beat = 0.5 s = 15 frames, every cut on a beat)

| Scene | Time | Beats | Picture | Text |
|---|---|---|---|---|
| 1 Hook | 0-4 s | 0-8 | Chat bubbles pop in on the beat | "Who finished the milk?" / "Not me." x3 / "We had milk?" |
| 2 Reveal | 4-6 s | 8-12 | Green circle wipe, the house logo draws itself | RumahKu / "Run your home together." |
| 3 Groceries | 6-12 s | 12-24 | Two real screens. Mama types "2 L milk", taps Add; it lands on Ayah's grocery list; he ticks it; hers says "Bought by Ayah" | "One list. Everyone's phone." / Mama, at home / Ayah, at the shop |
| 4 Chores | 12-15 s | 24-30 | Real chores page. Rubbish is overdue, assigned to Aiman; tap; "Done, next due in 4 days" | "The rubbish has a name on it." |
| 5 Bills | 15-18 s | 30-36 | Real bills page. Mark paid on TNB, tick split; the sheet's own "About RM 46.50 each" is repeated in a large orange callout | "Split the TNB bill with one tick." |
| 6 Punchline | 18-21 s | 36-42 | The real grocery row, bought by Ayah | "Still no idea who finished the milk." / "But Ayah bought more." |
| 7 Outro | 21-24 s | 42-48 | Logo, web address | rumahku-app1.netlify.app / "Start a household. Share the code." |

**Music:** original, C major, 120 BPM. Sparse pizzicato under the hook, the groove drops at 4 s, strips back at 18 s for the punchline, returns at 19.5 s and ends on a ringing chord. Effects are notes from the same key on the same grid.
**Safe area:** readable text stays within y 250-1536 and out of the right 140 px of the lower half.

## Malay version (`brag-ms.mp4`)

Same picture, timing and music. All words live in `work/film/lang.ts`; render with `FILM_LANG=ms node shoot.cjs ...`.
The captions, the chat and what the family typed are in Malay. The app's own buttons and labels stay in English, because that is what the real app shows.
