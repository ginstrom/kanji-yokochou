# かんじのさんぽ project bootstrap

## State

- Objective. Let players tap through Mugi’s animated introduction and make brush practice short enough to finish one rank and come back for the next.
- Status. The tested build is live on the same-Wi-Fi phone preview.
- Checkout. `/Users/ryan/personal/kanjimura`, local `main` with no commits. The app and art Git tree is `24fe39ff83e798f73894d83667b78f9aaf5e3eab`. The previous phone build used `cd00287fd88bd878f5bfb56c5201a4b810f36091`.
- Owner and next action. The current session completed integration and browser verification. The next physical playtest can observe how long a beginner spends clearing D and where the brush feedback helps.
- References. [Executive summary](project-bootstrap.html) · [Design](../game-design.md) · [Art and audio notes](../assets.md) · [Development plan](../implementation-plans/project-bootstrap/index.md)

## Mugi dialogue and brush ranks

- Tap the dialogue card or Mugi for the next line. The speaker briefly animates and plays a soft cue. The bottom **>>** button jumps to seed selection. **音** controls the cues and **手帳 → むぎとの出会いを見る** replays the conversation. Reloading during the initial greeting resumes the saved line.
- In **習字**, 雨, 土, and 水 each start at D. The meter tracks the best attempt toward the next tier. One qualifying sheet advances one tier. **今日はここまで** saves the sheet and returns to the map. **これでよし** keeps a drawing in the gallery, and the current draft can wait while the player switches characters. The scoring thresholds use stroke shape, order, and relative proportions. [雨 stroke reference](https://github.com/KanjiVG/kanjivg/blob/master/kanji/096e8.svg) · [土 stroke reference](https://github.com/KanjiVG/kanjivg/blob/master/kanji/0571f.svg) · [水 stroke reference](https://github.com/KanjiVG/kanjivg/blob/master/kanji/06c34.svg)
- Frames use iron for D, bronze for C, silver for B, gold for A, and diamond for S. The earned diamond frame sparkles when motion is enabled.
- Mobile Chromium and WebKit passed dialogue, progress migration, and touch writing through S, including WebKit at 320 × 568. Chromium verified the audio cues and mute control. The production build and 27 sprite exports passed, and the phone preview served the tested files. The physical Pixel 8 playtest covered an earlier build.

[Dialogue at 320 px](../../.git/orchestrator/reports/mobile/mugi-dialogue-webkit.png) · [Brush rank meter](../../.git/orchestrator/reports/mobile/brush-rank-chromium.png) · [Diamond frame](../../.git/orchestrator/reports/mobile/brush-diamond-chromium.png) · [Browser checks](../../.git/orchestrator/dialogue-brush-browser-qa.mjs)

## Move-in and Mugi’s seed handoff

- New players see the pup arrive with a packing box and a hachimaki, then read 「いつか、漢検１級に合格する。」 The animation lasts about a second and the vow stays until the player continues to Mugi’s garden. 手帳 → 引っ越しを見る replays the scene and returns to the current place.
- The destination art is taller. Tap Mugi’s sprite or name to start the conversation and show the two seed choices. Later visits give a line suited to the current stage.
- Headings and labels including 初めての畑, むぎの種, 公園のお知らせ, and 地図へ use kanji and the global furigana toggle. The two garden clues retain their exact text.
- The production build and 24 sprite exports passed. Mobile Chromium and WebKit passed arrival, the exact vow, the Mugi tap and seed screen, furigana, map navigation, replay, and the existing save upgrade. WebKit tested at 320 × 568 with reduced motion. The current phone preview served the tested files.

[Move-in screenshot](../../.git/orchestrator/reports/mobile/move-in-chromium.png) · [Mugi on a 320px screen](../../.git/orchestrator/reports/mobile/mugi-garden-webkit.png) · [Browser checks](../../.git/orchestrator/move-in-browser-qa.mjs)

## Labeled neighborhood map

- The user reported that movement was hard to use on mobile. A map pin opens its destination on one tap. Each pin has visible Japanese text, optional readings, and its own pixel landmark. The river moves while the labels stay in place. Each scene has its own activity and props.
- Mugi’s opening errands reveal the brush classroom, paint stall and park. The park errands reveal the pond. The 9級 map preview adds a workshop where the pup can repaint their front door. The normal unlock reads the earned chapter. Earning 9級 through the 10級 town trial belongs to the first chapter milestone.
- The grocery store and school are planned as local stops. The higher-rank station begins with a local route, then connects to prefecture maps with reviewed place names, local errands, and more challenging reading tied to the chapter.
- Mobile Chromium and WebKit passed one-tap trips, map return, 44px-or-larger hit areas, all six labels at 320 × 568, reduced motion, the chapter gates, saved discoveries, and the paint and brush regressions. Pre-map saves carried over the garden and active brush draft. The physical Pixel 8 feedback below predates this map build.

[Complete map screenshot](../../.git/orchestrator/reports/mobile/map-full-webkit.png) · [Pond scene](../../.git/orchestrator/reports/mobile/map-pond-scene.png) · [Browser checks](../../.git/orchestrator/map-browser-qa.mjs)

## Earlier walkable neighborhood

- The revised design in the repository matches the supplied export. Fresh players see the promise to pass 漢検１級, then walk to Mugi and meet her at the fence. The notebook keeps the promise, the teacher’s letter, and the player’s discoveries. It can also open due reading practice.
- The pup walks toward a tapped point, ahead or back with the arrows, or over to a tapped neighbor or landmark. The camera follows. Planting lights the classroom and opens the road to the painter and park gate. The two park notices open the pond path. The mailbox, raincoat, crop, and hung sheet appear in the street.
- Original pixel layers support walking, idle, wind chime, and rain animations. The player’s location and optional discoveries survive reload. Older saves acquire a street position from their saved place and can resume the existing errand or brush draft.
- Mobile Chromium and WebKit passed movement, arrival and NPC interactions, both route openings, notebook discoveries, reload, and existing errand and brush flows. WebKit also passed at 320 × 568 with reduced motion. The production build and all 16 sprite exports passed. The physical Pixel 8 feedback below applies to the earlier build.

[Opening screenshot](../../.git/orchestrator/reports/mobile/street-opening.png) · [Pond screenshot](../../.git/orchestrator/reports/mobile/street-pond-chromium.png) · [Browser checks](../../.git/orchestrator/street-browser-qa.mjs)

## First playable

- The opening note still reads 「土をかぶせて、水を少し。」. Both seeds save each step and sprout on the next local day. The return note reads 「今日は雨。水やりはお休み！」. Watering makes a puddle and highlights the decisive phrase. Each later tap gives a brief visual response when motion is enabled. Leaving the can alone and delivering to Mugi produces the selected seed’s outcome. An older planted save goes straight to the return visit because version 1 did not record a date.
- The park’s indoor follow-up unlocks the raincoat. A matching commission unlocks the paintable mailbox and the 9級 shop preview. The raincoat, mailbox, preview and errand state all resume on reload.
- A due memo draws from bundled variants. Word hints and retries schedule another encounter on the next day. Unaided decisions on later dates allow longer intervals. The test clock and walk are isolated from normal progress.
- The 雨 desk saves ordered strokes, the current draft, and finished sheets. One red mark identifies a stroke to revisit. A dashed example shows where it could go, and an uncertain shape opens the full model. あたらしい かみ clears the current draft after confirmation. これで よし accepts the current ink and saves a sheet for the gallery.

| Check | Result |
| --- | --- |
| TypeScript, production build and sprite export | Passed. Vite 8.4.0, TypeScript 6.0.3 and seven reproducible sprites. |
| Mobile Chromium, Pixel 7 profile | Passed flower planting, soil touch gesture, reload, changed action, hint and retry evidence, park, paint, persistent rewards, overdue reviews, pointer strokes, undo, puddle and clue feedback, dashed correction example, clearing a draft, self-acceptance, and gallery. |
| Mobile WebKit, 320 × 568 viewport | Passed komatsuna, exact text and furigana, unaided delivery with a longer review interval, brush canvas, and a saved sheet. |
| Compatibility and date | Passed all legacy planting stages, a malformed save, unavailable storage, real local midnight, isolated test progress across tabs, and same-tab migration from the first phone preview, including clock offset and draft strokes. |
| Independent review | The eight initial findings were resolved and re-reviewed. The remaining backward-stroke feedback was fixed and retested with a reversed-model regression. [First review](../../.git/orchestrator/reports/first-playable-review-1.md) · [Follow-up review](../../.git/orchestrator/reports/first-playable-review-2.md) |
| Simulated player | Independent browser snapshots show planting, reload, and direct delivery after the clock advance. The runner timed out during report generation. It supplied no explanation of the decisive words. The run used the initial phone snapshot `1535ff56574d4527b27bea3ac97d7a5a6358e635`. |
| Physical phones | The user tested the same-Wi-Fi preview in Chrome on a physical Android Pixel 8. The preview served tree `1535ff56574d4527b27bea3ac97d7a5a6358e635`. The player covered the seeds and watered on the first visit. They advanced the clock, understood that the note called for skipping water, and tried watering anyway. The response felt invisible. They wrote 雨, liked the interface, and asked for a fresh sheet, clearer feedback, and a way to accept their own work. Physical retesting of the update and iPhone Safari coverage remain open. [Phone instructions](../../README.md#phone-playtest) |

[Browser checks](../../.git/orchestrator/mobile-browser-qa.mjs) · [Focused regressions](../../.git/orchestrator/model-regressions.mjs) · [Small-screen return note](../../.git/orchestrator/reports/mobile/return-small-webkit.png) · [Puddle feedback](../../.git/orchestrator/reports/mobile/return-puddle-chromium.png) · [Brush correction](../../.git/orchestrator/reports/mobile/brush-correction-chromium.png)

The desk’s drawn model uses the standard stroke sequence. [KanjiVG’s 雨 reference](https://github.com/KanjiVG/kanjivg/blob/master/kanji/096e8.svg)

## Hello-world record

The verified source was SHA-256 `5a9d4a33cadf58fc3464084d7f32c710d573e696c5936ace708f7a79e93edd0a`, hashing sorted repo-relative paths and per-file SHA-256 digests for the app and art files. The user liked the current Japanese text. The lane art in that snapshot was a placeholder. [Art notes](../assets.md#the-demos-art)

## Decisions

- The user supplied the Markdown export after the Pages connection denied the read. The design file is an exact copy of that export.
- The prototype is mobile web with Vite and TypeScript, matching the design's distribution order. It uses tap controls, the opening seed-packet note, browser saves, and a reset. Brush input, later errands, review scheduling, and audio belong to the first playable.
- The user specified Japanese-only play, toggleable furigana, increasing reading difficulty by rank, and cute pixel art with legible writing. The prototype defaults to furigana on and saves the choice separately from the walk. The [reading progression](../implementation-plans/project-bootstrap/04-street-progression.md#reading-progression) sets the writing targets for later ranks.
- The demo retains かんじのさんぽ after finding Renshuu's prior use of “Kanji-mura” for a Japanese learning game realm. The public title is still open. [Renshuu usage](https://www.renshuu.org/forums/topics/9205/Mode%2Bbug%2Bin%2BQuick%2BDraw)
- The lane uses a pixel-style raster illustration and all Japanese writing stays as scalable browser text. The two packet icons use the reproducible loose-PNG export from sprite-tool 0.7.0. The integration surfaced two upstream improvements. [Vite example](https://github.com/ginstrom/sprite-tool/issues/2) · [Starter without the sample](https://github.com/ginstrom/sprite-tool/issues/3)

## Verification

| Check | Result |
| --- | --- |
| `npm ci`, `npm run build` | Passed using Node 22.14.0, npm 10.9.2, TypeScript 6.0.3 and Vite 8.4.0. |
| `sprite check --project art`, `npm run sprites`, `npm run sprites:check` | Two sprites and two frames validated and reproduced with sprite-tool 0.7.0. |
| Local dev server in Chromium and built preview in WebKit | Passed both seed paths, pixel-art loading, Japanese-only interface strings and accessibility labels, word hints, early watering and recovery, reload, restart, and furigana persistence at 390 × 844 and 320 × 568. The toggle kept the note height stable. Desktop keyboard controls and Japanese feedback with storage disabled passed. |
| Existing progress | Chromium resumed a 10級 garden saved before the furigana setting was added and recovered from malformed progress with a Japanese message. |
| Phone hardware | Outstanding. Use the LAN instructions in the [README](../../README.md) for a device check. |
| Source and outgoing changes | Markdown export matched the supplied file byte for byte. The two GitHub issues were read back after posting. |
