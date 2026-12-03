# Kanji Yokochou (漢字横丁)

*こいぬ、一級をめざす。*

A portrait kanji-learning game about a Shiba pup moving into a Japanese shopping street. The pup arrives with a promise to pass 漢検１級. Explore a labeled pixel-art map, help Mugi across two visits, and open new places around the neighborhood.

## Run locally

Use Node 22.12+ (tested with 22.14.0; `nvm use` selects that version when installed).

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Tap a labeled place on the map to visit. Use **地図へ** to come back to the map. A new game begins with the pup moving in. Tap Mugi in the garden scene. Tap through her greeting or use **>>** to reach the **花** and **小松菜** choices, then use the note to plant the seed. Tap the cover button or swipe the plot to cover the seeds. The next local calendar day, Mugi leaves a new note beside the sprout. Use **ふりがな** to show or hide readings, or tap an underlined word for a hint. Your current location, errand progress, discoveries, rewards, and brush sheets resume on reload. Open **手帳** to read the pup’s promise, see what you’ve found, or replay the opening and Mugi’s greeting.

## Phone playtest

1. Start Vite with `npm run dev -- --host 0.0.0.0`. Join the same Wi-Fi on the phone and open the Network URL printed by Vite with `?playtest` at the end.
2. Ask the player to plant either seed. Watch how they cover and water it. Reload mid-errand or after planting to check that they can resume.
3. Tap **テスト：つぎの ひへ** once. Let the player read the return note and act. Ask afterward which words changed their decision and record whether they opened a word hint.
4. Try the park notice on the first visit and its follow-up on the next visit. Check the raincoat, paint commission and mailbox, then draw 雨 at **しゅうじ**. Observe what the player changes after the red mark and whether they can save and hang a sheet. In **習字**, work through a few おけいこ cards with **次へ** (see the next section).
5. After planting, open **手帳** and tap **まちの おためし（10級）**. The trial has 8 questions. The player can stop anywhere, even mid-writing, and **つづきから** returns to the same question with the same tiles and ink. Watch where they pause, how many writing questions show「うーん、よく 見えなかったよ。」, and whether the suggestion on the result makes sense to them.
6. A run that is not passed shows「あと すこし！」 and a **しゅくだい** errand. The retry unlocks when the errand is done or on the next calendar day (**テスト：つぎの ひへ** in test mode). Passing earns the 10級 collar, moves the map to 9級 and opens **ペンキ工房** in normal play. Painting the door there clears its「あたらしい」 ribbon.

Test mode stores its own walk and date offset. **テスト：9級の ちず** is a preview only: it shows the workshop pin and never earns the badge or changes the chapter. Only the trial grants the collar. The normal game uses the phone’s real date. Each browser and server origin has its own save.

## 習字 おけいこ

- **習字** is a spaced おけいこ: each card is one kanji's 書き順 (`order`) or a kana prompt to write the kanji (`write`). Check your sheet, then tap **次へ**; the toast says when the card comes back. **次へ** with no check skips the card and changes nothing. A card you missed returns after 3 other cards.
- At most 5 new kanji are introduced per day (a kanji counts when its first card is graded), and a `write` card appears no earlier than the day after its `order` card was first graded. Only the 12 served kanji (`src/strokes/served.ts`) are played; the other 68 show 準備中 on the **字の 壁**.
- The **字の 壁** lists all 80 10級 kanji with their rank frames (D to S). Tapping one opens it as 選んだ 字, with buttons back to the wall or the queue.
- Ranks earned while tracing (**なぞり**) stop at C; B, A and S need writing in **おてほん** or on a `write` card.
- With `?playtest` the wall also shows `due {d} ・ new {n}/5 ・ cards {c}`, and **テスト：つぎの ひへ** moves the clock a day to drive the schedule.

## Third-party data: KanjiVG

The stroke-order guides for the 77 kanji other than 雨・土・水 are derived from [KanjiVG](https://kanjivg.tagaini.net/) release [`r20260714`](https://github.com/KanjiVG/kanjivg/releases/tag/r20260714) (commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`), © Ulrich Apel, licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

- `src/strokes/kanjivg-k10.json` is a derivative and is licensed CC BY-SA 3.0 as a whole (share-alike). Anyone who redistributes it must keep its notice. The game builds it into its own file, `dist/assets/kanjivg-*.js`.
- Changes made: paths flattened to polylines on a 400-unit plane; stroke numbers repositioned; no strokes added, removed or reordered.
- The unchanged sources are in `vendor/kanjivg/`, with KanjiVG's `COPYING` and `SOURCE.md` (tag, commit, URLs, retrieval date and a SHA-256 for each file).
- To reproduce: `node scripts/kanjivg-import.mjs --fetch`, then `npm run kanjivg:import`, then `node scripts/kanjivg-import.mjs --check`.
- The game's code and the hand-made guides in `src/strokes/hand.ts` are not covered by that licence.
- In the game, the notice is under **手帳** → おもいで → **このゲームについて**, and on the 習字 wall (**字の 壁**) footer.

## Development

- `npm test` runs the Vitest suite (`src/**/*.test.ts`).
- `npm run check` runs TypeScript checks.
- `npm run content:check` checks the 10級 ledger and pilot items and prints the coverage report. `npm run content:release-check` fails while any served item is `provisional`, so run it before wider release; it is expected to fail until the items are reviewed.
- `npm run build` checks TypeScript and builds static files in `dist/`. Use `npm run preview` to serve that build locally.
- To edit pixel art, install [sprite-tool 0.7.0](https://github.com/ginstrom/sprite-tool/tree/v0.7.0) with `uv tool install git+https://github.com/ginstrom/sprite-tool@v0.7.0`. Edit the TOML in `art/`, run `npm run sprites`, and check the export with `npm run sprites:check`. The Node build uses the included PNGs.
- The [game design](docs/game-design.md), [development plan](docs/implementation-plans/project-bootstrap/index.md), [bootstrap status](docs/features/project-bootstrap.html), and [art and audio notes](docs/assets.md) are in the repository.
