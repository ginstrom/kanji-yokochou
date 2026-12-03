# Step 24: Final verification, slices 2–4

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §2.4 (AC6–AC11), §7 Verification · [Feature record](../../features/minigame-progression.md) · [Step 09 (slice 1 verification)](09-slice1-verification.md)

## 1. Identity and objective

> **Note from step 23b (2026-12-04).** Saves are now **v6** (`saveVersion = 6`): v6 = v5 plus `inventory.toys`, `memories` and `grabSeed` (index C14, step 23b note). Read "v5" below as the shape every older save now loads into on its way to v6; v5 saves migrate to v6 too. The 23b browser cases are in `.git/orchestrator/step23b-qa.mjs`.

**Step 24 — Final verification.** Prove that slices 2–4 (stroke data, garden plots, どんぐり, shop and rewards) work in real mobile browsers in normal play, and that slice 1 has not regressed, including the なぞり cap. Extend the step 09 browser QA script, run the full command set, check every save version loads into v5, and update the README. Record what only the user can do as *pending*. This step changes product code only to fix defects that block a check, and records each fix as a deviation.

## 2. Requirements and context

### Acceptance criteria to prove (design §2.4)

- **AC6 (R10–R13).** `npm run content:check` passes: 80 guides, stroke counts equal the ledger, self-scores ≥ 96, jittered (±8, fixed seed) ≥ 50, reversed order `null` or < 50 where it applies, and every derived guide has provenance. `content:release-check` lists every `provisional` guide and prompt. The credits page shows the KanjiVG notice and links. Writing 森 (12 strokes), 一 (1 stroke) and 川 in model order clears D.
- **AC7 (R14–R16).** A fresh save plays the opening: choose はな → こまつな appears in もちもの → pick cell → dig → sow → water first (float, retry recorded) → cover → water → 「はなの たねを うえたよ」. The street opens and the teacher's invitation shows. Next day: the sprout note; water → puddle; deliver → Mugi's line; the plot keeps its sprout. Every pre-feature quest fixture (AC8 of the first-route design) gives the same states.
- **AC8 (R17, R18).** Watered on day P, a plant is め on P+1. Unwatered on P+1, it stays め on P+2. Watered on P+2, it is はっぱ on P+3. A plant left 30 days keeps its stage. A ripe plant harvests to an empty plot and +1 seed of its kind.
- **AC9 (R19–R21).** Fixture: 20 graded visits on one day pay visit points once per card; the daily bonus pays once. Buying a かかし with exactly 60 leaves 0 and the item in もちもの. A double tap buys once. The same purchase in two tabs leaves one かかし and `spent` 60. Loading a save with 雨 at B pays the D, C and B rank grants once and shows the back-pay note once.
- **AC10 (R22).** With the sprinkler, one tap waters all covered and growing plots not watered today, and skips the opening plot while the opening is unfinished. The trowel moves a plant with its stage and dates intact. A decoration placed in cell 3 blocks digging there until moved. One placed at the door shows in the garden scene.
- **AC11 (all).** v1, v2, v3 and v4 fixtures (each garden stage, with brush ranks, sheets, a trial run and a passed badge) load into v5 without losing any listed field. Mobile Chromium and WebKit at 320 × 568 and 390 × 844, reduced motion on and off, pass the browser checks below.

### Browser QA list (design §7, slices 2–4 plus the slice 1 regression)

- Fresh save through the opening (AC7), including water-first, the soil swipe and its button, a reload at each step, the next-day sprout, and delivering.
- 習字 regression: first card 雨; つぎへ toast (with 「+1」 once per card per day); skip; reload mid-visit; the `write` card has no target kanji in the DOM; peek; reveal; rest card at 10; empty state; wall tap → えらんだ 字 → both return buttons; じゅんびちゅう tap (unserved kanji stay locked until the user widens `servedKanji` in `src/strokes/served.ts`; assert that exactly the kanji in `servedKanji` are playable and every other cell is locked, reading the list from the build rather than hard-coding 12).
- Wall layout: columns (7 at 390, 6 at 320), no horizontal scroll, ≥ 44 px targets, screen-reader names, focus order row by row.
- Garden board: every cell state's actions; the seed picker's empty state (with 「むぎの 納屋でも 買えるよ。」); the もちもの dialog by keyboard and screen-reader names; trowel move mode and 「やめる」; decoration placement at a front spot visible in the scene.
- Shop: buy, unaffordable (「あと {n}」), unique items (「持っている」), double tap, two tabs.
- Credits panel from 手帳 (「このゲームについて」) and from the wall footer; links have `rel="noopener"` and open in a new tab.

### The なぞり cap (user decision Q1, overrides the design)

Ranks earned while tracing are capped at **C**, on the wall and in rank records. B, A and S clear only from untraced attempts (おてほん mode or a `write` card). Contract C2: when `traced` and `cleared >= traceCap` (2), `recordRankScore` changes nothing and returns null. Ranks above C already in a save are kept (PD2), and back pay pays them. The desk shows 「B からは、なぞらずに 書いてみよう。」 when the cap blocks (C15).

### Shared constraints that apply here

- All UI and labels are Japanese; tap targets ≥ 44 × 44 px; no horizontal scroll at 320 × 568 or 390 × 844; every new animation is instant under `prefers-reduced-motion: reduce`; rank frames carry their letter; no 不合格 or 「まちがい」 anywhere.
- Trial isolation: `trial.ts` imports none of `scheduler`, `ranks`, `play`, `rewards`, `catalog`, `garden`; trial outcomes are unchanged by the new state.
- Saves: keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only; furigana, sound and playtest-clock keys untouched; one `saveUnlessBehind` write per action; the `:unreadable` backup path stays.
- Verbose commands go through runlog. Browser scratch scripts and screenshots go under `$(git rev-parse --git-common-dir)/orchestrator/`, never the working tree. Stop servers you start.
- `kanken10-browser-qa.mjs` and `model-regressions.mjs` are reference only. Do not edit them; their 習字-picker and garden-stage checks are expected to fail since steps 05 and 16. Record their state; do not "fix" them.

## 3. Dependencies and prerequisites

- **Steps 12, 13 and 23 must be done**, which implies steps 01–23. Step 09 must have written `$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs` with the slice 1 cases (AC1–AC5, the なぞり cap, v3 → v4 loads, two-tab `srs.done`).
- **Contracts consumed (copied from the index, unchanged):**
  - **C2 (step 02):** `traceCap = 2`; `recordRankScore(ranks, game, kanji, score, { traced })` returns the tier cleared or null, and does nothing when `traced && cleared >= traceCap`.
  - **C3 (step 02):** `Wallet { earned; spent; today: { day; cards: KanjiSkill[]; bonus } }`; `Inventory { seeds; tools; decorations }`; `grants: Partial<Record<GrantId, number>>`. `isBehind` returns true when `stored` has a grant ID `next` lacks, or a higher `wallet.earned`, `wallet.spent` or `srs.done`.
  - **C7 (step 07):** `wallCells(p, game, playable)` returns 80 cells in ledger order, states `"locked" | "untried" | "tried" | PracticeRank`.
  - **C9 (step 10):** `guideFor`, `guidedKanji`, `hasGuide`; `guideProblems()` and `unapprovedGuides()` in `content-check.ts`.
  - **C10 (step 11):** KanjiVG `r20260714`, tag commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`; `vendor/kanjivg/` with the 77 SVGs, `COPYING`, `README.md`, `SOURCE.md` (SHA-256 per file); `scripts/kanjivg-import.mjs` with `--fetch`, default and `--check`; `npm run kanjivg:import`; `src/strokes/kanjivg-k10.json`.
  - **C11 (step 12):** `mountNeighborhood` returns `openCredits()`; 手帳 おもいで has the row 「このゲームについて」; the wall footer opens the same panel.
  - **C13 (steps 15–23):** `grant`, `owns`, `seedCount`, `addSeeds`, `takeSeed`, `earn`, `balance`, `backPay`, `shopOffers`, `buy`, `place`, `unplace`; `rates` (visit 1, dailyBonus 5, rank D3 C5 B8 A12 S20, harvest 3).
  - **C14 (step 16):** `Garden { opening, openingSeed, openingCell, plantedOn, plots, sown, harvested }`; `Plot`; `growPlots`, `harvest`, `waterAll`, `move`; Progress v5 with `placements` and `notes.backPay`; `upgradeToV5` drops `brush.practice` and `SkillRecord.review`; `isBehind` also checks `garden.sown` and `garden.harvested`.
- **Fixtures.** Vitest fixtures in `src/test-support/fixtures/saves.ts` (v1 each loadable stage, v2, v3 each garden stage with brush ranks and sheets, an active trial run, a passed badge, an errand; v4). For the browser, seed saves by writing JSON to localStorage and reloading, as step 09's script does. Use the playtest clock (「テスト：つぎの ひへ」 under `?playtest`) for day changes; use normal mode for the opening play-through.
- **Ink.** Draw each kanji's `guideFor(k)!.strokes` scaled to the sheet's client rect (scores well above D). For traced attempts select なぞり mode first.
- **Tools.** Playwright at `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (`chromium`, `webkit`, `devices`); the touch `gesture()` helper pattern from `$(git rev-parse --git-common-dir)/orchestrator/mobile-browser-qa.mjs` (CDP touch on Chromium, synthetic touch pointer events on WebKit); runlog at `/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.
- **No open blockers.** Planner defaults PD1–PD18 apply.

## 4. Scope and implementation guidance

**Files touched:**

- Untracked: `$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs` (extend, do not replace the step 09 cases).
- Tracked: `README.md`, `docs/implementation-plans/minigame-progression/log.md`, this file's execution record, this step's row in `index.md`; new Vitest tests only where a gap below is not already covered; source files only for blocking-defect fixes.

**Unit-test audit (Vitest).** Before the browser run, confirm these exist (from steps 16–23) and add any missing one:

- Migration: v1 (each loadable stage), v2, v3 (each garden stage, brush ranks and sheets, an active trial run, a passed badge, an errand) and v4 fixtures → v5 keep every listed field; round-trip v5; sanitize drops unknown grant and catalog IDs.
- `isBehind`: each new rule; a stale-tab purchase, sow, harvest and study commit each adopt the stored save.
- AC8 growth sequence; 30-day absence; harvest +1 seed.
- AC9 visit cap (20 visits one day), daily bonus once, purchase at exactly 60, back pay once with the note.
- Trial isolation: trial fields after `startRun`/`answerItem`/`finishRun` byte-identical with and without `srs`, `ranks`, `wallet`, `grants`, `inventory`, `placements` and v5 garden state.
- なぞり cap: a traced score ≥ 73 with `cleared = 2` clears nothing and leaves `best` unchanged; an untraced one clears B.

**QA script additions** (same structure as step 09: `node <script> [baseUrl]`, default `http://127.0.0.1:4173/`; `devices["Pixel 7"]` and `devices["iPhone 13"]` overridden to 390×844 then 320×568; `reducedMotion` `"reduce"` and `"no-preference"`; furigana on and off where named; `timezoneId: "Asia/Tokyo"`; fail on `pageerror` or console errors; assert `scrollWidth <= innerWidth` on every screen; screenshots to `$(git rev-parse --git-common-dir)/orchestrator/reports/minigame/<engine>-<w>x<h>-<motion>-<case>.png`; `PASS <case>` lines; non-zero exit on first failure).

Keep the matrix affordable: run the full play-throughs (cases 1, 4, 6) once per engine at 320×568 with motion on; run layout, a11y and overflow sweeps (cases 2, 3, 5, 7) at all 8 combinations; run motion-specific assertions (dig, water shimmer, growth bounce, rank shimmer, coin pop) at both motion settings and assert they are instant under `reduce`.

1. **AC7 opening.** Fresh normal save. Greet Mugi, choose はな. Assert the pocket line and that もちもの lists こまつな ×1. Pick a cell, 「穴を 掘る」, 「種を まく」 (picker skipped), 「水を やる」 first → float line, plot stays `seeded`, `attempts.plant.retried` true. 「土を かぶせる」 by the button in one run and by the soil swipe in another → 「水を やる」 → 「はなの たねを うえたよ。むぎが にっこり。」, street opens, teacher invite shows. Reload after each step: the board re-renders the saved stage. Next day (playtest clock): sprout note, water → puddle retry, deliver → Mugi's line; the opening plot keeps its sprout (growth ≥ 1). Re-run the first-route AC8 quest fixtures (step 08 of the first-route plan) migrated to v5: same open entries and order.
2. **Garden board states.** Seed a v5 save with one plot per state (hole, seeded, covered, growing unwatered, growing watered today, ripe, a decoration cell). Select each: the action row shows exactly the design §4.4 table's actions; accessible names follow 「{n}番：{状態}」; `aria-pressed` on the selected cell. Seed picker with no seeds shows the empty line including 「むぎの 納屋でも 買えるよ。」. もちもの `<dialog>` opens by keyboard, lists たね with counts, どうぐ (じょうろ always), かざり with 「飾っている」, closes with Escape.
3. **AC8 growth (playtest clock).** Water on day P; advance: め on P+1; do not water; advance: still め; water; advance: はっぱ. 「{n}つ 育ったよ！」 shows once per day. Seed a ripe plot: harvest → empty cell, +1 seed, +3 どんぐり, and on the first harvest ever the trowel grant line.
4. **AC9 どんぐり, shop and back pay.**
   - Seed a v3 save with 雨 at B and load: wallet earned includes D 3 + C 5 + B 8; the garden shows Mugi's letter note once; reload → no second note, no second payment.
   - Commit several 習字 visits: 「+1」 once per card per day; empty the queue → daily bonus 5 once.
   - Seed balance exactly 60: buy かかし → balance 0, かかし in もちもの, 「まいど！ 畑に 飾ってみてね。」; button now 「持っている」. Unaffordable sprinkler shows 「あと {n}」 and is disabled.
   - Double-tap 「買う」 on the confirm card: one purchase.
   - Two pages in one context with balance 60, both buy かかし: final save has one かかし and `spent` 60.
   - `shop` quest is `new` when affordable and `done` after the first purchase.
5. **AC10 tools and decorations.** Seed sprinkler ownership with an unfinished opening plus covered and growing plots: one tap waters all except seeded plots and the opening plot; feedback 「{n}つの 畑に 水を あげたよ。」. Trowel: 「植え替える」 → 「どこに 移す？」, dashed empty cells, 「やめる」 cancels; moving keeps stage and dates; the opening plot cannot move before `opening = "delivered"`. Place a かかし in cell 3: no 「穴を 掘る」 there until 「動かす」 or 「しまう」. Place one at 玄関の 横: it is drawn in the garden scene art.
6. **Slice 1 regression and the なぞり cap.** Re-run step 09's 習字 and wall cases. Then, on a kanji at C: three traced checks scoring ≥ 73 leave the rank at C and show the cap hint; one おてほん check clears B (silver frame on the wall, 「雨、ランク B」). A `write` card's DOM (text and attributes) never contains its target kanji.
7. **AC6 stroke data and credits.** The wall shows 80 cells; the playable ones are exactly `servedKanji` (12 unless the user has widened it). Open 一 and two other served derived kanji from the wall and write each in model order: each clears D. 森 and 川 are covered by the step 11 AC6 unit test unless they are served by then, in which case write them in the browser too. Check one `write` card for a derived kanji appears the day after its `order` card was graded good. Credits panel from 手帳 おもいで and from the wall footer: shows the KanjiVG notice copied from the JSON `attribution`, © Ulrich Apel, CC BY-SA 3.0, both links `target="_blank"` with `rel` containing `noopener`.
8. **Save keys and recovery.** Normal and playtest saves stay independent; furigana and sound keys unchanged by play; an unreadable save is copied to `:unreadable` and the message 「きろくを よめなかったよ。まえの きろくは のこして あるよ。」 shows.

**Fixes.** If a check fails because of a product defect, fix it in the smallest scope, add or extend a Vitest test when the defect is in pure logic, and record each fix as a deviation. A defect that needs a design decision is a blocker: stop and report it with options and a recommendation.

**README** (keep its tone and structure):

- **Phone playtest section:** 習字 is a daily おけいこ with つぎへ and the 字の かべ; tracing (なぞり) earns up to C, and B–S need writing without tracing; the garden board (dig, sow, cover, water; plants grow on visit days after watering and never wither; harvest gives a seed); どんぐり from practice and harvests; むぎの なや sells seeds, the sprinkler and decorations; the trowel comes from the first harvest; credits in 手帳 → このゲームについて.
- **Development section:** `npm run kanjivg:import` (regenerates the derived guides from `vendor/kanjivg/`), `node scripts/kanjivg-import.mjs --check` (committed JSON matches), `--fetch` (re-downloads the pinned release; network), and that `content:release-check` also fails while any derived guide or prompt is `provisional`.
- Confirm the "Third-party data: KanjiVG" section from step 12 is present and correct; do not duplicate it.

**Exclusions.** No new features or copy. Do not touch the design or architecture docs. Do not edit the old QA scripts. Do not push.

## 5. Verification

Run each via runlog (`/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "24 engineer" -- <cmd>`):

| Command | Expected |
| --- | --- |
| `npm test` | exit 0 |
| `npm run check` | exit 0 |
| `npm run build` | exit 0 |
| `npm run sprites:check` | exit 0 |
| `npm run content:check` | exit 0; 80 guides; calibration gate passes |
| `node scripts/kanjivg-import.mjs --check` | exit 0 (committed JSON equals regenerated output) |
| `npm run content:release-check` | **non-zero**, listing provisional items, prompts and derived guides; record the counts and run ID as expected output |
| `npm run preview` (start unwrapped in the background, stop afterwards), then `node "$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs"` | all `PASS` lines, exit 0, both engines × 2 viewports × 2 motion settings as scoped above |

Also run `node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"` and record the result; failures that come only from intended v4/v5 or 習字 changes are recorded, not fixed.

**Pending for the user** (record in log.md and the execution record as *pending*, never *done*):

- **Phone playtest** (design §7), two to four visit days on a real phone (Android Chrome and iPhone Safari): cards per session and whether players press つぎへ or leave; how often `write` cards end `again`; whether 5 new kanji a day feels light or heavy; how long the first purchase takes; whether players return to the garden on day 2 without a prompt; what they choose to show someone (wall, garden, sheet).
- **Handwriting calibration of the 77 derived guides:** at least 3 writers × 10 kanji spanning 1–12 strokes, finger-written; target ≥ 85% of legible attempts clearing D within 3 tries; record per-kanji failures.
- **Stroke-order review:** check each derived guide's order against standard school order (e.g. 右 starts with ノ, 左 with 一, 上 with the vertical). Record approvals in `approvedGuides` and widen `servedKanji` (both in `src/strokes/served.ts`; see the widening checklist in the index). Served derived guides (一 右 円 王 音 下 火 花 貝) first.
- **Copy review:** every new Japanese line (design §A, plan C15) and the 77 `p10-write-*` prompts, before wider release.

## 6. Completion criteria

- [ ] `minigame-browser-qa.mjs` extended under the git common dir's `orchestrator/` and passing on Chromium and WebKit at 390×844 and 320×568, reduced motion on and off, furigana on and off where named; screenshots in `orchestrator/reports/minigame/`.
- [ ] Unit-test audit done; any added tests pass.
- [ ] All commands above ran via runlog with the expected exits (release-check non-zero), run IDs recorded.
- [ ] v1–v4 fixtures load into v5 with no listed field lost (Vitest), and seeded browser saves load.
- [ ] README playtest and development sections updated.
- [ ] log.md has a dated entry with run IDs, the matrix summary, the provisional counts and the four pending-for-user items.
- [ ] Any product fixes committed with their tests and listed as deviations.
- [ ] Index row 24 set to `done` with the commit hash; commit `Step 24: Final verification, slices 2–4` (README, log.md, this file, index row, any fixes).

## 7. Execution record
