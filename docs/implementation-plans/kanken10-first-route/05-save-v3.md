# Step 05: Save v3, trial state types and the `trial` place

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) §5.3, §5.8, §4.4, §6 · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 05.** Move the save to version 3 under both existing keys, add the trial, badge, errand and learning fields, and create `src/trial.ts` with the trial state **types and validators only** (rules come in steps 06–07). After this step, every legacy v1/v2 save and every v3 save loads, validates, round-trips and is sanitized against the current item bank. Nothing in the game sets `place = "trial"` yet.

## 2. Requirements and context

- **R13.** The save moves to version 3 under `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save`. Legacy v1 and v2 saves migrate and keep garden dates, dialogue (`street.greetingLine`, `metMugi`), reviews, rewards (raincoat, mailbox, `homeDoor`), paintings, brush ranks, drafts, sheets and discoveries. The furigana (`kanji-no-sanpo:furigana`), sound (`kanji-no-sanpo:sound`) and playtest clock keys are never touched.
- **R5 (migration part).** Existing scene evidence, review dates and brush ranks are preserved; `learning` is seeded by `migrateLearning` (step 04).
- **R6 (state part).** The active run's order, responses, current item and in-progress answer (`pending`) are saved so a reload resumes exactly.
- **AC7.** Fixtures for v1 (each stage), v2 (fresh, mid-greeting, planted, delivered with brush sheets and ranks, chapter 9 preview) and v3 load. Save, reload and compare preserve every listed field. An unreadable save is backed up before anything overwrites it (the backup helper already exists from step 02; this step must keep it on every failure path, including v3 validation failures).
- **Design §5.8, `readProgress` order:**
  1. **v1:** run the existing v1 → v2 builder.
  2. **v2:** validate with the existing `validProgress` and apply the existing normalization (defaults for `painterPreview`, `chapter`, `homeDoor`, `introSeen`, `mapOpen`, `readBrush`, `street`).
  3. **Upgrade:** `upgradeToV3` adds `studyGrade: 10`, `trial: null`, `trials: {}`, `badges: {}`, `errand: null`, `learning: migrateLearning(p)`, sets `version: 3`.
  4. **v3:** validate the v2-shaped fields with the same checks (with `places` now including `"trial"`) and the v3 fields with `validLearning`, `validTrialState`, `validTrialRecords`, `validBadges`, `validErrand`; then sanitize unknown item IDs.
- **A4.** A v2 save with `chapter: 9` (hand-edited or old test data) keeps `chapter: 9` and gets empty `badges`. The map never regresses; only *earning* 9 without a badge is forbidden.
- **§4.4 content update.** `readProgress` keeps learning records for known item IDs and drops unknown ones. An active run (`trial`) containing an unknown ID is discarded and the player sees「おためしを はじめから にしたよ。」. Finished runs (`trials`) are kept as they are.
- **§6 rollback.** v3 is one-way. An older build that opens a v3 save fails validation; the step 02 backup (`${key}:unreadable`) protects it. The backup must ship with v3 — it already exists, keep it wired.
- **§5.3 notes.** `pending` is reset at each item. Ink caps (32 strokes × 161 points) and `validInk` are reused from `brush.ts`; two stored writing inks per run keep the save well under 100 KB. The quest log adds **no** save fields. `studyGrade` is stored but never read by grants (A3).
- **Plan defaults** (index "Open questions"):
  - **Q5:** `Pending` carries `hinted: boolean` (plan addition so practice hints survive reload).
  - **Q7:** `readSave()` returns `{ progress, trialReset }`; `readProgress()` wraps it.
  - **Q8:** unknown IDs are filtered from `errand.items`; an errand left with no items becomes `null`.

## 3. Dependencies and prerequisites

- **Step 02 (done before this):** `src/progress.ts` exports `unreadableSuffix = ":unreadable"` and `backupUnreadableSave(storage: Storage, key: string): void`; `main.ts` calls it in the initial-load and `storage`-listener catch paths and shows「きろくを よめなかったよ。まえの きろくは のこして あるよ。」.
- **Step 03:** `src/curriculum.ts` (`Kanji10`, `kanji10`, `Task`, `tasks`, `KanjiSkill`, `sceneKanji`) and `src/curriculum-items.ts` (`ItemId`, `Item`, `itemById`, `trialSlots`).
- **Step 04 (contract C5, `src/learning.ts`):**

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

- **Step 01:** `npm test` (Vitest) and `src/test-support/memory-storage.ts` → `memoryStorage(initial?: Record<string, string>, options?: { failWrites?: boolean }): Storage`.
- **Step 02 contract C2 (copied unchanged):** `strokeCountMismatch(character, ink): number | null` in `brush.ts`; `unreadableSuffix`, `backupUnreadableSave(storage, key)` in `progress.ts`; S4 copy「きろくを よめなかったよ。まえの きろくは のこして あるよ。」.

**Existing code (inspected at `73e9f7e`):** `src/progress.ts` has `Progress` version 2, `newProgress`, `validProgress` (private), `readGarden`, `readProgress` (v1 builder + v2 normalize, throws otherwise), `writeProgress` (single `setItem` of the whole object). `src/brush.ts` has a private `validInk` and the caps `maxStrokes = 32`, `maxPoints = 161`, `plane = 400`. `src/street.ts` `canVisit` returns `isStreetOpen(progress.garden)` in its `default` branch. `src/main.ts` `activeScene()` switches over every `Place`; `render()` decides `onMap` as `progress.mapOpen || !canVisit(progress.place, …)`.

## 4. Scope and implementation guidance

### Contract C6 (produce exactly this)

`src/progress.ts`: `places` appends `"trial"`. `Progress` becomes the v3 shape (design §5.3): `version: 3`, all v2 fields, plus `studyGrade: 10`, `learning: LearningState`, `trial: TrialRun | null`, `trials: Partial<Record<TrialId, TrialRecord>>`, `badges: Partial<Record<BadgeId, { day: number; run: number }>>`, `errand: Errand | null`. New exports: `upgradeToV3(p)`, `readSave(storage, key, day): { progress: Progress; trialReset: boolean }`; `readProgress(storage, key, day)` stays and returns `readSave(...).progress`. `src/brush.ts` exports `validInk`.

`src/trial.ts` (types and validators created in 05, rules added in 06–07):

```ts
export const trialId = "trial-k10-town"; export type TrialId = typeof trialId;
export const collarBadge = "collar-10";   export type BadgeId = typeof collarBadge;
export interface TrialResponse { outcome: Outcome; answer: string; score: number | null; ink?: Ink; day: number }
export interface Pending { tries: number; deferred: boolean; uncertain: boolean; draft: Ink; tiles: string[]; choice: number | null; hinted: boolean }
export interface TrialRun { kind: "trial" | "practice"; trial: TrialId; run: number; order: ItemId[]; current: number;
  responses: Partial<Record<ItemId, TrialResponse>>; pending: Pending; restSeen: boolean; startedOn: number }
export interface TaskTally { correct: number; total: number; unclear: number }
export interface TrialRecord { runs: number; lastFinishedOn: number | null; passedOn: number | null;
  last: Record<Task, TaskTally> | null; variantsSeen: Partial<Record<string, Partial<Record<ItemId, number>>>>;
  lastRun: Pick<TrialRun, "order" | "responses"> | null }
export interface Errand { kanji: Kanji10; task: Task; items: ItemId[]; line: string; createdOn: number; done: boolean; brushLink: boolean }
export function emptyPending(): Pending;
export function validTrialState(value: unknown): boolean;   // TrialRun | null
export function validTrialRecords(value: unknown): boolean;
export function validErrand(value: unknown): boolean;       // Errand | null
export function validBadges(value: unknown): boolean;
```

`Pending.hinted` is a plan addition (see Q5). Sanitizing on read: drop unknown IDs from `learning.items`; an active `trial` containing an unknown ID becomes `null` with `trialReset: true` (main shows「おためしを はじめから にしたよ。」); finished `trials` records are kept; unknown IDs are filtered from `errand.items`, and an errand left with no items becomes `null` (Q8).

### Files

| File | Change |
| --- | --- |
| `src/progress.ts` (existing) | v3 `Progress`, `newProgress()` returns v3 (`studyGrade: 10`, `learning: emptyLearning()`, `trial: null`, `trials: {}`, `badges: {}`, `errand: null`), `places` + `"trial"`, `upgradeToV3`, `readSave`, `readProgress` wrapper, v3 validation and sanitizing. `writeProgress` unchanged (single `setItem`). |
| `src/trial.ts` (new) | Contract C6 types, constants, `emptyPending`, validators. No rules. Value imports only from `brush.ts` (`validInk`), `curriculum.ts`, `curriculum-items.ts`; type-only import of `Progress` is fine. |
| `src/brush.ts` (existing) | `export` the existing `validInk` (no behaviour change). |
| `src/main.ts` (existing) | Use `readSave`; show「おためしを はじめから にしたよ。」 in `#save-status` when `trialReset` (and persist the sanitized save so the message does not recur); `activeScene()` gets `case "trial": return null`; `render()` treats `progress.place === "trial"` as on-map until step 10 adds the view (e.g. include it in the `onMap` condition with a `// step 10` note). Keep the step 02 backup call in every catch path. |
| `src/test-support/fixtures/` (new) | Save fixtures (JSON or TS objects) listed under Verification. |
| `src/progress.test.ts`, `src/trial.test.ts` (new) | Tests below. |

### Guidance and invariants

- Validators reject, never repair, malformed v3 data (wrong types, `current` out of range, `order` IDs not strings, `responses` keys not in `order`, ink failing `validInk`, `pending.tries` outside 0..2, `kind`/`trial` literal wrong, badge entries other than `collar-10`, `studyGrade !== 10`). A rejected v3 save throws like today, so `main.ts` backs it up and shows the S4 message.
- Sanitizing (unknown **known-shape** IDs) is separate from validation: an ID that is a well-formed string but not in `items` is dropped as §4.4 says, not rejected. Decide "known" with `itemById(id) !== undefined`.
- v1 and v2 go through `upgradeToV3`; their `learning` comes from `migrateLearning(p)` (exposures on `read` for each `sceneKanji` of every `evidence` entry using `evidence.day`; `hinted = brush.practice[c].cleared` on `{c}:order`). Nothing maps to unaided reading or writing.
- A v2 save with `chapter: 9` keeps `chapter: 9`, `badges: {}` (A4).
- `readSave` must not write to storage; only `main.ts` persists.
- The sessionStorage preview migration in `main.ts` is unchanged apart from calling the new reader.
- `canVisit("trial")` is **not** added here (step 06). Until then `canVisit`'s `default` branch would return `isStreetOpen`, which is why `render()` must explicitly keep a `"trial"` place on the map. Nothing in this step sets `place = "trial"`; a hand-made v3 save with `place: "trial"` must still render the map without errors.
- Exclusions: no trial rules, no quest log, no UI for the trial, no exposure recording in `complete()` (step 09).

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, no wall clock).

**Fixtures** in `src/test-support/fixtures/`:
- v1: `{ version: 1, stage, seed }` for each stage `choose`, `seeds`, `covered`, `planted`, `sprout`, `delivered`.
- v2: fresh; mid-greeting (`street.greetingLine: 2`, `metMugi: false`); planted (`plantedOn` set, evidence `plant`, reviews); delivered with brush sheets, `practice` ranks for 雨・土・水, `drafts`, `hanging`, raincoat, paintings, mailbox, `homeDoor`, discoveries, `lastReviewDay`; chapter 9 (any of the above with `chapter: 9`).
- v3: a full save with an active trial run (with a writing `pending.draft`), a `trials` record with `lastRun`, a badge, an errand, and populated `learning`.

**Tests:**
- Each v1 fixture loads to `version: 3` with the expected garden (planted → `plantedOn = day - 1`), `introSeen`, `metMugi`.
- Each v2 fixture loads to v3; every listed field is deep-equal to the source (garden dates, `street`, `attempts`, `evidence`, `reviews`, `raincoat`, `paint`, `reviewPaint`, `mailbox`, `homeDoor`, `brush` incl. `practice`, `drafts`, `sheets`, `hanging`); new fields have their defaults; `learning` equals `migrateLearning` of the source.
- Chapter-9 v2 keeps `chapter: 9` and `badges` is `{}`.
- v3 round-trip: `writeProgress` then `readSave` is deep-equal and `trialReset` is false.
- Sanitizing: an unknown ID in `learning.items` is dropped; an active run containing an unknown ID → `trial: null`, `trialReset: true`; a `trials` record with an unknown ID in `lastRun` is kept; errand with one unknown and one known item keeps the known; errand with only unknown items → `null`.
- Invalid v3 fields are rejected (throws): bad `studyGrade`, bad badge key, `current` out of range, invalid ink in `pending.draft`, `pending.tries` = 3.
- Unreadable save: a corrupt v3 string under `saveKey` → read throws; `backupUnreadableSave` stores it under `saveKey + ":unreadable"` once and does not overwrite an existing backup.
- Furigana and sound keys in the storage are byte-identical after load + write.
- Size: a v3 save with two max-size inks (32 strokes × 161 points each) in `responses` plus one in `pending.draft` serializes to < 100 KB.
- `validTrialState(null)` is true; `emptyPending()` passes `validTrialState` when wrapped in a valid run.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "05 engineer" -- npm test
$R run --label "05 engineer" -- npm run check
$R run --label "05 engineer" -- npm run build
$R run --label "05 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"
```

`model-regressions.mjs` must still pass (it uses `newProgress`/`finishScene`, not the version number). If it asserts something this step legitimately changes, record it in the execution record rather than editing it.

**Manual check:** with `npm run dev`, load a v2 save (e.g. play to planted on the current `main` build, or paste a v2 fixture into `localStorage["kanji-no-sanpo:save"]`), reload on this branch, take one action, and confirm `JSON.parse(localStorage["kanji-no-sanpo:save"]).version === 3` with garden and brush data intact. Repeat with `?playtest` for the playtest key. Also paste a corrupt string and confirm the `:unreadable` copy and the S4 message.

## 6. Completion criteria

- [ ] Contract C6 exported exactly as written (types, constants, functions, `places` with `"trial"`, `readSave`, `readProgress`, `upgradeToV3`, exported `validInk`).
- [ ] All tests above pass; `npm test`, `npm run check`, `npm run build` and `model-regressions.mjs` pass (runlog IDs recorded).
- [ ] Manual v2 → v3 load confirmed for both save keys.
- [ ] A `place: "trial"` save renders the map without errors.
- [ ] Index row 05 set to `done` with the commit hash; commit `Step 05: Save v3, trial state types and the trial place`.

## 7. Execution record
