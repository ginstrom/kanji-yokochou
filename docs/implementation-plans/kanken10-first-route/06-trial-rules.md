# Step 06: Trial run rules and collar grant

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) §4.2, §4.4, §5.4, §5.5, §5.7, §7 · [Content appendix](../../designs/kanken10-first-route-content.md#trial-bank-trial-k10-town-8-slots--2-variants)

## 1. Identity and objective

**Step 06.** Add the pure trial rules to `src/trial.ts`: starting a run, picking variants, answering and scoring each item type, the writing retry/defer/unclear path, finishing a run with the pass rule, and the idempotent `collar-10` grant. Add `canVisit("trial")` to `src/street.ts`. No UI. After this step a test can play a whole run against a `Progress` object and get exactly one badge and `chapter: 9` on a pass.

## 2. Requirements and context

- **R6.** The trial runs one item at a time and saves its order, responses and current item, so a player can leave and resume at the same item. (State shape is from step 05; this step keeps every transition a single mutation of `Progress` that the caller persists once.)
- **R8.** The writing scorer returns `correct` or `uncertain`. Uncertain → up to 2 retries on fresh paper, or defer to the end of the run (once per item). Still uncertain when neither remains → recorded `unclear`.
- **R9.** A run passes with **≥ 6 of 8 correct, including ≥ 1 correct reading, ≥ 1 correct writing, and ≥ 1 correct stroke-order or stroke-count item**.
- **R10 (part).** After a run that does not pass, the next run unlocks when the errand is done or on the next local day. A new run uses fresh variants where the bank allows.
- **R11.** A pass grants `collar-10`, sets `chapter` to 9 and closes the run in one state change. Retrying, reloading, a second tab or a repeated tap can never grant twice. The playtest preview and `studyGrade` can never grant it.
- **R5 (part).** Trial answers record evidence by kanji and task (§5.4).
- **AC4 (logic), AC5 (logic), AC6 (grant idempotence).**

### Pass and retry rules (design §4.2, pilot values)

| Rule | Value |
| --- | --- |
| Items per run | 8: 3 reading, 2 writing, 2 order, 1 count (slot order `read-1, read-2, read-3, order-1, write-1, count-1, write-2, order-2`) |
| Pass | ≥ 6 correct, with ≥ 1 reading, ≥ 1 writing and ≥ 1 order-or-count correct |
| Writing accept score | `brushScore(target, ink) ≥ 40`. Below 40 or `null` → uncertain |
| Writing retries | 2 retries + 1 deferral per item |
| Retry after a run that did not pass | Unlimited runs; each unlocks when the errand is done or the local day changes |
| Run freshness | Run 1 = variant a in every slot, run 2 = variant b. From run 3, each slot takes its least-recently-answered variant (lowest run number in `variantsSeen[slot]`; a variant never seen counts as oldest; tie → variant a) |
| Abandoned run | Stays saved indefinitely, no expiry, no penalty |

### Transitions (design §5.5, restated in full)

- **`startRun(p, day)`** returns `false` and changes nothing unless all hold: `trialReady()`; `canVisit("trial", p, p.chapter)`; no `p.badges["collar-10"]`; `p.trial` is `null` or a `kind: "practice"` session; `retryUnlocked(p, day)`. Otherwise:
  - `run = (p.trials[trialId]?.runs ?? 0) + 1`; `order = pickVariants(p.trials[trialId], run)` (one ID per slot, slot order).
  - Clears `p.errand` (the homework belongs to the previous run).
  - Sets `p.trial = { kind: "trial", trial: trialId, run, order, current: 0, responses: {}, pending: emptyPending(), restSeen: false, startedOn: day }` and `p.place = "trial"`.
- **`retryUnlocked(p, day)`**: true when `trials[trialId]` is absent or `runs === 0`, or `p.errand?.done`, or `day > lastFinishedOn`.
- **`trialReady()`**: every `trialSlots` entry has 2 variants that exist in `items`, are `served()`, are in pool `trial`, and have the slot's task.
- **`answerItem(p, itemId, answer, day)`** returns `"ignored"` and changes nothing unless `p.trial` exists, `p.trial.order[p.trial.current] === itemId`, and that item has no response yet. Also ignored while `pending.uncertain` is set (the uncertain card must be resolved first) and for a mismatched answer type.
  - **Read** (`string`): `correct` when the answer is in `item.accepted`, else `incorrect`.
  - **Order / count** (`number`): `correct` when `answer === item.answer`, else `incorrect`.
  - **Write** (`Ink`): `score = brushScore(item.answer, ink)`. If `score !== null && score >= writeAcceptScore` → `correct` (response stores `ink` and `score`). Otherwise call `markUncertain(p)` (sets `pending.uncertain = true`, keeps `pending.draft = ink`) and return `"uncertain"` without advancing or recording.
  - On a recorded answer: store `responses[itemId] = { outcome, answer: String(answer) or "" for ink, score, ink?, day }`, call `recordAnswer(p.learning, item, { outcome, hinted: false, retried: false }, day)`, advance (below), return `"advanced"` or `"finished"`.
- **Advance** (shared by answer, defer and give-up): `current++`, `pending = emptyPending()`. Skip over an index whose ID already has a response (the earlier occurrence of a deferred item is never answered). If the run is `kind: "trial"` and `current === order.length` → `finishRun(p, day)` and the caller sees `"finished"`.
- **`retryWriting(p)`**: only when `pending.uncertain` and `pending.tries < maxWritingRetries`; clears `pending.draft`, `pending.uncertain = false`, `tries++`. Returns whether it acted.
- **`deferItem(p)`**: only when `pending.uncertain`, the current item is a write item, and `!isDeferred(run, id)`; appends the ID to `order` and advances past the current occurrence (no response stored). The ID then appears twice; only the later occurrence is answered. "Already deferred" is derived from the double occurrence, so it survives reload. `pending.deferred` mirrors it for the UI.
- **`giveUpUnclear(p, day)`**: only when `pending.uncertain`, `tries >= maxWritingRetries`, and the item is already deferred **or** deferral is otherwise unavailable (i.e. neither retry nor defer remains). Records `unclear` (response with the last `pending.draft` as `ink`, `score` = last score or `null`), calls `recordAnswer` with outcome `unclear`, advances.
- **`finishRun(p, day)`** — one mutation, caller persists once:
  1. Compute `last: Record<Task, TaskTally>` over the run's distinct items (`unclear` counts in `total` and `unclear`, not `correct`) and `passed = passes(last)`.
  2. Update `p.trials[trialId]`: `runs++`, `lastFinishedOn = day`, `last`, and `variantsSeen[slot][itemId] = run` for each slot's chosen variant; `passedOn = day` on a pass.
  3. On a pass, `grantCollar(p, day, run)`.
  4. `p.errand = suggest(...)` — **seam for step 07**: in this step set `p.errand = null` in one clearly marked place (e.g. a `nextErrand(p, run, passed, day)` helper returning `null` with a `// step 07: suggest()` comment) that step 07 replaces.
  5. `trials[trialId].lastRun = { order, responses }` (for the result screen).
  6. `p.trial = null`.
- **`grantCollar(p, day, run)`**: no-op if `p.badges["collar-10"]` exists. Else sets `p.badges["collar-10"] = { day, run }` and `p.chapter = 9` (never lowers a chapter already ≤ 9 in rank terms, i.e. leaves `9` as `9`). Only reachable through `finishRun` on a `kind: "trial"` run. Never reads `previewRank`, `chapter()` or `studyGrade`.
- **`restDue(p)`**: `kind === "trial"`, `!restSeen`, `answeredCount(run) === restAfter` (4). The UI sets `restSeen = true` when the rest card is dismissed.

### Evidence (design §5.4, trial rows)

| Outcome | Effect via `recordAnswer` |
| --- | --- |
| `correct` | `unaided++` only if `learning.items[id]` was absent or its outcome is `unclear` (step 04 follow-up: `unclear` is not a prior answer); `scheduleReview(review, {hinted:false, retried:false}, day)` |
| `incorrect` | `missed++`; `scheduleReview(review, {hinted:false, retried:true}, day)` (due next day) |
| `unclear` | `exposures++` only; no review |

Trial calls always pass `hinted: false, retried: false`; `recordAnswer` (step 04) applies the table. Old `reviews` and `evidence` are never touched.

### Map gate (design §5.7)

`canVisit` in `src/street.ts` adds:

```ts
case "trial": return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand);
```

## 3. Dependencies and prerequisites

- **Step 05 (required):** v3 `Progress` with `learning`, `trial`, `trials`, `badges`, `errand`, `studyGrade`; `places` includes `"trial"`; `src/trial.ts` already exports the C6 types/validators. **Step 04:** `recordAnswer`, `emptyLearning`. **Step 03:** item bank. **Step 01:** `npm test`.
- Consumed contracts (copied from the index):

```ts
// C4 src/curriculum-items.ts
export type ItemId = `${"p" | "t" | "m"}10-${Task}-${string}`;
export type Item = ReadItem | WriteItem | OrderItem | CountItem;   // ReadItem.accepted: string[]; WriteItem.answer: BrushCharacter; OrderItem/CountItem.answer: number
export const items: Record<ItemId, Item>;
export function itemById(id: string): Item | undefined;
export interface TrialSlot { id: string; task: Task; variants: [ItemId, ItemId] }
export const trialSlots: readonly TrialSlot[];
export function served(item: Item): boolean;

// C5 src/learning.ts
export type Outcome = "correct" | "incorrect" | "unclear";
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number): void;

// C6 src/trial.ts (from step 05)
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
```

- Existing code: `brushScore`, `brushLessons`, `Ink` in `src/brush.ts`; `isStreetOpen`, `canVisit(place, progress, chapter)` in `src/street.ts`.

## 4. Scope and implementation guidance

**Produces (C7, add to `src/trial.ts`):**

```ts
export const writeAcceptScore = 40; export const maxWritingRetries = 2; export const restAfter = 4;
export type AnswerValue = string | number | Ink;          // read: joined kana · order/count: number · write: Ink
export type AnswerResult = "ignored" | "advanced" | "uncertain" | "missed-once" | "finished";
export function trialReady(): boolean;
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

Plus `case "trial"` in `canVisit` (`src/street.ts`).

**Files:** `src/trial.ts`, `src/street.ts`, new `src/trial.test.ts` (and `src/street.test.ts` or a section in `trial.test.ts`).

**Invariants:** pure (no DOM, assets, `main.ts`, `localStorage`); every exported transition is a no-op returning a falsy/`"ignored"` result when its preconditions fail; no function reads `previewRank`, `chapter()` or `studyGrade`; `p.reviews`, `p.evidence`, `p.brush` are never written.

**Exclusions:** practice-kind behaviour of `answerItem`, `suggest`, `startErrand`, `useHint`, `errandLine` (step 07); any UI or `main.ts` wiring (steps 10+). In this step `answerItem` on a `kind: "practice"` run may return `"ignored"`.

**Question for the coordinator (non-blocking).** Design §7 asks for "7 correct with writing 0 fails", which is impossible in an 8-item run with 2 writing items (max 6 correct). Default: test **6 correct with both writing items wrong** (fails on the writing floor) and also call `passes()` directly with a synthetic tally of 7 correct / write 0 to cover the rule itself.

## 5. Verification

Write tests first in `src/trial.test.ts`, building `Progress` with `newProgress()` (v3) plus a planted garden so the street is open; use explicit `day` numbers.

- **Variants:** runs 1, 2, 3 pick variants a, b, a in every slot (finish each run, start the next on a later day). `order` follows slot order.
- **startRun preconditions:** false when garden not planted, badge held, a trial run active, or retry locked; true over a `kind: "practice"` session; clears `errand`; sets `place = "trial"`.
- **Stale/duplicate:** `answerItem` with a non-current ID, or twice for the same ID, is `"ignored"` and leaves state deep-equal.
- **Writing:** `brushLessons[c].guide` as ink is `correct` for 雨, 土 and 水; a 水 guide with strokes in reversed order is `"uncertain"`; ink with one stroke removed (wrong count) is `"uncertain"`; uncertain does not advance.
- **Retry/defer/unclear:** retry cap is 2 (third `retryWriting` false); `deferItem` appends exactly once (second defer of the same item false, `isDeferred` true after reload via `JSON.parse(JSON.stringify(p))`); `giveUpUnclear` only when no retry and no defer remain, records `unclear`.
- **Pass boundaries:** 6 correct with all domains → pass; 6 correct with both writing wrong → no pass (plus `passes()` with 7/write 0 → false); 5 correct → no pass. Tallies count `unclear` in `total` and `unclear`.
- **retryUnlocked:** false same day after a failed run; true after `errand.done = true`; true on `day + 1`; true when never run.
- **Grant:** finishing a passing run sets `badges["collar-10"] = {day, run}`, `chapter 9`, `trial null`, `lastRun` set; calling `finishRun` again on a cloned pre-finish state, or `grantCollar` with the badge present, leaves exactly one badge and `chapter 9`; changing `studyGrade` (or the module having no access to preview) changes no grant fields; `startRun` after a pass returns false.
- **Rest:** `restDue` true after the 4th distinct answer, false once `restSeen`.
- **Evidence:** a correct first answer raises `unaided` on `${kanji}:${task}`; a repeat of the same item ID does not; incorrect raises `missed` and sets review due `day + 1`; unclear raises only `exposures`. `JSON.stringify(p.reviews)` and `JSON.stringify(p.evidence)` are byte-identical before and after a full run.
- **canVisit("trial"):** false before planting; true when open with no badge; false with badge and no run/errand; true with badge and an open errand.

Commands (from the repo root):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "06 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "06 engineer" -- npm run check
```

Both must exit 0.

## 6. Completion criteria

- [x] All C7 exports exist with the exact signatures above; `canVisit("trial")` added.
- [x] `finishRun` contains the single marked step-07 seam setting `p.errand = null`.
- [x] Tests above pass; `npm test` and `npm run check` green (runlog IDs recorded below).
- [x] Index row 06 set to `done` with the commit hash; commit message `Step 06: Trial run rules and collar grant`.

## 7. Execution record

**Housekeeping (commit 8c371b7, `Step 06 housekeeping: step 05 review follow-ups`).** Step 05 outcome line added to `log.md`. `src/main.ts`: `persist()` now returns whether the save succeeded; `persistTrialReset()` shows 「おためしを はじめから にしたよ。」 only after a successful save, and both the startup and the storage-event paths use it, so the message never hides 「きろく できなかったよ。」. `main.ts` has no unit-test harness (Vitest runs in node), so the check is a Playwright script, `.git/orchestrator/step06-housekeeping-qa.mjs` (Pixel 7 Chromium and iPhone 13 WebKit, failing `setItem` for the save key): red before the fix (the reset message hid the failure), green after (runlog #93). Fixture `olderV2Save()` in `src/test-support/fixtures/saves.ts` (v2 `planted` without street, chapter, homeDoor, introSeen, mapOpen) and a test that it loads with defaults; it passed on first run because `normalize` already supplied the defaults (a characterization test).

**Step 06 work.**
- Red: runlog #83 (24 new tests failing on missing exports). Then #84/#85 failed on two wrong test expectations of mine (run 1 writes 雨 then 土, not 土 twice; an evidence scenario passed run 1 and so could not start run 3), fixed in the tests. One extra defect found while reviewing: `answerItem` would store ink that `validInk` rejects (making the save unreadable on reload); red test then fixed (ink failing `validInk` is `"ignored"`).
- Green: `npm test` 169 passed (#88); `npm run check` (#89), `npm run build` (#90), `model-regressions.mjs` (#91), `npm run content:check` (#94) exit 0. Browser: `step05-qa.mjs` (#92) and `step06-housekeeping-qa.mjs` (#93) pass on both engines.
- Budgets: no paid calls.

**Deviations and notes for later steps.**
- After a deferral the pending state is reset (`advance` uses `emptyPending()` as the task file says), so the deferred occurrence gets a fresh 2 retries. Design §4.1 line 107 says "at most 2 retries per item"; honoring that literally would need a stored per-item tries count. Decided (decision log, 9f36370): a deferred item gets 2 fresh retries (max 4 retries + 1 deferral total); current behaviour is correct.
- `pending.deferred` is set to `isDeferred(run, id)` on every advance, so it is true at the deferred occurrence and survives reload.
- `finishRun` is a no-op unless `p.trial` is a trial-kind run with every distinct item answered. `passedOn` keeps an earlier pass date on a later non-pass (cannot occur in practice: no run starts after a pass).
- `giveUpUnclear` stores `score = brushScore(target, pending.draft)` (recomputed; `Pending` has no score field).
- `deferItem(p)` has no `day` parameter; it can never finish a run, so the day it passes to `advance` is unused.
- Step 07 seam: `nextErrand()` in `src/trial.ts`, marked `// step 07: suggest()`.
- The second-tab case is safe because the badge is a keyed record and a save is written whole: either tab's save holds exactly one badge.

