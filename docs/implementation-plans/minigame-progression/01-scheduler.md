# Step 01: Scheduler core

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.2, §2.1 (R1–R3), §2.4 (AC1, AC2), §8 (A1) · [Architecture](../../architecture/minigame-progression.md) §5.1

## 1. Identity and objective

**Step 01.** Create `src/scheduler.ts`: a pure, DOM-free spaced-repetition module shared by every minigame. It holds one card per `kanji:task` (`KanjiSkill`), grades a card with SM-2-lite on day granularity, enforces the same-day guard, chooses the next card (same-session relearn, then due, then new up to 5 kanji a day), and tracks the in-memory session queue. Nothing in the game uses it yet: no save change, no UI. After this step the app behaves exactly as before and the module is fully unit-tested.

## 2. Requirements and context

- **R1.** One shared scheduler holds one card per `kanji:task` (D2). 習字 will play two tasks: `order` (write with an お手本 or tracing) and `write` (from a kana prompt, no model). The scheduler is key-agnostic about minigames; a `QueueFilter` restricts tasks and playable content.
- **R2.** Due cards first, then new cards. At most **5 new kanji a day** (D6) are introduced automatically. The very first card of a save that has never studied (no cards at all, no kanji introduced) is 雨 `order`, so the story's 雨 invitation lands on 雨.
- **R3.** The grade for a visit is committed once (by `play.ts`, step 04). The scheduler only provides `gradeCard`; there are no Anki buttons.
- **AC1 (scheduler part).** First card of a fresh save is 雨 `order`. On a day with 6 never-seen playable kanji, exactly 5 are introduced. The `write` card for a kanji appears no earlier than the day after its `order` card was first graded.
- **AC2 (scheduler part).** A card graded `again` in a session returns after 3 other cards (or next, if fewer remain). A reload rebuilds the session empty; relearn cards are still due today, so nothing is lost.
- **A1.** "5 new a day" counts kanji, not cards; a kanji's later `write` card is not new.
- **Planner default PD5.** `write` eligibility uses the §5.2 rule: the kanji's `order` card has `reps ≥ 1` and `lastDay < day`. (AC1 says "graded good or easy"; a `hard` also sets `reps`. AC1's test uses `good`, so both hold.)
- **Architecture.** No new dependency (no `ts-fsrs`). The card keeps enough state to re-seed FSRS later. The scheduler is a pure function with the `(card, grade, day)` shape of the existing `scheduleReview` in `src/reading.ts`.
- **Trial isolation (shared constraint).** `trial.ts` must not import this module, now or later. Grading by trial items arrives in step 03 through `learning.ts`.
- **なぞり cap (user decision Q1).** Not handled here: ranks are step 02 (`ranks.ts`). The scheduler grades whatever grade it is given; a traced visit is graded `hard` by `play.ts` (step 04).

### Grading rules (design §5.2, restated)

`gradeCard(card | undefined, grade, day, { inSession })`. A missing card is a new card: `{ due: day, interval: 0, ease: startEase (2.5), reps: 0, lapses: 0, lastDay: null }` before grading. Ease is clamped to `minEase`–`maxEase` (1.3–2.8). Interval is capped at `maxInterval` (180).

| Card state | again | hard | good | easy |
| --- | --- | --- | --- | --- |
| new or relearning (`reps = 0`) | interval 0; due today if `inSession`, else day + 1 | interval 1 | interval 1 | interval 3 |
| reviewing (`reps ≥ 1`) | `lapses++`, `reps = 0`, ease −0.2, interval 0, due as above | interval ⌈interval × 1.2⌉, ease −0.15 | interval max(interval + 1, round(interval × ease)) | round(interval × ease × 1.3), ease +0.15 |

- Every non-`again` grade sets `reps++`, `due = day + interval`, `lastDay = day`. `again` also sets `lastDay = day`.
- Use the ease **before** the grade's own ease change when computing the new interval (state it in a comment; test it).
- **Same-day guard.** If `card.lastDay === day` and the grade is not `again`, the card keeps its current `interval` and `due` (it can only shorten: if the computed `due` is earlier, take the earlier one; never lengthen). `reps` and `ease` are unchanged too. This stops farming by repeated focus visits.
- **Outside callers** (step 03): `inSession: false` never schedules today; `again` → due day + 1, as `scheduleReview` does today.
- `practiceGrade(result)`: correct & !hinted & !retried → `good`; correct otherwise → `hard`; incorrect → `again`; unclear → `null`.
- `cardFromReview(review)` (used by the v4 migration in step 02): `interval` by `streak` 0 → 1, 1 → 1, 2 → 3, 3 → 7; `reps = streak`; `ease 2.5`; `lapses 0`; `due` and `lastDay` kept. The existing `Review` is `{ due: number; lastDay: number; streak: number }` (0–3) in `src/reading.ts`.

### Queue rules (design §5.2, restated)

`nextCard(state, day, filter, session)` — does not mutate:

1. **Relearn.** A `session.relearn` entry whose `after` reached 0 → that skill. If no other candidate exists (no due, no new card other than relearn entries), the earliest relearn entry is returned even if `after > 0` ("or next, if fewer remain").
2. **Due.** Cards with `due ≤ day` whose task is in `filter.tasks` and `filter.playable(kanji, task)`, excluding skills already shown in this session unless they are relearn entries; order: earliest `due`, then `order` before `write`, then ledger order (`kanji10`). Eligible `write` cards (rule 4) without a card count here as due, after real due cards.
3. **New.** If `newAllowance(srs, day) > 0`: the first kanji with no card for any filter task and not in `intro.kanji` today, in this order: if `srs.cards` is empty and no kanji was ever introduced, 雨 (when playable); then kanji the player met in scenes, by `learning.skills[`${k}:read`].firstSeen` ascending; then ledger order. Only kanji with `filter.playable(k, "order")`. Returns its `order` skill with `source: "new"`.
4. **Write eligibility.** A `${k}:write` skill with no card becomes eligible (source `"queue"`, not counted toward the 5) when `"write"` is in `filter.tasks`, `filter.playable(k, "write")`, and the `${k}:order` card has `reps ≥ 1` and `lastDay < day`.
5. Otherwise `null` (empty state).

- `introduce(srs, kanji, day)`: if `srs.intro.day !== day`, reset to `{ day, kanji: [] }`; add `kanji` once. Step 04's `commit` calls it when it grades the first visit of a kanji with no 習字 card (queue or focus), so focus introductions count toward today's 5; opening or skipping introduces nothing (coordinator decision, step 04 review B1). Since step 04, "never studied" (雨 first) means `srs.cards` is empty, whatever `intro` holds.
- `newAllowance(srs, day)`: `newPerDay − (intro.day === day ? intro.kanji.length : 0)`, never below 0.
- `remainingToday(state, day, filter)`: `due` = due playable cards + eligible `write` cards; `fresh` = min(`newAllowance`, number of introducible playable kanji). Used for 「きょう あと {n}まい ・ あたらしい {m}」 (n = due + fresh, m = fresh) and the 手帳 quest (step 08).
- `noteShown(session, skill, grade)`: `count++`, `shown.push(skill)`; decrement every relearn entry's `after` (floor 0); remove the entry for `skill` if present; on `again`, push `{ skill, after: relearnAfter }` (3). A skip (`grade: null`) counts as shown.

## 3. Dependencies and prerequisites

None (first step). Existing code consumed (inspected at `e01fb12`):

- `src/curriculum.ts`: `kanji10` (80 kanji, ledger order), `Kanji10`, `tasks`, `Task` (`"read" | "write" | "order" | "count"`), `KanjiSkill` (`${Kanji10}:${Task}`).
- `src/learning.ts`: `LearningState` (`skills[skill].firstSeen: number | null`), `Outcome` (`"correct" | "incorrect" | "unclear"`).
- `src/reading.ts`: `Review` (`{ due, lastDay, streak }`) and `scheduleReview` (reference for shape only).
- Test tooling: Vitest via `npm test`, tests beside the code.

## 4. Scope and implementation guidance

### Contract C1 (produce exactly this)

```ts
export type Grade = "again" | "hard" | "good" | "easy";
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export const newPerDay = 5; export const relearnAfter = 3; export const maxInterval = 180;
export const startEase = 2.5; export const minEase = 1.3; export const maxEase = 2.8;
export function emptySrs(day: number): SrsState;
export function gradeCard(card: Card | undefined, grade: Grade, day: number, opts: { inSession: boolean }): Card;
export function practiceGrade(result: { outcome: Outcome; hinted: boolean; retried: boolean }): Grade | null;
//   correct & !hinted & !retried → good; correct otherwise → hard; incorrect → again; unclear → null
export function cardFromReview(review: Review): Card;   // v4 migration: interval by streak 0→1,1→1,2→3,3→7; reps = streak
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
export interface QueueSession { shown: KanjiSkill[]; relearn: { skill: KanjiSkill; after: number }[]; count: number }
export function emptySession(): QueueSession;
export function noteShown(session: QueueSession, skill: KanjiSkill, grade: Grade | null): void;
//   count++ and shown.push for any visit; decrements every relearn `after`; pushes { skill, after: relearnAfter } on "again"
export type CardSource = "queue" | "new" | "focus";
export function nextCard(state: { srs: SrsState; learning: LearningState }, day: number, filter: QueueFilter,
  session: QueueSession): { skill: KanjiSkill; source: "queue" | "new" } | null;
export function introduce(srs: SrsState, kanji: Kanji10, day: number): void;   // resets intro when intro.day !== day; idempotent per kanji
export function newAllowance(srs: SrsState, day: number): number;              // newPerDay − kanji introduced today, ≥ 0
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
export function validSrs(value: unknown): boolean;
```

`nextCard` does not mutate; `play.ts` `commit` calls `introduce` when it grades the first visit of a kanji with no 習字 card; opening or skipping a card introduces nothing, and 雨 stays first while `srs.cards` is empty (step 04 review, coordinator decision).

### Files

| File | Change |
| --- | --- |
| `src/scheduler.ts` (new) | Contract C1. Imports: types from `curriculum.ts`, `learning.ts`, `reading.ts`; value `kanji10` from `curriculum.ts`. No DOM, no `progress.ts` value import, no `main.ts`. |
| `src/scheduler.test.ts` (new) | Tests below. |

### Guidance and invariants

- `emptySrs(day)` = `{ cards: {}, intro: { day, kanji: [] }, done: 0 }`.
- `gradeCard` returns a new object and never mutates its input. Results are integers except `ease` (keep ease rounded to 2 decimals to keep saves stable and comparisons exact).
- `validSrs`: object with `cards` whose keys are valid `KanjiSkill`s (known kanji, known task) and values have safe-integer `due`, `interval` (0–`maxInterval`), `reps ≥ 0`, `lapses ≥ 0`, `lastDay` null or safe integer, finite `ease` within 1.3–2.8; `intro.day` safe integer, `intro.kanji` known, unique kanji; `done` safe integer ≥ 0. Reject, never repair.
- Determinism: the same `(state, day, filter, session)` always gives the same result; no `Math.random`, no `Date`.
- Exclusions: no save field (`Progress.srs` arrives in step 02), no `play.ts`, no UI, no wiring into `learning.ts` or `trial.ts`.

## 5. Verification

Write the tests first (Vitest, explicit `day` values, no wall clock), record the red run, then implement.

**Tests (`src/scheduler.test.ts`):**
- Grade table: each cell for a new card and for a reviewing card (e.g. interval 4, ease 2.5): resulting `interval`, `ease`, `reps`, `lapses`, `due`, `lastDay`.
- Ease clamps at 1.3 (repeated `again`/`hard`) and 2.8 (repeated `easy`); interval cap 180.
- `again` with `inSession: true` → due today; with `inSession: false` → due day + 1. `inSession: false` never schedules today for any grade.
- Same-day guard: a second `good` on the same day leaves `interval` and `due` unchanged; an `again` on the same day still resets.
- `practiceGrade` for all outcome/hint/retry combinations, `unclear` → null.
- `cardFromReview` for streak 0–3, keeping `due` and `lastDay`.
- Queue: empty srs → 雨 `order`, source `"new"`; with 雨 unplayable → first kanji by `firstSeen`, then ledger order; due before new; earliest due first, `order` before `write`, ledger order ties.
- Daily limit: a filter with 6 never-seen playable kanji → introducing via `nextCard` + `introduce` yields exactly 5 new, then `null`; next day the counter resets. Focus-style `introduce` of an extra kanji reduces the allowance.
- `write` eligibility: not on the day its `order` card was first graded; eligible the next day; does not consume new allowance; excluded when `"write"` is not in `filter.tasks` or not playable.
- Relearn: `again` in session → the card returns after exactly 3 other cards; with fewer than 3 others left, it comes back next.
- `remainingToday` counts for a fixture (due, eligible write, fresh capped by allowance and by available kanji).
- `validSrs` accepts `emptySrs` and a populated state; rejects bad skill keys, ease out of range, negative reps, duplicate intro kanji.
- Determinism: two calls with the same inputs give deep-equal results; `nextCard` does not mutate its arguments.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "01 engineer" -- npm test
$R run --label "01 engineer" -- npm run check
$R run --label "01 engineer" -- npm run build
```

No browser check is needed: nothing user-visible changes. Confirm by `git diff --stat` that only the two new files changed.

## 6. Completion criteria

- [ ] Contract C1 exported exactly as written from `src/scheduler.ts`.
- [ ] All tests above pass; red and green runs recorded; `npm test`, `npm run check`, `npm run build` pass (runlog IDs in the execution record).
- [ ] No other source file changed; `trial.ts` does not import the scheduler.
- [ ] Index row 01 set to `done` with the commit hash; commit `Step 01: Scheduler core` on the implementation branch (PD1). Do not push.

## 7. Execution record

**Round 1 (engineer, opus, 2026-12-03), from `bad64a8`.**

Runs (runlog):

| Run | Command | Result |
| --- | --- | --- |
| #272 | `npm test` (baseline) | exit 0, 322 passed |
| #273 | `npm test` (red, before the stub) | exit 1, `scheduler.test.ts` cannot import `./scheduler` |
| #274 | `npm test` (red, contract stub that throws) | exit 1, 39 failed (all "not implemented"), constants test passed |
| #275 | `npm test` (green) | exit 0, 362 passed (40 new) |
| #276 | `npm run check` | exit 0 |
| #277 | `npm run build` | exit 0 |

Files: `src/scheduler.ts` and `src/scheduler.test.ts` (new); no other source file changed. `trial.ts` does not import the scheduler. No browser check (nothing user-visible). Budgets: none spent.

Deviations and interpretations:

- **Same-day guard applies only while the card is scheduled past today** (`lastDay === day && due > day`). As written ("`lastDay === day` and not `again` keeps interval and due"), an in-session relearn would never leave today: `again` sets `lastDay = day, due = day`, so the relearn's `good` would keep `due = day`, the card would stay due after the relearn (shown again after any reload, and counted in `remainingToday` all day) and its `reps` would stay 0. With the refinement, a relearn `good` grades by the new-card row (interval 1, due tomorrow), and every test the task lists still holds: a second good the same day changes nothing, `again` still resets, and repeated focus visits cannot lengthen the interval. Test: "lets a card that is due again today (an in-session relearn) leave today". If the reviewer wants the literal rule, it is a one-line change, but it brings back the loop described above.
- Non-`again` intervals are floored at 1 (`max(1, …)`) so a reviewing card with `interval 0` (possible in a valid but odd save) cannot be scheduled today by `hard`. Cells of the grade table are unchanged.
- `scheduler.ts` also imports the value `tasks` from `curriculum.ts` (for `validSrs` key checks and task ordering), in addition to `kanji10`.
- In the guard, when the newly computed `due` is earlier, both `due` and `interval` take the computed values; `reps` and `ease` stay.

Behaviour later steps should know:

- `nextCard` puts 雨 first only when `srs.cards` is empty **and** `srs.intro.kanji` is empty, so a focus introduction before any study (step 04 `focus`) turns the 雨-first rule off.
- Write eligibility (PD5, `lastDay < day`) means that if the `order` card is reviewed today, its `write` card waits for a day when the `order` card is not reviewed. It still appears no earlier than the day after the first `order` grade (AC1).
- Relearn entries are held out of the due and new lists until their counter reaches 0, or until nothing else is left. A relearn entry for a skill the filter cannot play is ignored.
- Kanji are new when they have no card for any **filter** task, are not in today's `intro.kanji`, and `order` is a playable filter task.

**Review round 1 (opus reviewer, runs #278–280 at `f69dd6f`): clean.** Report: `.git/orchestrator/reports/01-reviewer-1.md`. Deviations 1 (same-day guard only while `due > day`) and 2 (non-`again` interval floor of 1) accepted as correct against the design. Follow-ups in commit `Step 01: review follow-ups`:

- N1: test "floors non-again intervals at 1 for a reviewing card with interval 0" (reps 1, interval 0; `hard` and `easy`, in and out of session). With the floor removed it fails (#281); restored, it passes.
- N3: the restated same-day guard in `03-items-grade-cards.md` (§2) and `07-kanji-wall.md` (§2 and the C1 note) now says it applies only while the card's `due > day`, citing this record.
- Index row 01 carries `f69dd6f`; outcome line appended to `log.md`.
- Final runs: #282 `npm test` exit 0, 363 passed; #283 `npm run check` exit 0.
