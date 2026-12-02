# Step 10: Stroke guide registry and scorer fixes

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.1, §5.5, §3, §6 · [Architecture](../../architecture/minigame-progression.md)

## 1. Identity and objective

**Step 10.** Move stroke guides out of `brush.ts` into a registry under `src/strokes/`, widen `BrushCharacter` to `Kanji10`, and make the scorer work for any guide shape (thin kanji such as 一, many-stroke kanji such as 森). Add the guide content checks to `content:check` and `content:release-check`. After this step the game plays exactly as after step 09 (only 雨・土・水 have guides), every 雨・土・水 score is unchanged, and step 11 can add the 77 KanjiVG guides by registering data only.

## 2. Requirements and context

- **R10 (registry part).** Every kanji will have an ordered stroke guide on the 400-unit plane, with stroke-number positions and per-stroke coaching. 雨・土・水 keep their hand-authored guides, moved verbatim into `src/strokes/hand.ts` (project-owned). The other 77 arrive in step 11 as one derived data file.
- **R12 (check part).** A content check proves: each guide's stroke count equals the ledger count (`ledger[k].strokes`); every point lies on the plane (0–400 integers); each guide scores ≥ 96 against itself; a jittered copy still clears D (≥ 50); every guide has a `reviewStatus`, and the release check fails while any served guide is not `approved`.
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

- **Step 09 done** (slice 1 verified). The 習字 adapter, wall and quests exist.
- **Step 04 (contract C5, excerpt):** `src/brush.ts` exports `export function hasGuide(kanji: Kanji10): boolean;   // slice 1: 雨・土・水; step 10 makes it registry-based`; `src/curriculum-items.ts` exports `practiceWriteItem(kanji: Kanji10): WriteItem | undefined`; `src/curriculum.ts` exports `kanjiReading(kanji: Kanji10): string` (first kun, else on, okurigana removed).
- **Step 05 (contract C6, excerpt):** `export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)`. The wall's `playable` uses the same check. Once `hasGuide` reads the registry, the wall and queue pick up new guides automatically (step 11).
- **Step 02 (contract C2, excerpt):** `practiceRanks`, `PracticeRank` and `RankProgress` live in `src/ranks.ts`; `brush.ts` re-exports `practiceRanks`/`PracticeRank`.
- **Existing at `e01fb12`, inspected** (later steps may have edited these files; re-grep before changing): `src/brush.ts` defines `brushCharacters = ["雨", "土", "水"]`, `BrushCharacter`, `rainGuide`, `brushLessons: Record<BrushCharacter, { reading; guide; turns; coaching }>`, private `bounds`, `normalize`, `samples`, `shapeErrors`, `matchedErrors`, `scoreErrors`, `strokeError`, and exports `confidentRain`, `coachRain`, `coachBrush`, `brushScore`, `shapeScore`, `strokeCountMismatch`, `validInk`, `validBrush` (keyed checks via `validCharacters` against `brushCharacters`), `plane = 400`, `minExtent = plane * 0.28`.
- **Call sites of `BrushCharacter` / `brushCharacters` / `brushLessons` seen at `e01fb12`** (counts per file): `brush-desk.ts` 12, `brush.ts` 29, `curriculum-items.ts` 5 (`WriteItem.answer: BrushCharacter`, `OrderItem.kanji: BrushCharacter`), `content-check.ts` 2, `learning.ts` 4 (`recordBrushScored`, `migrateLearning` loops `brushCharacters`), `neighborhood.ts` 3 (`brushNames: Record<BrushCharacter, string>` for quest chips — removed by step 08 if chips are gone), `main.ts` 3, `quests.ts` 10 (chips and `lowestBrush`, replaced in step 08), `trial-view.ts` 8 (`brushLessons[item.kanji].guide` for order number buttons and the order model, `brushLessons[item.answer].guide` for the write peek, `brushLessons[model as BrushCharacter].guide` for the result model, `brush: (character: BrushCharacter, mode) => void` dep), `trial.ts` 2, plus tests `brush.test.ts` 11, `curriculum-items.test.ts` 2, `quests.test.ts` 3, `trial.test.ts` 5, `trial-errand.test.ts` 3.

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
// src/strokes/index.ts
export function guideFor(kanji: Kanji10): StrokeGuide | undefined;
export function guidedKanji(): Kanji10[];       // ledger order
// src/brush.ts
export type BrushCharacter = Kanji10;           // widened; handCharacters = ["雨", "土", "水"] replaces brushCharacters
export function hasGuide(kanji: Kanji10): boolean;   // guideFor(kanji) !== undefined
// src/content-check.ts
export function guideProblems(): string[];      // count = ledger strokes; points on plane; self ≥ 96; jitter ±8 (fixed seed) ≥ 50;
                                                // reversed order null or < 50 where ≥ 2 differently shaped strokes
export function unapprovedGuides(): Kanji10[];  // listed and failing by content:release-check
```

`brushLessons` is removed; callers use `guideFor(k)!.strokes`. 雨・土・水 scores are unchanged by the scorer fixes (regression test).

### Files

| File | Change |
| --- | --- |
| `src/strokes/types.ts` (new) | `StrokeGuide` (C9). Type imports only (`Ink`, `Point` from `brush.ts`, `ReviewStatus` from `curriculum.ts`); avoid a runtime cycle with `brush.ts` (types-only import, or move `Point`/`Stroke`/`Ink` into `strokes/types.ts` and re-export them from `brush.ts`). |
| `src/strokes/hand.ts` (new) | `handGuides` for 雨・土・水: strokes (from `rainGuide` and the current `brushLessons` entries), `turns` (雨 `{ 2: 1 }`, 水 `{ 0: 2, 1: 1 }`, 土 `{}`), `coaching` (土・水 lines verbatim; 雨 `[]`, its coaching stays in `coachRain`), `numbers: null`, `types: null`, `source: "hand"`, `reviewStatus: "approved"`. Points byte-identical to today. |
| `src/strokes/index.ts` (new) | `guideFor`, `guidedKanji`. A private `register(guides)` merge point that step 11 extends with the KanjiVG JSON. Cache normalised samples per kanji lazily (not all 80 at module load). |
| `src/brush.ts` (existing) | `BrushCharacter = Kanji10`; export `handCharacters` (replaces `brushCharacters`); `hasGuide` reads the registry; remove `brushLessons` and `rainGuide` export (or keep `rainGuide` as a re-export of `handGuides.雨.strokes` if tests use it). Scorer functions take `Kanji10` and read `guideFor`; they return `null` (or for `coachBrush`, a neutral result) for a kanji with no guide. Implement the size check and normalisation changes above. `coachBrush` uses hand coaching when `coaching` is non-null, `coachRain` for 雨; for a guide with `coaching: null` return the generic line 「{n}かくめを おてほんと くらべてみよう。」 (design §4.3 "other" row; step 11 adds the type table). `validBrush` key checks accept any `Kanji10` (drafts, sheets' `character`, `character`). |
| `src/brush-desk.ts` (existing) | Model, なぞり overlay, low-confidence overlay and stroke numbers read `guideFor(k)`; numbers from `guide.numbers ?? stroke starts`. Reading for ruby from `kanjiReading` (C5), not `brushLessons[k].reading`. |
| `src/trial-view.ts`, `src/trial.ts`, `src/curriculum-items.ts` (existing) | Replace `brushLessons[...]` with `guideFor(...)!.strokes`; `OrderItem.kanji` and `WriteItem.answer` become `Kanji10` (trial items still only use 雨・土・水; content check below asserts every order/write item's kanji has a guide). |
| `src/learning.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts` (existing) | Follow the type widening; any remaining loop over `brushCharacters` becomes `handCharacters` (migration code) or `guidedKanji()` (UI), as fits. |
| `src/content-check.ts`, `scripts/content-check.mjs` (existing) | `guideProblems()` included in `contentProblems()` output (or printed and counted alongside it); `unapprovedGuides()` printed and failing in `--release` mode next to `unapprovedServedItems()`. Also: every served order/write item's kanji has a guide. The coverage report gains a line 「guides: n/80」. |
| Tests | `src/strokes/strokes.test.ts` (new): registry, hand guides equal the old data, `guidedKanji()` = `["雨", "土", "水"]` in ledger order. `src/brush.test.ts`: score-pinning regression, 一-shaped and tall synthetic guides (registered through a test-only hook or tested via the pure scoring helpers), size check per axis. `src/content-check.test.ts`: `guideProblems()` empty for shipped data; each failure kind detected on a doctored guide; `unapprovedGuides()` empty now and lists a `provisional` test guide. |

### Guidance and invariants

- **Capture before change.** First commit nothing; write the score-pinning test against the current code, run it green, then refactor and change the scorer with it still green. Record both run IDs.
- Synthetic thin and tall guides for the scorer tests: 一 as one horizontal stroke `[{x:60,y:200},{x:340,y:200}]`; a 1-stroke vertical; a 3-stroke 川-like guide. Assert: the guide itself scores ≥ 96; a ±8 jitter ≥ 50; a written 一 of width 200 px and height 6 px is not rejected by the size check; a 一 of width 60 px is rejected.
- `hasGuide` must stay cheap (it is called for 80 wall cells per render).
- Exclusions: no KanjiVG data, importer, vendoring or type-based coaching table (step 11); no credits (step 12); no new write prompts (step 13). No UI change is expected; the wall still shows 77 じゅんびちゅう cells.

## 5. Verification

Write tests first (Vitest, explicit inputs).

- Score pinning for 雨・土・水 (brushScore, shapeScore, coachBrush message and index, strokeCountMismatch) identical before and after.
- Registry: `guideFor("雨")` equals the old 雨 data; `guideFor("火")` is `undefined`; `hasGuide("火")` false; `guidedKanji()` ledger order.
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

**Manual check:** `npm run build && npm run preview`; in mobile Chromium (Pixel 7) with a Playwright script under `$(git rev-parse --git-common-dir)/orchestrator/`, open 習字 on 雨, 土 and 水: the model, なぞり overlay and stroke numbers render as before, writing the guide in model order clears D, and the wall still shows 3 playable and 77 じゅんびちゅう cells. Also start the trial and confirm order-item number buttons and the write peek model still draw. Stop the server.

## 6. Completion criteria

- [ ] Contract C9 exported exactly as written; `brushLessons` removed and every call site migrated.
- [ ] 雨・土・水 score-pinning test green before and after the change (run IDs recorded).
- [ ] Size check and normalisation changes implemented and tested on thin and tall synthetic guides.
- [ ] `guideProblems()` and `unapprovedGuides()` wired into `content:check` / `content:release-check`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass; release check unchanged apart from the new guide section (runlog IDs recorded).
- [ ] Manual browser check done; no visible change.
- [ ] Index row 10 set to `done` with the commit hash; commit `Step 10: Stroke guide registry and scorer fixes`.

## 7. Execution record
