# Step 03: Trial and errand items grade cards

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.2, §5.3, §6, §2.4 AC4 · [Architecture](../../architecture/minigame-progression.md) §5.1, §5.2, §7

## 1. Identity and objective

**Step 03.** Make the shared scheduler cards the only review schedule for kanji skills. After this step, a trial item, mock item or errand practice item answered through `recordAnswer` grades the matching `srs.cards[kanji:task]` card (outside the session, never due today) and no longer writes `SkillRecord.review`. Evidence counting (`exposures`, `hinted`, `unaided`, `missed`, `items`) is unchanged. A test proves the trial's own outputs are byte-identical whether or not `srs`, `ranks` and `wallet` hold state (AC4). No UI changes.

## 2. Requirements and context

- **Design §5.2, "Outside callers".** Trial and errand practice items call `gradeCard` with `inSession: false`: correct unhinted → good; hinted or retried → hard; incorrect → again (due tomorrow, as `scheduleReview` does today). `unclear` changes nothing.
- **Architecture §5.2 / design §5.11.** `SkillRecord.review` is superseded by `srs` cards. Step 02 migrated it into cards; from this step on nothing writes it. It stays in the save (validated as today) until v5 drops it (step 16).
- **R8 / trial isolation (shared constraint).** `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`. `startRun`, `answerItem`, `finishRun`, `passes` and `grantCollar` read none of `srs`, `ranks`, `wallet`, `grants`, `inventory`, `placements`. Trial items only *write* to cards (design §6: "Trial and errand items additionally grade cards (write-only)").
- **AC4 (trial part).** The trial fields (`trial`, `trials`, `badges`, `chapter`, `errand`) after `startRun` / `answerItem` / `finishRun` are byte-identical with and without srs, ranks and wallet state.
- **Evidence honesty is unchanged** (first-route C5 rules): trial `unclear` → `exposures++` only; trial `correct` → `unaided++` only if the item had no prior real answer; trial `incorrect` → `missed++`; practice → `hinted++` if hinted or retried, else `unaided++` only if never answered; `missed++` on `incorrect`. An `unclear` never replaces a real answer in `items`.
- **Planner default PD4.** `recordAnswer` takes `srs: SrsState | null`; `trial.ts` passes `p.srs`; `play.ts` (step 04) passes `null` and grades the card itself, so a minigame visit is graded once.
- **`srs.done`** is the two-tab commit counter for minigame commits only. Grading from items here must not change it.

### Contract C4 (produce exactly this) — `src/learning.ts`

```ts
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number, srs: SrsState | null): void;
```

`SkillRecord.review` is never written again (left in place until v5 drops it). When `srs` is a state, a non-`unclear` answer also grades `srs.cards[`${kanji}:${task}`]` with `gradeCard(card, grade, day, { inSession: false })`, where `grade = practiceGrade(result)` for practice items and `practiceGrade({ outcome, hinted: false, retried: outcome === "incorrect" })` for trial and mock items. `srs: null` records evidence only (used by `play.ts`, which grades the card itself). `trial.ts` passes `p.srs` (a `Progress` field, no scheduler import). Grading here does not change `srs.done` (only minigame commits do).

## 3. Dependencies and prerequisites

- **Step 01 (contract C1, `src/scheduler.ts`), consumed here:**

```ts
export type Grade = "again" | "hard" | "good" | "easy";
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export function emptySrs(day: number): SrsState;
export function gradeCard(card: Card | undefined, grade: Grade, day: number, opts: { inSession: boolean }): Card;
export function practiceGrade(result: { outcome: Outcome; hinted: boolean; retried: boolean }): Grade | null;
//   correct & !hinted & !retried → good; correct otherwise → hard; incorrect → again; unclear → null
```

`gradeCard` with `inSession: false` never schedules a card due today (`again` → due day + 1), and applies the same-day guard (a second non-again grade on the same `lastDay` cannot lengthen the interval). The guard applies only while the card's `due > day`; a card already due today again (after `again`) is graded normally ([step 01 execution record](01-scheduler.md#7-execution-record)).

- **Step 02 (contract C3):** `Progress` is v4 and carries `srs: SrsState`, `ranks: Ranks`, `grants`, `wallet: Wallet`, `inventory: Inventory`, `brush.study`. `newProgress()` returns v4 with `srs = emptySrs(day)`-shaped state. Fixtures for v4 saves exist in `src/test-support/fixtures/saves.ts`.
- **Existing code (inspected at `e01fb12`):**
  - `src/learning.ts` `recordAnswer(learning, item, result, day)` writes evidence and `record.review = scheduleReview(...)` (line ~77). `recordBrushScored`, `recordExposure`, `recordSceneExposure`, `migrateLearning`, `validLearning` are unchanged by this step.
  - `src/trial.ts` calls `recordAnswer` twice: the trial path (around line 209, `{ outcome, hinted: false, retried: false }`) and the practice errand path (around line 421, `{ outcome, hinted: pending.hinted, retried: pending.tries > 0 || !correct }`). Both have `p: Progress` in scope.
  - `src/reading.ts` `scheduleReview` stays; it still drives the legacy scene `progress.reviews` (soil, water, …), which this step does not touch.
- No other prerequisites. No network, no new dependencies.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/learning.ts` (existing) | C4 signature; drop the `record.review = scheduleReview(...)` write; when `srs` is non-null and the outcome is not `unclear`, grade the card as C4 says. May import from `scheduler.ts` (`gradeCard`, `practiceGrade`, type `SrsState`). Keep every evidence rule identical. |
| `src/trial.ts` (existing) | Pass `p.srs` as the fifth argument at both `recordAnswer` call sites. No new imports (the `srs` field comes through the `Progress` type). Nothing else changes. |
| `src/learning.test.ts`, `src/trial.test.ts`, `src/trial-errand.test.ts` (existing) | Update existing calls to pass `null` (or a state where the test is about cards); add the tests below. Existing evidence assertions keep their values; assertions that a `review` was scheduled are replaced by card assertions. |
| `src/trial-isolation.test.ts` (new, or inside `trial.test.ts`) | AC4 byte-identity test. |

### Guidance and invariants

- Card key is `` `${item.kanji}:${item.task}` `` (a `KanjiSkill`). Pass the existing card or `undefined` to `gradeCard` and store the result.
- Trial and mock pools use the trial mapping (`hinted: false`, `retried: outcome === "incorrect"`): correct → good, incorrect → again. Practice pool uses `practiceGrade(result)` directly.
- `unclear` grades nothing and writes no card (`practiceGrade` returns null).
- Do not touch `srs.done`, `srs.intro`, `ranks`, `wallet`, `grants`.
- `SkillRecord.review` stays in the type and validator (old saves still hold it); it is simply no longer written. Existing `review` values are preserved untouched.
- Nothing reads `SkillRecord.review` for decisions today (`suggest`, quests and the trial read evidence counts only); confirm with a grep and note any reader you find in the execution record rather than redesigning it.
- Exclusions: no `play.ts`, no desk or UI change, no scheduler changes (if C1 behaviour looks wrong, record it as a blocker instead of editing `scheduler.ts`), no change to legacy scene `reviews`.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()` where storage is involved, explicit `day` values, no wall clock).

**Unit tests (`learning.test.ts`):**
- Practice item, correct, not hinted, not retried, with `srs = emptySrs(10)`: card created as `gradeCard(undefined, "good", 10, { inSession: false })`; evidence `unaided++` as before.
- Practice correct + hinted → card graded `hard`; practice correct + retried → `hard`; practice incorrect → `again`, card `due === day + 1` (never today).
- Trial item correct → `good`; trial item incorrect → `again`, due day + 1; mock item follows the trial mapping.
- `unclear` (trial or practice): no card created or changed (card JSON identical), `exposures++` only.
- `srs: null`: evidence identical to the state case; `srs` untouched (no card).
- No call writes `SkillRecord.review`: a record that had `review` keeps the identical value; a new record has `review: null`.
- `srs.done` is unchanged by every call.
- Same-day: a second correct practice answer on the same day does not lengthen the card (guard from C1).

**Trial and errand tests (`trial.test.ts`, `trial-errand.test.ts`):**
- After `answerItem` on a trial item (correct and incorrect), `p.srs.cards[kanji:task]` exists with the expected grade outcome.
- After an errand practice answer (first-try correct; correct after a miss; hinted), the card is graded good / hard / hard.
- Every existing trial and errand assertion still passes unchanged.

**AC4 trial isolation test:**
- Build two v4 saves from the same fixture: A with empty `srs`, `ranks`, `wallet` (as `newProgress()` gives); B with populated state (several cards with varied `due`/`ease`, `ranks.shuji` with 雨 at B, `wallet.earned` 30 / `spent` 10, some `grants`). Run the same scripted sequence on both: `startRun`, a fixed list of `answerItem` calls (correct, incorrect, a writing answer, an `unclear`/`giveUpUnclear` if available), `finishRun`. Assert `JSON.stringify` of `{ trial, trials, badges, chapter, errand }` is identical between A and B after each call.
- A static check (test or grep in the test) that `src/trial.ts` has no import from `./scheduler`, `./ranks`, `./play`, `./rewards`, `./catalog` or `./garden`.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "03 engineer" -- npm test
$R run --label "03 engineer" -- npm run check
$R run --label "03 engineer" -- npm run build
$R run --label "03 engineer" -- npm run content:check
```

**Manual check (short):** with `npm run dev`, play an errand practice item or one trial item, then confirm in `localStorage["kanji-no-sanpo:save"]` that `srs.cards` has the item's `kanji:task` card and the skill's `review` did not change. No browser QA script is needed for this step (no UI change).

## 6. Completion criteria

- [ ] Contract C4 implemented exactly (signature, no `review` writes, card grading by pool, `srs: null` evidence-only, `srs.done` untouched).
- [ ] Both `trial.ts` call sites pass `p.srs`; `trial.ts` has no new imports.
- [ ] All tests above pass, including the AC4 isolation test; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Any reader of `SkillRecord.review` found is listed in the execution record.
- [ ] Index row 03 set to `done` with the commit hash; commit `Step 03: Trial and errand items grade cards`.

## 7. Execution record

Engineer (sonnet), 2026-12-03, base `20db9d5`.

- Red: runlog #304 (`vitest run` on the three test files): 15 failures, all for the missing card grading and the old `review` write. Green: #305 `npm test` (452 passed), #309 after the test-import fix (452 passed); #310 `npm run check`, #311 `npm run build`, #308 `npm run content:check` all exit 0. (#306 and #307 failed `tsc` on a `node:fs` import in my test; replaced with a Vite `?raw` import.)
- `recordAnswer` has the C4 signature; the `review` write and the `scheduleReview` import are gone; practice items use `practiceGrade(result)`, trial and mock items the trial mapping; `unclear` and `srs: null` write no card. `trial.ts` changed only by passing `p.srs` at both call sites (no new imports; the static import test in `trial.test.ts` guards this).
- Tests: old `review` assertions in `learning.test.ts`, `trial.test.ts` and `trial-errand.test.ts` were replaced by card or `review: null` assertions; the "stretches reviews over three new items" test was removed (that schedule no longer exists). The AC4 test lives in `trial.test.ts` (describe "card grading and isolation"), using `v4FullSave()` srs, ranks, wallet and grants for state B and a plain planted `newProgress()` for A; it compares the trial fields after startRun, every answer (including a failed writing path) and finishRun.
- Readers of `SkillRecord.review`: none for decisions. Only `validLearning` (validation) and `progress.ts:99` (step 02 migration into cards) read it.
- Deviation: the index row carries no commit hash because the single step commit cannot name itself; the orchestrator can add it. No manual `npm run dev` localStorage check was done (no browser in this run); the tests cover the same path.
