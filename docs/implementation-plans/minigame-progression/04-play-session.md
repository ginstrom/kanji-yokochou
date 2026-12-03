# Step 04: `play.ts` visits and the minigame session

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §4.2, §5.2, §5.3 · [Architecture](../../architecture/minigame-progression.md) §5.2–§5.3 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 04.** Create `src/play.ts`, the only writer of evidence, cards and ranks for minigame results, with its pure helpers. A **visit** is one stay on one card: it collects checks (`attempt`) until the player presses つぎへ or a return button, which commits **one** grade for the visit (`commit`). A **session** wraps the scheduler queue (step 01) for one minigame: it opens the next card, opens a focused kanji from the wall, and keeps the in-memory relearn counters. Also add three small helpers the session and later steps need: `hasGuide`, `practiceWriteItem` and `kanjiReading`.

No UI changes in this step. The existing desk keeps working exactly as after step 02; step 05 mounts the session in the new おけいこ desk. After this step `npm test` covers every grade-table row, skip, focus, relearn and the なぞり cap through `attempt`.

## 2. Requirements and context

- **R1.** One shared scheduler card per `kanji:task`. 習字 plays `order` (write with an お手本 or tracing available) and `write` (write from a kana prompt, no model).
- **R2.** Due cards first, then new cards; at most 5 new kanji a day are introduced automatically. The first card of a save that has never studied is 雨 `order` (scheduler, step 01).
- **R3.** The player stays on a card as long as they like. つぎへ commits one grade for the visit, taken from its best attempt, and opens the next card. つぎへ before any check skips with no grade. There are no Anki grade buttons.
- **R4.** The open visit (card, best result, hints used) survives leaving and reloading: it is saved in `brush.study` (step 02). The session queue is in memory and is rebuilt from the cards after a reload.
- **R6.** A focused visit (from the wall, a quest or the trial errand) is graded like any visit. A focused kanji with no card yet is introduced when a visit for it is graded and then counts toward today's 5 (coordinator decision, step 04 review B1: opening or skipping uses no slot; supersedes the design's "introduced now").
- **R7 + user decision Q1 (overrides the design).** Ranks are per minigame per kanji with goals 50/62/73/84/92. **Ranks earned while tracing (なぞり) are capped at C**: B, A and S need writing without tracing. The cap lives in `recordRankScore` (step 02, contract C2); `attempt` must pass `traced: input.mode === "trace"` on every check.
- **R8.** An `order` visit records hinted `order` evidence per scored check, as today (`recordBrushScored`). A `write` visit records practice writing evidence once, at commit, through the practice item (first unpeeked correct answer → unaided; peeked or retried → hinted; no correct check → missed). Neither feeds the trial.
- **AC1 (part).** A check scoring ≥ 50 on an `order` card then つぎへ grades it (`good` in おてほん) so it comes back tomorrow.
- **AC2.** つぎへ with no check skips: the card JSON is byte-identical. A card graded `again` in a session returns after 3 other cards (or next, if fewer remain).
- **AC4 (part).** A `write` visit with a correct first check and no peek adds `unaided` once for that kanji's `write` skill; a peeked visit adds `hinted`.

**Grade for the visit** (design §4.1; committed at つぎへ from the whole visit; the player never sees grade names):

| Grade | `order` card | `write` card |
| --- | --- | --- |
| skip (`null`) | no check yet | no check yet |
| again | every check unscorable (`best === null`) | no correct check, or 「こたえを 見る」 used (`revealed`) |
| hard | best < 50, or any check made in なぞり (`traced`) | correct only after peeking |
| good | best ≥ 50 in おてほん | correct, not on the first check, no peek |
| easy | best ≥ 84 in おてほん | correct on the first check, no peek |

Read the `order` rows top-down: unscorable-only → again; else traced or best < 50 → hard; else best ≥ 84 → easy; else good. For `write`: revealed or not correct → again; else peeked → hard; else firstCorrect → easy; else good. "Retry" on a `write` card means a second or later check in the same visit.

**Write correctness.** A `write` check is correct when `brushScore ≥ 40` (`writeAcceptScore` in `trial.ts`). The desk computes it and passes `correct`; `play.ts` must not import `trial.ts` values (use the literal through a local constant or have the caller pass `correct`; the caller passes it).

**なぞり cap interplay (PD3).** "Without tracing" means おてほん mode or a `write` card. The cap is per check, not per visit: a なぞり check at `cleared >= 2` neither clears nor raises `best` and returns `capped: true`; if the player then switches to おてほん in the same visit, an おてほん check can clear B and above. The visit's `traced` flag still makes its **grade** `hard` (the grade table), independent of the cap. Ranks above C already in a save are kept (PD2).

**Planner defaults used here** (index):

- **PD3** as above.
- **PD5** `write` eligibility follows the scheduler's §5.2 rule (step 01); nothing to do here beyond using `nextCard`.
- **PD8** Before step 07, the trial errand's 「習字で なぞる」 opens `session.focus(k)`; this step provides `focus`.
- **PD9** 「きょう あがった ランク」 has no saved source: `Session.today()` is in memory for this page load.
- **PD10** Chip text is step 05's concern, but `Visit.source` must distinguish `"new"` (the queue offered a kanji with no card; it is introduced when the visit is graded), `"queue"` (due card, including a `write` card's first appearance) and `"focus"`.

## 3. Dependencies and prerequisites

Steps 01, 02 and 03 must be done. Their contracts, copied unchanged from the index:

### C1. Scheduler (step 01) — `src/scheduler.ts`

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

Grading table, queue order, first card 雨 and `write` eligibility are design §5.2 (restated in 01). `nextCard` does not mutate; `play.ts` `commit` calls `introduce` when it grades the first visit of a kanji with no 習字 card; opening or skipping a card introduces nothing, and 雨 stays first while `srs.cards` is empty (step 04 review, coordinator decision).

### C2. Ranks with the なぞり cap (step 02) — `src/ranks.ts`

```ts
export const practiceRanks = ["D", "C", "B", "A", "S"] as const;      // moved from brush.ts; brush.ts re-exports
export type PracticeRank = (typeof practiceRanks)[number];
export interface RankProgress { cleared: number; best: number }       // moved from brush.ts
export const minigames = ["shuji"] as const; export type MinigameId = (typeof minigames)[number];
export interface Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }
export const rankGoals: Record<MinigameId, readonly number[]>;        // shuji: [50, 62, 73, 84, 92]
export const traceCap = 2;                                             // tiers clearable while tracing: D and C
export function emptyRanks(): Ranks;
export function rankOf(ranks: Ranks, game: MinigameId, kanji: Kanji10): RankProgress;   // { cleared: 0, best: 0 } when absent
export function bestRank(progress: RankProgress): PracticeRank | null;                   // highest cleared tier
export function practicePercent(progress: RankProgress, game?: MinigameId): number;      // moved from brush.ts
export function traceCapped(progress: RankProgress, traced: boolean): boolean;           // traced && cleared >= traceCap
export function recordRankScore(ranks: Ranks, game: MinigameId, kanji: Kanji10, score: number,
  opts: { traced: boolean }): PracticeRank | null;   // returns the tier cleared now, else null
export function validRanks(value: unknown): boolean;
```

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card). Ranks above C already in a save are kept (planner default PD2).

### C3. Save v4 (step 02) — `src/progress.ts`, `src/visit.ts`, `src/catalog.ts` IDs

```ts
// src/catalog.ts (IDs only in step 02; entries added in step 15)
export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export function validGrantId(id: string): id is GrantId;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }

// src/visit.ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}
export function validVisit(value: unknown): boolean;   // Visit | null

// src/progress.ts — Progress v4 = v3 fields with version: 4, plus
srs: SrsState; ranks: Ranks; grants: Partial<Record<GrantId, number>>;   // grant id → day granted
wallet: Wallet; inventory: Inventory;
// brush: BrushProgress gains study: Visit | null; `practice` is read only for migration and no longer written
export function upgradeToV4(p: ProgressV3, day: number): Progress;
```

(The rest of C3 — migration details, `isBehind` additions, desk ranks — is produced by step 02 and not changed here. Note `isBehind` adopts a stored save whose `srs.done` is higher, which is why `commit` must increment `srs.done`.)

### C4. Items grade cards (step 03) — `src/learning.ts`

```ts
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number, srs: SrsState | null): void;
```

`SkillRecord.review` is never written again (left in place until v5 drops it). When `srs` is a state, a non-`unclear` answer also grades `srs.cards[`${kanji}:${task}`]` with `gradeCard(card, grade, day, { inSession: false })`, where `grade = practiceGrade(result)` for practice items and `practiceGrade({ outcome, hinted: false, retried: outcome === "incorrect" })` for trial and mock items. `srs: null` records evidence only (used by `play.ts`, which grades the card itself). `trial.ts` passes `p.srs` (a `Progress` field, no scheduler import). Grading here does not change `srs.done` (only minigame commits do).

**Existing code (inspected at `e01fb12`):** `src/learning.ts` `recordBrushScored(learning, character)` adds `hinted++` on `${c}:order`. `src/brush.ts` has `brushCharacters = ["雨", "土", "水"]`, `BrushMode = "recall" | "model" | "trace"`, `brushScore`. `src/curriculum-items.ts` has practice write items `p10-write-ame-01`, `p10-write-tsuchi-01`, `p10-write-mizu-01` (`WriteItem`, `answer: BrushCharacter`) and `served(item)`. `src/trial.ts` has a private `readingOf(kanji)` (ledger first kun, else first on, okurigana parentheses removed) used by `errandLine`. `src/curriculum.ts` has `kanji10`, `ledger`, `Kanji10`, `Task`, `KanjiSkill`.

## 4. Scope and implementation guidance

### Contract C5 (produce exactly this)

```ts
export interface AttemptInput { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean }
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points 0 until step 19
export function visitGrade(visit: Visit): Grade | null;   // design §4.1 grade table; null = skip
export function openVisit(p: Progress, skill: KanjiSkill, source: CardSource, day: number): Visit;   // sets brush.study; introduces nothing (commit introduces a kanji with no 習字 card)
export function attempt(p: Progress, input: AttemptInput, day: number): AttemptResult;
export function commit(p: Progress, day: number, session: QueueSession): CommitResult | null;   // null for a skip (card byte-identical)
export interface Session {
  current(): Visit | null;
  next(): Visit | null;                               // opens the next card (or null = empty state); commits nothing
  focus(kanji: Kanji10, task?: Task): Visit;           // from the wall or a quest; uses a new slot only once a visit is graded
  attempt(input: AttemptInput): AttemptResult;
  commit(): CommitResult | null;
  remaining(): { due: number; fresh: number };
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                                   // 0 until step 19
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };   // in memory, this page load
}
export function createSession(deps: { current: () => Progress; day: () => number; game: MinigameId; filter: QueueFilter }): Session;
// src/brush.ts (step 04): export function hasGuide(kanji: Kanji10): boolean;   // slice 1: 雨・土・水; step 10 makes it registry-based
// src/curriculum-items.ts (step 04): export function practiceWriteItem(kanji: Kanji10): WriteItem | undefined;   // served practice write item
// src/curriculum.ts (step 04): export function kanjiReading(kanji: Kanji10): string;   // moved from trial.ts readingOf (first kun, else on, okurigana removed)
```

The session never persists; the caller persists once after each mutating call. `attempt` on an `order` card records `recordBrushScored` (hinted `order`) for a non-null score and calls `recordRankScore` with `traced: mode === "trace"`, where the desk passes `mode: "trace"` for any sheet with a stroke drawn while the なぞり guide was showing, whatever the selected mode at check time (PD3). `commit` grades the card once (`gradeCard(…, { inSession: true })`), introduces the kanji when it had no 習字 card before this grade, records a `write` visit through `recordAnswer(p.learning, practiceWriteItem(k), result, day, null)` (evidence only, so the card is graded once), where `result` is `{ outcome: "correct", hinted: peeked || revealed, retried: !firstCorrect }` after a correct check and `{ outcome: "incorrect", hinted: false, retried: false }` otherwise (design §4.1: a visit with no correct check is missed only), increments `srs.done`, calls `noteShown`, and sets `brush.study = null`.

### Files

| File | Change |
| --- | --- |
| `src/play.ts` (new) | C5. Imports `scheduler`, `ranks`, `visit`, `learning`, `curriculum`, `curriculum-items` (values), `brush` (types and `hasGuide`), `Progress` type. No DOM, no `main.ts`, no `trial.ts` values. |
| `src/play.test.ts` (new) | Tests below. |
| `src/brush.ts` (existing) | Add `hasGuide(kanji: Kanji10): boolean` = `brushCharacters.includes(kanji)`. No other change. |
| `src/curriculum-items.ts` (existing) | Add `practiceWriteItem(kanji)`: the first served item with `pool === "practice"`, `task === "write"`, `answer === kanji` (or `kanji === kanji`), else `undefined`. |
| `src/curriculum.ts` (existing) | Add `kanjiReading(kanji)`; `trial.ts` replaces its private `readingOf` with it (no behaviour change; existing `errandLine` tests must still pass). |
| tests beside each helper | `hasGuide`, `practiceWriteItem`, `kanjiReading` unit tests. |

### Behaviour details

- **`openVisit`** creates `{ card: skill, source, checks: 0, best: null, correct: false, firstCorrect: false, peeked: false, traced: false, revealed: false }`, and stores it in `p.brush.study`. It introduces nothing and creates no card: `commit` introduces the kanji (when it had no card for any 習字 task before this grade) and creates the card (`gradeCard(undefined, …)`), so a skipped or merely opened card uses no new slot (step 04 review B1). For the 習字 desk, also select the kanji's draft: when the kanji is one of `brushCharacters`, call the existing `chooseBrushCharacter(p.brush, kanji)` so drafts per kanji keep working (step 05 relies on it).
- **`attempt`** with `p.brush.study === null` returns `{ cleared: null, capped: false }` and changes nothing. Otherwise: `checks++`; `traced ||= mode === "trace"`; `peeked ||= input.peeked`.
  - `order` card: if `score !== null`, `best = max(best ?? 0, score)`, `recordBrushScored(p.learning, kanji)`, then `capped = traceCapped(rankOf(p.ranks, game, kanji), mode === "trace")` and `cleared = recordRankScore(p.ranks, "shuji", kanji, score, { traced: mode === "trace" })`.
  - `write` card: if `correct` and not already `correct`: `correct = true`, `firstCorrect = checks === 1 && !peeked`. `best` as above for a non-null score; `recordRankScore` with `traced: false` (a `write` card is never tracing). No evidence yet.
  - Return `{ cleared, capped }`. The session adds `{ kanji, rank: cleared }` to `today().cleared` when `cleared !== null`.
- **`revealed`** is set by the desk's 「こたえを 見る」 (step 06). Expose it through `attempt` input? No — keep C5 unchanged: step 06 sets `p.brush.study.revealed = true` through a small exported helper it adds (`reveal(p)`), or this step may add `export function reveal(p: Progress): void` now (additive export, allowed). Prefer adding `reveal` now with a test.
- **`commit`**: no open visit → `null`. `visitGrade(visit) === null` → set `brush.study = null`, call `noteShown(session, skill, null)`, return `null`; `srs` (cards, `intro` and `done`), `learning` and `ranks` are unchanged (deep-equal / byte-identical JSON). Otherwise, if the kanji has no card for any 習字 task, `introduce(p.srs, kanji, day)`; then grade with `gradeCard(p.srs.cards[skill], grade, day, { inSession: true })`, store it, record `write` evidence (C5 text), `srs.done++`, `noteShown(session, skill, grade)`, `brush.study = null`, and return `{ grade, due: card.due, points: 0, skill }`. The day used is the commit day (design: a visit left open over a day change is committed against the new day).
- **Same-day guard** is inside `gradeCard` (step 01); do not duplicate it.
- **`createSession`** keeps one `QueueSession` (`emptySession()`) and the `today` tallies in closure. `current()` returns `p.brush.study`. `next()`: if a visit is open, return it unchanged (resume after reload); else `nextCard({ srs, learning }, day, filter, session)` → `openVisit(p, skill, source, day)`, or `null`. `focus(kanji, task = "order")`: if the open visit is already that skill, return it; if another visit is open and has checks, commit it first (step 07's toggle relies on this); if it has no checks, drop it without a grade (`noteShown(…, null)`); then `openVisit(p, `${kanji}:${task}`, "focus", day)`. `commit()` delegates to `commit(p, day, session)` and counts non-null results in `today().cards`. `remaining()` = `remainingToday`. `ranks()` = `p.ranks[game]`. `balance()` returns 0.
- `deps.current()` is read on every call (the tab may adopt a newer save between calls).
- **Exclusions.** No DOM, no desk changes, no points (step 19), no quest changes (step 08), no rank grants (step 19).

## 5. Verification

Write the tests first (Vitest, explicit `day`, `newProgress()` or fixtures from `src/test-support/fixtures/saves.ts`; a test filter `{ tasks: ["order", "write"], playable: (k, t) => hasGuide(k) && (t === "order" || !!practiceWriteItem(k)) }`).

- `visitGrade`: one test per row of the grade table for both card types, including skip (`checks === 0` → `null`), `order` all-unscorable → again, traced with best 90 → hard, best 49 → hard, 50 and 83 → good, 84 → easy; `write` revealed → again, peeked-then-correct → hard, correct on check 2 → good, correct on check 1 → easy.
- Skip: open 雨 order, `commit` with no attempt → `null`, and `JSON.stringify(p.srs)`, `p.learning`, `p.ranks` are identical to before; `brush.study` is null. Skipping a `"new"` 雨 leaves `srs` identical to before the open (allowance stays 5); a reload offers 雨 again, and the next day 雨 is still first (B1).
- `attempt` order: a score of 55 in おてほん records one `hinted` on `雨:order`, clears D (`cleared: "D"`), sets `best`; a `null` score increments `checks` only.
- **なぞり cap through `attempt`:** with `ranks.shuji.雨 = { cleared: 2, best: 0 }`, an attempt `{ score: 95, mode: "trace" }` returns `{ cleared: null, capped: true }` and leaves the rank unchanged; then `{ score: 80, mode: "model" }` in the same visit clears B; the visit still grades `hard` (traced). With `cleared: 1`, a traced 70 clears C.
- `write` evidence: correct first check, no peek → after commit `learning.skills["雨:write"].unaided === 1` and `hinted === 0`, grade `easy`; a second identical visit adds no further `unaided` (first-answer rule); peeked visit → `hinted` +1; no correct check → `missed` +1, grade `again`. Each commit calls `recordAnswer` exactly once and the card is graded once (`reps` +1, not +2).
- `srs.done` increments by one per non-skip commit and not on skip.
- Session queue: fresh save → `next()` opens `雨:order` with source `"new"` and `srs.intro.kanji` stays empty until the visit is graded; reload simulation (new session over the same progress with `brush.study` set) → `next()` returns the same visit. After committing `again`, the card returns after 3 other committed or skipped cards (or next when fewer remain; use a filter with ≥ 4 playable kanji by stubbing `playable`).
- Focus: `focus("土")` on a save with no 土 card uses no slot until graded; leaving it ungraded keeps `newAllowance` at 5, and a graded focus visit drops it by 1; a focused second `good` visit the same day does not lengthen the interval (same-day guard); `focus` while another visit has checks commits it first; with no checks it is dropped with no grade.
- `today()`: counts committed cards and lists rank clears in order.
- Helpers: `hasGuide` true for 雨・土・水 only; `practiceWriteItem("雨")?.id === "p10-write-ame-01"`, `practiceWriteItem("火") === undefined`; `kanjiReading("雨") === "あめ"`, and the existing `errandLine` tests still pass.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "04 engineer" -- npm test
$R run --label "04 engineer" -- npm run check
$R run --label "04 engineer" -- npm run build
$R run --label "04 engineer" -- npm run content:check
```

**Manual check:** `npm run dev`, play one 習字 check on the existing desk and confirm nothing changed (this step adds no UI).

## 6. Completion criteria

- [ ] Contract C5 exported exactly as written, plus `hasGuide`, `practiceWriteItem`, `kanjiReading` (and the optional additive `reveal`).
- [ ] Every test above passes; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] `play.ts` imports no DOM, no `main.ts` and no `trial.ts` values; `trial.ts` gains no import from `play`, `scheduler` or `ranks`.
- [ ] Index row 04 set to `done` with the commit hash; commit `Step 04: play.ts visits and the minigame session`.

## 7. Execution record

Engineer (opus), 2026-12-03, base `5d1158f`.

- Baseline: runlog #323 `npm test` (452 passed).
- Red: #324 `npm test`: 3 helper tests failed (`hasGuide`, `practiceWriteItem`, `kanjiReading` not functions) and `src/play.test.ts` failed to load (no `src/play.ts`). The play tests were written as one file before `play.ts`, so their red is the missing module rather than one failing assertion per behaviour.
- Green: #325 `npm test` (489 passed). Final state: #331 `npm test` (489 passed), #332 `npm run check`, #333 `npm run build`, #334 `npm run content:check`, all exit 0. (#327–#330 were a quoting mistake in my shell loop, exit 127, not run.)
- Contract C5 exported as written, plus the additive `reveal(p)`. `play.ts` imports no DOM, `main.ts` or `trial.ts`; `trial.ts` only swapped its private `readingOf` for `kanjiReading` (the `errandLine` tests pass unchanged).
- Manual `npm run dev` desk check not done: no desk or UI file changed (`brush.ts` gained `hasGuide` only; `learning.ts` only widened a parameter type).
- Deviations:
  1. **Write evidence for a visit with no correct check** records `{ outcome: "incorrect", hinted: false, retried: false }`, not C5's literal `hinted: peeked || revealed, retried: !firstCorrect`. Literally, `retried` is always true for such a visit, so `recordAnswer` would add `hinted` as well as `missed`; R8 and §5 say "no correct check → missed". Correct visits use the C5 values as written.
  2. **Focus introduction** calls `introduce` when the kanji has no `order` or `write` card, without the "not in `srs.intro.kanji`" condition: `introduce` is already idempotent for today, and a stale list from an earlier day (kanji opened and skipped then) would otherwise keep a card-less kanji from counting toward today's 5 (R6).
  3. `recordBrushScored`'s parameter is widened from `BrushCharacter` to `Kanji10` (type only; the desk's calls are unchanged) so `attempt` can record an `order` check without a cast. Step 10 widens `BrushCharacter` anyway.
- Skips (step 01 reviewer note): the task file has `openVisit` introduce a `"new"` kanji when the visit opens, and a skip leaves only `srs.cards`, `srs.done`, `learning` and `ranks` unchanged. So, as written, a new kanji opened and skipped uses one of today's 5 slots, and once anything is introduced 雨 is no longer forced first. The task file does not discuss these consequences explicitly; implemented as written.
- For later steps: `attempt`'s `traced` for ranks is `mode === "trace"` on `order` cards only; the visit's `traced` flag follows the C5 rule (`mode === "trace"` on any card), so the desk should never send `trace` on a `write` card. `Session.focus` commits (or drops) a different open visit through the session, so it counts toward `today().cards`. The session's `QueueSession` is in memory only.

**Review round 1** (report `.git/orchestrator/reports/04-reviewer-1.md`), engineer (opus), base `149ea19`:

- **B1 fixed.** `introduce` moved from `openVisit` to `commit`: it runs for a graded visit when the kanji had no `order` or `write` card before grading, against the commit day. A skip leaves `srs` byte-identical (intro included). `scheduler.ts` `newKanji`: "never studied" (雨 first) now means `srs.cards` is empty, whatever `srs.intro` holds.
  - **Deviation from design (coordinator decision, for the user to review).** A kanji counts as introduced only once a visit for it is graded, for queue and focus (wall, quest, errand) visits alike. Opening or browsing uses no new slot. This supersedes design §4.2 "introduced now" and R6's wording. It is recorded in the index under the user decision, and in C1, C5, steps 01, 04, 05 and 07.
  - Tests:
    - skipping a new 雨 leaves `srs` identical, with allowance 5; 雨 is offered again on reload and is first the next day
    - focus open then leave keeps allowance 5; a graded focus visit drops it to 4
    - a kanji that already had a card is not introduced
    - a stale intro list still counts the graded kanji today (N2)
    - scheduler: 雨 is first while there are no cards, whatever `intro` holds
  - The existing scheduler test "counts focus-style introductions toward the daily limit" changed its expected order deliberately. 雨 is now first, because an introduction without a card no longer counts as studying.
- **N1 accepted (deviation 1).** The C5 text in the index and in steps 04, 05 and 06 now gives the `incorrect` result `{ hinted: false, retried: false }` (design §4.1: missed only). Note for the designer: 習字 `write` misses are now missed only, while trial-practice misses (`trial.ts`) are missed plus hinted.
- **N2.** Moot after B1 (introduction happens in `commit`); a test was added anyway.
- **N4.** Index row 04 now carries `149ea19` and this follow-up.
- **N5, N6.** Added to step 05: PD3 says the desk must send `trace` even after a switch to おてほん, and step 05's review must check it. The cap hint must not imply the next rank was reached. Both are completion criteria.
- **C5 and C1 wording.** Updated in every copy: the index and steps 01, 04, 05, 06, 07, 07b and 19. The `openVisit` and `focus` comments and the C1 introduce note now say the kanji is introduced at commit.
- **Runs.**
  - Red: #342, 6 failures. Four `play.test.ts` tests failed on introduction at open or on 雨 not being first after a skip; two `scheduler.test.ts` tests failed on 雨-first with a non-empty intro.
  - Green: #343 `npm test` (493 passed).
  - Final: #344 `npm run check`, #345 `npm run build`, #346 `npm test` (493 passed), all exit 0.

**Review round 2:** clean, after the reviewer re-ran #351–354. Its one note, N7, is fixed in `Step 04: review follow-ups`.

- The test "counts focus-style introductions toward the daily limit" in `src/scheduler.test.ts` now grades `音:order` alongside the `introduce` call. That is the only state `play.ts` can produce.
- With a card present, the original order (一, 右, 雨, 円) holds again, so the round 1 change to that test's expectation is reverted.
- Runs: #355 `npm test` (493 passed) and #356 `npm run check`, both exit 0.

**Outcome:** two review rounds (round 1: 1 blocking finding and 6 non-blocking notes, N1–N6, all resolved; round 2: clean).
