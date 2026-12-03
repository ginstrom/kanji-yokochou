# Step 23b: Daily free grab bag at むぎの なや

[Plan index](index.md) · [Step 21](21-shop.md) (shop) · [Step 20](20-direct-grants.md) (grants) · Contracts C13 and C14 · User request, 2026-12-04

## 1. Identity and objective

**Step 23b.** The user asked, verbatim: "How about once per day letting a shop customer get a free pick from a grab bag, where they might get prizes like senkou hanabi or shabon dama". They then chose this behaviour: **play once, then a memory**. The child uses the toy once in a short scene, the toy is then gone, and 手帳 keeps it as a memory.

After this step, the shop (むぎの なや, step 21) offers one free pick from 「おたのしみ ぶくろ」 each local day. The pick gives one toy, which goes into もちもの under a new おもちゃ section. Playing a toy shows a short scene. Then the toy leaves もちもの and a dated entry appears in a new おもいで list in 手帳.

## 2. Requirements

- **R1. Once per day, free.**
  - One pick per local calendar day, using the game's day, including the playtest offset. It costs no どんぐり.
  - Nothing can buy, earn or refresh an extra pick. Nothing counts down or pressures the child.
  - The UI never stresses rarity: no "rare" or "SSR" labels and no near-miss effects. The audience is children, so this must not feel like gacha.
  - When today's pick is already taken, the bag shows a calm 「また あした！」-style line.
- **R2. Deterministic and idempotent.**
  - The prize is a pure function of the day and a stable per-save seed (choose one and record it).
  - A reload, a double tap or a second tab never rerolls and never grants twice.
  - The pick goes through `rewards.ts` `grant` with a stable ID such as `grab:{day}`. Purchases are not grants, but this pick is one, because it is free.
- **R3. Prize pool.**
  - Seasonal-neutral 夏祭り and 駄菓子屋-style toys: 線香花火, シャボン玉, かざぐるま and 紙ふうせん. Add one or two more only if they fit.
  - Each toy has a catalog entry with kind `toy`, a name in ruby (§A.4 style), an icon and a scene.
  - Duplicates are fine: toys stack as counts.
- **R4. Play once, then a memory.**
  - The child plays a toy from もちもの, or from the place where the scene makes sense. For example, 線香花火 shows a short dusk scene in the lane and シャボン玉 shows bubbles drifting.
  - The scene is short, about 3 to 5 seconds, and can be skipped with a tap.
  - It respects reduced motion with a still frame and a line of text. It has a text alternative for screen readers.
  - The sound cue plays only when sound is on.
  - After playing, the count drops by one, and おもいで gets `{toy, day}`. The 手帳 おもいで list shows entries newest first, for example 「12月4日　線香花火を した」, with ruby. A long list scrolls inside the dialog.
- **R5. Saves and tabs.** This is the first item that ever leaves the inventory.
  - `isBehind` rule 5a assumes tools and decorations never leave the inventory. Keep that rule for tools and decorations only, and do not apply it to toys.
  - Make memories the monotonic record: a stored save with a memory this tab lacks is progress.
  - No tab may adopt a stored save and drop its own real progress (see log.md, step 20 B1).
  - A toy played in a stale tab must not come back, and must not be playable twice across two tabs.
  - If the save shape changes so that an older v5 build would reject it, raise `saveVersion` and add the migration, following C14's note. Record the reasoning either way.
  - Update the C14 notes on rule 5a.
- **R6. Single writer.** `rewards.ts` stays the only writer of `inventory`, `grants` and `wallet`. Playing a toy goes through a new `rewards.ts` function, for example `useToy`.
- **R7. Copy and UI.**
  - Real Japanese with furigana via `ruby`, simple and warm for young children. Lines such as 「なにが 出るかな？」 and 「線香花火が 出たよ！」 are provisional and go to the user's copy review.
  - The bag, pick and play buttons use the 400 ms tap guard (`src/tap-guard.ts`). The play button must never land where the pick button was.
  - Tap targets must work at 320 px.
  - Nothing reveals a hidden write card's target (steps 06 and 07b).
- **R8. Isolation.** Toys and memories never feed evidence, ranks or the trial.

## 3. Tests

- **Unit tests:**
  - The prize is deterministic for a given day and seed.
  - One grant per day, including on reload, a double call and two tabs.
  - `useToy` decrements the count, appends a memory, and refuses when the count is zero.
  - Each `isBehind` case: a stale tab with an unplayed toy that another tab played; a toy played in both tabs; memories as progress; tools and decorations still covered by 5a.
  - No adoption that loses progress.
  - Migration, if the version is raised.
- **Browser:** run on Chromium, and on WebKit via `sh .git/orchestrator/awake.sh` after a blank-page sanity click, at 320×568 and 390×844 with reduced motion on and off. Cover:
  - pick, reload, pick again (refused), and the next day with ?playtest テスト：つぎの ひへ (allowed);
  - play each toy, then check the おもいで entry;
  - a double tap on pick and on play;
  - a stale second tab.
- Save screenshots to `/private/tmp/claude-501/s/214708789849/scratchpad/step23b/`.

## 4. Acceptance criteria

1. R1 to R8 hold, with runlog IDs for every command and browser run.
2. `npm test`, `npm run check`, `npm run build` and `npm run sprites:check` pass.
3. Index row 23b is done with its hash, the C13/C14 notes are updated, and the execution record below is filled in.

## 5. Execution record

**Engineer (opus), 2026-12-04.** Built on `4515e06`. Runlog label "23b engineer".

**Built.**
- `catalog.ts`: `toyIds` (`sparkler` 線香花火, `bubbles` シャボン玉, `pinwheel` かざぐるま, `balloon` 紙ふうせん; kind `toy`, stackable, `price: null`), `Memory`, `grab:{day}` grant IDs, `grabPrize(day, seed)` (integer hash, every toy equally likely) and the `grab:` grant spec (one toy, no どんぐり, no letter line).
- `rewards.ts`: `grabId`, `grabTaken`, `pickGrab` (through `grant`), `toyCount`, `useToy`. `rewards.ts` stays the single writer of `inventory`, `grants` and now `memories`.
- `progress.ts`: save v6 (`inventory.toys`, `memories`, `grabSeed`), `upgradeToV6`, `seedFrom`, `randomSeed`, `validV6`, sanitize of unknown toys, and the `isBehind` memories rule with the rewritten rule 5a comment.
- `toy-view.ts` (new): the bag row and card, the もちもの おもちゃ rows, the scene dialog `#toy-scene` (4 s, skippable, still frame and text under reduced motion, `aria-hidden` picture plus `aria-describedby` text), `createToyPlayer` and the 手帳 list.
- `shop-view.ts`: the bag as the first section, with its card states. `inventory-view.ts`: the おもちゃ section, `refresh`/`close`, empties on close, never focuses `<body>`. `neighborhood.ts`: 「おもちゃの おもいで」 in the おもいで fold. `main.ts`: wiring, adopt handling, random seed for new players. `dialogue-sound.ts`: one cue per toy (sound on only). CSS.
- Art (`art/`, `sprites:check` clean): `toy_sparkler`, `toy_bubbles`, `toy_pinwheel` (frames `main`/`spin`), `toy_balloon`, `grab_bag`, `fx_spark` (`main`/`twig`), `fx_bubble`. Each scene stages these over `lane_world` with the pup: dusk falls with sparks and the bead drops; bubbles drift up; the pinwheel spins in the wind; the balloon bounces three times.

**saveVersion decision: raised to 6.** A v5 build does not reject the new fields, it deletes them. `validInventory` ignores extra keys, but `sanitize` rebuilds `inventory` from seeds, tools and decorations only, and `validGrantId` drops `grab:` IDs. An older v5 tab would therefore strip every toy and reopen the day's pick on its next write. At v6 that tab hits `refuseNewerSave` and leaves the save alone. Migration v1–v5 → v6 keeps every field and adds empty toys and memories. A migrated save's seed is the FNV-1a hash of the stored text, so two tabs migrating the same save agree. A new player gets `randomSeed()`. Malformed v6 fields reject the save (unreadable backup path); unknown toys are dropped.

**Seed (R2).** `grabSeed` is stored per save and never changed. Known edge: two brand-new tabs opened before either saves get different random seeds and the last writer's seed wins. No pick can have happened yet, and the pick itself is protected by the grant and `storedAhead`.

**Rule 5a and two tabs.** Rule 5a now names tools and decorations only. Toys are outside it: a played toy leaves the inventory, so toy counts are not progress. The only new rule is that a stored save with more `memories` is ahead. Memories only grow, so the rule never makes a tab adopt a save with fewer plays (the step 20 B1 class). Equal memory counts with different toys come only from two racing plays, and `isBehind` alone would lose one (pinned in `toys.test.ts`). As the shop does before `buy`, the あそぶ flow calls `storedAhead` first, and the bag does too, when it opens and before the pick. Two tabs picking at the same instant get the same toy (same seed and day), so storage still holds one. Two tabs that play within milliseconds of each other (both past `storedAhead`, before either write lands) are not safe: the later write wins and the other play is undone (its toy returns, its memory is not kept), though that tab showed the scene. Nothing is lost for good and no toy is created, so this is accepted, as for the shop (step 21 N1).

**Decisions and deviations (for the coordinator).**
1. Toys are played only in the garden (`shopAvailable`). もちもの opened from 手帳 elsewhere shows 「畑で あそべるよ」 instead of あそぶ, so a scene never opens over the desk. When another tab's save is adopted, the scene closes unless `shopAvailable` holds, and もちもの redraws (read-only if the page left the garden; the chrome mask covers it, and #toy-scene is a mask root).
2. The bag's result card has a single 閉じる, in the place of やめる. No play button appears in the shop, so nothing can land where 手を 入れる was. The scene ignores taps for 400 ms after opening, so the second tap of a double tap on あそぶ does not skip it. After the scene, focus goes to もちもの's heading, not the next あそぶ.
3. The bag is the first section of the shop, above 種. Its row uses `data-grab-row`, not `data-item`, so the step 21 offers tests stay valid.
4. `shopHtml` takes `day` and `ShopDeps` gains `day` (C13 updated). `mountInventory` takes optional toys deps and returns `refresh`/`close`/`isOpen`. もちもの's close falls back to the redrawn 持ち物 button or the page heading.
5. Toys stay at the four named. No fifth toy was added.
6. Red runs: toys/rewards/progress #1244 (28 failing), toy-view #1248 (module missing). The inventory tests were written before the code but first run after it (#1250 green).
7. Step 24's task file has a note that saves are v6, and index row 24 says v1–v5 → v6.

**Provisional copy (user copy review).** Section 「おたのしみ ぶくろ」; 「一日 一つ、ただで もらえるよ。」; 「あける」; 「なにが 出るかな？」; 「手を 入れる」 / 「やめる」; 「{toy}が 出たよ！」 「持ち物で あそべるよ。」 「閉じる」; 「また あした！」; もちもの 「おもちゃ」, 「あそぶ」, 「畑で あそべるよ」, 「まだ ないよ。」; scene 「とばす」, captions (線香花火 「ぱちぱち、ぱちぱち。小さな 火の 玉から、光の 花が さいたよ。さいごは ぽとり。」, シャボン玉 「ふーっ。シャボン玉が ふわふわ、空へ のぼって いったよ。」, かざぐるま 「風が ふいて、かざぐるまが くるくる 回ったよ。」, 紙ふうせん 「ぽーん、ぽーん。紙ふうせんを 高く ついたよ。」), end line 「{toy}の おもいでが 手帳に のこったよ。」; 手帳 「おもちゃの おもいで」 with 「12月4日　線香花火を した」, 「…シャボン玉を とばした」, 「…かざぐるまを 回した」, 「…紙ふうせんで あそんだ」. Dates use ついたち and the counting readings over 「{n}日」.

**Verification (runlog "23b engineer").** Baseline #1243 (1064 tests). Red #1244, #1248. Green models #1247 (1094). Final: `npm test` #1263 (1128 passed), `check` #1264, `build` #1270, `sprites:check` #1271, `content:check` #1272, all exit 0. Browser QA `.git/orchestrator/step23b-qa.mjs`, own `vite preview` on :4831: Chromium #1273 and WebKit #1274 (via `awake.sh`, blank-page sanity click first), ALL PASSED. Each covers 320×568 and 390×844 with reduced motion on and off: the bag above 種 with ruby and no gacha words; pick, then reload shows the same toy and また あした！; nothing under 手を 入れる after the pick; double taps on あける, 手を 入れる and あそぶ grant or play once; each toy's scene (4 s, skip, still frame plus text when reduced, sound only when 音 is on); 手帳 memories newest first, with a 30-entry list scrolling inside the dialog; targets ≥ 44 px; the next day by ?playtest; two new players get different seeds; stale and live second tabs; adopting a desk 花 save during bag, pick, play and scene (no 花, focus never on body). Earlier failing QA runs: #1254, #1255 (script text joins; もちもの close focused body after adopt, fixed in `main.ts`). Regression on the final preview: step 21 QA #1261 and step 23 QA #1262, ALL PASSED. Screenshots in the session scratchpad `step23b/`; reviewed by eye, which led to two fixes: 分かち書き wrapping at 320, and bubbles drifting apart.

**Review round 1 (engineer opus, 2026-12-04).** Report `.git/orchestrator/reports/23b-step23b-reviewer-1.md`.
- **B1, fixed.** When another tab's save is adopted while the shop is open, `refresh()` used to replace the sheet's markup and focus only `.shop-no`. That was gone once the other tab had taken the pick, and with no card open it focused nothing, so focus fell to `<body>` (ask card open; あける; any 買う, the last since step 21). Now `refresh()` notes the focused control (its id or first data attribute) and refocuses it if the redraw kept it; otherwise it focuses `.shop-no` when a card is still open, else `#shop-title`. `draw(focus)` falls back to `#shop-title` whenever the named control is gone, which also covers やめる after another tab's pick. Unit tests in `toy-view.test.ts` were red first (5 failing) and the test fakes now answer `:focus` and only find selectors present. Section 9 of `step23b-qa.mjs` covers four cases on both engines at 320×568: ask card while the other tab picks, ask card while it earns, あける, and 花's 買う.
- **N1, fixed (wording).** The race in "Rule 5a and two tabs" and C14 now reads: the later write wins, and the other play is undone. No code change.
- **N2, fixed (doc).** C14 notes that adding a toy ID needs a `saveVersion` bump.
- **N3.** `refreshDay` now redraws an open shop when the day rolls over (`main.ts`), so the bag returns without reopening the sheet. **For the copy review:** at 320 the ruby over 「一日 一つ」 spreads the base text to 「一 日」 and runs the readings together (いちにちひと), and the 手帳 list shows 「線 香 花 火を」. Suggestion: 「一日(いちにち)に 一(ひと)つ」, or per-character ruby.
- **Runs (runlog "23b engineer r2").** Failing tests first: #1285 (3 failing), then #1286 (5 failing, with stricter assertions). #1287 failed while I fixed the test fakes; #1288 is green. Final: `npm test` #1289 (1133 passed), `check` #1290, `build` #1291, `sprites:check` #1292, `content:check` #1293, all exit 0. Browser QA on own preview :4832: step23b Chromium #1294 and WebKit #1295, step21 #1296 and #1297, step23 #1298 and #1299, all ALL PASSED. The reviewer's focus probe passes 7/7 on Chromium #1300 and WebKit #1301.
