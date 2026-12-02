# Step 07: Next-practice suggestion, errand and practice session rules

[Plan index](index.md) · [Design §4.3, §5.4, §5.5](../../designs/kanken10-first-route.md) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 07.** Add the pure rules that turn a finished trial run into a specific しゅくだい errand, and that run the errand as a practice session on the `trial` screen. When this step is done:

- `finishRun` sets `p.errand` from `suggest()`.
- `startErrand` builds a `kind: "practice"` run.
- `answerItem` handles practice items: a nudge on the first miss, the answer revealed on the second, and the errand marked done when the last item is answered.

There is no UI in this step. Steps 12 and 13 consume these functions.

## 2. Requirements and context

- **R10.** Every run ends with a specific next-practice suggestion: a named kanji and task that leads to a playable errand. After a run that does not pass, the next run unlocks when the errand is done or on the next local day, whichever comes first.
- **R5 (practice part).** Practice evidence is keyed by kanji and task. Hinted practice and unaided answers are counted separately.
- **AC5 (logic part).** A scripted run with 5 correct produces an errand that targets the expected kanji and task. Retry stays locked until the errand is done or the day advances.

### `suggest()` rules (design §4.3, restated exactly)

When the run finishes, `suggest(p, run, passed, day)` picks one target:

1. Collect the items whose outcome is `incorrect` or `unclear`.
2. If there are none:
   - For a pass, return `null` (はなまる).
   - For a run that did not pass, the domain floor must be the cause, so target that domain's first item. The domains are read, write, and order-or-count. Take the first failing domain in task priority order, and that domain's first item in slot order.
   - Note: with 8 items, a run where nothing is incorrect or unclear always passes, so this branch is defensive. Implement it anyway and give it a unit test with a hand-built run.
3. Otherwise rank the collected items by task priority (`write` > `read` > `order` > `count`), then by slot order, and take the first.
   - Slot order is the index in `trialSlots` of the slot whose `variants` contain the item ID. It is **not** the position in `run.order`, which a deferral can change.
4. The errand covers that kanji and task. Its `items` are chosen as follows:
   - Use **all** practice items for the same kanji and task, in bank order.
   - When none exist, use **up to 2** practice items for the same task, walking the kanji in the order 雨, 土, 水 and then the other kanji in bank order. Collect items until there are 2.
   - Interpretation (assumption A07-2): the walk crosses kanji. For example, 雨 then 土 each give one reading item. It does not stop at the first kanji that has any items. The worked examples below rely on this.
5. `brushLink` is `true` when the task is `order` and the kanji is one of `brushCharacters` (雨・土・水). Step 12 uses it to show「習字で なぞる」, which opens the 習字 desk on that character in `trace` mode.
6. `line` comes from the appendix suggestion table via `suggestionLines`:
   - `write` + reading known → `readThenWrite`:「{字}は 読めたね。こんどは 書いてみよう。」
   - `write` otherwise → `write`:「{字}を 書く れんしゅうを しようね。」
   - `read` →「{字}の よみかた、もういちど たしかめよう。」
   - `order` →「{字}の かきじゅんを、なぞって おぼえよう。」
   - `count` →「{字}は なんかくかな？ ゆびで かぞえてみよう。」
   - "Reading known" means that a reading item for the same kanji is `correct` in this run, or that `p.learning.skills[`${k}:read`]?.unaided > 0`.

   `{字}` is replaced with `ruby(kanji, reading)`, because the kanji is not being assessed at that moment.
   - **Assumption A07-1 (flag in the execution record if it reads wrong):** the reading is the ledger's first `kun` reading, or the first `on` reading when `kun` is empty, with the okurigana parentheses removed (`やす(む)` → `やす`, `あか(い)` → `あか`).
   - This gives 雨→あめ, 土→つち, 水→みず, 花→はな, 休→やす, 赤→あか, 白→しろ, 青→あお.
   - `errandLine(errand, readingKnown)` exposes this so step 08/12 can reuse it.

`Errand.createdOn = day` and `done = false`. The result-screen copy around the line (pass, pass with misses, not passed) is step 12's job, not this step's.

### Practice session rules (design §4.3 "Errand play", §5.5, Q5, Q6)

- `startErrand(p, day)` returns `false` and changes nothing unless all of these hold:
  - `p.errand` is non-null and `!p.errand.done`;
  - `p.trial === null`. A `kind: "trial"` run is active means no errand. This is how the UI hides the errand button during a run (§5.5). Resuming an existing practice run is the caller's job (step 13's `follow`), not `startErrand`'s.

  Otherwise it sets `p.trial` to the following and sets `p.place = "trial"`:
  `{ kind: "practice", trial: trialId, run: 0, order: [...errand.items], current: 0, responses: {}, pending: emptyPending(), restSeen: true, startedOn: day }`
- `useHint(p)` sets `p.trial.pending.hinted = true` when a practice run is active. It is a no-op otherwise: the trial never offers hints. The UI calls it for the reading「ヒント」 and the writing「おてほんを ちらっと 見る」. The flag lives in the saved run, so a reload keeps it (Q5).
- `answerItem(p, itemId, answer, day)` on a **practice** run has the same guards as the trial: it is `"ignored"` unless `itemId === order[current]` and there is no response yet. Correctness per task is the same as the trial (read in `accepted`; order and count `===`). For write, the answer is correct when `brushScore(answer, ink) >= writeAcceptScore`. A lower score or `null` is a miss, not uncertain (Q6). Practice has no uncertain card, retry cap or deferral, and `deferItem` and `retryWriting` return `false` on practice runs.
  - **Correct.** Store the response, call `recordAnswer(..., { outcome: "correct", hinted: pending.hinted, retried: pending.tries > 0 }, day)`, advance, reset `pending`, and return `"advanced"`.
  - **First miss** (`pending.tries === 0`). Set `pending.tries = 1`, clear `tiles`, `choice` and `draft`, keep `hinted`, record no evidence, and return `"missed-once"`. The UI says「もういちど 見てみよう。」
  - **Second miss.** Store an `incorrect` response, call `recordAnswer(..., { outcome: "incorrect", hinted: pending.hinted, retried: true }, day)`, advance, reset `pending`, and return `"advanced"`. The UI reveals the answer with its reading, then moves on.
  - **Caller contract with `recordAnswer`.** `recordAnswer` adds `missed++` on **every** practice `incorrect` it receives, and `hinted++` only when `hinted` or `retried` is true. So the practice caller must call it with `incorrect` only on the second miss, always with `retried: true`, and never on the first miss. Passing `retried: false` on an `incorrect` would record a miss with no hinted evidence and an unhinted review.
  - **The last item answered**, correct or after the second miss, means `current === order.length`. Set `p.errand.done = true` and `p.trial = null`, and return `"finished"` instead of `"advanced"`.
  - Practice responses are not kept anywhere after the run. `trials[*].lastRun` is untouched, so a practice item never shows a result stamp in trial history. The UI therefore captures the current item and the correct answer **before** calling `answerItem`, so that it can reveal the answer after a `"finished"` second miss.
- **Evidence** (§5.4, via `recordAnswer` from step 04):
  - `hinted++` when a hint was used or it took more than one try;
  - otherwise `unaided++`, but only when the item ID was never answered before;
  - `missed++` on the second miss;
  - review through `scheduleReview(review, { hinted, retried }, day)`.

  Practice never touches `trials`, `badges`, `chapter` or `brush`.
- **Interaction with the trial.**
  - `startRun` clears `p.errand` (already in step 06, §5.5). Verify it here with a test.
  - `retryUnlocked(p, day)` becomes true once `errand.done` (step 06 rule `trials.runs === 0 || errand?.done || day > lastFinishedOn`). Verify it here end to end.

### Worked expectations

These were checked against the appendix banks and §4.3. Run 1 uses variant a; run 2 uses variant b.

| Run responses (others correct) | Passed | Expected errand `{kanji, task, items, brushLink}` and line key |
| --- | --- | --- |
| Run 1, only `t10-count-hana-01` incorrect | yes (7/8) | `{花, count, [p10-count-ame-01, p10-count-inu-01], false}` · `count` with 花→はな (no count practice for 花; 雨 has one, 土 and 水 none, then 犬 in bank order) |
| Run 2, only `t10-count-ao-01` incorrect | yes | `{青, count, [p10-count-ame-01, p10-count-inu-01], false}` |
| Run 1, only `t10-read-aka-01` incorrect | yes | `{赤, read, [p10-read-ame-01, p10-read-tsuchi-01], false}` · `read` with 赤→あか (no read practice for 赤; fallback walks 雨 then 土) |
| Run 2, only `t10-read-shiro-01` incorrect | yes | `{白, read, [p10-read-ame-01, p10-read-tsuchi-01], false}` |
| Run 2, only `t10-read-mizu-01` incorrect | yes | `{水, read, [p10-read-mizu-01, p10-read-sui-01], false}` (all same kanji and task items) |
| Run 2, only `t10-read-yasu-01` incorrect | yes | `{休, read, [p10-read-yasu-01], false}` |
| Run 1, `t10-write-ame-01` incorrect, `t10-read-ame-01` correct | yes | `{雨, write, [p10-write-ame-01], false}` · `readThenWrite`「雨は 読めたね。…」 |
| Run 1, `t10-write-ame-01` and `t10-read-ame-01` incorrect, `雨:read` unaided 0 before | yes (6/8 with all floors) | `{雨, write, [p10-write-ame-01], false}` · `write`「雨を 書く れんしゅうを しようね。」 |
| Same as above but `learning.skills["雨:read"].unaided = 1` beforehand | yes | line `readThenWrite` |
| Run 1, `t10-write-tsuchi-02` unclear and `t10-order-ame-01` incorrect | yes | `{土, write, [p10-write-tsuchi-01], false}` · `readThenWrite` (`t10-read-do-01` is a correct 土 reading this run) |
| Run 1, only `t10-order-tsuchi-01` incorrect | yes | `{土, order, [p10-order-tsuchi-01], true}` · `order` |
| Run 1, `t10-read-ame-01` and `t10-read-aka-01` incorrect | yes | `{雨, read, [p10-read-ame-01], false}` (slot read-1 before read-3) |
| Run 1, `t10-read-ame-01`, `t10-read-do-01`, `t10-order-ame-01` incorrect (5/8) | no | `{雨, read, [p10-read-ame-01], false}` (read outranks order) |
| Run 1, all 8 correct | yes | `null` |

## 3. Dependencies and prerequisites

- **Step 06 (required).**
  - `src/trial.ts` with contracts C6 and C7: types, `trialId`, `emptyPending`, `writeAcceptScore`, `startRun`, `answerItem` for trial runs, `finishRun`, `retryUnlocked`, `isDeferred`, `answeredCount`.
  - Step 06 leaves a seam where `finishRun` sets `p.errand` (§5.5 step 4). It is a placeholder that sets `null` or calls a stub. This step replaces it with `p.errand = suggest(p, { order, responses }, passed, day)`, called after the run's evidence is recorded and before `p.trial = null`.
- **Step 05.** `Progress` v3 with `learning`, `trial`, `trials`, `errand`; `Errand`, `TrialRun`, `Pending` (including `hinted`).
- **Step 04.** `recordAnswer` with the practice rules (C5).
- **Step 03.** `items`, `itemById`, `trialSlots`, `suggestionLines`, `ledger` (`kun`/`on`), and `ruby` from `src/scenes.ts`.
- **Existing.** `brushScore`, `brushCharacters` (`src/brush.ts`), `scheduleReview` (`src/reading.ts`).

Contracts consumed and extended, copied unchanged from the index:

```ts
// C6 (src/trial.ts, step 05)
export const trialId = "trial-k10-town"; export type TrialId = typeof trialId;
export interface TrialResponse { outcome: Outcome; answer: string; score: number | null; ink?: Ink; day: number }
export interface Pending { tries: number; deferred: boolean; uncertain: boolean; draft: Ink; tiles: string[]; choice: number | null; hinted: boolean }
export interface TrialRun { kind: "trial" | "practice"; trial: TrialId; run: number; order: ItemId[]; current: number;
  responses: Partial<Record<ItemId, TrialResponse>>; pending: Pending; restSeen: boolean; startedOn: number }
export interface Errand { kanji: Kanji10; task: Task; items: ItemId[]; line: string; createdOn: number; done: boolean; brushLink: boolean }
export function emptyPending(): Pending;

// C7 (src/trial.ts, step 06)
export const writeAcceptScore = 40; export const maxWritingRetries = 2; export const restAfter = 4;
export type AnswerValue = string | number | Ink;
export type AnswerResult = "ignored" | "advanced" | "uncertain" | "missed-once" | "finished";
export function retryUnlocked(p: Progress, day: number): boolean;
export function startRun(p: Progress, day: number): boolean;
export function answerItem(p: Progress, itemId: ItemId, answer: AnswerValue, day: number): AnswerResult;
export function retryWriting(p: Progress): boolean;
export function deferItem(p: Progress): boolean;
export function finishRun(p: Progress, day: number): void;

// C8 (src/trial.ts, this step)
export function suggest(p: Progress, run: Pick<TrialRun, "order" | "responses">, passed: boolean, day: number): Errand | null;
export function errandLine(errand: Pick<Errand, "kanji" | "task">, readingKnown: boolean): string;   // fills {字} with ruby
export function startErrand(p: Progress, day: number): boolean;   // errand open, not done, p.trial null → practice run, place "trial"
export function useHint(p: Progress): void;                        // sets pending.hinted
```

There are no blockers. Q5 (`pending.hinted`) and Q6 (practice writing below the score counts as a miss) are plan defaults from the index.

## 4. Scope and implementation guidance

**Files** (proposed, all under the project root):

- `src/trial.ts`. Add `suggest`, `errandLine`, `startErrand`, `useHint`, and the practice branch of `answerItem`. Make `deferItem` and `retryWriting` return `false` for practice runs. Replace the `finishRun` errand seam.
- `src/trial-errand.test.ts` (new) for this step's tests. Putting them in step 06's `src/trial.test.ts` instead is also fine.

**Invariants to preserve:**

- Pure module: no DOM, no assets. Never read `previewRank`, `chapter()` or `studyGrade`.
- The `finishRun` single-mutation guarantee (§5.5). `suggest` only reads; `finishRun` assigns its result.
- Trial-run behaviour from step 06 is unchanged. Step 06's tests must still pass.
- The errand never includes trial-pool items (R4).

**Exclusions:** no UI, copy rendering beyond `errandLine`, quests (step 08), or the result screen (step 12).

## 5. Verification

Write the tests first (Vitest, `memoryStorage` not needed: pure functions on `newProgress()`-based fixtures with explicit `day`). Build fixtures by playing runs through `startRun` / `answerItem` where practical, so slot and variant choices come from the real code.

Tests:

1. Every row of the worked-expectations table: `kanji`, `task`, `items`, `brushLink`, and `line` equal to `errandLine({kanji, task}, expectedReadingKnown)`. Spot-check two literal lines, e.g. the 花 count line contains `<ruby>花<rt>はな</rt></ruby>は なんかくかな？`.
2. A not-passed run with no incorrect or unclear item (hand-built `responses`) targets the failing domain's first item.
3. `finishRun` integration:
   - a passing all-correct run leaves `p.errand === null`;
   - a 5/8 run sets `p.errand` with `done: false` and `createdOn: day`.
4. `startErrand`:
   - fails with no errand, a done errand, or an active trial run;
   - succeeds otherwise, with the exact practice-run shape and `place === "trial"`.
5. Practice answering:
   - correct first try → `"advanced"`, and `unaided` increments once for a never-answered item. Answering the same item ID in a later errand does not increment `unaided` again;
   - first miss → `"missed-once"`, no evidence, `tries === 1`, inputs cleared;
   - second miss → `"advanced"`, response `incorrect`, `missed` and `hinted` each increment, review due `day + 1`;
   - hint then correct → `hinted++`, no `unaided`;
   - `useHint` survives a JSON round-trip of `p` (simulated reload);
   - a writing ink scoring below 40 or `null` counts as a miss. Use the `brushLessons` guide ink for a correct write and a stroke-count-wrong ink for a miss;
   - stale or duplicate `answerItem` → `"ignored"`;
   - `deferItem` and `retryWriting` → `false` on practice;
   - `useHint` is a no-op on a trial run.
6. Finishing:
   - the last practice item → `"finished"`, `errand.done === true`, `p.trial === null`;
   - `trials`, `badges` and `chapter` are unchanged.
7. Unlock:
   - after a not-passed run on day D, `retryUnlocked(p, D)` is `false`;
   - after the errand finishes on day D it is `true`;
   - independently, `retryUnlocked(p, D + 1)` is `true` without the errand;
   - then `startRun(p, D)` succeeds and clears `p.errand`.

Commands (via runlog), all of which must pass:

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "07 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "07 engineer" -- npm run check
```

## 6. Completion criteria

- [ ] `suggest`, `errandLine`, `startErrand`, `useHint` and practice `answerItem` exist with the C8 signatures unchanged.
- [ ] `finishRun` uses `suggest()`.
- [ ] All tests above pass. Step 03–06 tests still pass. `npm run check` is clean. Runlog IDs are recorded below.
- [ ] Assumptions A07-1 (ruby reading for `{字}`) and A07-2 (the fallback walk crosses kanji) are recorded in the execution record, with any deviation.
- [ ] The step 07 row in [index.md](index.md) is set to `done` with the commit hash. Commit message: `Step 07: Suggestion, errand and practice session rules`.

## 7. Execution record

**Step 07 work.**
- Housekeeping commit 5880fdb (step 06 review N1-N3) preceded the step.
- Red: runlog #105 (30 of 32 new tests failing on missing exports). Green: `npm test` 203 passed (#108); `npm run check` (#107) exit 0; `npm run build` and `npm run content:check` exit 0; `model-regressions.mjs` PASS.
- Tests are in `src/trial-errand.test.ts`: all 14 worked-expectation rows, the defensive domain-floor branch (two hand-built runs), slot-order-vs-deferral ranking, ruby lines, `finishRun` integration, `startErrand`, practice answering, finishing and the retry unlock.
- Budgets: no paid calls.

**Assumptions and deviations.**
- A07-1: `{字}` uses the first `kun` reading (else first `on`) with parentheses removed; it reads correctly for all eight kanji in the worked table.
- A07-2: the fallback walk crosses kanji (雨, 土, 水, then bank order), capped at 2 items; confirmed by the 花/赤/白 rows.
- Deliberate change to a step 06 test: "ignores ... a practice run" asserted that `answerItem` ignores any practice run. Step 07 gives practice runs their own rules, so it now asserts that a trial item ID on a practice run is ignored.
- Practice responses store no ink (the run is discarded when it ends); `score` is kept for writing.
- Defensive domain-floor branch: a domain counts as failing only when the run holds items of it and none is `correct`; if no failing domain has an item, `suggest` returns `null`.
- `suggest` reads `p` only for `learning.skills[k:read].unaided`; `finishRun` assigns the result.

**For later steps.** `errandLine(errand, readingKnown)` takes no `p`; callers (08, 12) compute `readingKnown` themselves (a correct reading in the run, or `skills[k:read].unaided > 0`). The first practice miss returns `"missed-once"`; the UI must capture the item and answer before the final `answerItem`, as the task says.

