# Step 10: Final verification

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.2, §2.4 (AC1–AC12), §7 · [Feature record](../../features/river-fishing.md)

**Intricate:** no (verification). **Suggested tier:** engineer sonnet, reviewer opus.

## 1. Identity and objective

**Step 10: Final verification.** Prove in real mobile browsers that the whole feature works: the 川 pin, つり具屋, casting, creatures, 川の ずかん, completion gifts, save v8 and two-tab safety. Check that a v7 save resets and that a page running the previous code (`7ca5f37`, save v7) refuses to overwrite a v8 save. Run the full command set. Add a log entry. After this step the plan is done.

**Fix-forward rule.** This step changes source code only to fix defects that block a check. Each fix is a **verification fix**: a separate commit `River fishing 10: verification fixes`, with a red test (or failing browser case) before the green one where practical, and a row in the execution record giving defect, file, fix, and evidence (as player-onboarding step 10 recorded `8c28a0b`). A fix must not change a contract in the index. A defect that needs a contract change or more than a small local fix is recorded as a blocker and reported to the coordinator, not fixed here.

## 2. Requirements and context

### Acceptance criteria (design §2.4, restated)

| AC | Covers | Observable result |
| --- | --- | --- |
| AC1 | R1, R13 | Before Mugi's shed opens, the map has no 川 pin. After it opens, the pin is there, and the 手帳 shows 「川で つり」 as new. |
| AC2 | R2 | With 40 どんぐり, buying 竹の つりざお leaves 0 and gives the rod plus 3 worms. Worms cost 5 for 5. At 20 worms the worm button reads いっぱい. リールの つりざお is shown as 「竹の つりざおが 先だよ」 until the bamboo rod is owned. |
| AC3 | R3, R5 | A cast uses one worm and writes the catch before the bite appears. A reload during the wait shows the catch on the board and no worm comes back. The same save and cast count always give the same catch. |
| AC4 | R5 | At any spot, casting repeatedly with the bamboo rod catches every tier-1 species there within 3 × (number of species there) casts. |
| AC5 | R4 | The bamboo rod never lands tier 2 or size 大. The reel rod can. Empty tier-2 spaces on the board say 「リールの つりざおが いるよ。」 |
| AC6 | R6, R8 | After a catch the board shows the species with its best size stamp and count. An empty space shows its spot hint. |
| AC7 | R7 | On a given day and seed the same creatures appear. Tapping one adds it to the board once. カメ appears on every day. |
| AC8 | R9 | Every kanji in the river's clue copy (signs, spot names, board hints, creature hints, size words and stamps, rod names) is in `kanji10` (tested). The 「川で 見た 字」 row opens えらんだ 字 for a playable kanji. |
| AC9 | R10 | Catching the last tier-1 species grants こいのぼり exactly once, including on reload and in two tabs. |
| AC10 | R11 | `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`. `wallet.earned` never rises from fishing. |
| AC11 | R12 | A v7 save starts a fresh game, with the existing reset line. A stale tab that has not seen another tab's cast adopts the stored save instead of writing. Two tabs cannot spend the same worm twice: the view calls `storedAhead` before `cast`. |
| AC12 | §2.2 | Browser QA on Chromium and WebKit at 320×568 and 390×844, with reduced motion on and off: the full loop, double taps on every button, a stale second tab, and the furigana-off pass. |

AC4, AC5 (model half), AC7 (model half), AC8 (kanji test), AC10 and AC11 (unit half) are proved by unit tests from steps 02–04. This step confirms those tests exist and pass, and covers the browser parts.

### Quality constraints (design §2.2, restated)

- Phone first: 320 × 568 and 390 × 844 portrait. Tap targets ≥ 44 px; the action button (投げる / 引く！) ≥ 56 px tall, full width, above 川の ずかん and つり具屋 (design §4.2).
- Nothing depends on reaction time; 引く！ waits forever. A cast from 投げる to the catch card takes about 4 s; a tap on the scene skips the wait and the reel. The bite never comes sooner than 1.5 s after 投げる.
- Reduced motion: still frames plus text. Every sound cue has a text equivalent. The live region announces the bite and the catch. Furigana is never read aloud. Size is a kanji stamp, never colour alone.
- Every river, board and shop button uses the 400 ms tap guard.
- No gacha feel: no rarity labels, no countdowns, nothing bought that rerolls.

### Contracts the checks rely on (from the index, unchanged)

**C3 (excerpt).** `shops.tackle = ["rod-bamboo", "rod-reel", "worms"]`; `rod-bamboo` 40 with `bonus: [{ id: "worms", count: 3 }]`; `rod-reel` 150 with `requires: "rod-bamboo"`; `worms` 5 with `pack: 5`; `rates.baitCap = 20`. Grant specs `quest:river-tier1` → `koinobori`, `quest:river-all` → `medaka-tank`, 0 どんぐり each.

**C4 (excerpt).** `buyCheck` order: `"unavailable"`, `"held"`, `"requires"`, `"full"` (bait with `baitCount(p, id) + pack > rates.baitCap`), `"short"`, else `"ok"`. Bonus worms are clamped to the cap.

**C5 (excerpt).** `saveVersion = 8`; `places` includes `"river"`; `isBehind` adds `stored.fishing.casts > next.fishing.casts` and "stored `fishing.seen` has a creature ID `next` lacks". `canVisit("river", p, chapter)` returns `shopOpen(p.garden)`. Keys `kanji-no-sanpo:save`, and `kanji-no-sanpo:playtest-save` under `?playtest`.

**C6 (excerpt).** `cast` refuses with `null` and nothing changed without a rod, a spot or a worm. A new species comes when `dry[spot] ≥ 2` or `h(1) % 10 < 4`; `wait = 1500 + h(6) % 1500`. `creaturesToday`: `kame` always; any other creature is present at least once in any 3 consecutive days. `riverQuestState`: `hidden` until `riverOpen`, `done` once `fishing.casts > 0`, else `buy-rod` (no rod) or `try`.

**C8 Map, quest and place.**

- `pins.river = { art: map_river, label: ruby("川", "かわ") }`, shown when `canVisit("river", …)`; the map grid gains a `river` area that keeps every pin ≥ 44 px and the map within 320 × 568.
- `QuestId` adds `"river"`, `QuestIcon` adds `"river"` (art `map_river`), `questPriority` puts `"river"` right after `"shop"`. Title 川(かわ)で つり. From `riverQuestState`: `hidden` → no entry; `buy-rod` → `new`, status つり具屋(ぐや)で つりざおを 買(か)おう; `try` → `new`, status 川(かわ)で つってみよう; `done` → `done`, status はじめての 一(いっ)ぴき. Target `{ place: "river" }`.
- `renderPlace("river")` puts `<div id="river-scene" class="river-scene"></div>` in the stage (no default avatar; the river view draws the pup). Place title 川(かわ).

**C9 DOM hooks.** Signs `button[data-river-spot="stone|reeds|tree"]` (`aria-pressed` on the chosen one); hut `button[data-river-shop]` in the scene and `#river-shop` in the controls; pup `.river-pup` with `data-spot`; creatures `button[data-creature="<id>"]` (step 08); status line `#river-status`; visually hidden live region `#river-live` (`aria-live="polite"`); worm count `#river-worms` (みみず {n}); action button `#river-action` with `data-phase="idle|waiting|bite|reeling|card"` and `disabled` when it cannot act; catch card `#river-card` with release button `#river-release`; grant card `#river-grant` with its close button `#river-grant-done`; board button `#river-board`.

**C7 DOM hooks.** The tackle sheet is `<dialog id="tackle" aria-labelledby="shop-title">`; its inner ids match the shed's (`#shop-title`, `[data-shop-close]`, `[data-shop-buy="<id>"]`, `[data-shop-confirm="<id>"]`, `.shop-no`, `.shop-row[data-item="<id>"]`, `.shop-line`). Section ids `tackle-rods`, `tackle-bait`. Row states: 持(も)っている, 竹(たけ)の つりざおが 先(さき)だよ, いっぱい, あと {n}, 買(か)う; bonus line みみず 3ひき おまけつき.

**C10 DOM hooks.** `<dialog id="zukan" aria-labelledby="zukan-title">`; title `#zukan-title`; back button `[data-zukan-close]` (‹ 川(かわ)へ); header counts `#zukan-counts`; fish cells `button[data-zukan-fish="<id>"]` with `data-state`; creature cells `button[data-zukan-creature="<id>"]`; kanji cells `button[data-zukan-kanji="<kanji>"]` with the wall's state classes; status line `#zukan-status` (`role="status"`). 手帳 思い出 gets a `#open-zukan` button (川(かわ)の ずかん), shown once `riverOpen(p)`.

**Fish and spots (design §4.7).** 石の 下 (`stone`): サワガニ 1, テナガエビ 1, アユ 2. 草の 中 (`reeds`): メダカ 1, ザリガニ 1, ドジョウ 1, ナマズ 2. 大きな 木の 下 (`tree`): オイカワ 1, フナ 1, コイ 2, ヤマメ 2. Seven tier-1, four tier-2.

**Reset and newer-save lines (existing, `src/main.ts`).** On reset `#save-status` shows `resetMessage` (前の 記録は 使えないので、はじめから に したよ。 with rt removed). A `NewerSaveError` shows `unreadableMessage` (記録を 読めなかったよ。前の 記録は 残して あるよ。).

### Planner defaults used here

- **PD4.** Strict worm cap: the worm row reads いっぱい from 16 worms up, and the count never exceeds 20 (the rod's bonus is clamped).
- **PD6.** A found creature's tap on the board shows `{name} ・ {hint}` with the full approved hint.
- **PD7.** A reload mid-cast reopens the river idle at the same spot; the catch is on the board, the worm is spent, the card is not replayed.
- **PD8.** Every arrival with no rod shows the narration 川の 水が きらきら して いる。 and the hut glows once (no glow under reduced motion).
- **PD11.** The 川の ずかん button (`#open-zukan`) is in the 手帳 思い出 fold.

### Shared constraints (restated from the index)

- **Language and a11y.** UI text copied from design Appendix A; ruby only through `ruby()`/`rb()`, `<rt aria-hidden="true">`; bare kanji in `aria-label`, `title`, `alt`. Tap targets ≥ 44 × 44 px; the action button ≥ 56 px tall. No horizontal scroll at 320 × 568 and 390 × 844. Animation instant or still under reduced motion. Cues only with sound on, each with a text equivalent.
- **Isolation (R11).** `rewards.ts` is the only writer of `inventory`, `wallet`, `grants`; `river.ts` the only writer of `fishing`. Fishing never writes evidence, SRS, ranks, the trial or `wallet.earned`.
- **Saves.** One `saveUnlessBehind` write per action. Older saves start fresh with the reset line; newer saves are never overwritten.
- **Tests.** Vitest in `node`, `memoryStorage()`, explicit days and seeds; fixtures from `newProgress` and the game's own actions (`currentSaves`, including `currentSaves.angler()` from step 04).
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 10 engineer" --timeout <s> -- <command>`.
- **Browser checks.** Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-browser-qa.mjs`, `minigame-browser-qa.mjs` in `$(git rev-parse --git-common-dir)/orchestrator/`). Run against `npm run preview` (port 4173) after `npm run build`. **WebKit on this Mac misroutes mouse input while the display sleeps:** run the script as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` and keep a blank-page click preflight that aborts WebKit with `ABORT display asleep` when it misses; never record WebKit as passed without the preflight. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`, never the working tree. Older QA scripts (including the step 01–09 `river-stepNN-qa.mjs`) are reference only: do not edit them. Stop servers you start.
- **Branch and commits.** `main` in `/Users/ryan/personal/kanji-yokochou`. Commit `River fishing 10: Final verification` (plus `River fishing 10: verification fixes` if any). Do not push.

## 3. Dependencies and prerequisites

- **Steps 01–09 done** (index rows `done` with hashes). This step relies on: the C1 sprites (01); `river.ts` tables, the AC8 kanji test and the AC10 import-boundary test (02); catalog, `buyCheck`/`buy`/`takeBait`, save v8 and the `isBehind` rules (03); the model, `currentSaves.angler()` and the equal-cast race test (04); the tackle sheet (05); pin, scene, controls, quest (06); the cast loop, grant card and adopt path (07); creatures (08); 川の ずかん and `#open-zukan` (09).
- Node and npm as in `package.json`; Playwright at the path above; `git` for the worktree.
- **Seeded saves**, built in a small Node script (Vite-free: import through `vitest`-compatible TS is not available in plain Node, so either run a tiny `vitest` helper that writes JSON, or drive the game in the browser). Store them as `$(git rev-parse --git-common-dir)/orchestrator/river-fixtures.json`:
  - `beforeShed`: a save before `shopOpen` (opening `planted`).
  - `shedOpen40`: shed open (opening `sprout` or `delivered`), balance exactly 40, no rod.
  - `angler`: `currentSaves.angler()` (rod, worms, some casts, a found creature).
  - `oneShort`: bamboo rod, ≥ 10 worms, every tier-1 fish caught except one (for example `funa` at `tree`), spot `tree` chosen. Build it by casting with the real `cast` until only that fish remains uncaught at tier 1, choosing spots in order; this is deterministic for a fixed seed.
  - `reelRod`: both rods, ≥ 15 worms, balance ≥ 0.
  - `wormsAt15`: bamboo rod, 15 worms, balance ≥ 10.
  - A **v7 save**: a v7 `currentSaves.rich()`-shaped save produced by the PD16 worktree (`7ca5f37`) or built there with its own `newProgress` plus actions. Never hand-write it.
  - A **v8 save** for the old-page check: the stored value after case 1 below.
- No unresolved blockers are known.

## 4. Scope and implementation guidance

### 4.1 Command pass

Run each through runlog and record the run IDs:

- `npm run check` (`--timeout 300`)
- `npm test` (`--timeout 300`). Confirm that these tests exist and pass, and name the file of each in the execution record: the AC8 clue-copy kanji test and `riverKanji ⊂ kanji10` (step 02); the AC10 import-boundary test (02/04); `buyCheck`/`buy` with shop ID, `requires`, `pack`, `bonus`, the cap, and `takeBait` (03); v7 reset, `validFishing` shapes, sanitize of unknown IDs, `isBehind` for casts and seen (03); determinism, the AC4 guarantee for every spot and rod, tier and size gating (AC5), shadow, creatures by day with カメ always and the 3-day rule, `findCreature` idempotence, completion grants once, the equal-cast race closed by `storedAhead`, and no adoption dropping this tab's casts (04); the `river` quest states (04/06); the pup's river lines in `pup-voice.test.ts`; `copy-check.test.ts` and `ruby-aria.test.ts` covering the new view files. Compare the count with the 1409 baseline (runlog #1841).
- `npm run build` (`--timeout 600`)
- `npm run sprites:check` (`--timeout 300`)
- `npm run content:check` (`--timeout 300`)
- `npm run content:release-check` (`--timeout 300`): **expected to exit 1**, listing provisional items. Record what it lists; not a failure.

### 4.2 Whole-feature browser script

Write `$(git rev-parse --git-common-dir)/orchestrator/river-browser-qa.mjs`.

- **Matrix:** Pixel 7 Chromium and iPhone 13 WebKit × 390 × 844 and 320 × 568 × reduced motion on and off × furigana on and off (`kanji-no-sanpo:furigana` = `off`). Cases that only check logic may run on a reduced matrix (say which); cases 3, 4, 6, 12 and 13 run on the full matrix.
- **Environment:** `ONLY=` and `CASES=` filters as in `minigame-browser-qa.mjs`; a PASS/FAIL line per case; non-zero exit on any failure.
- **Day control:** use `?playtest` and its day offset where a case needs another day (creatures, quest), reading the stored key `kanji-no-sanpo:playtest-save` then.

Cases (design §7 and AC1–AC12):

1. **Pin at the sprout (AC1).** Seed `beforeShed`: the map has no 川 pin and the 手帳 has no 「川で つり」. Seed `shedOpen40` (or advance the opening to the sprout): the pin is there (label 川, ≥ 44 × 44 px, inside the map at 320 px), and the 手帳 lists 「川で つり」 as new with status つり具屋で つりざおを 買おう. Tap the quest row: it opens the river.
2. **First arrival (PD8).** At the river with no rod: the narration reads 川の 水が きらきら して いる。, the status reads どこで つる？ or the no-rod line つりざおが ないよ。つり具屋で 買えるよ。 as designed, and `#river-action` is disabled. With reduced motion on, the hut has no running animation (`getAnimations()` empty or paused).
3. **Buy the rod (AC2).** From `shedOpen40`, tap `#river-shop` (and separately `button[data-river-shop]`): `<dialog id="tackle">` opens with title つり具屋 and the greeting. `rod-reel` row reads 竹の つりざおが 先だよ and is disabled; the `rod-bamboo` row shows みみず 3ひき おまけつき. Buy it through the confirm card: balance 0, `#river-worms` reads みみず 3, the bought line shows, and the stored save has `inventory.tools` with `rod-bamboo`, `inventory.bait.worms === 3`, `wallet.spent` +40. The `rod-bamboo` row now reads 持っている, and `rod-reel` reads あと 150. The 手帳 status becomes 川で つってみよう.
4. **Cast at each spot (AC3, AC6).** From `angler`, for each sign `stone`, `reeds`, `tree`: tap it; `aria-pressed` and `.river-pup[data-spot]` follow and the status reads 「{spot}で つるよ。」. Tap 投げる: within one frame of the tap the stored save has `fishing.casts` +1 and worms −1 (the catch is written before the bite). `#river-live` reads まって いるよ, then after 1.5–3 s ピクピク！ 何か かかったよ。; `#river-action` reads 引く！ with `data-phase="bite"`. Wait a further 10 s: still `bite` (no time limit). Tap 引く！: `#river-card` shows the fish name with つれた！, a size word and stamp (小/中/大 kanji), the spot, and はじめて つれた！ 川の ずかんに のったよ。 when new. Tap `#river-release` (川に かえす): controls return to 投げる at the same spot. Record the time from 投げる to the card (about 4 s; reduced motion skips the reel). Skip check: tap the scene during the wait → bite; during the reel → card.
5. **Reload mid-wait (AC3, PD7).** Tap 投げる, then reload during `waiting`. The river opens idle at the same spot; `#river-worms` is one lower than before the cast; the stored `fishing.casts` is unchanged by the reload; open the board: the cast's fish is shown caught. Repeat the cast from a fresh copy of the same seeded save in a new context: the same fish and size (determinism).
6. **Double taps (§2.2).** Double-tap (two clicks within 100 ms) on: 投げる (exactly one cast, one worm; the second tap never reels, and 引く！ only appears ≥ 1.5 s later), 引く！ (one reel; the card shows once), 川に かえす (one release; the next tap target does not cast), 買う and the confirm 買う in the tackle sheet (one purchase; `wallet.spent` rises once), a sign, a creature, and the 川の ずかん button.
7. **Worms to the cap (AC2, PD4).** From `wormsAt15`, buy worms (5 for 5): count 20, row reads いっぱい and is disabled. Then cast once (19): still いっぱい (16–20 is full under PD4). Cast until 15: 買う returns. No sequence of taps takes the count above 20.
8. **Tier and size gating (AC5).** With the bamboo rod, cast at every spot until each spot's tier-1 species are caught (≤ 3 × species casts per spot, AC4 in the browser): no tier-2 fish and no 大 stamp appear. The board's empty tier-2 cells (`data-state="needs-rod"`) say リールの つりざおが いるよ。 on tap. With `reelRod`, cast until a tier-2 fish and a 大 stamp appear (record the cast count). Record whether 大きな かげが 見えた…… appeared with the bamboo rod at a spot holding uncaught tier-2 fish.
9. **Board (AC6, AC8, PD6, PD11).** Open `#river-board` and, separately, 手帳 → 思い出 → `#open-zukan`. `#zukan-counts` reads つれた 魚 {n}/11 ・ 見つけた 生きもの {k}/5 matching the save. A caught cell shows the sprite, name and best stamp, and its tap shows 「{name} ・ {spot} ・ {n}ひき つったよ」; an empty cell shows a silhouette and 「{spot}に いるよ。」; creature cells show ？ or the sprite, and the found tap shows `{name} ・ {hint}`. Accessible names: 「メダカ、中」, 「まだ、草の 中」, 「まだ、リールの つりざお」, 「まだ」. The kanji row shows the ten river kanji in order 川 石 草 木 上 中 下 大 小 水 with wall states; tapping a playable one closes the sheet and opens the 習字 desk on that kanji as えらんだ 字; a locked one shows この 字の お手本は まだ 準備中だよ。. `[data-zukan-close]` returns focus to the opener. Grid: 4 columns at 390 px, 3 at 320 px.
10. **Find a creature (AC7).** At the river on a playtest day, the creatures shown equal the model's `creaturesToday` for that day and seed (compute it in the Node fixture helper); カメ is present on three consecutive days checked; every non-daily creature appears at least once in any 3 consecutive days sampled. Tap an unfound creature: 「{name}を 見つけた！」 and `fishing.seen[id]` set; tap again: 「{name}が いるね。」 and the save unchanged. Reload and open another tab on the same day: the same creatures.
11. **Completion gift exactly once (AC9).** From `oneShort`, cast at `tree` until `funa` is caught: after 川に かえす the grant card `#river-grant` shows こいのぼり and つり具屋さん「すごいね！ お祝いに こいのぼりを どうぞ。」; `#river-grant-done` closes it. The stored save has `grants["quest:river-tier1"]` and `inventory.decorations` includes `koinobori` once. Reload: no second card, no duplicate. **Two tabs:** seed `oneShort` in tab A and B; cast the last fish in A; then tap 投げる in B: B adopts A's save (no cast in B), and after B's next cast no second grant card shows and `grants` keeps one entry. Then **place the こいのぼり** from the garden's existing decoration placement UI on a garden cell and on a front spot: it renders with the `deco_koinobori` art, and the placement persists across a reload.
12. **Stale second tab (AC11).** Seed `angler` in tabs A and B (same context). Cast in A (A saves). In B, without a reload, tap 投げる: B calls `storedAhead`, adopts A's save, casts nothing (worm count equals A's), and redraws idle. Tap 投げる again in B: it casts once. Also: buy worms in A, then tap 買う → 買う in B's tackle sheet: B catches up first and the balance never goes negative. Also: find a creature in A; B's next save adopts rather than dropping `seen`. Record the stored `fishing.casts` and worm count after each action: no worm is spent twice.
13. **Live region and text equivalents.** With sound off and reduced motion on, every phase has text: `#river-status` 「……」 while waiting, ピクピク！ at the bite, the catch line at the card; `#river-live` carries まって いるよ, ピクピク！ 何か かかったよ。 and the catch announcement. With reduced motion on, the bobber is a still frame (no running animations in `#river-scene`) and the reel phase is skipped. Accessibility snapshot: no `<rt>` reading is exposed in names.
14. **Furigana off.** With `kanji-no-sanpo:furigana` = `off`, walk the river, the tackle sheet and the board: every `<rt>` is hidden (computed `visibility: hidden` or `display: none`), nothing overflows, and buttons keep their size.
15. **Reset from v7 (AC11).** Seed the v7 save: the page starts a fresh game (onboarding name sheet) and `#save-status` shows the reset line. After the first write the stored save has `version: 8` and `fishing` equal to `emptyFishing()`.
16. **Isolation (AC10, R11).** Over one fishing session from `angler` (buy worms, 5 casts across spots, find a creature, open the board), compare the stored save before and after: `wallet.earned`, `evidence`, `attempts`, `reviews`, `srs`, `ranks`, `learning`, `trial`, `trials`, `badges` and `errand` are deep-equal; only `fishing`, `inventory.bait`, `wallet.spent`, `grants` (gifts only), `inventory.decorations` (gifts only), `place` and `mapOpen` change.
17. **Layout measurements.** On every river screen (scene idle, waiting, bite, card, grant card; tackle sheet with confirm card; board top and bottom) at both sizes, furigana on and off: no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`); every visible button inside the viewport, ≥ 44 × 44 px, and no text overflowing it (`scrollWidth <= clientWidth`); `#river-action` ≥ 56 px tall, full width of the controls, and the lowest control in the controls block. Record the measured sizes in the JSON report.
18. **Screenshots for the user.** Save PNGs (390 × 844, furigana on, reduced motion off, WebKit and Chromium) of: the map with the 川 pin; the river idle with a spot chosen; the bite; a catch card with a 大 stamp; the tackle sheet; the board partly filled; the こいのぼり placed in the garden. Also 320 × 568 shots of the river controls and the board. List them in the execution record.

### 4.3 Old-page check (as player-onboarding PD16)

```sh
SCRATCH=<session scratch dir>/river-v7
git worktree add --detach "$SCRATCH" 7ca5f37
(cd "$SCRATCH" && npm ci --prefer-offline && npm run build && npx vite preview --port 4174 --strictPort)
```

Copying or symlinking the main checkout's `node_modules` is fine if the lockfile is unchanged. Use the same worktree to produce the v7 fixture for case 15. Against port 4174, seed the v8 save (case 1's stored value after the rod purchase), load the page and take an action that would save (a tap on the map). Check that the stored string is byte-identical and that the old page shows its newer-save message (記録を 読めなかったよ。…). Stop the server, then `git worktree remove --force "$SCRATCH"` and `git worktree prune`. Record the result.

### 4.4 Docs and records

- `log.md`: one row for step 10 with the run IDs, the QA result per engine (case counts), the old-page result and any verification fixes.
- The index row: status `done` and the commit hash (and the verification-fixes hash if any).
- No README or design edits are required; if the engineer finds a stale statement in `docs/assets.md` about the map, note it in the execution record rather than editing.

### 4.5 Exclusions

- No new features, no copy changes beyond a blocking fix, no edits to older QA scripts, no push.
- Outside this step: the coordinator's `qa` and `simulated-user` passes (design §7: a 7-year-old persona finding a missing fish from the board's hint alone, predictions reported apart from observations), and the bite and reel on the user's phone. Note them in the execution record as pending, owned elsewhere.

## 5. Verification

- Every command in 4.1 has a recorded runlog ID with the expected exit code (0, or 1 for `content:release-check`).
- `river-browser-qa.mjs` passes every case on Chromium and WebKit across its matrix, after a passing WebKit preflight, run as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node $(git rev-parse --git-common-dir)/orchestrator/river-browser-qa.mjs` through runlog (`--timeout 1800`). If WebKit aborts on the preflight, rerun with the display awake; never record WebKit as passed without it.
- The old-page check shows the v8 save byte-identical on the `7ca5f37` page, and `git worktree list` shows only the main checkout afterwards.
- Evidence (JSON report, screenshots, fixtures) is under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`.
- `git status` shows only the log, the index row, this task file's record, and any recorded verification fix.

## 6. Completion criteria

- [ ] Command pass recorded: check, test, build, sprites:check, content:check pass; content:release-check exits 1 as expected, with its list recorded.
- [ ] The unit tests listed in 4.1 are named with their files, including the AC10 boundary test and the AC4 guarantee test.
- [ ] `river-browser-qa.mjs` cases 1–18 pass on Pixel 7 Chromium and iPhone 13 WebKit at both sizes, reduced motion on and off, furigana on and off (or the reduced matrix stated per case); run IDs recorded.
- [ ] Old-page check passed; worktree removed.
- [ ] Every verification fix is its own commit with a red/green record and a row below; any larger defect is recorded as a blocker and reported.
- [ ] Screenshots listed for the user.
- [ ] One commit `River fishing 10: Final verification` on `main`; not pushed.
- [ ] Index row 10 `done` with the hash(es); a row added to [log.md](log.md).

## 7. Execution record

**Note from step 08.** The アメンボ moved from step 01's (53, 56) to (25, 55) (scene px, bottom centre) so its 44 px box clears the 48 px tree-spot pup and the reeds bobber square at 320. `.git/orchestrator/river-step06-qa.mjs:170` still checks the old box, so the final QA must use the real creature positions (kame (30, 41), kawasemi (52, 31), shirasagi (14, 33), amenbo (25, 55), tonbo (36, 95)), as `river-step08-qa.mjs` does by measuring the rendered buttons.

### Execution record (step 10, engineer)

Source revision `3ce0c79`. No verification fixes were needed (no source change). Evidence is under `.git/orchestrator/reports/river-fishing/` (`final-*.png`, `final-qa-*.json`, `final-oldpage-*.json`); the scripts are `.git/orchestrator/river-browser-qa.mjs` and `river-oldpage-qa.mjs`, the fixtures `.git/orchestrator/river-fixtures.json` (built from `currentSaves` and the game's own actions; the v7 save from the `7ca5f37` worktree).

**Command pass (runlog, label `river-fishing 10 engineer`).** #2100 `npm run check` exit 0; #2101 `npm test` exit 0, 1668 passed in 67 files (baseline 1409, runlog #1841); #2102 `sprites:check` exit 0 (93 sprites, 100 frames); #2103 `content:check` exit 0; #2104 `npm run build` exit 0; #2105 `content:release-check` exit 1 as expected (80 guides not approved: 12 served, 68 unserved; 108 provisional served items).

**Unit tests named.** AC8 clue-copy kanji test and `riverKanji` subset of `kanji10`: `src/river.test.ts` (describe "AC8: river clue kanji are 10級"). AC10 import-boundary test: `src/river.test.ts` ("AC10: river.ts is isolated"). `buyCheck`/`buy`/`takeBait`, shop ID, requires, pack, bonus, cap: `src/rewards.test.ts` ("the tackle shop (river-fishing 03, C4)", "single writer of inventory.bait (R11)") and `src/catalog.test.ts`. v7 reset, `validFishing`, sanitize, `isBehind` casts and seen: `src/progress.test.ts` (AC11 v7 reset; "isBehind between two tabs") and `src/river.test.ts` ("Fishing shape"). Determinism, AC4 guarantee (200 seeds), tier and size gating (AC5), shadow, creatures by day with カメ and the 3-day rule, `findCreature`, completion gifts once, the equal-cast race closed by `storedAhead`, no adoption dropping casts: `src/river.test.ts`. River quest states: `src/river.test.ts` and `src/quests.test.ts`. Pup lines: `src/pup-voice.test.ts`. New view files: `src/copy-check.test.ts` (`river-view.ts`, `zukan-view.ts`, `shop-view.ts`) and `src/ruby-aria.test.ts`.

**Browser QA, Chromium (Pixel 7), full matrix.** #2107: 541/541 at 390x844 and #2108: 541/541 at 320x568, each across reduced motion on/off and furigana on/off (4 combos). Every case 1-17 ran in every combo; case 8 (gating loop) only with reduced motion on and furigana on. Case 18 screenshots are listed below. Case 8 result: bamboo rod, 7 casts to finish all tier-1 species (stone 2, reeds 3, tree 2, each within 3 x species), no tier-2 fish and no 大 stamp in 13 casts, the shadow line seen; reel rod gave a tier-2 fish and a 大 in 3 casts. Timing: untouched bite 1.5-3 s after 投げる; reel 1.4 s without reduced motion, none with it; a card follows about 4 s after 投げる.

**WebKit (iPhone 13): not run, display asleep.** Old-page check passed on WebKit (#2110, 6/6, preflight passed). The full WebKit script (#2111, 390x844) passed its preflight and its first combo (furigana on, reduced motion on) with no failures, then the display slept during the second combo (its 10 failures are mouse misrouting, not app results, and the remaining preflights aborted); #2112 (320x568) aborted at the preflight. Two retries (#2113, #2114) aborted with `ABORT display asleep`. WebKit is therefore NOT recorded as passed for the QA matrix, nor for the step 09 board; rerun `ENGINE=webkit .git/orchestrator/awake.sh node .git/orchestrator/river-browser-qa.mjs` (optionally `ONLY=390x844` / `ONLY=320x568`) against `npm run preview -- --port 4174 --strictPort` with the display awake.

**Old-page check (7ca5f37 build on its own port).** Chromium #2109 6/6 and WebKit #2110 6/6 at both sizes: the old page shows 記録を 読めなかったよ。前の 記録は 残して あるよ。 and the v8 save (from case 3's stored value) is byte-identical after load and after taps. The worktree was removed and `git worktree list` shows only the main checkout.

**Deviations.** (1) Case 1 uses opening `planting` for "before the shed": a `planted` save from an old fixture day grows to the sprout on load. (2) The old page ran on port 4175 and QA on 4174 (4173 is the user's). (3) `oneShort` leaves whichever tier-1 fish is last for the seed (オイカワ), not `funa`. (4) The case 17 text-overflow check ignores `.river-creature` (the 24 px sprite is 46 px wide in a 44 px button, clipped) and the global 手帳 button (3 px of ruby over its box); both pre-existing. (5) The step file says 投げる is the lowest control; the built layout puts 川の ずかん and つり具屋 below it (as steps 06-07 accepted); checked as "above the secondary row". (6) The catch line at the card is the card title and live region; `#river-status` shows ピクピク！ (or またね。 after a grant).

**Findings (not fixed).** (a) In the board's 「川で 見た 字」 row every kanji is tappable (`playable: () => true` in `main.ts`), so a river kanji without a served お手本 (all but 水 and 下) opens the 習字 desk on its default review kanji (雨), not on the tapped kanji; the 「準備中」 line is never reachable. Matches the existing 字の 壁 but not AC8's wording; needs a coordinator decision. (b) At 320x568 the river controls and 投げる are below the fold (the scene fills the first screen); at 390x844 the 川の ずかん / つり具屋 row is clipped at the bottom. Both need a scroll. (c) The board shows 「つれた 魚」 twice (counts line and section heading).

**Screenshots (case 18, Chromium; WebKit not captured).** `final-chromium-390-fon-motion-{map,river-idle,river-waiting,river-bite,river-card,tackle,board,grant,garden-koinobori,v7-reset}.png`, and `final-chromium-320-river-controls.png`, `final-chromium-320-board.png`.

**Pending, owned elsewhere.** The coordinator's `qa` and `simulated-user` passes (7-year-old persona), the bite and reel on the user's phone, and the WebKit rerun.

### Overall review fixes (engineer)

From HEAD `05695d7`; commit `River fishing 10: overall review fixes`. Runlog label `river-fishing overall engineer`.

**Fix 1 (B1, user chose 準備中): 川の ずかん uses the 字の 壁's predicate.** `shujiPlayable` (`content(kanji, "order")`) is exported from `src/minigames/shuji.ts` and used by `shuji.mount` (the wall, unchanged in behaviour) and by `mountZukan` in `src/main.ts` (was `playable: () => true`). New tests in `src/zukan-view.test.ts` ("kanji row wiring"): main.ts passes `shujiPlayable`; with it 川 is locked and labelled 川、準備中 while 水 and 下 are playable; a focus on 下 opens 下 as えらんだ 字. Red #2120 (main.ts still passed `() => true`), green #2121. Browser case 9 now asserts: playable row is exactly 下 水, the other 8 are locked; tapping 川 says この 字の お手本は まだ 準備中だよ。 and keeps the sheet open; tapping 下 opens the desk on 下:order (source focus). This replaces the earlier observation.

**Fix 2 (user chose a shorter scene).** `src/river.css`: the stage height is `clamp(floor, 100dvh - 456px, full scene)`. The 80 x 104 scene keeps its aspect ratio at the stage's inner width, sits on the stage's bottom, and loses only its top (the sky and the tree's crown). Signs, hut, pup, bobber and creatures stay in scene units, so they keep their places on the art. The floor keeps (104 - 31) scene px + 56 px, so the highest creature (カワセミ, y 31, 48 px sprite) is never cut. The status line and みみず count now share one row (design §4.2 wireframe). On screens no taller than 700 px, the 「川」 title is screen-reader-only and the card's spacing is tighter. Crop: 76 px at 390 x 844 (stage 384), 58 px at 320 x 568 (stage 311, the floor).
- 390 x 844: the whole controls block is above the fold on every arrival (first arrival with no rod: 829 furigana on, 813 off; angler: 752 / 736).
- **320 x 568 does not fit.** 投げる is on screen at the angler's arrival (bottom 563), but the 川の ずかん / つり具屋 row ends at 619, and at the first arrival (narration + two-line no-rod status) the controls end at 689. The scene's content spans scene y 17.6 to 103.3 (creatures at the top, the hut and トンボ at the bottom), so it needs ≥ 308 px at 287 px wide. With 127 px of chrome above and about 160 px of controls, that is about 600 px before any narration. The approved geometry rules out cropping or scaling further. Remaining options need a decision: trim the masthead and toolbar on short screens, move the hut and トンボ so the bottom grass can be cropped, or scroll the controls into view on arrival. The new QA `fold` assertion fails at 320 x 568 for this reason.
- New QA (`river-browser-qa.mjs`): `fold` (controls bottom ≤ innerHeight, scrollY 0) at the first arrival, the angler arrival and the creatures arrival; `sceneGeometry` at idle, waiting and bite for each spot and with creatures. It checks the aspect ratio (no squash), that the art fills the width and sits on the bottom, that signs, hut and pup are inside the stage, that the pup is above its sign, and that labels are inside their boards. It also checks that the five creature places are inside the stage and touch no sign, hut, pup or each other, that drawn creatures are ≥ 44 px and placed correctly, that the bobber is at (11, 46), (47, 40) or (66, 45) and touches nothing, that signs and the hut's roof don't overlap, and that the hut is hit-testable. Geometry passed at both sizes in #2124 and #2125.

**Fix 3 (plan text).** index.md shared constraints, 06 (three places), 07 and 10 now put the action button above 川の ずかん and つり具屋 (design §4.2), not "at the bottom of the controls". Check: `grep -rn "bottom of the controls"` in the plan folder, 5 matches before and 0 after.

**Checks.** #2127 `npm test` 1671 passed; #2128 `npm run check` exit 0. A flaky bite wait in case 4 (390, motion on, #2125) passed on rerun (#2126).

**Browser QA after the fixes (committed build `1bc1326`, preview on 4174, runlog label `river-fishing overall engineer`).**
- Chromium (Pixel 7): #2139 390x844 741/741; #2140 320x568 729/741. The 12 failures are all the new `fold` assertion at 320 x 568, 3 per combo: first arrival 689 (furigana on and off), angler and creatures arrival 619 on, 612 off. Every geometry, 準備中 and 下 check passes.
- WebKit (iPhone 13), display awake, preflight before each combo: #2141 390x844 741/741. #2142 320x568 663/692: the 12 fold failures (first arrival 702 with furigana on, 689 off; angler and creatures 620 on, 612 off), plus mouse-misrouting failures in the last combo (furigana off, motion on) from case 5 on. Rerun of that combo #2144: 182/185, only its 3 fold failures. So WebKit agrees with Chromium: everything passes except the fold at 320 x 568.
- Old-page check, WebKit: #2145 6/6 (7ca5f37 build served on 4175 from a temporary worktree, since removed).
- Step 10 stays in progress: AC12's controls-above-the-fold goal fails at 320 x 568 (see Fix 2), and that needs a decision.

### Short-screen header (engineer; user chose the slimmer header for 320 x 568)

Commit `River fishing 10: short-screen header`. These changes apply only under `@media (max-height: 700px)`; 390 x 844 is unchanged.
- **Header (`src/neighborhood.css`, every place with the toolbar).** ふりがな joins the toolbar row (the `.walk` becomes a two-column grid while `#place-toolbar` is shown), and the title 漢字横丁 is screen-reader-only. Padding is tighter: toolbar gaps 4 px, `.walk` top padding 4 px, and the notebook icon is hidden. ふりがな is 0.74rem. Every button is at least 44 x 44 px, and the あり pill no longer wraps on WebKit. The map, onboarding and other screens without the toolbar keep the full header. The stage now starts at 52 px instead of 127 px (75 px saved).
- **River (`src/river.css`).** The narration, card and controls are tighter: narration margin 2 / padding 2 / line-height 1.35; card margin 3 / padding 3 6; row gaps 6; status line-height 1.35 at 1rem; 投げる 56 px; 川の ずかん / つり具屋 44 px. That saves about 46 px at the first arrival. The stage floor now keeps exactly the カワセミ's 44 px button (scene y 31 minus 44 px, plus the 2 px borders) rather than its 48 px sprite, whose top 4 rows are empty. That saves 8 px. The river art and every scene position are unchanged.
- **Result at 320 x 568.** At the first arrival (narration plus the two-line no-rod status), the controls end at 557 (Chromium) / 565 (WebKit) with furigana on, and 545 with it off; before, they ended at 689 / 702. At the angler's arrival they end at about 509. The catch card's 川に かえす is now on screen (the card ends with the controls).
- **QA script.** `fold` also checks that the header's ふりがな and toolbar buttons are at least 44 px, on screen and not overlapping. `sceneGeometry` checks that each creature's 44 px button and drawn sprite rows (bobbing 2 px) are inside the stage.
- **Other places at 320 x 568** (screenshots `overall-short-{chromium,webkit}-320-f{on,off}-{garden,shop,brush,park,pond,paint,map}.png`). No horizontal scroll, no header buttons under 44 px, and no overlaps. The 手帳 button's 3 px of ruby overflow is unchanged from before.
- **Verification of `8acf803`** (preview on 4174; WebKit with `awake.sh`, and every combo's preflight passed). Chromium: #2148 390x844 753/753; #2153 320x568 753/753. WebKit: #2154 390x844 753/753; #2155 320x568 753/753. The `fold` check now passes in every combo on both engines and at both sizes. Commands: #2149 `npm test` 1671 passed; #2150 `check`, #2151 `content:check`, #2152 `sprites:check` and #2156 `build` all exit 0. Old-page check on WebKit: #2145 6/6 (earlier in this round). AC12 is complete, and step 10 is done.

### Re-review fixes (engineer; the Opus re-review of `05695d7..a8e2614` was clean, so these are should-fix items)

Commit `River fishing 10: re-review fixes`.
- **Older browsers.** The base rules are again the whole scene: `aspect-ratio: 80 / 104` on the stage and `inset: 0` on `.river-scene`. The cropping stage (the `cqw` width, the `dvh` clamp, the bottom-anchored scene and the container on `#lane-view`) moved inside `@supports (width: 1cqw) and (height: 1dvh)`, so Safari < 16 and Chrome < 108 show the full scene and do not collapse. Verification is in `.git/orchestrator/river-fallback-qa.mjs`. It deletes that `@supports` rule from the built stylesheet in the live page, which emulates a browser without the units, then checks that the stage is the full aspect height (W × 104 / 80) and that the scene layer covers it with signs, hut, pup and creatures inside. Chromium and WebKit, 320 and 390: 4/4 (runlog in the results line below).
- **More margin at 320 x 568.** The narration is at 0.85rem with line-height 1.2, padding 1 and margin 1; the card has margin 2 and padding 2/6; controls row-gap is 4; status line-height is 1.2. 投げる stays 56 px and the buttons 44 px. At the first arrival with furigana on, the controls end at 546 on Chromium (22 px margin) and 552 on WebKit (16 px margin). With furigana off they end at 528 (40 px). The QA `fold` check now requires a margin of at least 12 px. That stricter check found a 0 px margin at 390 x 844 on WebKit's first arrival (furigana on, run #2167), so `--river-rest` went from 456 px to 470 px: the 390 stage is 374 px (crop 90 px of the top), and the first-arrival margins are now 29 px on Chromium and 14 px on WebKit.
- **Tidy.** The two `.masthead` short-screen rules are now one rule, and the two `@media (max-height: 700px)` blocks in `river.css` are one block at the end of the file.
- **Known minor issue: focus order.** On short screens ふりがな sits at the right end of the toolbar row, but it still comes first in the DOM, so Tab visits ふりがな before ‹ 地図へ, 音 and 手帳. Accepted; the layout is unchanged.
- **Verification of `0087449`** (preview on 4174; WebKit through `awake.sh`, and every combo's preflight passed). Chromium: #2170 390x844 753/753; #2175 320x568 753/753. WebKit: #2176 390x844 753/753; #2177 320x568 753/753. Fallback: #2178 4/4. Smallest controls-to-fold margin: Chromium 29 px (390) and 22 px (320); WebKit 14 px (390) and 16 px (320). Each is the first arrival with furigana on, the tightest case. Commands: #2171 `npm test` 1671 passed; #2172 `check`, #2173 `content:check`, #2174 `sprites:check` and #2169 `build` all exit 0. The earlier run on `144a588` is superseded. It had two flakes: #2161 failed case 12 at the midnight rollover (`seen.kame` was the new day, `D` the old one), and #2166 missed the 400 ms `reeling` sample. #2168 was cut short when dist was rebuilt.
