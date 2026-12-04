# Step 08: Final verification

[Plan index](index.md) · [Feature record](../../features/stroke-guides.md) (State: Parts A and B) · Background: [minigame-progression step 11](../minigame-progression/11-kanjivg-import.md) (gates, browser check) · [Release plan](../../release-plan.md) M2, §5.3 item 6

**Intricate:** no (verification and docs).

## 1. Identity and objective

**Step 08: Final verification.** This step proves that Parts A and B work as a whole: all 80 guides come from KanjiVG, 雨・土・水 have no special cases, and the coaching overrides apply. The data also carries component groups, demonstration polylines and an ending mapping. Run the full command set and the reproducibility check. Record the calibration table for all 80 guides and the kanjivg chunk size against PD8. Run a browser regression on the おけいこ desk, the trial and the credits panel. Refresh the README where it has gone stale. After this step the plan is done.

This step changes source code only to fix small defects that block a check: a few lines and no contract change. Record each fix as a deviation in the execution record. Do not fix larger defects here. Record them in the execution record and report them to the coordinator as blockers.

### What Parts A and B delivered (to confirm, not to build)

- **Part A (steps 01–04).** `vendor/kanjivg/` holds 80 SVGs (雨 `096e8`, 土 `0571f`, 水 `06c34` added at `r20260714`). `handKanji` is gone, and `kanjivg-k10.json` has 80 guides. `src/strokes/hand.ts` holds only `coachingOverrides`: the 土・水 lines and 雨's strokes 1–4. Its stroke-index check is `overrideProblems`. The registry is KanjiVG only, and `mergeGuides` has no hand-wins rule. `source`, `rainGuide`, `rainModel`, `confidentRain`, `coachRain` and `handCharacters` are removed. 雨・土・水 are recalibrated and the pins re-baselined. The credits body, README and `docs/assets.md` say all guides come from KanjiVG.
- **Part B (steps 05–07).** Each guide has `components` as stroke-index ranges (C6) and `demo` dense polylines (C7). The format is isolated in `encodeDemo` and `decodeDemo`. `strokeEnding` and `endingReviewList` are in place (C8).

## 2. Requirements and context

### Requirements checked (index requirement mapping)

| Label | Check in this step |
| --- | --- |
| A1 | `vendor/kanjivg/SOURCE.md` lists 82 files (80 SVGs, `COPYING`, `README.md`), and `--check` passes. The JSON has 80 guides in ledger order. |
| A2 | `coachBrush` returns the override line for 土・水 and 雨 strokes 1–4 and the type line otherwise; `overrideProblems(guideFor)` is empty (tests present and green; browser shows both). |
| A3 | Source scan (step 03's test) is green: no `"hand"` source, `handKanji`, `handGuides`, `handCharacters`, `rainGuide`, `confidentRain`, `coachRain` in `src/` or `scripts/`. |
| A4 | Calibration table for all 80 in `log.md`; 雨・土・水 meet the gates; `brush-pins.test.ts` green; `.git/orchestrator/pins.json` re-baselined (PD11). |
| A5 | No save change: a save holding 雨・土・水 drafts and ranks still loads (browser case 6). |
| A6 | README, `docs/assets.md`, credits body and the JSON header agree on the licence boundary. |
| A7 | `content:release-check` lists all 80 guides unapproved, served first (雨・土・水 among the served). |
| B1 | Every guide has `components` that pass the loader's validation; 森 matches C6's example (test present). |
| B2 | Every guide has `demo`; the decoded ends sit within 2 units of the scoring stroke; the chunk is within PD8. |
| B3 | `endingReviewList()` is recorded in `log.md` for the user; every stroke type in the 80 guides is either mapped or listed. |

### Contracts the checks rely on (from the index, unchanged)

**C2 `StrokeGuide`** (after steps 03, 05, 06) — `src/strokes/types.ts`:

```ts
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order (the scoring polyline, ≤ 8 points per stroke)
  numbers: Point[];                              // stroke-number label positions (from KanjiVG)
  types: string[];                               // KanjiVG kvg:type per stroke, verbatim
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point in `strokes[i]`
  reviewStatus: ReviewStatus;
}
```

Step 05 adds `components: readonly GuideComponent[]` (C6). Step 06 adds `demo: Ink` (C7).

**C3 Coaching overrides** — `src/strokes/hand.ts`:

```ts
export interface CoachingOverride { readonly type: string; readonly line: string }
export const coachingOverrides: Partial<Record<Kanji10, readonly (CoachingOverride | null)[]>>;   // keys 雨 土 水
export function overrideFor(kanji: Kanji10, stroke: number): string | null;
export function overrideProblems(guideOf: (kanji: Kanji10) => StrokeGuide | undefined): string[];
```

- 土: three lines, types ㇐ ㇑ ㇐.
- 水: four lines, types ㇚ ㇇ ㇒ ㇏.
- 雨: strokes 1–4 take `coachRain`'s four static lines (「この 線は、横に 書こう。」, 「ここから、まっすぐ 下へ おろそう。」, 「横に 進んで、右で 曲がって 下へ。」, 「真ん中の 線を、まっすぐ 下へ。」). Strokes 5–8 are `null`, so they get the ㇔ line 「{n}画目の 点の 場所を 確かめよう。」.

**C4 Coaching and scoring** — `src/brush.ts`:

```ts
export interface BrushCoaching { stroke: Stroke; guide: Stroke; message: string }
export function coachBrush(character: BrushCharacter, ink: Ink): BrushCoaching;
//   message = overrideFor(character, index) ?? typeCoaching(guide.types[index], index + 1)
export function brushScore(character: BrushCharacter, ink: Ink): number | null;    // no kanji-specific branch
export function shapeScore(character: BrushCharacter, ink: Ink): number | null;    // no kanji-specific branch
```

On the desk, low confidence is `mismatch !== null || (brush.checked && score === null)` for every kanji. In `trial.ts`, `brushLink` is `task === "order" && hasGuide(kanji)` (PD5).

**C5 Registry.** The registry is filled only from `readKanjivg(kanjivgData, approvedGuides)`. `servedKanji` is unchanged (12 kanji: 一 右 雨 円 王 音 下 火 花 貝 土 水), and `approvedGuides` is empty, so all 80 guides are `provisional` (PD4).

**C6 Component groups.** Per guide, `"components"` lists every `<g>` under the root group in pre-order, without the root itself. Each entry has optional `element`, `original`, `position`, `radical` and `part`, plus inclusive `from`/`to` stroke indices and `parent` (the index of the enclosing group, or `null`). `componentsAt(guide, stroke)` returns the containing components, outermost first. Example 森: 木 top 0–3, 林 bottom 4–11, 木 4–7 (parent 1), 木 8–11 (parent 1).

**C7 Demonstration path.** Header `"demo": { "format": "polyline", "tolerance": 0.5 }`. Each guide's `"demo"` is one flat integer array per stroke. The importer's `encodeDemo` flattens at 32 segments per cubic and applies RDP at 0.5 plane units; `decodeDemo` in `src/strokes/kanjivg.ts` produces `StrokeGuide.demo: Ink`. The content check requires each demo stroke to start and end within 2 plane units of the scoring stroke's ends.

**C8 Stroke endings** — `src/strokes/endings.ts`: `strokeEnding(type): "tome" | "hane" | "harai" | null`, and `endingReviewList()`.

### Calibration gates (shared constraint)

Every guide must score 100 against itself. The content check's ±8 jitter (fixed seed) must score at least 80, and reversed stroke order must give `null`. `guideProblems()` keeps its pass thresholds (self ≥ 96, jitter ≥ 50, reversed `null` or below 50). There is no per-kanji tuning: a failure here is a blocker to report, not something to fix in this step.

### Planner defaults used here

- **PD4** 雨・土・水 are `provisional` and listed by `content:release-check` with the other 77.
- **PD6** The credits body reads 「この ゲームの 書き順は、KanjiVG を もとに しています。」 (ruby on 書・順). The `changes` line and the links are unchanged. The copy is `provisional`.
- **PD8** The kanjivg chunk must be ≤ 80 kB minified and ≤ 25 kB gzip. Before this plan it was 31.90 kB / 10.16 kB gzip.
- **PD9** Types where KanjiVG and Japanese school convention can disagree are on `endingReviewList` for the user.
- **PD10** Part B renders nothing: the お手本 still draws the scoring polyline.
- **PD11** `.git/orchestrator/pins.json` was re-baselined in step 03, and the old file is kept as `pins-pre-stroke-guides.json`.

### Shared constraints (restated)

- Verbose commands go through runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "stroke-guides 08 qa" --timeout <s> -- <command>`.
- Browser scripts import Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `step11-qa.mjs`, `step11-followup-qa.mjs` in `$(git rev-parse --git-common-dir)/orchestrator/`). Run them against `npm run preview` (port 4173) after `npm run build`, and stop the server afterwards.
- **WebKit on this Mac misroutes mouse input while the display sleeps.** Run the script as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`. Keep a blank-page click preflight: if the click misses, abort WebKit with an `ABORT display asleep` line and record no WebKit results.
- Evidence goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/stroke-guides/`, never the working tree. Older scripts are reference only (`model-regressions.mjs` is expected to be broken since step 03).
- No network. `vendor/kanjivg/` is data: never execute it.
- Work in `/Users/ryan/personal/kanji-yokochou-strokes` on `feature/stroke-guides`. Commit `Stroke guides 08: Final verification`. Do not push or merge.

## 3. Dependencies and prerequisites

- **Steps 01–07 done**: their index rows are `done` with hashes. Step 07 may have run in parallel with 05 or 06.
- Baseline for comparison: `bf8523c`, 1321 tests (runlog #1646). Read `log.md` for the step 03 pin table, the step 06 sizes and the step 07 review list.
- Node and npm as in `package.json`, and Playwright at the path above.
- No unresolved blockers are known.

## 4. Scope and implementation guidance

### 4.1 Command pass

Run each through runlog and record the run IDs:

- `npm run check`
- `npm test`: confirm these tests exist and pass:
  - the source scan (A3)
  - `overrideProblems` empty and the override lines byte-identical (A2)
  - the 雨・土・水 gate test (A4)
  - `brush-pins.test.ts`
  - the `brushLink` pin (PD5)
  - the C6 森 example and the loader validation of `components`
  - the `decodeDemo` validation and the end check (C7)
  - `strokeEnding` coverage (C8)

  Compare the test count with the 1321 baseline, and explain the difference from deleted hand tests and added tests.
- `npm run build`: read the `dist/assets/kanjivg-*.js` size and its gzip size from the output, and compare them with PD8. Also record the main chunk size against the step 11 figure (144.11 kB).
- `npm run content:check`: ok, with `guides: 80/80 registered, 12 served`.
- `node scripts/kanjivg-import.mjs --check`: ok (82 hashes, byte-identical JSON).
- `npm run content:release-check`: **expected to exit 1**. Record that it lists all 80 guides as unapproved, the served 12 first (一 右 雨 円 王 音 下 火 花 貝 土 水, in ledger order), then the 68 unserved, plus the provisional items as before. Do not treat the exit as a failure.

### 4.2 Calibration table (all 80)

Write a throwaway script under `$(git rev-parse --git-common-dir)/orchestrator/` that loads `src/brush.ts` and `src/content-check.ts` through Vite `ssrLoadModule`, as `scripts/content-check.mjs` does. Don't add it to the repo. For each guide in ledger order, record:

- the self score
- the gate jitter score (the content check's seed and ±8)
- the lowest over 20 extra seeds
- the reversed-order result

Append the table to `log.md`, with min, median and the five lowest called out. Compare each row with step 11's record (lowest gate jitter 日 80, 口 83; lowest over extra seeds 78 for 月), and with step 03's figures for 雨・土・水. Report any guide below the gate as a blocker.

### 4.3 Source scan by hand

Run `grep -rn "handKanji\|handGuides\|handCharacters\|rainGuide\|confidentRain\|coachRain\|\"hand\"" src scripts`. Expect no matches, apart from the scan test's own pattern list if it lists them. Record the output.

### 4.4 Browser regression

Write `$(git rev-parse --git-common-dir)/orchestrator/strokes-step08-qa.mjs`:

- **Matrix:** Pixel 7 Chromium and iPhone 13 WebKit at 390 × 844 and 320 × 568, real mouse input, a new context per case. Use `ONLY=` and `CASES=` filters.
- **Output:** a PASS/FAIL line per case and a non-zero exit on any failure.
- **Errors:** record `pageerror` and console errors. Any one fails the case.
- **Seeding:** seed saves the way `step11-qa.mjs` does: build the save in the page with the game's own modules, or play to the garden and then set which cards are due. Use the current save version.

Cases:

1. **雨 on the desk.** From a fresh save that has planted, the 習字 queue opens 雨 first (新しい 字).
   - お手本: the model canvas paints, and the stroke numbers 1–8 sit at the KanjiVG label positions.
   - なぞり: the overlay draws.
   - Writing the guide's `strokes` in model order with the mouse shows 「D クリア！」 or better.
   - Write stroke 1 deliberately off, so it is the worst stroke: the correction line is 「この 線は、横に 書こう。」 (rt removed).
   - Write a dot (stroke 5) off: the line is the ㇔ type line 「5画目の 点の 場所を 確かめよう。」.
2. **土 and 水.** Seed so that each is the next card. The model and the numbers draw, and writing the guide clears D. An off stroke shows the matching override line:
   - 土: stroke 1 「上の 横線は、少し 短く。」, stroke 3 「下の 横線を、上より 長く。」
   - 水: stroke 1 「真ん中を 下へ。終わりで、左に はねよう。」
3. **一 and 花.** Seed as step 11 did (雨・土・水 and the others not due). Each opens, draws and clears D. A slanted 一 shows 「1画目の 横線を 確かめよう。」, and an off 花 stroke shows its type line.
4. **Low confidence.** A 雨 written with 7 strokes shows the stroke-count hint (「…は 8画だよ。」). A badly scribbled 8-stroke 雨 hides the example and shows the low-confidence panel, as for other kanji. No 雨-specific behaviour remains.
5. **Trial.** Start the trial on a save that can open it (as in the step 11/24 scripts). For the 雨・土・水 order items, the number buttons and the order model draw. For the write items, writing the KanjiVG guide (`shapeScore`, any order) is accepted. Record which items you reached, and cover any you could not reach with a unit test name.
6. **Old drafts load (A5).** A save with a saved 雨 draft and ranks for 雨・土・水 loads with no reset line, opens 雨 with its draft, and can be checked. Its score may differ from before, which is accepted.
7. **Credits.** Open 手帳 → おもいで → このゲームについて, and also the 字の 壁 footer link. The body reads 「この ゲームの 書き順は、KanjiVG を もとに しています。」 (rt removed), its `rt` are `aria-hidden`, and the attribution and licence links are present. The kanjivg chunk is fetched on load.
8. **Layout.** At 320 px there is no horizontal scroll on the desk, the trial or the credits dialog (`scrollWidth <= clientWidth`). Take screenshots of 雨 checked, 土 coaching and the credits.

### 4.5 README and docs

Read the README section "Third-party data: KanjiVG" and `docs/assets.md`, and fix anything stale:

- The "Changes made" line must name component groups and demonstration polylines (step 05/06 wording, matching the JSON `changes` field).
- The reproduce commands must be current.
- There must be no mention of hand-made guides or of 77 kanji.

Add one short README line under 習字 or Development saying the guide data also carries components, demonstration paths and stroke endings for future grading. Edit `docs/` and the README only; source changes stay limited to blocking fixes.

### 4.6 Summary in `log.md`

Append a short closing entry:

- Part A and B deliverables, with commit hashes from the index
- the command run IDs
- the chunk size against PD8
- the calibration summary
- the browser result

List the follow-ups:

- **Part C** (grading features): after the M3 beta, needs a design and user approval.
- **The user's stroke-order review** of all 80 guides into `approvedGuides` (M2).
- **The user's review of `endingReviewList`.**
- **Drawing the お手本 from `demo`** (optional; not asked for).

## 5. Verification

- Every command in 4.1 has a runlog ID and the expected result (`content:release-check` exit 1 with the expected listing).
- The calibration table is in `log.md`, and every guide meets the gates.
- The chunk is within PD8, with the figures recorded.
- The browser script passes every case on Chromium and WebKit at both sizes, or WebKit was aborted by the preflight, recorded, and rerun with the display awake. Screenshots are under `reports/stroke-guides/`.
- The README and `docs/assets.md` agree with the JSON header and the credits copy.

## 6. Completion criteria

- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` and `node scripts/kanjivg-import.mjs --check` pass. `content:release-check` exits 1, listing all 80 guides served first, plus the provisional items (run IDs recorded).
- [ ] The source scan finds no hand or 雨 special case in `src/` or `scripts/`.
- [ ] All 80 guides meet the calibration gates. The table is in `log.md`, and the pins are re-baselined (step 03).
- [ ] The kanjivg chunk is within PD8 (≤ 80 kB minified, ≤ 25 kB gzip), with the size recorded.
- [ ] The browser regression passes on mobile Chromium and WebKit at 390 × 844 and 320 × 568.
- [ ] The README and `docs/assets.md` are current, and `log.md` has the closing entry with the follow-ups.
- [ ] Any blocking fix is recorded as a deviation. Larger defects are reported as blockers.
- [ ] Commit `Stroke guides 08: Final verification` on `feature/stroke-guides` (not pushed). Index row 08 is `done` with the hash.

## 7. Execution record

Step 08 (engineer, sonnet), on `main` after the merge `b8810e4`.

- **Commands:** `npm run check` #1804, #1823 ok. `npm test` #1805: 1407 passed, 64 files; #1824: 1409 passed after the two endings tests below. `npm run content:check` #1810 ok (`guides: 80/80 registered, 12 served`). `node scripts/kanjivg-import.mjs --check` #1811 ok. `content:release-check` #1812 exit 1 as expected (80 unapproved, served 12 first). Build to the scratch outDir `…/scratchpad/dist08` (not `dist/`; port 4173 untouched) #1813: kanjivg chunk 65.29 kB / 20.19 kB gzip, within PD8; main chunk 250.27 kB (94.63 kB gzip) against 144.11 kB at minigame-progression step 11 (other work since).
- **Test count:** 1321 baseline to 1407 on `main` (steps 01-07: +86; hand tests removed, component, demo, ending, override and gate tests added), 1409 after this step.
- **Tests named in 4.1** all exist and pass: source scan (`strokes.test.ts`), override lines and `overrideProblems`, 雨・土・水 gate test, `brush-pins.test.ts`, the `brushLink` pin, the C6 森 example and loader validation, `decodeDemo` validation and end check, `strokeEnding` coverage.
- **Source scan by hand:** matches only the scan test's own pattern list.
- **Calibration (A4):** all 80 meet the gates; identical to step 03's `03-gates-after.json`; table, min/median and five lowest are in `log.md` (script `strokes-step08-gates.mjs`, #1822). Pins were re-baselined in step 03; `brush-pins.test.ts` is green.
- **Browser:** `strokes-step08-qa.mjs`, Chromium #1821 160/160, WebKit #1820 160/160 (390 x 844 and 320 x 568; every case includes a no-horizontal-scroll check). Cases 1-7 as in 4.4. Case 5 reaches all six 雨・土・水 trial items (three order, three write). In the real trial (`kind: "trial"`) a reversed-order guide is accepted by `shapeScore`; the errand practice mode (`kind: "practice"`) deliberately keeps the order-strict `brushScore`. Case 6 seeds an in-progress 雨 visit with a draft plus parked 土・水 drafts and 雨・土・水 ranks: no reset line, and the draft is kept and can be checked. Screenshots: `.git/orchestrator/reports/stroke-guides/08-qa/` (`08-雨-checked-*`, `08-土-coaching-*`, `08-水-override-line-*`, `08-credits-*`).
- **Follow-ups from the step 04 review:** N1 (七 row shows KanjiVG's proposal とめ and the decision はね in separate columns; `endings.test.ts` checks the Proposed column against `strokeEnding(type)` and that only 七 has a decision, +2 tests). N2 (the 水 override line is shown with the クリア sheet dismissed through もう少し練習, and the script asserts the line is not covered; screenshot `08-水-override-line-*`). N3 (README and `docs/assets.md` now list the bend points `turns` among what is taken from KanjiVG; the JSON `changes` field is unchanged).
- **README:** one line under 習字 says the guide data also carries components, demonstration paths and stroke endings for future grading. No mention of hand-made guides or 77 kanji remains; the reproduce commands are current.
- **Housekeeping:** `model-regressions.mjs` retired to `.git/orchestrator/retired/`.
- **Deviations:** none to source code. WebKit input drops in three early runs (#1816-#1818) are recorded in `log.md`; the final runs were clean.
- **Later steps:** none. The plan is done; follow-ups are in `log.md`.
