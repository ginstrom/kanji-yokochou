# Step 02: Garden model without the cover step, and the trowel for everyone

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R3, R7, R8, R9), §2.4 (AC2, AC6, AC7), §4.5, §4.6, §5.1, §5.5, §5.6, §8 (D2, D3), Appendix A.1 (H27) · [Feature record](../../features/natural-play.md)

**Intricate: no** (mechanical, but it touches grants, back pay and the opening scene). Suggested tier: engineer sonnet, reviewer opus (the reviewer checks the grant, back-pay and two-tab consequences of D3).

## 1. Identity and objective

**Step 02: Garden model without the cover step, and the trowel for everyone.** Sowing puts the seed in and covers it in one action, so the model never produces `seeded` again; `cover` and the `float` result of `water` go away. Moving a plant no longer needs the `trowel` tool (D3). The first harvest gives a 大根 seed packet instead of the trowel, the shop's trowel info row goes, and もちもの lists こて always.

The old per-cell button row stays in use until step 04 (PD11): after this step a new game plants with 穴を 掘る, 種を まく, 水を やる; there is no 土を かぶせる button and no soil swipe. The tool bar is not built here.

## 2. Requirements and context

Restated from the design:

- **R3 No cover step.** Sowing puts the seed in and covers it in one action. The player never covers seeds. The garden model stops producing the `seeded` stage. **AC2:** no player action reaches `seeded`; `cover` and the `float` outcome are gone; the 土を かぶせる button and the soil swipe are gone.
- **R7 Opening (model half).** Mugi's note, the `plant` scene's evidence, the sprout scene and its puddle retry keep working. D2: the `plant` note keeps its text and ID (「土をかぶせて、水を少し。」); the scene's `actions` (`cover`, `water`) stay as data, so the evidence shape is unchanged. The `retried` mark from `float` can no longer happen (§4.5); `hinted` still can. Watering the covered opening plot gives `plantedOpening` and opens the street, as today.
- **R8 Saves keep working.** Stored `seeded` plots still validate and are converted on read by step 01's `normalizePlots` (C1). `saveVersion` stays 8.
- **R9 / D3 Moving plants.** こて is the player's from the start: `move` and `moveState` drop the `owns(p, "trowel")` check. `trowel` stays in `toolIds` and the catalog (`price: null`, not sold), so stored saves that hold it stay valid and `isBehind` rule 5a is unaffected. It is no longer granted.
- **§5.5 First harvest.** `quest:first-harvest` becomes `{ items: one("daikon"), acorns: 0, line: H27 }`. A save that already holds the grant keeps its `trowel`. A save that harvested but lacks the grant gets the new contents through back pay (`backPay` in `src/rewards.ts` already owes `quest:first-harvest` when `garden.harvested > 0`; PD17), as any grant does.
- **Copy (H27, exact):** `むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」`. Removed copy: `土(つち)を かぶせる`, the float line (`boardCopy.float`), the shop's `trowelHint` 「初めて 収穫 すると もらえるよ」.

### Contract C2 (copied from the index, unchanged)

```ts
export interface Plot { cell: number; stage: "hole" | "covered" | "growing"; /* other fields unchanged */ }
export function sow(p: Progress, cell: number, seed: Seed): boolean;   // hole → covered, sown + 1 (was → seeded)
// cover(): removed.
export function water(g: Garden, cell: number, day: number): { garden: Garden; result: "planted" | "watered" | "none" };  // "float" removed
export function move(p: Progress, from: number, to: number): boolean;   // no owns(p, "trowel") check
export function moveState(p: Progress, cell: number): MoveState;         // plot-board.ts; no owns(p, "trowel") check
```

`validPlot` still accepts a stored `"seeded"` string (C1). `stageLabel` drops its `seeded` case. In `plot-board.ts` (interim, removed in step 04): `BoardAction = "dig" | "fill" | "sow" | "water" | "harvest"`; `Outcome` drops `"covered"` and `"float"`; `cellActions` gives a hole `[sow, fill]` and a covered plot `[water]`. `catalog.grants["quest:first-harvest"] = { items: one("daikon"), acorns: 0, line: rb("むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」") }` (H27). `trowel` stays in `toolIds` and the catalog (`price: null`). Mugi's shop config loses the trowel info row (`shopCopy.trowelHint` removed). もちもの lists こて always, beside じょうろ, and never twice.

### Shared constraints (from the index)

- Language and a11y: Japanese UI copied exactly from Appendix A; kanji ruby through `ruby()` / `rb()`, never hand-written `<rt>`; `aria-label` bare kanji; targets ≥ 44 × 44 px; fits 320 × 568 and 390 × 844; no 6+ hiragana run unless allow-listed (`src/copy-check.test.ts`).
- Pure modules (`garden.ts`, `plot-board.ts`, `catalog.ts`, `rewards.ts`, `quests.ts`, `progress.ts`) import no DOM. `rewards.ts` stays the only writer of `inventory`, `wallet`, `grants`.
- Saves: `saveVersion` stays 8; no reset; one `persist()` per action that changes something; two-tab rules unchanged.
- Tests: Vitest, environment `node`, test-first with a recorded red run where practical; fixtures from the game's own actions (`src/test-support/fixtures/`); explicit days and seeds. End green on `npm test`, `npm run check`, `npm run content:check`.
- Verbose commands through `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 02 <role>" --timeout <s> -- <command>`.
- Work in `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play` on branch `natural-play`. Commit `Natural play 02: Garden model without the cover step`, no attribution trailers, no push.

## 3. Dependencies and prerequisites

- **Step 01 (done before this step):** `normalizePlots(g)` in `src/garden.ts` and its call from `sanitize` in `src/progress.ts` (C1), so stored `seeded` plots become `covered` on read; `validPlot` accepts `"seeded"`. This step must keep `validPlot` accepting the stored string even though `Plot.stage` no longer includes it (keep `"seeded"` in the `stages` validation list; `normalizePlots` compares `(plot.stage as string) === "seeded"`).
- No blockers.

## 4. Scope and implementation guidance

Inspected paths (at `8a90822`) and the change for each:

- **`src/garden.ts`.** `Plot.stage` → `"hole" | "covered" | "growing"`. `sow`: hole → `covered` (`sown + 1`, seed taken through `takeSeed` as today). Remove `cover`. `water`: drop the `seeded` case and the `"float"` result. `move`: drop `!owns(p, "trowel")`; remove the `owns` import if unused. Update doc comments that mention `seeded`, `cover`, `float` or the trowel (`waterGrowing`, `waterAll`, `move`). `validPlot` keeps accepting stored `"seeded"` (C1). `needsWater` unchanged.
- **`src/plot-board.ts` (interim).** `BoardAction` and `Outcome` per C2. `labels.cover` removed. `stageLabel` drops `seeded`. `cellActions`: hole `[sow, fill]`, covered `[water]` (was a disabled cover plus water), `seeded` case gone. `act`: remove the `cover` case and the `float` branch (`markAttempt(p, "plant", "retried")` from float goes away). `moveState`: drop `!owns(p, "trowel")`. `moveCopy.full` mentions こて; leave it (still true). Keep `act`, `cellActions` and `moveButton` otherwise; step 04 removes them.
- **`src/garden-view.ts`.** Remove `boardCopy.float`, the `float` entry in `lines`, the soil swipe (`soilSwipe` state and the four pointer listeners), the `seeded` key in `tiles` (keep the `plot_seeded` import only if still used; step 05 reuses the sprite in the sow animation, so it may stay imported, or be re-imported then). `title()`: the planting title test `stage === "seeded" || stage === "covered"` becomes `stage === "covered"`. The 植え替える button now shows for any growing plant (no trowel needed).
- **`src/style.css`.** Remove `.cell[aria-pressed="true"][data-stage="seeded"] { touch-action: pan-y; }` (line ~343). Check `src/river.css` and `src/river-view.ts`: at `8a90822` they have no `seeded` reference; confirm with grep.
- **`src/main.ts`.** `activeScene()` garden case: `plot === "covered"` only.
- **`src/quests.ts`.** `plant` rule: `stage === "covered" ? undefined : plantDig`.
- **`src/catalog.ts`.** `quest:first-harvest` per C2 (H27). `trowel` entry and `toolIds` unchanged. Update the comment above `shops` if it mentions the trowel being granted.
- **`src/shop-view.ts`.** Remove `shopCopy.trowelHint`, `trowelRow` and Mugi's `extraRows` (the `extraRows?` option on `ShopConfig` may stay, unused). Mugi's sheet must otherwise be byte-identical (existing snapshot tests show where it changed; update only the tools section expectations).
- **`src/inventory-view.ts`.** Tools list: じょうろ, then こて (`catalog.trowel.art`, `catalog.trowel.name`) always, then `p.inventory.tools` without `trowel` (so a stored trowel is not listed twice). Update the doc comment.
- **Fixtures.** `src/test-support/fixtures/saves.ts`: drop the `act(p, openingCell, "cover", …)` line (sow now covers); the harvest fixture's `grant(p, "quest:first-harvest", day)` now gives 大根. Any fixture that relied on `owns(p, "trowel")` still works. `src/test-support/fixtures/gardens.ts`: remove the `"seeds"` opening stage (it built a `seeded` plot); update its callers to `"covered"`.
- **Tests to update or add.** `garden.test.ts` (sow → covered; water on covered plants; no float; `move` without the trowel; `validGarden` still accepts a stored `seeded` plot), `plot-board.test.ts` (cellActions for hole and covered; act has no cover; `moveState` without the trowel; the opening plants with dig, sow, water → `plantedOpening` and never marks `retried`), `quests.test.ts` (plant rule; the `seeded` plot case at ~line 564 is now a stored-only shape: keep it if it still compiles with a cast, or drop the seeded part), `rewards.test.ts` (~line 701: the `plot` helper's stage union; first-harvest grant gives one daikon, 0 どんぐり, H27 line; back pay owes the new contents to a harvested save without the grant; a save holding the grant keeps `trowel`), `shop-view` tests (no trowel row), inventory tests (こて once, with and without a stored trowel), `copy-check.test.ts` passes with H27.
- **Invariants.** `garden.sown` still rises on sow and `garden.harvested` on harvest (`isBehind` compares them). No save shape change. The `plant` and `sprout` scene data (`src/scenes.ts`) unchanged. Rain and growth rules unchanged.
- **Exclusions.** No tool bar, no `useTool` (step 03), no animation changes, no README edits (step 11), no new copy besides H27.

## 5. Verification

- Unit: write the failing tests first (sow → covered, no cover export, first-harvest contents, move without trowel, inventory こて), record the red run, then implement.
  - `runlog run --label "natural-play 02 engineer" --timeout 300 -- npm test`
  - `runlog run --label "natural-play 02 engineer" --timeout 300 -- npm run check`
  - `runlog run --label "natural-play 02 engineer" --timeout 300 -- npm run content:check`
  - `grep -rn "seeded\|cover(\|float" src --include=*.ts --include=*.css` shows only `validPlot`'s stored-stage list, `normalizePlots`, the `plant` scene's `cover` action data, test fixtures for stored saves, and unrelated words.
- Browser (UI changed: the cover button and swipe are gone). Script `$(git rev-parse --git-common-dir)/orchestrator/natural-step02-qa.mjs` (pattern `river-step09-qa.mjs`; Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`). `npm run build`, then `npm run preview -- --port 4174 --strictPort` (another free port is fine; **never 4173**; stop only the server you started). Run as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit (exit 3) on a miss. Matrix: Pixel 7 Chromium and iPhone 13 WebKit at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Checks:
  - A save at Mugi's packet choice (built in Node from `currentSaves` through a vite lib bundle with `root` set to this worktree): choose 花, tap a doorstep cell, 穴を 掘る, 種を まく; the cell shows `data-stage="covered"`, and no button reads 土を かぶせる; 水を やる → the street opens (`plant` scene done). One save per action (`writes()` counter).
  - No horizontal scroll; no page errors.
  - Evidence (screenshots, JSON results) under `$(git rev-parse --git-common-dir)/orchestrator/reports/natural-play/`.

## 6. Completion criteria

- [ ] `sow` produces `covered`; `cover` and the `float` result are gone; no code path produces `seeded`; stored `seeded` still validates.
- [ ] `move` and `moveState` work without the trowel; the opening plant still cannot move before `delivered`.
- [ ] First harvest grants one 大根 packet with the H27 line; back pay owes it; saves holding the old grant keep `trowel`.
- [ ] Shop trowel row and `trowelHint` removed; もちもの lists こて exactly once.
- [ ] Soil swipe, `boardCopy.float` and the cover button removed; a new game plants with dig, sow, water.
- [ ] `npm test`, `npm run check`, `npm run content:check` green (runlog IDs recorded, red run included); browser QA passes on both engines at both sizes.
- [ ] Commit `Natural play 02: Garden model without the cover step` on `natural-play`; index row 02 set to `done` with the hash; a log.md line added.

## 7. Execution record

**Outcome.** C2 as written. `sow` leaves `covered`; `cover`, the `float` result, `boardCopy.float`, the soil swipe, the cover button (`labels.cover`, `BoardAction`/`Outcome` members) and the `seeded` tile are gone. `Plot.stage` is `"hole" | "covered" | "growing"`; `validPlot` and `normalizePlots` still handle a stored `seeded`. `move`/`moveState` have no trowel check (the `owns` imports are gone from `garden.ts`/`plot-board.ts`). `quest:first-harvest` is one 大根 packet with the H27 line. Mugi's shop lost `trowelHint`, `trowelRow` and its `extraRows` entry (the `extraRows?` option stays, unused). もちもの lists こて always after じょうろ, and drops a stored `trowel` from the stored-tools list so it shows once. `saveVersion` is still 8.

**Commands (runlog, label `natural-play-02-engineer`).** Red: `npm test` #2204 after the source change and before the tests were updated (34 old-expectation failures: sow stage, cover/float, trowel grant, shop snapshot, copy-check). Intermediate #2205 to #2209 (tests brought up to the new behaviour). Green: `npm test` #2210 (1697 passed), `npm run check` #2211, `npm run content:check` #2212, `npm run build` #2213. Final runs at the committed head are in the engineer's report. Note on order: the source was changed first and the red run recorded then; the new tests were written against the changed code, so the red run is of the old tests rather than of new tests.

**Browser (`natural-step02-qa.mjs`, build `reports/natural-play/step02-build.mjs`).** Preview on 4174 (stopped after). Pixel 7 Chromium and iPhone 13 WebKit, 390 x 844 and 320 x 568, furigana on and off, reduced motion on: 56/56 passed (dig, sow, water each one save; `data-stage="covered"` after 種を まく; no 土を かぶせる button or text; a horizontal drag over the covered cell does nothing; watering gives `opening: "planted"` with `evidence.plant` and `retried: false`; no horizontal scroll; no page errors). Evidence: `.git/orchestrator/reports/natural-play/step02-results.json` and screenshots. The 375 x 667 size and reduced-motion-off were not run (the step animates nothing).

**Tests changed.** `garden.test.ts` (sow gives covered; no `cover` export; `move` works without the trowel; `validGarden` and stored-`seeded` cases cast), `plot-board.test.ts` (hole `[sow, fill]`, covered `[water]`; the opening is dig, sow, water, with no retry mark; 植え替える shows without the trowel), `quests.test.ts`, `street.test.ts`, `rewards.test.ts` (first harvest gives one 大根 packet, no trowel; back pay owes it; a held trowel is kept), `catalog.test.ts`, `grant-view.test.ts`, `shop-view.test.ts` (no trowel row; snapshots updated, diff checked to remove only the trowel row), `inventory-view.test.ts`, `progress.test.ts` (round-trip exception dropped), `copy-check.test.ts` (three allow-list entries for removed copy dropped; H27 needs none).

**Fixtures.** `rich()` and `storedSeeded()` no longer cover (carried from step 01). `openingGarden` lost the `seeds` stage. `rich()` no longer holds a tool (the first harvest used to give the trowel): `progress.test.ts` now checks the 大根 packet instead, and the `isBehind` tool case sets `stored.inventory.tools = ["sprinkler"]` by hand.

**Deviations.** None to contracts. Later steps: `currentSaves.rich()` has no tool; a step that needs a tool-holding fixture must buy one (the sprinkler costs 120, more than `rich()` has after the lantern).

**Review.** Reviewer (opus): clean after 1 round at `d6399c7` (runlog #2217 `npm test` 1697, #2218 `check`, #2219 `content:check`). Three nits fixed: the orphan soil-swipe comment in `style.css`, the duplicate covered plot in the `move` refusal test, and the unused `extraRows?` option (removed).
