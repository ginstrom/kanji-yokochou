# 10級 first route: implementation plan

**Purpose.** Build the 10級 curriculum ledger, the provisional pilot items, the resumable まちの おためし (town trial) that earns the `collar-10` badge and opens ペンキ工房, the しゅくだい errand, and the 手帳 quest log. Also fix the step 1 issues S1, S2 and S4.

**Source design.** [kanken10-first-route.md](../../designs/kanken10-first-route.md) and its [content appendix](../../designs/kanken10-first-route-content.md), as committed at `73e9f7e` on `feature/kanken10-first-route` (design baseline `1c40465`). Requirement IDs R1–R16, AC1–AC8 and S1–S4 refer to that design. The appendix is the source for every ID, item and line of copy; copy it exactly.

**Progress log.** [log.md](log.md) holds run histories, measurements and review summaries.

## Shared constraints (every step)

- **Language and a11y.** All UI, `aria-label`s and errors are Japanese. Every player-facing kanji carries ruby via `ruby()` from `src/scenes.ts`, except the assessed term on a reading/count item and anything on a writing item that would reveal the target (R14). Tap targets ≥ 44 px. Layout fits 320 × 568 with no horizontal scroll. Decorative animation runs only under `prefers-reduced-motion: no-preference`.
- **No harsh failure.** Never show 不合格. No item shows correct/incorrect until the result screen (practice errands may nudge).
- **Pure logic stays pure.** `curriculum.ts`, `curriculum-items.ts`, `learning.ts`, `trial.ts`, `quests.ts` import no DOM, no assets and no `main.ts`. They never read `previewRank`, `chapter()` or `studyGrade` for grants or quests.
- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only; furigana, sound and clock keys are untouched. The quest log adds no save fields.
- **Tests.** From step 01 on, logic is test-first with Vitest (`npm test`). Tests use the in-memory `memoryStorage()` helper, never a real browser storage, and pass explicit `day` numbers (no wall clock). Test files live beside the code as `src/**/*.test.ts` and must pass `npm run check`.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "<NN engineer|reviewer>" -- <command>`. Commands that exist today: `npm run check` (tsc), `npm run build` (check + vite build), `npm run sprites:check`, `npm run dev` (port 5173), `npm run preview` (port 4173). Added by this plan: `npm test` (01), `npm run content:check` and `npm run content:release-check` (03).
- **Browser checks** use Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `$(git rev-parse --git-common-dir)/orchestrator/mobile-browser-qa.mjs`), mobile Chromium (Pixel 7) and WebKit (iPhone 13), against `npm run preview` after `npm run build`. Scratch scripts and screenshots go under `$(git rev-parse --git-common-dir)/orchestrator/`, not the working tree.
- **Existing untracked regressions** in `.git/orchestrator/` (`model-regressions.mjs`, `*-browser-qa.mjs`) are reference only. `model-regressions.mjs` (pure brush/progress checks) should keep passing through step 09; the old browser QA scripts assert save `version: 2` and `#notebook-practice` and are expected to break after steps 05 and 13. Do not edit them; step 14 writes the new QA script.
- **Commits.** One commit per step on `feature/kanken10-first-route`, message `Step NN: <title>`. Do not push.

## Tasks

| Step | File | Outcome | Depends on | Status |
| --- | --- | --- | --- | --- |
| 01 | [01-test-runner.md](01-test-runner.md) | Vitest + `npm test` + `memoryStorage()` helper | — | done (28e6438) |
| 02 | [02-step1-fixes.md](02-step1-fixes.md) | S1 stroke-count message, S2 checked-sheet hint, S4 unreadable-save backup | 01 | done (4a42a95) |
| 03 | [03-curriculum-content.md](03-curriculum-content.md) | 80-char ledger, pilot item bank, coverage, content checks and scripts | 01 | done (93dee26) |
| 04 | [04-learning-evidence.md](04-learning-evidence.md) | Pure `learning.ts` evidence rules | 03 | done (1abd4de) |
| 05 | [05-save-v3.md](05-save-v3.md) | Save v3 types, migration, validation, sanitizing; `trial` place; trial state types | 02, 04 | done (01ee6a1) |
| 06 | [06-trial-rules.md](06-trial-rules.md) | Pure trial run lifecycle, scoring, pass rule, idempotent collar grant | 05 | done (ba4fa89) |
| 07 | [07-suggest-errand.md](07-suggest-errand.md) | `suggest()`, errand creation, practice session rules | 06 | done (3691382) |
| 08 | [08-quest-model.md](08-quest-model.md) | Pure `quests(progress, day)` with AC8 fixtures | 07 | done (654302b) |
| 09 | [09-ink-pad-evidence-wiring.md](09-ink-pad-evidence-wiring.md) | `ink-pad.ts` extraction; scene exposure and brush evidence wired in `main.ts` | 05 | done (83e30a6) |
| 10 | [10-trial-screen.md](10-trial-screen.md) | `trial` place UI: intro, 4 item types, uncertain card, rest card, resume | 06, 09 | done (c07da1a) |
| 11 | [11-map-studio-collar.md](11-map-studio-collar.md) | Collar and 花丸 sprites, studio ribbon, painter door line, paint-stall change, pup collar | 06 | done (2667fa1) |
| 12 | [12-result-and-homework.md](12-result-and-homework.md) | Result screen, pass ceremony, suggestion card, errand practice UI | 07, 10, 11 | in progress (planner defaults Q1–Q16 accepted) |
| 13 | [13-notebook-quest-log.md](13-notebook-quest-log.md) | 手帳 quest log UI, `follow(target)`, dot, folds, memories, 80字の ちず | 08, 12 | pending |
| 14 | [14-verification.md](14-verification.md) | End-to-end mobile Chromium + WebKit QA at 390×844 and 320×568, full command pass, README | 13 | pending |

**Execution order.** 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10 → 11 → 12 → 13 → 14.

**Safe parallel groups** (only if the coordinator wants them; files do not overlap): {02} with {03 → 04}; {09} with {06 → 07} (09 touches `ink-pad.ts`, `brush-desk.ts`, `main.ts`; 06–07 touch only `trial.ts`, `street.ts` and tests); {11} with {07 → 08} (11 touches art, `neighborhood.*`, `main.ts`, `paint.ts`; 08 also edits `main.ts` to move `parkScene`, so land 08 first or rebase). Everything else is sequential.

**Integration checkpoints.** After 05: an existing v2 browser save loads, plays and saves as v3 (`npm run dev`). After 10: a seeded active-run save resumes on the trial screen. After 13: the full route plays from 手帳 with no seeded state.

## Cross-step contracts

Task files copy these unchanged. "Existing" means in the tree at `73e9f7e`.

### C1. Test support (step 01)

- `npm test` → `vitest run`. Vitest config uses the Node environment; tests are `src/**/*.test.ts` and import `describe`, `it`, `expect` from `"vitest"`.
- `src/test-support/memory-storage.ts`: `export function memoryStorage(initial?: Record<string, string>): Storage` (full `Storage` interface; `setItem` can be made to throw via an option `{ failWrites?: boolean }` passed as second arg).

### C2. Step 1 fixes (step 02)

- `src/brush.ts`: `export function strokeCountMismatch(character: BrushCharacter, ink: Ink): number | null` returns the model stroke count when `ink.length > 0 && ink.length !== guide.length`, else `null`.
- `src/progress.ts`: `export const unreadableSuffix = ":unreadable"` and `export function backupUnreadableSave(storage: Storage, key: string): void` (copies the raw string at `key` to `key + unreadableSuffix` only when the raw value is non-null and the backup key is absent; swallows storage errors).
- Copy: S1「せんの かずが ちがうみたい。おてほんは {n}かくだよ。」(practice desk only); S2「かきつづける を おすと、また かけるよ。」; S4「きろくを よめなかったよ。まえの きろくは のこして あるよ。」

### C3. Curriculum (step 03) — `src/curriculum.ts`

```ts
export const kanji10 = ["一","右","雨", … ,"六"] as const;       // 80, appendix ledger order
export type Kanji10 = (typeof kanji10)[number];
export const tasks = ["read", "write", "order", "count"] as const;
export type Task = (typeof tasks)[number];
export type KanjiSkill = `${Kanji10}:${Task}`;
export type ReviewStatus = "provisional" | "approved" | "changes-requested" | "retired";
export interface Provenance {
  source: "original" | "opening-story" | "first-chapter" | "local-variant";
  author: string; basis: string; reviewer: string | null; reviewStatus: ReviewStatus; reviewedOn: string | null;
}
export interface LedgerEntry { kanji: Kanji10; strokes: number; kun: string[]; on: string[]; source: string }
export const ledger: Record<Kanji10, LedgerEntry>;
export const sceneKanji: Record<SceneId, Kanji10[]>;
export interface CellCoverage { exposure: boolean; practice: number; trial: number }   // item counts
export function coverage(): Record<Kanji10, Record<Task, CellCoverage>>;              // exposure only on "read"
export interface TaskCoverage { task: Task; practiceKanji: Kanji10[]; practiceItems: number;
  trialKanji: Kanji10[]; trialItems: number; gap: number }
export function coverageSummary(): TaskCoverage[];
```

`sceneKanji` (derived from the 10級 characters in each scene's `note`, excluding 今日; matches the ledger's "S" column):
`plant [土,水]` · `sprout [雨,水,休]` · `parkClosed [雨,犬,休]` · `parkInside [雨,犬]` · `paint [白,赤,花,一]` · `reviewDry [土,水]` · `reviewWet [雨,土,水,休]` · `reviewParkInside [雨,休]` · `reviewParkClosed [雨,休]` · `reviewPaint [青,白,花,二]` · `reviewPaintAgain [赤,青,花,一]`.

`curriculum-items.ts` may import only **types** from `curriculum.ts`; `curriculum.ts` imports the item values (no runtime cycle).

### C4. Item bank (step 03) — `src/curriculum-items.ts`

```ts
export type Pool = "practice" | "trial" | "mock";
export type ItemId = `${"p" | "t" | "m"}10-${Task}-${string}`;
interface ItemBase { id: ItemId; pool: Pool; kanji: Kanji10; task: Task; rank: 10; provenance: Provenance }
export interface ReadItem  extends ItemBase { task: "read";  before: string; term: string; after: string; answer: string; accepted: string[]; tiles: string[] }
export interface WriteItem extends ItemBase { task: "write"; before: string; kana: string; after: string; answer: BrushCharacter }
export interface OrderItem extends ItemBase { task: "order"; kanji: BrushCharacter; stroke: number; answer: number }   // 1-based; buttons 1..guide.length
export interface CountItem extends ItemBase { task: "count"; choices: [number, number, number, number]; answer: number }
export type Item = ReadItem | WriteItem | OrderItem | CountItem;
export const items: Record<ItemId, Item>;                 // every appendix item, IDs exact
export function itemById(id: string): Item | undefined;
export interface TrialSlot { id: string; task: Task; variants: [ItemId, ItemId] }
export const trialSlots: readonly TrialSlot[];            // read-1, read-2, read-3, order-1, write-1, count-1, write-2, order-2
export const trialPrompts: Record<Task, string>;          // appendix prompt lines verbatim
export function served(item: Item): boolean;              // provisional | approved
export function tileLayout(item: ReadItem): string[];     // deterministic shuffle seeded by item.id
export const suggestionLines: { readThenWrite: string; write: string; read: string; order: string; count: string };   // contain "{字}"
export const resultLines: { perfect: string; passWithMisses: string; notPassed: string; uncertain: string; rest: string; studioFirstVisit: string };
```

`before`/`after` are HTML built with `ruby()`; `term` and `kana` are plain text and are never wrapped in ruby (R14). Provenance on every pilot item: `source "original"`, `author "designer-draft"`, `reviewer null`, `reviewStatus "provisional"`, `reviewedOn null`, `basis` = `kanken-10-sample-section-1` (read), `-section-7` (write), `-section-2` (order), `kanken-10-overview-stroke-count` (count).

`src/content-check.ts` exports `contentProblems(): string[]` (all §5.2 checks), `unapprovedServedItems(): ItemId[]`, `coverageReport(): string`. `scripts/content-check.mjs` loads it with Vite `ssrLoadModule`; `npm run content:check` prints the report and exits non-zero on any problem; `npm run content:release-check` additionally exits non-zero while `unapprovedServedItems()` is non-empty. Neither is wired into `npm run build`.

### C5. Learning (step 04) — `src/learning.ts`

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

Rules = design §5.4 table (trial `unclear` → `exposures++` only; trial `correct` → `unaided++` only if `items[id]` was absent or `unclear` (an `unclear` outcome is not a prior answer and never replaces a real one in `items`; orchestrator decision after step 04 review); trial `incorrect` → `missed++`, review due next day; practice → `hinted++` if hinted or retried, else `unaided++` only if never answered, `missed++` on outcome `incorrect`; review via existing `scheduleReview`). Old `reviews` and `evidence` are never touched.

### C6. Save v3 and trial state (step 05)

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

### C7. Trial rules (step 06) — added to `src/trial.ts`

```ts
export const writeAcceptScore = 40; export const maxWritingRetries = 2; export const restAfter = 4;
export type AnswerValue = string | number | Ink;          // read: joined kana · order/count: number · write: Ink
export type AnswerResult = "ignored" | "advanced" | "uncertain" | "missed-once" | "finished";
export function trialReady(): boolean;                    // every slot has 2 served variants of its task
export function retryUnlocked(p: Progress, day: number): boolean;
export function pickVariants(record: TrialRecord | undefined, run: number): ItemId[];
export function startRun(p: Progress, day: number): boolean;
export function currentItem(p: Progress): Item | null;
export function answerItem(p: Progress, itemId: ItemId, answer: AnswerValue, day: number): AnswerResult;
export function markUncertain(p: Progress): void;
export function retryWriting(p: Progress): boolean;
export function deferItem(p: Progress): boolean;
export function giveUpUnclear(p: Progress, day: number): AnswerResult;
export function isDeferred(run: TrialRun, id: ItemId): boolean;      // id occurs twice in order
export function answeredCount(run: TrialRun): number;                 // distinct items with a response
export function restDue(p: Progress): boolean;                         // trial kind, !restSeen, answeredCount === restAfter
export function passes(last: Record<Task, TaskTally>): boolean;       // ≥6 correct, read ≥1, write ≥1, order+count ≥1
export function finishRun(p: Progress, day: number): void;
export function grantCollar(p: Progress, day: number, run: number): void;
```

`street.ts` `canVisit` gains `case "trial": return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand)`. Practice-kind behaviour of `answerItem` arrives in 07; in 06 a practice run is out of scope.

### C8. Suggestion and errand (step 07) — added to `src/trial.ts`

```ts
export function suggest(p: Progress, run: Pick<TrialRun, "order" | "responses">, passed: boolean, day: number): Errand | null;
export function errandLine(errand: Pick<Errand, "kanji" | "task">, readingKnown: boolean): string;   // fills {字} with ruby
export function startErrand(p: Progress, day: number): boolean;   // errand open, not done, p.trial null → practice run, place "trial"
export function useHint(p: Progress): void;                        // sets pending.hinted
```

Practice `answerItem`: a wrong answer (or writing below `writeAcceptScore`/`null`, Q6) on the first try returns `"missed-once"` and sets `pending.tries = 1`; a second wrong answer records `incorrect` and returns `"advanced"` (the UI reveals the answer). Last practice item → `errand.done = true`, `p.trial = null`, returns `"finished"`.

### C9. Quest model (step 08) — `src/quests.ts`

```ts
export type QuestId = "mugi" | "plant" | "sprout" | "park" | "paint" | "brush" | "memo" | "trial" | "homework" | "studio";
export type QuestState = "new" | "doing" | "tomorrow" | "done";
export type QuestTarget = { place: Place } | { brush: BrushCharacter } | { trial: "run" } | { trial: "errand" };
export type QuestIcon = "garden" | "park" | "paint" | "brush" | "studio" | "teacher" | "letter";
export interface QuestEntry { id: QuestId; state: QuestState; title: string; status: string; icon: QuestIcon;
  target: QuestTarget | null; chips?: { character: BrushCharacter; next: PracticeRank | "S" }[] }
export const questPriority: readonly QuestId[];   // mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush
export function quests(progress: Progress, day: number): QuestEntry[];   // open (doing→new→tomorrow, then priority), then done (reverse priority)
export function practiceQuest(progress: Progress, day: number): QuestEntry | null;
export function hasNewQuest(progress: Progress, day: number): boolean;
export const questCopy: { headings…; chips…; dotLabel: string; empty: string };
```

`title`/`status` are HTML (ruby on kanji). `target` is `null` for `tomorrow`/`done`. `parkScene(progress, day): SceneId | null` moves from `main.ts` to `src/street.ts` (exported) so both use it. Trial `doing` status is「つづきから（{answeredCount+1}/8）」.

### C10. Ink input (step 09) — `src/ink-pad.ts`

```ts
export function drawInk(context: CanvasRenderingContext2D, ink: Ink, color: string, width: number): void;
export function attachInkInput(canvas: HTMLCanvasElement, options: {
  canDraw: () => boolean; onStroke: (stroke: Stroke) => void; onRedraw: (active: Stroke | null) => void; onBlocked?: () => void;
}): { cancel(): void };
```

`mountBrush(desk, current, persist, leave, onScored: (character: BrushCharacter) => void)`; `onScored` fires on「せんせいに みせる」 when `brushScore` is non-null. `main.ts` records `recordBrushScored` and, in `complete()`, `recordExposure(…, `${k}:read`, day)` for each `sceneKanji[id]`.

### C11. Trial view (steps 10, 12) — `src/trial-view.ts`

```ts
export type TrialScreen = "auto" | "intro";
export function mountTrial(section: HTMLElement, deps: {
  current: () => Progress; persist: () => void; leave: () => void; day: () => number;
  soundOn: () => boolean; brush: (character: BrushCharacter, mode: BrushMode) => void;
}): { render(screen?: TrialScreen): void };
```

`index.html` gains `<section id="trial-view" aria-labelledby="trial-title" hidden>`. `main.ts` routes `place === "trial"` to it. `"auto"`: active run → its current item (or rest card); `p.trial === null` and `trials[trialId].lastRun` present → result screen; else intro. `"intro"` forces the intro card (used by `follow({ trial: "run" })` when no run is active). The intro's「はじめる」 calls `startRun`. Step 12 may add a pure `taskStamp(tally: TaskTally): "◎" | "○" | "△"` helper (local to the result screen).

### C12. Map, studio and collar (step 11)

Sprites `art/collar_10.sprite.toml` (2 frames) and `art/stamp_hanamaru.sprite.toml` → `src/assets/sprites/collar_10.png`, `stamp_hanamaru.png`. Studio pin gets `data-new` while `badges["collar-10"] && homeDoor === null` (ribbon cleared by painting, Q2). `.scene-pup` gets class `has-collar` while the badge is held. `neighborhood.ts` exports `collarStamp(): string` (HTML for the 手帳 rank block).

### C13. 手帳 (step 13)

`mountNeighborhood` gains a `follow: (target: QuestTarget) => void` callback (replacing `reviewAvailable`) and a `day: () => number` getter. `main.ts` implements `follow`: `{place}` → `goTo`; `{brush: c}` → `chooseBrushCharacter` then `goTo("brush")`; `{trial:"run"}` → resume the active run or `trialView.render("intro")` on place `trial`; `{trial:"errand"}` → `startErrand` (or resume). Both `[data-open-notebook]` buttons get class `has-new` and `aria-label`「手帳（あたらしい ことが あるよ）」 while `hasNewQuest`. `#notebook-practice` is removed.

## Requirement mapping

| Req / AC | Steps |
| --- | --- |
| R1 ledger + check | 03 (13 shows the 80-cell page) |
| R2 coverage | 03 (computed + script), 13 (playtest page) |
| R3 provenance, R4 disjoint pools, R15 release check | 03 |
| R5 evidence | 04 (rules), 06/07 (trial/practice recording), 09 (scene + brush wiring), 05 (migration) |
| R6 resumable trial | 05 (state), 06 (rules), 10 (UI), 13 (quest entry) |
| R7 answer inputs | 09 (ink input), 10 |
| R8 uncertain/retry/defer | 06, 10 |
| R9 per-task result + pass rule | 06, 12 |
| R10 suggestion, retry unlock, fresh variants | 06, 07, 12, 13 |
| R11 one-shot grant | 06, 12, 14 |
| R12 studio pin, ribbon, door, collar | 11, 12 |
| R13 save v3 | 05 (+ backup from 02) |
| R14 ruby/target hiding | 03 (structure), 10 |
| R16 quest log | 08, 13 |
| AC1 | 03, 13 · AC2 03 · AC3 10, 14 · AC4 06, 10 · AC5 06, 07, 12, 14 · AC6 06, 11, 12, 14 · AC7 02, 05 · AC8 08, 13, 14 |
| S1, S2, S4 | 02 (S3 has no change; step 14 notes it for the phone retest) |

## Completion criteria (whole plan)

- `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` pass; `npm run content:release-check` exits non-zero listing the provisional items (expected while content is unreviewed).
- Step 14's browser QA passes on mobile Chromium and WebKit at 390 × 844 and 320 × 568, reduced motion on and off, in normal play (no `?rank`).
- Every step row is `done` with its commit hash; open questions below are answered or explicitly deferred.
- Outside this plan and owned by the user: handwriting calibration (design §7) and the physical phone playtest. Step 14 records them as pending.

## Open questions and plan assumptions

None blocks work; each step proceeds on the stated default unless the coordinator decides otherwise.

| Q | Issue (design ref) | Default used | Steps |
| --- | --- | --- | --- |
| Q1 | Trial prompt lines contain 字 (「かん字」) but §5.2 says "trial prompt strings contain no kanji" and the appendix says instructions are hiragana only. | Keep the appendix copy verbatim; the check asserts the prompts contain no kanji assessed by any item in the bank (字 is not). Coordinator may instead choose「かんじ」. | 03 |
| Q2 | Studio ribbon: §4.1 and §7 say it clears on **visit**; R12, AC6 and §5.7 say it clears when the door is **painted** (derived from `homeDoor`). | Clears on painting (R12/AC6); no new field. | 11, 14 |
| Q3 | The appendix coverage "Exposure only" row (一 二 犬 花 赤 青 白) follows no stated rule (赤・白・青 have reading items; 雨・土・水・休 are also in scored scenes). | Per-task rows must match the appendix exactly; the exposure row is computed (scene exposure with no reading item = 一 二 犬 花) and the report prints the full scene-exposure list too. | 03 |
| Q4 | `sceneKanji` is not enumerated in the design. | C3 list (note text, 今日 excluded), which reproduces the ledger "S" column. | 03 |
| Q5 | Practice hints must survive reload, but `TrialRun.pending` has no hint flag. | Add `pending.hinted: boolean` (inside the run, not a quest field). | 05, 07 |
| Q6 | Practice writing below the accept score has no stated behaviour. | Counts as a miss:「もういちど 見てみよう。」, second miss reveals the model and moves on. | 07, 12 |
| Q7 | How `readProgress` reports a discarded run. | `readSave()` returns `trialReset`. | 05 |
| Q8 | Errand items with unknown IDs after a content update. | Filter them; errand with none left becomes `null`. | 05 |
| Q9 | Practice reading "word gloss on surrounding words": items define no glosses. | Only the「ヒント」 tile reveal in this feature; no gloss buttons. | 12 |
| Q10 | AC1 cites §5.1 for stroke totals; the distribution is in §7. The appendix records no separate "official string". | Use §7's distribution and the verified 80-char ledger string as an independent constant in the test. | 03 |
| Q11 | R15 "fails a release build", but wiring the check into `npm run build` would break the playtest build. | Standalone `content:release-check` only. | 03 |
| Q12 | Paint-stall preview hide rule "chapter ≤ 9": real or preview chapter? | Use `chapter()` (preview-aware, matches the visible studio pin). | 11 |
| Q13 | Design §7 places regressions in `.git/orchestrator/trial-regressions.mjs`. | Tracked Vitest tests instead (coordinator brief). | all |
| Q14 | §7 asks to test "7 correct with writing 0 fails", which is impossible with 2 writing items in 8 (max 6). | Test 6 correct with both writing wrong (fails) in a real run, and `passes()` directly on a synthetic 7-correct, 0-writing tally. | 06 |
| Q15 | `{字}` in suggestion lines needs a ruby reading; the design does not say which. | Ledger first kun reading, else first on, okurigana parentheses removed (A07-1). | 07 |
| Q16 | §4.3 "up to 2 practice items … on the nearest pilot kanji": stop at the first kanji with items, or keep walking? | Keep walking 雨 → 土 → 水 → others until 2 items (A07-2); e.g. a missed 赤 reading gives `[p10-read-ame-01, p10-read-tsuchi-01]`. | 07 |

## For implementers

Update your step's **Status** and commit hash in the table above (and nothing else here). Record evidence (runlog IDs), deviations and blockers in your task file's **Execution record**. Put anything that accumulates across steps in [log.md](log.md).
