# Step 07: 字の かべ (kanji wall) and えらんだ 字

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.2, §5.4, §5.10, §A.2, AC3 · [Feature record](../../features/minigame-progression.md) (Q1)

## 1. Identity and objective

**Step 07.** Add the second 習字 tab, **字の かべ**: a grid of all 80 10級 kanji in ledger order, each showing whether it is locked (no stroke guide), untried, tried, or framed with its best cleared 習字 rank. Tapping a playable kanji opens it on the desk as **えらんだ 字**, with an おてほんで / じぶんで toggle (when a `write` card exists) and two return buttons that replace つぎへ. After this step the player can move freely between おけいこ, the wall and focused practice, and `MinigameView.open("wall")` opens the wall instead of behaving as `"study"`.

## 2. Requirements and context

- **R5.** 字の かべ shows all 80 kanji of the study grade (10級) in ledger order (`kanji10`). Each cell is grey if never tried in 習字, plain ink if tried with no rank yet, or framed with its best cleared 習字 rank: iron D, bronze C, silver B, gold A, diamond S. A kanji the minigames do not serve is shown as じゅんびちゅう and cannot be opened. Since the 2026-12-03 re-sequencing (decision A), steps 10–11 ran before this step: all 80 kanji have a registered guide, but only the 12 in `servedKanji` (一 右 雨 円 王 音 下 火 花 貝 土 水) are playable, so 68 cells are locked until the user approves more guides and the list widens. `playable` is `shuji.content(k, "order")`, i.e. `hasGuide(k)` = `isServed(k) && guideFor(k) !== undefined`; the wall adds no rule of its own.
- **R6.** Tapping a playable kanji opens it in 習字 as えらんだ 字. From there the player can return to the wall or to おけいこ. A focused visit is graded like any visit.
- **R7 and the Q1 user decision (overrides the design).** Ranks are per minigame per kanji (D1); the wall shows `ranks.shuji`. Ranks earned by tracing (なぞり) are capped at **C**, on the wall and in rank records; B, A and S need writing without tracing. The cap is enforced where ranks are written (`recordRankScore`, C2, step 02), so the wall needs no extra rule: it shows the stored best rank. Ranks above C already in a save before step 02 are kept (PD2). The wall must not add any "traced" marking.
- **AC3.** The wall shows 80 cells at 320 and 390 px with ≥ 44 px targets and no horizontal scroll. Cell states match a fixture save (grey, tried, D…S, じゅんびちゅう). Tapping 土 opens 土 in えらんだ 字; 「おけいこに 戻る」 commits the grade and returns to the queue.
- **Design §4.2 layout.**

```
390 px                                   320 px
┌──────────────────────────────────────┐ ┌────────────────────────────┐
│ 習字   [おけいこ][字の かべ]          │ │ 習字 [おけいこ][字の かべ] │
│ 10級の 字  ためした 12/80  S 1       │ │ 10級の 字  12/80  S 1      │
│ [まだ][れんしゅう][D][C][B][A][S]    │ │ legend wraps to 2 lines    │
│ ┌──┬──┬──┬──┬──┬──┬──┐             │ │ ┌──┬──┬──┬──┬──┬──┐       │
│ │一│右│雨│円│王│音│下│  7 columns   │ │ │一│右│雨│円│王│音│ 6 col │
│ ├──┼──┼──┼──┼──┼──┼──┤  ≥ 46 px     │ │ ├──┼──┼──┼──┼──┼──┤ ≥ 44px│
│ │火│花│貝│学│気│九│休│             │ │ │下│火│花│貝│学│気│       │
│ … 12 rows                            │ │ … 14 rows                  │
│ かきじゅん：KanjiVG（CC BY-SA 3.0） › │ │ かきじゅん：KanjiVG …   › │
└──────────────────────────────────────┘ └────────────────────────────┘
```

  - The grid is `repeat(auto-fill, minmax(44px, 1fr))` with a 4 px gap: 7 columns at 390, 6 at 320. Cells are square. The kanji is drawn at about 26 px in the textbook font.
  - The tab switch [おけいこ][字の かべ] sits beside the 習字 heading, each tab 44 px tall, `aria-pressed` (or `role="tab"`/`aria-selected`) on the active one.
  - Header line: 「10級の 字 ・ 試した {n}/80 ・ S {s}」 where n = cells in state `tried` or a rank, s = cells at S. At 320 px the header may drop 「試した」 as in the sketch.
  - Legend: まだ ・ れんしゅう ・ D ・ C ・ B ・ A ・ S, drawn with the same swatches as the cells; wraps at 320 px.
  - The footer line 「書き順：KanjiVG（CC BY-SA 3.0）」 is **hidden in this step** (rendered only when `deps.credits` is provided; step 12 provides it).
- **Cell states (design §4.2).**

| State | When | Look | Accessible name |
| --- | --- | --- | --- |
| `locked` (じゅんびちゅう) | not playable (`!playable(k)`: unserved, or no guide) | very faint kanji, dashed border, `aria-disabled="true"` | 「学、準備中」 |
| `untried` (まだ) | playable, never tried in 習字 | grey kanji on paper | 「火、まだ」 |
| `tried` (れんしゅう) | tried (graded at least once) but no tier cleared | black kanji, plain border | 「土、練習中」 |
| `D`…`S` | best cleared 習字 rank | black kanji in an iron / bronze / silver / gold / diamond frame with the letter in the corner. S sparkles once on first view when motion is allowed. | 「雨、ランク B」 |

  - "Tried" means the kanji has a graded 習字 visit or a rank entry. A skipped card (つぎへ before any check) leaves it grey.
  - Tapping a じゅんびちゅう cell sets the wall's status line (`role="status"`) to 「この 字の お手本は まだ 準備中だよ。」 and does nothing else.
  - Rank state wins over `locked` only if the kanji is playable. If a save holds a rank or card for an unplayable kanji (possible only if the served list ever narrows), show `locked`.
- **えらんだ 字 (design §4.2, §4.1).**
  - Tapping a playable cell opens it on the desk through `session.focus(kanji)`: the visit opens on the kanji's `order` card with the chip 「選んだ 字」.
  - When the kanji also has a playable `write` card (`shuji.content(k, "write")`), a small toggle 「お手本で / 自分で」 (shown only in えらんだ 字) switches between its `order` and `write` cards. Switching before any check is free (no grade, card JSON unchanged); after a check, switching first commits the current visit, then opens the other card with `focus(kanji, task)`.
  - In えらんだ 字, つぎへ is replaced by 「‹ 壁に 戻る」 and 「おけいこに 戻る ›」. Both commit the visit's grade (skip if no check), show the usual つぎへ toast (「また すぐ 出るよ」 / 「明日 また 出るよ」 / 「{n}日後に また 出るよ」), then show the wall or the next queue card respectively.
  - A kanji opened from the wall that has no card yet is introduced when a visit for it is graded (`commit` calls `introduce`) and then counts toward today's 5 new kanji, so the queue introduces fewer automatically. Opening a cell and returning without a check uses no slot (coordinator decision, step 04 review B1; supersedes design §4.2 "introduced now").
  - Focused practice obeys the same-day guard of `gradeCard`: a second non-`again` visit on the same day does not lengthen the interval again (it can only shorten). The guard applies only while the card's `due > day`; a card failed (`again`) earlier today is graded normally on its next visit ([step 01 execution record](01-scheduler.md#7-execution-record)).
  - Leaving with 「‹ 地図へ」 keeps the open focus visit in `brush.study` (source `"focus"`), as for queue visits; on return the desk resumes it in えらんだ 字 with the return buttons.
- **Playtest line.** In `?playtest`, a line under the wall header shows 「due {d} ・ new {n}/5 ・ cards {c}」: d = `remaining.due`, n = kanji introduced today (`srs.intro.kanji.length` when `srs.intro.day === day`, else 0), c = number of cards in `srs.cards`.
- **Copy (§A.2, provisional, copy exactly; ruby shown as 字(よみ)).**

| Key | Copy |
| --- | --- |
| tabs | おけいこ ・ 字(じ)の 壁(かべ) |
| header | 10級(きゅう)の 字(じ) ・ 試(ため)した {n}/80 ・ S {s} |
| legend | まだ ・ 練習(れんしゅう) ・ D ・ C ・ B ・ A ・ S |
| locked tap | この 字(じ)の お手本(てほん)は まだ 準備中(じゅんびちゅう)だよ。 |
| cell names | {字}、まだ ・ {字}、練習中 ・ {字}、ランク {R} ・ {字}、準備中 |
| footer (hidden until step 12) | 書(か)き順(じゅん)：KanjiVG（CC BY-SA 3.0） |
| chip (§A.1) | 選(えら)んだ 字(じ) |
| focus buttons (§A.1) | ‹ 壁(かべ)に 戻(もど)る ・ おけいこに 戻(もど)る › |
| focus toggle (§A.1) | お手本(てほん)で ・ 自分(じぶん)で |

  Cell kanji are the thing being shown, not tested; do **not** put ruby on the 80 cell glyphs (they would not fit at 44 px). Accessible names use the plain kanji.
- **Rank-frame art (§5.10).** Frames are CSS borders (iron, bronze, silver, gold, diamond colour tokens, light and dark) plus a 1-bit corner sprite for S, made through the sprite pipeline (`art/rank_s_corner.sprite.toml` → `src/assets/sprites/rank_s_corner.png`, nearest-neighbour). Every ranked cell also shows its letter in the corner, so colour is never the only signal. The S sparkle is a one-time animation per page load per cell, only under `prefers-reduced-motion: no-preference`.
- **Shared constraints (index).** Japanese UI; tap targets ≥ 44 × 44 px; no horizontal scroll at 320 × 568 and 390 × 844; reduced motion makes the sparkle instant (none); `wallCells` is pure (no DOM); the wall never writes `Progress` (opening a cell goes through the session); one `persist()` per player action; trial isolation unchanged.

## 3. Dependencies and prerequisites

- **Steps 01–06, 10, 11 and 13 done** (re-sequenced 2026-12-03). The おけいこ desk plays `order` and `write` cards through the session for the 12 served kanji; `main.ts` mounts `shuji` on `#brush-desk`. Guides come from `guideFor` (C9); `hasGuide` includes the served check, so `shuji.content` is already the wall's `playable`.
- **Contract C2 (step 02), `src/ranks.ts`** — consumed for states and the cap:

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

- **Contract C1 (step 01), `src/scheduler.ts`** — consumed for `tried`, the playtest line and the new-kanji counter (excerpt, unchanged):

```ts
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export const newPerDay = 5; export const relearnAfter = 3; export const maxInterval = 180;
export type CardSource = "queue" | "new" | "focus";
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
export function introduce(srs: SrsState, kanji: Kanji10, day: number): void;   // resets intro when intro.day !== day; idempotent per kanji
export function newAllowance(srs: SrsState, day: number): number;              // newPerDay − kanji introduced today, ≥ 0
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
```

  Same-day guard (inside `gradeCard`): if `lastDay === day`, `due > day` and the new grade is not `again`, the card keeps its current interval and due (it can only shorten) ([step 01 execution record](01-scheduler.md#7-execution-record)).

- **Contract C3 (step 02), `src/visit.ts`** (unchanged):

```ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}
export function validVisit(value: unknown): boolean;   // Visit | null
```

- **Contract C5 (step 04), `src/play.ts`** — consumed for focus and commits:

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
// src/brush.ts (step 04): export function hasGuide(kanji: Kanji10): boolean;   // slice 1: 雨・土・水; step 10 makes it registry-based and served-gated (C9)
// src/curriculum-items.ts (step 04): export function practiceWriteItem(kanji: Kanji10): WriteItem | undefined;   // served practice write item
// src/curriculum.ts (step 04): export function kanjiReading(kanji: Kanji10): string;   // moved from trial.ts readingOf (first kun, else on, okurigana removed)
```

  The session never persists; the caller persists once after each mutating call.

- **Contract C6 (step 05), `src/minigames/`** (unchanged):

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

  `main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback. `"wall"` is accepted from step 07 (before then it behaves as `"study"`).

- **Existing state from steps 05–06 (inspect before editing):** `src/minigames/shuji.ts` and `src/brush-desk.ts` render the おけいこ desk (card header with chip, modes, model, sheet, coaching, tool buttons, full-width つぎへ, toasts, rest card, empty state with 「字の 壁を 見る」 and 「地図へ」). Per PD8, a trial errand's 「習字で なぞる」 currently opens `session.focus(k)` in なぞり with つぎへ; this step gives such focus visits the return buttons too (step 08 changes the quest target type only).
- **Existing data:** `kanji10` and `ledger` in `src/curriculum.ts`; `studyGrade` is always 10.

## 4. Scope and implementation guidance

### Contract C7 (produce exactly this)

```ts
export type WallState = "locked" | "untried" | "tried" | PracticeRank;
export interface WallCell { kanji: Kanji10; state: WallState; playable: boolean }
export function wallCells(p: Progress, game: MinigameId, playable: (kanji: Kanji10) => boolean): WallCell[];   // 80, ledger order
export function mountWall(host: HTMLElement, deps: { current: () => Progress; day: () => number; game: MinigameId;
  playable: (kanji: Kanji10) => boolean; open: (kanji: Kanji10) => void; credits?: () => void; playtest: boolean }): { render(): void };
```

`tried` = any card of the kanji for the game's tasks has a non-null `lastDay`, or a rank entry exists. State shows the stored best rank (なぞり-earned tiers are already capped at C by C2).

`wallCells` state rule, in order: `!playable(k)` → `locked`; `bestRank(rankOf(p.ranks, game, k))` non-null → that rank; any of `${k}:order` / `${k}:write` cards with `lastDay !== null`, or a rank entry with `cleared === 0` → `tried`; else `untried`. `playable` is the cell's `playable` field. The tasks for `shuji` are `shuji.tasks`; keep `wallCells` pure (pass tasks via a small internal map keyed by `MinigameId`, not by importing the DOM adapter).

### Files

| File | Change |
| --- | --- |
| `src/kanji-wall.ts` (new) | C7: pure `wallCells` plus `mountWall` (grid, header counts, legend, status line, playtest line, hidden footer). Cell buttons: `<button type="button" data-kanji="…" aria-label="…">`; locked cells keep focusability with `aria-disabled="true"` so the status message can be announced. |
| `src/kanji-wall.test.ts` (new) | Tests below. |
| `src/minigames/shuji.ts` (existing from 05) | Tab switch [おけいこ][字の かべ]; `open("wall")` shows the wall; wall `open(k)` → `session.focus(k)` → desk in えらんだ 字; toggle and return buttons; persist once per action; `"wall"` target routing. |
| `src/brush-desk.ts` (existing) | えらんだ 字 rendering: chip, toggle (only when `content(k, "write")`), the two return buttons replacing つぎへ while `visit.source === "focus"`. |
| `src/style.css` or a new `src/kanji-wall.css` (imported by the adapter) | Grid, cell states, frame colour tokens with dark-mode values, legend, sparkle keyframes under `prefers-reduced-motion: no-preference`. |
| `art/rank_s_corner.sprite.toml` (new) → `src/assets/sprites/rank_s_corner.png` | 1-bit S corner sprite (run `npm run sprites`). |
| `src/main.ts` (existing) | Only if needed: route the empty state's 「字の 壁を 見る」 and any `"wall"` target to `view.open("wall")`. No other changes. |

### Guidance and invariants

- The wall is a view, not saved state. Which tab is showing is not saved; entering 習字 via `"study"` shows おけいこ (or resumes an open visit). `open("wall")` shows the wall even with an open queue visit; the visit stays in `brush.study` uncommitted, and the おけいこ tab resumes it.
- Tapping a playable cell while a queue visit with checks is open: commit that visit first (one `persist()` for commit + focus), then focus. A queue visit with no checks is simply replaced (skip, card unchanged). Tapping the kanji that is already the open focus visit just shows the desk.
- Toggle: before any check, switching calls `focus(kanji, otherTask)` only (no commit, the left card's JSON is identical). After a check, commit first, then focus. Hide the toggle when the kanji has no playable `write` card.
- Return buttons: `commit()` (null for a skip; no toast then), then `open("wall")` or `next()` respectively; one `persist()`. Focus visits never show つぎへ.
- Day-new interplay: do not reimplement the counter; a graded focus visit introduces through `commit` → `introduce`, so `remaining().fresh` and the queue line drop accordingly. Verify with a test, not new logic.
- Focus order is row by row (DOM order = ledger order). After returning to the wall, move focus to the cell just practised.
- The S sparkle plays once per page load per S cell; with reduced motion, nothing animates.
- Exclusions: no credits footer or panel (step 12), no quest changes (step 08), no minigame switch on the wall (later slice), no new save fields.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()` where storage is used, explicit `day` values, no wall clock).

**Unit tests (`src/kanji-wall.test.ts`, and additions to the shuji/session tests):**
- `wallCells` on a fixture save returns 80 cells in `kanji10` order, with exactly the 12 served kanji playable and: a locked cell (学: registered guide, not served), untried (a guided kanji with no card and no rank), tried (土 with an `order` card graded once, `lastDay` set, no rank), tried via rank entry `{ cleared: 0, best: 40 }`, D, and S (水 with `cleared: 5`), and 雨 at B from a migrated v3 fixture (AC4/AC3 tie-in).
- A skipped card (つぎへ with no check, card absent or `lastDay` null) stays `untried`.
- なぞり cap seen on the wall: a fixture where only traced attempts scoring ≥ 92 were recorded through `recordRankScore(…, { traced: true })` ends at `C` on the wall; one untraced attempt scoring ≥ 73 then shows `B`.
- Focus from the wall introduces a kanji once graded: with 4 kanji introduced today, focusing a fifth new kanji leaves `newAllowance` at 1; after a check and a return button it is 0 and `remaining().fresh` 0. Returning without a check leaves it at 1.
- Same-day guard: two good focus visits on 土 on the same day leave `interval` and `due` as after the first.
- Toggle before a check leaves the `order` card byte-identical; toggle after a check commits it (`srs.done` +1).
- Header counts: `ためした` and `S` match the fixture.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "07 engineer" -- npm test
$R run --label "07 engineer" -- npm run check
$R run --label "07 engineer" -- npm run build
$R run --label "07 engineer" -- npm run sprites:check
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script `$(git rev-parse --git-common-dir)/orchestrator/step07-qa.mjs`, untracked; against `npm run preview` after `npm run build`; mobile Chromium Pixel 7 and WebKit iPhone 13; viewports 390 × 844 and 320 × 568; reduced motion on and off). Seed the save through `localStorage` with a fixture (雨 B, 土 tried, 水 S, the other served kanji untried, the 68 unserved locked).
- 80 cells; 7 columns at 390, 6 at 320; every cell ≥ 44 × 44 px; `document.documentElement.scrollWidth <= innerWidth`.
- 12 playable cells (the served kanji) and 68 locked.
- Accessible names: 「学、準備中」, 「土、練習中」, 「雨、ランク B」, 「水、ランク S」, and an untried 「王、まだ」.
- Tapping 学 (locked) sets the status to 「この 字の お手本は まだ 準備中だよ。」 and stays on the wall.
- Tapping 土 opens the desk with chip 「選んだ 字」, no つぎへ, both return buttons; draw a model-order 土, check, press 「おけいこに 戻る ›」 → a toast and the queue card; the saved `srs.cards["土:order"].lastDay` equals today (AC3).
- 雨 (has a `write` prompt; so do the other served kanji) shows the toggle; 「自分で」 before a check switches with no card change; the `write` card DOM contains no 雨.
- 「‹ 壁に 戻る」 returns to the wall with focus on the practised cell.
- Reload mid focus visit → resumes in えらんだ 字 with the return buttons.
- With `?playtest`, the line 「due … ・ new …/5 ・ cards …」 is present; without it, absent. The KanjiVG footer is absent.
- Screenshots of the wall at both sizes saved next to the script.

## 6. Completion criteria

- [ ] Contract C7 exported exactly as written; `wallCells` pure.
- [ ] Tab switch, wall grid, header, legend, status line, playtest line; footer hidden.
- [ ] えらんだ 字 with toggle and both return buttons; a graded focus visit introduces a new kanji and counts toward 5/day (opening alone does not); same-day guard holds.
- [ ] The wall shows stored ranks; なぞり-only progress shows at most C.
- [ ] Rank frames with letters, S corner sprite built, sparkle only with motion allowed.
- [ ] All tests pass; `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` pass (runlog IDs recorded); browser check passes on Chromium and WebKit at both sizes.
- [ ] Index row 07 set to `done` with the commit hash; commit `Step 07: 字の かべ and えらんだ 字`.

## 7. Execution record

**Engineer, 2026-12-03.** Built test-first. New: `src/kanji-wall.ts` (+ `.css`, `.test.ts`: C7 `wallCells`, `wallCounts`, `wallCellName`, `playtestLine`, `wallCopy`, `mountWall`), `art/rank_s_corner.sprite.toml` → `rank_s_corner.png`. `Okeiko` gained `isFocus`, `canToggle`, `toggle`, `leaveToWall`, `sync`. `mountDesk` has the tabs, wall, toggle, return buttons and an empty-state 「字の 壁を 見る」 (it was missing from step 05's empty state). `main.ts` passes `playtest`.

**Commands (runlog).** Baseline `npm test` #589 (674 pass); red #590 (7 fail, expected: missing methods and module); green `npm test` #613 → 691 pass; `check` #614, `build` #615, `content:check` #616, `sprites:check` #617 exit 0. Browser: `step07-qa.mjs` full matrix (Pixel 7 Chromium, iPhone 13 WebKit, 390×844 and 320×568, motion on/off, furigana on/off) 624/624 (#618); `step06-qa.mjs` matrix (with the reviewer's probe-D seed) see the final report.

**Deviations.**
1. `WallDeps` has two optional extras beyond C7: `remaining` (the playtest line's `due`) and `masked` (PD25: the wall cell of a hidden `write` target shows its reading, has no `data-kanji`, and the off-screen wall is re-rendered masked). `MinigameDeps` gained optional `playtest` (index C6 updated).
2. At 320 px the desk leaves 267 px, so six 44 px cells need a 3 px gap and an 8 px bleed (`@media (max-width: 345px)`); the design's 4 px gap holds at 390 px.
3. Dark-mode frame tokens: the app has no dark theme, so the frames reuse the desk's rank `--metal-*` tokens (light only).
4. Toast after 「‹ 壁に 戻る」 shows in the desk's toast line above the wall until the next tab switch or open.
5. 「‹ 壁に 戻る」 does not count toward the rest card's every-10 counter; 「おけいこに 戻る ›」 does (it is `next()`).
6. Step 06 follow-up: the sheet-saved status 「この 紙を 残したよ」 is kept; design §A has no string for it (open question for the coordinator).

**For later steps.** The wall is a view (`tab` in `mountDesk`), reset to おけいこ on load. `data-kanji` is absent on the masked cell only. `credits` is plumbed in `mountWall` but `MinigameDeps` has no `credits` yet (step 12).
