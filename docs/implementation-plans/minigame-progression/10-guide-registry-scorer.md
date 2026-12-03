# Step 10: Stroke guide registry and scorer fixes

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.1, §5.5, §3, §6 · [Architecture](../../architecture/minigame-progression.md)

## 1. Identity and objective

**Step 10.** Move stroke guides out of `brush.ts` into a registry under `src/strokes/`, widen `BrushCharacter` to `Kanji10`, and make the scorer work for any guide shape (thin kanji such as 一, many-stroke kanji such as 森). Add the served allow-list `servedKanji` (coordinator decision A, 2026-12-03), and add the guide content checks to `content:check` and `content:release-check`. After this step the game plays exactly as after step 05 (only 雨・土・水 have guides), every 雨・土・水 score is unchanged, and step 11 can add the 77 KanjiVG guides by registering data only; of those, only the served ones become playable.

**Re-sequenced (2026-12-03).** This step now runs right after step 05 and its fix round, before steps 06–09. The `write` card (06), the wall (07), the clear celebration (07b), the daily quest (08) and slice 1 verification (09) do not exist yet. Their contracts (C7, C8) are not needed here.

## 2. Requirements and context

- **Served kanji (coordinator decision A, PD24).** Minigames serve only the kanji in `servedKanji`: the first 10 of `kanji10` in ledger order (一 右 雨 円 王 音 下 火 花 貝) plus the hand-guided 土 and 水. `hasGuide(k)` is `isServed(k) && guideFor(k) !== undefined`, and it is the only check the minigames use (C5 `hasGuide`, C6 `shuji.content`), so the scheduler filter, the wall (step 07), `write` eligibility (step 06) and the quest count (step 08) follow it with no other change. `guideFor` stays unfiltered: the trial (雨・土・水), the content checks and the scorer read every registered guide. Widening is a one-line edit of `servedKanji`.
- **R10 (registry part).** Every kanji will have an ordered stroke guide on the 400-unit plane, with stroke-number positions and per-stroke coaching. 雨・土・水 keep their hand-authored guides, moved verbatim into `src/strokes/hand.ts` (project-owned). The other 77 arrive in step 11 as one derived data file.
- **R12 (check part).** A content check proves: each guide's stroke count equals the ledger count (`ledger[k].strokes`); every point lies on the plane (0–400 integers); each guide scores ≥ 96 against itself; a jittered copy still clears D (≥ 50); every guide has a `reviewStatus`, and the release check fails while any registered guide is not `approved` (it lists served guides first, then unserved ones).
- **Design §5.5, scorer changes required for 80 kanji:**
  - **Aspect-aware size check.** Today `brushScore` and `shapeScore` reject ink narrower or shorter than 28% of the plane (`minExtent = plane * 0.28`) on either axis, which would reject every 一. New rule: an axis is checked against `minExtent` only when the *model guide* spans at least 28% of the plane on that axis. So 一 is checked on width only.
  - **Normalisation.** Keep per-axis normalisation (the existing `normalize`) for guides whose aspect ratio is ≤ 3:1, so 雨・土・水 scores do not change. When the model's aspect ratio (longer side / shorter side, using `Math.max(side, 1)`) exceeds 3:1 (一, and any similar), normalise both the ink and the model with a uniform scale by the larger side (preserve aspect ratio), centred on the shorter axis.
  - The proportion term in `scoreErrors` must not explode for degenerate guides (a near-zero model height for 一): clamp both model and ink extents with `Math.max(…, 1)` and, for > 3:1 guides, compute the proportion error on the long axis only or skip it (engineer's choice; document it). Calibration below decides.
  - `confidentRain` and the hand coaching (`coachRain`, the 土・水 coaching lines) stay specific to 雨・土・水.
- **Design §5.5 calibration gate** (content check, `guideProblems()`): every guide scores ≥ 96 against itself; a copy with every point jittered ±8 units (fixed seed, deterministic PRNG in the check, no `Math.random`) scores ≥ 50; for every kanji with at least two strokes of different shape, the guide written in reverse stroke order is `null` or < 50 under `brushScore`. "Different shape": the engineer defines a simple test (for example, the reversed ink's per-stroke errors are not all below 0.1 against the original); record the definition in the execution record.
- **Regression requirement.** For 雨・土・水, `brushScore`, `shapeScore`, `strokeCountMismatch` and `coachBrush` return exactly the same values as before this step on the existing `brush.test.ts`, `trial.test.ts` and `trial-errand.test.ts` inputs and on the step 09 fixtures. Add a test that pins current scores for a set of inks (the guides themselves, jittered copies with a fixed seed, the existing test inks) captured **before** changing the scorer.
- **Design §6.** The derived guide data stays a separate data file (licence boundary); hand guides stay in TypeScript. Performance: 80 guides at ≤ 8 points per stroke ≈ 25 KB JSON, loaded with the desk.
- **Plan defaults** (index):
  - **PD16.** Hand guides' `reviewStatus` is `approved` (already reviewed in the first route); only derived guides start `provisional`.
  - **PD17.** Stroke-number positions for hand guides are computed from each stroke's start point (as today), so `numbers: null`; KanjiVG guides (step 11) carry converted `StrokeNumbers`.
- **Shared constraints (index).** Pure modules import no DOM and no `main.ts`. Tests are Vitest beside the code, explicit inputs, `memoryStorage()` where storage is needed. Trial isolation: `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden` (importing `strokes/` is fine, it already imports `brush.ts`). The trial's writing check stays `shapeScore` (shape only, any order, decision a2d1fb0) and 習字 stays order-strict `brushScore`; `writeAcceptScore` stays 40. All new UI copy (none expected here) would be Japanese from design §A.

## 3. Dependencies and prerequisites

- **Step 05 done, including its fix-round addendum** (per-minigame counts and the copy conversion). The 習字 adapter (`src/minigames/shuji.ts`, `createOkeiko`) and the おけいこ desk (`src/brush-desk.ts`, `mountDesk`) exist. The wall (07), `write` cards (06) and the quest change (08) do **not** exist yet: `src/quests.ts` still has the three 雨・土・水 chips (`brushChips`, `lowestBrush`) and `src/neighborhood.ts` still has `brushNames` and the `.brush-chip` buttons.
- **Step 04 (contract C5, excerpt):** `src/brush.ts` exports `export function hasGuide(kanji: Kanji10): boolean;   // slice 1: 雨・土・水; step 10 makes it registry-based`; `src/curriculum-items.ts` exports `practiceWriteItem(kanji: Kanji10): WriteItem | undefined`; `src/curriculum.ts` exports `kanjiReading(kanji: Kanji10): string` (first kun, else on, okurigana removed).
- **Step 05 (contract C6, excerpt):** `export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)`. The step 07 wall will use the same check for `playable`. Once `hasGuide` reads the registry and the served list, the queue picks up served guides automatically (step 11), and nothing else.
- **Step 02 (contract C2, excerpt):** `practiceRanks`, `PracticeRank` and `RankProgress` live in `src/ranks.ts`; `brush.ts` re-exports `practiceRanks`/`PracticeRank`.
- **Existing at `e01fb12`, inspected** (later steps may have edited these files; re-grep before changing): `src/brush.ts` defines `brushCharacters = ["雨", "土", "水"]`, `BrushCharacter`, `rainGuide`, `brushLessons: Record<BrushCharacter, { reading; guide; turns; coaching }>`, private `bounds`, `normalize`, `samples`, `shapeErrors`, `matchedErrors`, `scoreErrors`, `strokeError`, and exports `confidentRain`, `coachRain`, `coachBrush`, `brushScore`, `shapeScore`, `strokeCountMismatch`, `validInk`, `validBrush` (keyed checks via `validCharacters` against `brushCharacters`), `plane = 400`, `minExtent = plane * 0.28`.
- **Call sites of `BrushCharacter` / `brushCharacters` / `brushLessons` seen at `e01fb12`** (counts per file): `brush-desk.ts` 12, `brush.ts` 29, `curriculum-items.ts` 5 (`WriteItem.answer: BrushCharacter`, `OrderItem.kanji: BrushCharacter`), `content-check.ts` 2, `learning.ts` 4 (`recordBrushScored`, `migrateLearning` loops `brushCharacters`), `neighborhood.ts` 3 (`brushNames: Record<BrushCharacter, string>` for quest chips; step 08 removes them later, so this step must keep them compiling: key them by the three hand characters or make the record `Partial`), `main.ts` 3, `quests.ts` 10 (chips and `lowestBrush`; step 08 replaces them later, so here they loop over `handCharacters` and keep today's behaviour), `trial-view.ts` 8 (`brushLessons[item.kanji].guide` for order number buttons and the order model, `brushLessons[item.answer].guide` for the write peek, `brushLessons[model as BrushCharacter].guide` for the result model, `brush: (character: BrushCharacter, mode) => void` dep), `trial.ts` 2, plus tests `brush.test.ts` 11, `curriculum-items.test.ts` 2, `quests.test.ts` 3, `trial.test.ts` 5, `trial-errand.test.ts` 3.

## 4. Scope and implementation guidance

### Contract C9 (produce exactly this)

```ts
// src/strokes/types.ts
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order
  numbers: Point[] | null;                       // stroke-number label positions (null: computed from stroke starts)
  types: string[] | null;                        // KanjiVG kvg:type per stroke (null for hand guides)
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point
  coaching: readonly string[] | null;            // hand coaching per stroke (null: from types, step 11)
  source: "hand" | "kanjivg"; reviewStatus: ReviewStatus;
}
// src/strokes/hand.ts: export const handGuides: Record<"雨" | "土" | "水", StrokeGuide>;   // moved verbatim, reviewStatus "approved"
// src/strokes/served.ts (project-owned; the only place that decides what minigames serve)
export const servedKanji: readonly Kanji10[] = ["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "土", "水"];   // widen here
export const approvedGuides: readonly Kanji10[] = [];   // stroke-order review results (user); step 11's loader marks these "approved"
export function isServed(kanji: Kanji10): boolean;
// src/strokes/index.ts
export function guideFor(kanji: Kanji10): StrokeGuide | undefined;   // any registered guide, served or not
export function guidedKanji(): Kanji10[];       // ledger order, every registered guide
// src/brush.ts
export type BrushCharacter = Kanji10;           // widened; handCharacters = ["雨", "土", "水"] replaces brushCharacters
export function hasGuide(kanji: Kanji10): boolean;   // isServed(kanji) && guideFor(kanji) !== undefined: the minigames' playable check
// src/content-check.ts
export function guideProblems(): string[];      // every registered guide: count = ledger strokes; points on plane; self ≥ 96;
                                                // jitter ±8 (fixed seed) ≥ 50; reversed order null or < 50 where ≥ 2 differently shaped strokes
export function unapprovedGuides(): Kanji10[];  // every registered guide not approved; listed (served first) and failing by content:release-check
```

`brushLessons` is removed; callers use `guideFor(k)!.strokes`. 雨・土・水 scores are unchanged by the scorer fixes (regression test).

**Served kanji (coordinator decision A, PD24).** Minigames reach kanji only through `hasGuide` (C5) and `shuji.content` (C6), so the scheduler's filter, the wall's `playable`, `write` eligibility and the quest count all follow `servedKanji` with no other change. `guideFor` stays unfiltered for the trial (雨・土・水 only), the content checks and the scorer. A save that holds a card or rank for an unserved kanji keeps it; the queue never offers that card and the wall shows the kanji as `locked`. Widening is a one-line edit of `servedKanji` (see the widening checklist in the index).

### Files

| File | Change |
| --- | --- |
| `src/strokes/types.ts` (new) | `StrokeGuide` (C9). Type imports only (`Ink`, `Point` from `brush.ts`, `ReviewStatus` from `curriculum.ts`); avoid a runtime cycle with `brush.ts` (types-only import, or move `Point`/`Stroke`/`Ink` into `strokes/types.ts` and re-export them from `brush.ts`). |
| `src/strokes/hand.ts` (new) | `handGuides` for 雨・土・水: strokes (from `rainGuide` and the current `brushLessons` entries), `turns` (雨 `{ 2: 1 }`, 水 `{ 0: 2, 1: 1 }`, 土 `{}`), `coaching` (土・水 lines verbatim; 雨 `[]`, its coaching stays in `coachRain`), `numbers: null`, `types: null`, `source: "hand"`, `reviewStatus: "approved"`. Points byte-identical to today. |
| `src/strokes/served.ts` (new) | `servedKanji` (the 12 above, exactly; a test asserts the first 10 equal `kanji10.slice(0, 10)` and the last two are 土 and 水), `approvedGuides` (empty), `isServed` (a `Set` lookup). Imports only the `Kanji10` type from `curriculum.ts`. A comment at the top says: widen by editing `servedKanji`; record stroke-order approvals in `approvedGuides`. |
| `src/strokes/index.ts` (new) | `guideFor`, `guidedKanji`. A private `register(guides)` merge point that step 11 extends with the KanjiVG JSON. Cache normalised samples per kanji lazily (not all 80 at module load). |
| `src/brush.ts` (existing) | `BrushCharacter = Kanji10`; export `handCharacters` (replaces `brushCharacters`); `hasGuide` = `isServed(k) && guideFor(k) !== undefined`; remove `brushLessons` and `rainGuide` export (or keep `rainGuide` as a re-export of `handGuides.雨.strokes` if tests use it). Scorer functions take `Kanji10` and read `guideFor`; they return `null` (or for `coachBrush`, a neutral result) for a kanji with no guide. Implement the size check and normalisation changes above. `coachBrush` uses hand coaching when `coaching` is non-null, `coachRain` for 雨; for a guide with `coaching: null` return the generic line 「{n}画目(かくめ)を お手本(てほん)と 比(くら)べてみよう。」 (design §4.3 "other" row; step 11 adds the type table). `validBrush` key checks accept any `Kanji10` (drafts, sheets' `character`, `character`). |
| `src/brush-desk.ts` (existing) | Model, なぞり overlay, low-confidence overlay and stroke numbers read `guideFor(k)`; numbers from `guide.numbers ?? stroke starts`. Reading for ruby from `kanjiReading` (C5), not `brushLessons[k].reading`. |
| `src/trial-view.ts`, `src/trial.ts`, `src/curriculum-items.ts` (existing) | Replace `brushLessons[...]` with `guideFor(...)!.strokes`; `OrderItem.kanji` and `WriteItem.answer` become `Kanji10` (trial items still only use 雨・土・水; content check below asserts every order/write item's kanji has a guide). |
| `src/learning.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts`, `src/minigames/shuji.ts` (existing) | Follow the type widening; any remaining loop over `brushCharacters` becomes `handCharacters` (migration code, and the quest chips and `brushNames` that step 08 removes later). A UI loop that means "kanji the player can practise" uses `hasGuide`, never `guidedKanji()`, which includes unserved guides. |
| `src/content-check.ts`, `scripts/content-check.mjs` (existing) | `guideProblems()` included in `contentProblems()` output (or printed and counted alongside it); `unapprovedGuides()` printed (served first, then unserved, each group labelled) and failing in `--release` mode next to `unapprovedServedItems()`. Also: every served order/write item's kanji has a guide. The coverage report gains a line `guides: n/80 registered, s served` (developer output). |
| Tests | `src/strokes/strokes.test.ts` (new): registry, hand guides equal the old data, `guidedKanji()` = `["雨", "水", "土"]` (ledger order: 雨 is 3rd, 水 42nd, 土 64th); `servedKanji` as specified; `hasGuide` true for 雨・土・水 and false for 一 (served, no guide yet) and 森 (not served). `src/brush.test.ts`: score-pinning regression, 一-shaped and tall synthetic guides (registered through a test-only hook or tested via the pure scoring helpers), size check per axis. `src/content-check.test.ts`: `guideProblems()` empty for shipped data; each failure kind detected on a doctored guide; `unapprovedGuides()` empty now and lists a `provisional` test guide. |

### Guidance and invariants

- **Capture before change.** First commit nothing; write the score-pinning test against the current code, run it green, then refactor and change the scorer with it still green. Record both run IDs.
- Synthetic thin and tall guides for the scorer tests: 一 as one horizontal stroke `[{x:60,y:200},{x:340,y:200}]`; a 1-stroke vertical; a 3-stroke 川-like guide. Assert: the guide itself scores ≥ 96; a ±8 jitter ≥ 50; a written 一 of width 200 px and height 6 px is not rejected by the size check; a 一 of width 60 px is rejected.
- `hasGuide` must stay cheap (it is called for 80 wall cells per render).
- Exclusions: no KanjiVG data, importer, vendoring or type-based coaching table (step 11); no credits (step 12); no new write prompts (step 13). No UI change is expected; the desk still offers only 雨・土・水 (no other guides exist yet).

## 5. Verification

Write tests first (Vitest, explicit inputs).

- Score pinning for 雨・土・水 (brushScore, shapeScore, coachBrush message and index, strokeCountMismatch) identical before and after.
- Registry: `guideFor("雨")` equals the old 雨 data; `guideFor("火")` is `undefined`; `hasGuide("火")` false; `guidedKanji()` ledger order.
- Served: `isServed` is true for exactly the 12. With a test-only guide registered for 森 (through the `register` hook), `guideFor("森")` is defined but `hasGuide("森")` and `shuji.content("森", "order")` are false, and the 習字 queue never returns 森 even when `srs.cards["森:order"]` is due.
- Scorer: aspect-aware size check and uniform normalisation on synthetic thin guides (above).
- Content check: `guideProblems()` is empty; doctored guides trigger each problem (wrong count, point off plane, self < 96, jitter < 50, reverse order ≥ 50); `unapprovedGuides()` behaviour.
- Existing suites (`trial`, `trial-errand`, `trial-view`, `quests`, `progress`, `play`, wall) pass unchanged apart from type renames.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "10 engineer" -- npm test
$R run --label "10 engineer" -- npm run check
$R run --label "10 engineer" -- npm run build
$R run --label "10 engineer" -- npm run content:check
$R run --label "10 engineer" -- npm run content:release-check   # exits 1 for provisional items as before; no guide listed
```

**Manual check:** `npm run build && npm run preview`; in mobile Chromium (Pixel 7) with a Playwright script under `$(git rev-parse --git-common-dir)/orchestrator/`, open 習字 and play the queue's 雨, 土 and 水 cards: the model, なぞり overlay and stroke numbers render as before, writing the guide in model order clears D, and no other kanji is offered (on a fresh save the empty state follows the third card). Also start the trial and confirm order-item number buttons and the write peek model still draw. Stop the server.

## 6. Completion criteria

- [ ] Contract C9 exported exactly as written, including `src/strokes/served.ts`; `brushLessons` removed and every call site migrated.
- [ ] 雨・土・水 score-pinning test green before and after the change (run IDs recorded).
- [ ] Size check and normalisation changes implemented and tested on thin and tall synthetic guides.
- [ ] `guideProblems()` and `unapprovedGuides()` wired into `content:check` / `content:release-check`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass; release check unchanged apart from the new guide section (runlog IDs recorded).
- [ ] Manual browser check done; no visible change.
- [ ] Index row 10 set to `done` with the commit hash; commit `Step 10: Stroke guide registry and scorer fixes`.

## 7. Execution record

**Engineer record (2026-12-03).** Runs through runlog, label "10 engineer".

- Baseline before any change: `npm test` #428 (547 passed), `npm run check` #429, `npm run content:check` #430. Score pins captured next (before touching the scorer): `src/brush-pins.test.ts` pins 87 rows (雨・土・水: the guide, reversed, short, narrow, flat, small, wide, tall, swapped, and 20 seeded jitters of ±4/8/14/22) of `brushScore`, `shapeScore`, the `coachBrush` stroke index and a hash of its message, and `strokeCountMismatch`. Green on the old code: #431. Green after the refactor and scorer changes with the values unchanged: #432 and the full run #438.
- Final: `npm test` #438 (572 passed), `npm run check` #439, `npm run build` #440, `npm run content:check` #441 (ok; prints `guides: 3/80 registered, 3 served`), `npm run content:release-check` #442 exit 1 (31 provisional served items, unchanged; the new guide section reports `release check ok: every registered guide is approved`). Runs #433-#437 are invalid (my shell quoting, exit 127) and can be ignored.
- Browser smoke (`.git/orchestrator/step10-smoke.mjs`, real mouse input, Pixel 7 Chromium and iPhone 13 WebKit, against `npm run preview`, server stopped): the step 02 brushed save opens the おけいこ desk on 雨, the model canvas paints, 雨 written in model order scores 「A クリア！」, no page errors.

**Built.** `src/strokes/{types,hand,served,index}.ts` (C9). `Point/Stroke/Ink` moved to `strokes/types.ts` and re-exported from `brush.ts`. `handGuides` hold the old data verbatim (approved, `numbers: null`). `BrushCharacter = Kanji10`; `handCharacters` replaces `brushCharacters`; `brushLessons` removed (`rainGuide` kept as an alias of `handGuides.雨.strokes`). `hasGuide` = `isServed && guideFor`. Scorer functions read the registry via a per-guide `WeakMap` model cache (lazy). `validBrush` accepts any `Kanji10`. `play.ts` `openVisit` selects the character when `hasGuide`. Desk, trial view, content check, learning, progress, quests and trial follow the rename (`brushNames` in `neighborhood.ts` is `Partial`). `registerGuidesForTest(guides)` returns a restore function (the test hook for the private merge point).

**Scorer decisions.** Size check: an axis is checked only when the model spans at least 28% of the plane on it. Normalisation: per-axis up to 3:1; above that, uniform scale by the larger side, centred on the short axis, for both ink and model. Proportion term: unchanged for up to 3:1 (extents clamped to 1); skipped for uniform guides, because uniform normalisation already makes aspect part of the shape error (calibrated: 一 self 100, ±8 jitter at least 50 over 20 seeds, a 200x6 一 scores at least 90, a 60-wide 一 is null). `confidentRain` and `coachRain` stay bound to the shipped hand 雨, not the registry. `coachBrush` for a guide without coaching returns the generic 「{n}画目を お手本と 比べてみよう。」 with ruby; for no guide, a neutral result.

**Content checks.** `guideProblems()` (count vs ledger, integer points on the plane, self at least 96, ±8 jitter (mulberry32, fixed seed) at least 50, reverse order null or below 50) and `unapprovedGuides()` (served first). "Differently shaped" = some per-stroke error (order-strict `strokeErrors`) of the reversed ink against the guide is at least 0.1; guides whose reversed strokes are all within 0.1 are exempt. Also: every served order/write item's kanji has a guide. `scripts/content-check.mjs` prints the guide release section (served, then unserved groups) and fails `--release`.

**Deviations.** (1) The new scorer and registry tests were written alongside the implementation, not run red first for the scorer behaviours that the old code could not express (the registry did not exist); the pin test was captured green before any change. (2) A slanted 一 scores 24, not null (asserted below 50). (3) `content:release-check` still exits 1 because 31 provisional items are served, as before; the guide section passes. (4) Contract note for step 11: `strokeErrors` is exported from `brush.ts`; `register` is private and `registerGuidesForTest` is the test hook.
