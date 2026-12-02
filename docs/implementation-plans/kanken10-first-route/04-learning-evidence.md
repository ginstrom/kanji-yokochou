# Step 04: Learning evidence (`src/learning.ts`)

[Plan index](index.md) · [Design §5.4](../../designs/kanken10-first-route.md#54-evidence-rules-learningts) · [Design §5.8 migration](../../designs/kanken10-first-route.md#58-migration-progressts)

## 1. Identity and objective

Step 04. Add a pure module, `src/learning.ts`, that records learning evidence keyed by kanji and task (`KanjiSkill`). It counts exposure, hinted practice, unaided answers in a fresh context and misses separately, schedules reviews with the existing `scheduleReview`, and builds the initial learning state from a legacy save. Nothing calls it from the game yet: step 05 stores it in save v3, and steps 06, 07 and 09 call it.

## 2. Requirements and context

- **R5.** Learning evidence is keyed by kanji and task. Exposure, hinted practice, unaided answers in a fresh context, and misses are counted separately. Existing scene evidence, review dates and brush ranks are preserved.
- **Design §5.4 evidence rules** (restated in full):

| Event | Effect on `skills[kanji:task]` | Review |
| --- | --- | --- |
| A scene finishes (`complete()`) | `exposures++` and `lastSeen` for each `sceneKanji[id]` on the `read` task only | none |
| Brush「せんせいに みせる」 with a non-null score | `hinted++` on `{char}:order`, because the model is available on the desk | none |
| Practice item answered | `hinted++` if a hint was used or it took more than one try, otherwise `unaided++` only when the item was never answered before. A second miss adds `missed++`. | `scheduleReview(review, {hinted, retried}, day)` |
| Trial item `correct` | `unaided++` if the item ID had never been answered before | `scheduleReview(review, {hinted:false, retried:false}, day)` |
| Trial item `incorrect` | `missed++` | `scheduleReview(review, {hinted:false, retried:true}, day)`, due the next day |
| Trial item `unclear` | `exposures++` only. Scorer doubt is not evidence. | none |

  Old `reviews` (soil, water and so on) and `evidence[sceneId]` are left untouched. Step 4 of the roadmap reads both.
- **Exposure details.** `recordExposure` increments `exposures`, sets `firstSeen` when it is `null` (or to the smaller day) and sets `lastSeen` to the larger of the current value and `day`. It never touches `review`.
- **"Never answered before"** means `learning.items[item.id]` was absent *before* this call. Every `recordAnswer` call (all outcomes) then writes `items[item.id] = { day, outcome, hinted }` (latest per item). *Amended after review:* a record whose outcome is `unclear` does not count as answered, and an `unclear` call does not overwrite a `correct`/`incorrect` record.
- **Practice outcome mapping** (the caller in step 07 supplies these): a first-try correct answer arrives as `{ outcome: "correct", hinted: false, retried: false }`; a correct answer after one miss arrives with `retried: true`; a second miss arrives as `{ outcome: "incorrect", retried: true }` → `hinted++` (more than one try) **and** `missed++`.
- **Migration (§5.8, step 3).** `migrateLearning(p)`:
  - for every `evidence[sceneId]` entry, for each kanji in `sceneKanji[sceneId]`, adds one exposure on `${kanji}:read`, using `evidence[sceneId].day` for `firstSeen` (minimum) and `lastSeen` (maximum);
  - for each `c` of 雨・土・水 with `brush.practice[c]`, sets `hinted = brush.practice[c].cleared` on `${c}:order` (only when `cleared > 0`, so no empty records);
  - maps nothing to `unaided` on any task and sets no `review`, because no existing action supports that claim.
- Pure module: no DOM, no assets, no storage, no wall clock. Every function takes an explicit `day`.

## 3. Dependencies and prerequisites

- **Step 01** (done before this): `npm test` runs Vitest on `src/**/*.test.ts` (Node environment; import `describe`, `it`, `expect` from `"vitest"`).
- **Step 03** produces, and this step consumes unchanged:
  - `src/curriculum.ts` (C3): `kanji10`, `Kanji10`, `tasks`, `Task`, `KanjiSkill = \`${Kanji10}:${Task}\``, and `sceneKanji: Record<SceneId, Kanji10[]>`:
    `plant [土,水]` · `sprout [雨,水,休]` · `parkClosed [雨,犬,休]` · `parkInside [雨,犬]` · `paint [白,赤,花,一]` · `reviewDry [土,水]` · `reviewWet [雨,土,水,休]` · `reviewParkInside [雨,休]` · `reviewParkClosed [雨,休]` · `reviewPaint [青,白,花,二]` · `reviewPaintAgain [赤,青,花,一]`.
  - `src/curriculum-items.ts` (C4): `Pool = "practice" | "trial" | "mock"`, `ItemId = \`${"p" | "t" | "m"}10-${Task}-${string}\``, `Item` (with `id`, `kanji`, `task`, `pool`), `itemById(id)`.
- **Existing code:** `src/reading.ts` exports `Review { due; lastDay; streak }` and `scheduleReview(previous: Review | undefined, attempt: { hinted; retried }, day): Review` (hint or retry → due next day, streak 0; unaided stretches 1 → 3 → 7 days; same-day repeat returns `previous`). `src/brush.ts` exports `BrushCharacter`, `brushCharacters`, `BrushProgress` (`practice: Partial<Record<BrushCharacter, { cleared; best }>>`). `src/progress.ts` exports `Progress` **version 2** (its `evidence: Partial<Record<SceneId, ReadingEvidence>>`, where `ReadingEvidence` has `variant`, `day`, `hinted`, `retried`).
- **Save v3 does not exist yet** (step 05). Type `migrateLearning`'s input structurally from the existing v2 fields: `Progress["evidence"]` refers to the current v2 type (same shape in v3), and `brush: BrushProgress`. Do not import or assume any v3 field.

## 4. Scope and implementation guidance

**Create `src/learning.ts`** with contract C5 exactly:

```ts
export type Outcome = "correct" | "incorrect" | "unclear";
export interface SkillRecord { exposures: number; firstSeen: number | null; lastSeen: number | null;
  hinted: number; unaided: number; missed: number; review: Review | null }
export interface LearningState {
  skills: Partial<Record<KanjiSkill, SkillRecord>>;
  items: Partial<Record<ItemId, { day: number; outcome: Outcome; hinted: boolean }>>;
}
export function emptyLearning(): LearningState;
export function recordExposure(learning: LearningState, skill: KanjiSkill, day: number): void;
export function recordBrushScored(learning: LearningState, character: BrushCharacter): void;   // hinted++ on `${c}:order`, no review
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number): void;
export function migrateLearning(p: { evidence: Progress["evidence"]; brush: BrushProgress }): LearningState;
export function validLearning(value: unknown): boolean;
```

Guidance:

- A missing skill record starts as `{ exposures: 0, firstSeen: null, lastSeen: null, hinted: 0, unaided: 0, missed: 0, review: null }`. Pass `review ?? undefined` to `scheduleReview`.
- `recordAnswer` branches on `item.pool`: `"trial"` follows the three trial rows (ignore `result.hinted`/`retried` for trial review: correct → `{false,false}`, incorrect → `{false,true}`, unclear → `exposures++` only, no review); `"practice"` follows the practice row. `"mock"` is out of scope (step 6 of the roadmap): treat like trial or throw; document the choice in the execution record.
- `validLearning`: object with `skills` and `items` records; every skills key is a valid `KanjiSkill` (a `kanji10` member + `:` + a `tasks` member); counts are non-negative safe integers; `firstSeen`/`lastSeen` null or safe integers; `review` null or `{ due, lastDay, streak }` with integer fields and `0 ≤ streak ≤ 3` (same as `validProgress` in `progress.ts`); `items` values have an integer `day`, a valid `Outcome` and boolean `hinted`. Do **not** reject unknown item IDs here; step 05 sanitizes them (C6). Do check that item keys are strings matching the `ItemId` pattern.
- Do not modify `reading.ts`, `progress.ts`, `scenes.ts` or `brush.ts`. Do not wire anything into `main.ts` (step 09) or the save (step 05).

**Exclusions:** no UI, no persistence, no changes to old `reviews`/`evidence` semantics.

## 5. Verification

Write tests first in `src/learning.test.ts`:

1. One test per §5.4 row:
   - exposure: `recordExposure` twice on different days → `exposures 2`, `firstSeen` the earlier, `lastSeen` the later, `review null`;
   - brush scored: `recordBrushScored(l, "雨")` → `雨:order.hinted 1`, no review, no other skill touched;
   - practice: hinted → `hinted++` and review due `day + 1`; retried correct → `hinted++`; first-try correct on a new item → `unaided++` and review due `day + 1` (streak 1); second miss (`incorrect`, retried) → `hinted++` and `missed++`;
   - trial correct (new item) → `unaided 1`, review `{ due: day + 1, lastDay: day, streak: 1 }`;
   - trial incorrect → `missed 1`, review due `day + 1`, streak 0;
   - trial unclear → `exposures 1` only, `review null`, `unaided 0`, `missed 0`.
2. Repeat item: answering the same trial (and practice) item ID correctly a second time on a later day does **not** raise `unaided`, but still updates `review` and `items[id].day`.
3. Review stretching: three unaided trial-correct answers on three different new items for the same skill on days 100, 101, 104 give due dates 101, 104, 111 (streaks 1, 2, 3).
4. `items[id]` holds the latest `{ day, outcome, hinted }` after each call.
5. `migrateLearning`: fixture with `evidence.plant {day 100}`, `evidence.sprout {day 101}`, `evidence.paint {day 102}` and `brush.practice { 雨: {cleared: 2, best: 0}, 土: {cleared: 0, best: 40} }` → `土:read` exposures 1 (100/100), `水:read` exposures 2 (first 100, last 101), `雨:read` and `休:read` exposures 1 (101), `白/赤/花/一:read` 1 (102), `雨:order.hinted 2`, no `土:order` record, every `unaided` 0, every `review` null. An empty-evidence, empty-brush input returns `emptyLearning()`. The input objects are not mutated.
6. `validLearning`: accepts `emptyLearning()` and the migrated fixture; rejects a bad skill key (`"猫:read"`, `"雨:draw"`), a negative count, a non-integer day, `streak: 4`, an unknown outcome, a non-object.

Commands (from the repo root):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "04 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "04 engineer" -- npm run check
```

Both exit 0. Optionally confirm `node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"` still passes (this step changes no existing module).

## 6. Completion criteria

- [x] `src/learning.ts` exports exactly the C5 contract and imports only types/values from `curriculum.ts`, `curriculum-items.ts`, `reading.ts`, `brush.ts` and the `Progress` type.
- [x] `src/learning.test.ts` covers every §5.4 row, repeat items, review stretching, migration and validation; `npm test` and `npm run check` pass (runlog IDs recorded below).
- [x] No other source files changed.
- [x] Committed as `Step 04: Learning evidence`; index row 04 set to `done` with the commit hash.

## 7. Execution record

Engineer (sonnet), 2026-12-02. Orchestrator accepted planner defaults Q1-Q16.

- Housekeeping commit 556fbb1 first (step 03 log line; read gap 72 to 73 in the content appendix and 03 task file; content-check note removed; the code comment in `curriculum.test.ts` reworded). The design `kanken10-first-route.md` §5 contains no "72", so nothing changed there.
- Added `src/learning.ts` (C5) and `src/learning.test.ts` (19 tests). Tests and code were written in one pass, so a separate red run was not recorded.
- Results: `npm test` 75 passed (runlog #40, before the final rename); `npm run check` exit 0 (#41); final reruns and `npm run build` recorded in the report. `model-regressions.mjs` run (see report).
- Decisions: `"mock"` items follow the trial rules. Practice `unclear` is exposure only, like trial. Practice `incorrect` always adds `missed++`; `hinted++` when hinted or retried; review uses the caller's `{hinted, retried}`. `hinted` is stored on `items[id]` from `result.hinted`. `validLearning` checks item keys against `/^[ptm]10-(read|write|order|count)-.+$/`.
- Later steps: `recordAnswer` expects the step 07 caller to pass `retried: true` on a second miss.
- Final runs (state `556fbb1` + working tree, committed as `1abd4de`): `npm test` 75 passed (runlog #42), `npm run check` exit 0 (#43), `npm run build` exit 0 (#44). `model-regressions.mjs` was run outside runlog; no ID. Review round 1 (reviewer at `aae0998`): `npm test` 75 passed (#45), `npm run check` exit 0 (#46); verdict clean.
- Follow-up in step 05 housekeeping (orchestrator decision on a review finding): an `unclear` outcome no longer counts as a prior answer for the first-unaided rule, and never overwrites a real answer in `items[id]`. Added tests: unclear-then-correct raises `unaided` (trial and practice); correct-unclear-correct raises it once; practice hinted-then-unaided does not; `mock` follows the trial rules; trial `correct` ignores `result.hinted`/`retried`. The `as never` fixture casts were removed.
