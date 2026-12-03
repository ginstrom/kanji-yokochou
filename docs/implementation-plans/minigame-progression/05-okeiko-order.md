# Step 05: 習字 adapter and おけいこ for `order` cards

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §5.3, §A.1 · [Architecture](../../architecture/minigame-progression.md) §5.3 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 05.** Make 習字 the first minigame adapter and turn the desk into **おけいこ**: the scheduler picks the card, the player writes, and **つぎへ** commits one grade for the visit and opens the next card. This step covers `order` cards only (`write` cards arrive in step 06, the wall in step 07). The fixed 雨・土・水 lesson picker and 「今日はここまで」 are removed. 習字 orchestration (session, evidence, rank recording, focus from the trial errand) moves out of `src/main.ts` into `src/minigames/shuji.ts` (planner default PD18, the architect's `main.ts` split).

After this step: a fresh save that has planted opens 習字 on 雨 `order`; つぎへ shows a toast and the next card; a reload mid-visit resumes the same card, ink and best result; the queue line, rest card and empty state work; the なぞり cap (C at most while tracing) shows its hint.

## 2. Requirements and context

- **R1.** One shared scheduler card per `kanji:task`. 習字 plays `order` (write with an お手本 or tracing available) and `write` (step 06).
- **R2.** Entering 習字 opens おけいこ on the next card: due cards first, then new cards, at most 5 new kanji a day. The very first card of a save that has never studied is 雨 `order`, so the story's 「あら。雨の字に、ほんとの雨。」 invitation still lands on 雨.
- **R3.** The player stays on a card as long as they like. つぎへ commits one grade for the visit, taken from its best attempt, and shows the next card. つぎへ before any check skips the card with no grade (card JSON identical). No Anki grade buttons.
- **R4.** The visit (card, best result, hints used, trace flag) and the ink draft survive leaving and reloading. The session queue is rebuilt from the cards.
- **R7 and user decision Q1.** Ranks per minigame per kanji; 習字 keeps one qualifying sheet per tier with goals 50/62/73/84/92. **Ranks earned while tracing are capped at C** (C2): a traced check can clear D or C; B, A and S need an untraced check. This overrides the design's "keep as today".
- **R8.** An `order` visit records hinted `order` evidence as today (`recordBrushScored` on a non-null score). Nothing feeds the trial.
- **AC1.** From a fresh save that has planted, the first 習字 card is 雨 `order`. つぎへ after a check that scores ≥ 50 (おてほん) shows 「あした また」 and the next card.
- **AC2.** つぎへ with no check skips with no grade change. Reload mid-visit returns to the same card with the same ink and best result. A card graded `again` returns after 3 other cards (or next, if fewer remain).

### Design §4.1, restated

**Entry.** The 習字教室 map pin, the planting invitation 「習字をのぞく」 and the 手帳 `brush` quest open the desk on おけいこ. The trial errand's 「習字で なぞる」 opens that kanji focused in なぞり mode (PD8 below).

**Desk layout at 390 × 844** (top to bottom; the sheet stays the visual centre):

```
┌──────────────────────────────────────┐
│ ‹地図へ                    手帳 ●    │  shared toolbar (unchanged)
│ 習字          [おけいこ]             │  heading (the [字の かべ] tab arrives in step 07)
│ ┌ きょう あと 4まい ・ あたらしい 1 ┐ │  queue line (role=status)
│ │ [ふくしゅう]  土   つぎは C  ▓▓░ │ │  card chip · kanji · next rank · meter
│ └───────────────────────────────────┘ │
│ (おてほん)(なぞり)                    │  modes valid for this card
│ ┌──────┐ ┌──────────────────────────┐│
│ │model │ │                          ││  model 120 px · sheet ≈ 230 px
│ └──────┘ │          sheet           ││
│          └──────────────────────────┘│
│ coaching line in 朱                   │
│ [ひとつ もどす]   [せんせいに みせる] │
│ [あたらしい かみ] [これで よし]       │
│ [            つぎへ ›              ] │  full-width primary, 52 px
│ のこした かみ …                       │
└──────────────────────────────────────┘
```

**At 320 × 568** the model sits above the sheet only in おてほん mode and shrinks to 96 px; the sheet is the full content width (288 px). The ladder collapses to the single 「つぎは C ▓▓░」 line on the card header; the full five-tier ladder moves into a `<details>` 「ランクの みかた」. The four tool buttons are a 2×2 grid; つぎへ stays full width below. The page scrolls; nothing overlaps.

**Card header.** A chip names the source: 「ふくしゅう」 (due review), 「あたらしい 字」 (first introduction) or 「えらんだ 字」 (focused). Then the kanji with its reading in ruby (`order` cards; reading from `kanjiReading`), the next rank and its meter.

**`order` card.** Heading 「おてほんを 見て かこう」. Prompt: the kanji with ruby. Modes shown: おてほん and なぞり only (the old じぶんで mode is not offered on `order` cards; recall writing is the `write` card in step 06). Model visible in おてほん, overlay in なぞり. An unscorable check keeps the existing low-confidence overlay and stroke-count message. Coaching after a correct check as today. Scoring: `brushScore` (order-strict) for both rank and grade. Evidence: hinted `order`.

**Grade for the visit** (committed at つぎへ from the best attempt; grade names are never shown):

| Grade | `order` card |
| --- | --- |
| skip | no check yet |
| again | every check unscorable |
| hard | best < 50, or any check made in なぞり |
| good | best ≥ 50 in おてほん |
| easy | best ≥ 84 in おてほん |

**つぎへ feedback.** The card slides left (instant with reduced motion) and a one-line toast says when it returns: 「また すぐ でるよ」 (again, due today), 「あした また」 (1 day), 「{n}日ご に また」 (n days, 日 with ruby にち). A tier cleared by a check shows 「{字} {R} クリア！」 near the meter (C15; slice 4 appends 「 +{n}」).

**Queue line and rest card.** 「きょう あと {n}まい」 with n = `remaining().due + remaining().fresh`; 「 ・ あたらしい {m}」 appended when m = `remaining().fresh` > 0. After every 10th card in one session (`session.count % 10 === 0`, in memory), a rest card says 「ここで ひとやすみ できるよ。」 with 「つづける」 and 「地図へ もどる」.

**Empty state** (nothing due, today's new kanji used up):

```
  せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」
  きょう あがった ランク: 土 C ・ 水 D          (only if any)
  [ 字の かべを 見る ]   [ 地図へ ]
```

In this step 「字の かべを 見る」 is hidden (step 07 adds it); 「地図へ」 calls `leave`. n and the rank list come from `Session.today()` (PD9).

**Leaving and resuming.** 「‹ 地図へ」 leaves without committing; the open visit (`brush.study`) and the draft stay saved and resume on return. 「今日はここまで」 is removed. 「これで よし」 still saves the sheet; it does not commit the grade. **Day change mid-visit:** the open visit stays; its grade is committed against the new day.

### Copy (design §A.1, `provisional`; copy exactly, ruby shown as 字(よみ))

| Key | Copy |
| --- | --- |
| tabs | おけいこ (字(じ)の かべ arrives in step 07) |
| queue | きょう あと {n}まい ・ あたらしい {m} |
| chips | ふくしゅう ・ あたらしい 字(じ) ・ えらんだ 字(じ) |
| order heading | おてほんを 見(み)て かこう |
| next | つぎへ |
| toasts | また すぐ でるよ ・ あした また ・ {n}日(にち)ご に また |
| rest | ここで ひとやすみ できるよ。 ・ つづける ・ 地図(ちず)へ もどる |
| empty | せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」 ・ きょう あがった ランク ・ 字(じ)の かべを 見(み)る ・ 地図(ちず)へ |
| rank clear (C15) | {字} {R} クリア！ |
| なぞり cap hint (C15) | B からは、なぞらずに かいてみよう。 |

### Planner defaults that apply

- **PD3.** "Without tracing" means おてほん mode and `write` cards. A visit that used なぞり at any check is graded at most `hard`. An attempt counts as traced when any stroke on the sheet being checked was drawn while the なぞり guide was showing, whatever the mode is at check time: switching to おてほん after drawing does not lift the cap. Only a sheet written entirely without the guide (for example after あたらしい かみ) can clear B and above (coordinator decision after the step 02 review, note 1). The desk keeps a per-sheet "traced" flag (set when a stroke is drawn with the guide showing, cleared only with the sheet) and passes `mode: "trace"` to `attempt` for such a sheet, including after a switch to おてほん before the check (step 04 review N5: `play.ts` cannot enforce this; it trusts the desk's `mode`). The step 05 review must check this path explicitly.
- **Cap hint copy (step 04 review N6).** `AttemptResult.capped` is true for any traced check at `cleared >= 2`, whether or not the score reached the next goal. The cap hint (C15) must not imply the score was good enough for the next rank; show only the C15 line, no 「とどいた」-style praise tied to `capped`.
- **PD8.** Before step 07, the trial errand's 「習字で なぞる」 opens `session.focus(k)` in なぞり with the normal つぎへ (commit, then the next queue card). Step 08 switches it to `{ brush: { focus, mode: "trace" } }` with the wall's return buttons.
- **PD9.** 「きょう あがった ランク」 and 「{n}まい」 come from the in-memory `Session.today()` for this page load; after a reload they count only from the reload.
  - **Overridden for the count (coordinator, step 05 review, 2026-12-03):** 「{n}まい かいたね」 counts the save's 習字 cards graded today (`lastDay === day`, `gradedToday` in `shuji.ts`), so it survives a reload. The rank line stays in memory and shows only when its list is not empty. This is a deviation from PD9.
- **PD10.** Chip 「あたらしい 字」 only for a new kanji offered by the queue (`source === "new"`; it is introduced when the visit is graded, so a skipped one is offered again later); due cards show 「ふくしゅう」; focused visits show 「えらんだ 字」.
- **PD18.** 習字 orchestration leaves `main.ts` in this step.

## 3. Dependencies and prerequisites

Steps 01–04 must be done. They produce the following (copied from the index, unchanged).

**C1. Scheduler (step 01) — `src/scheduler.ts`**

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
export interface QueueSession { shown: KanjiSkill[]; relearn: { skill: KanjiSkill; after: number }[]; count: number;
  skipped: KanjiSkill[] }   // step 05 review B2: skills closed ungraded this session, in skip order
export function emptySession(): QueueSession;
export function noteShown(session: QueueSession, skill: KanjiSkill, grade: Grade | null): void;
//   count++ and shown.push for any visit; decrements every relearn `after`; pushes { skill, after: relearnAfter } on "again"
//   a null grade moves the skill to the end of `skipped`; any grade removes it from `skipped` (step 05 review B2)
export type CardSource = "queue" | "new" | "focus";
export function nextCard(state: { srs: SrsState; learning: LearningState }, day: number, filter: QueueFilter,
  session: QueueSession): { skill: KanjiSkill; source: "queue" | "new" } | null;
//   order: ready relearn, due/eligible-write cards, new kanji (allowance), earliest relearn, then `skipped` in skip order
//   while still due or still allowed as new (step 05 review B2); null only when remainingToday is 0 (or only held graded cards)
export function introduce(srs: SrsState, kanji: Kanji10, day: number): void;   // resets intro when intro.day !== day; idempotent per kanji
export function newAllowance(srs: SrsState, day: number): number;              // newPerDay − kanji introduced today, ≥ 0
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
export function validSrs(value: unknown): boolean;
```

**C2. Ranks with the なぞり cap (step 02) — `src/ranks.ts`**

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

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card; a sheet with any stroke drawn under the なぞり guide is traced, PD3). Ranks above C already in a save are kept (planner default PD2).

**C3 (parts used here). Save v4 (step 02).** `src/visit.ts`:

```ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;   // traced: sticky for the visit once any checked sheet was traced (PD3)
}
export function validVisit(value: unknown): boolean;   // Visit | null
```

`Progress` v4 adds `srs: SrsState; ranks: Ranks; grants; wallet; inventory`; `brush: BrushProgress` gains `study: Visit | null`; `brush.practice` is read only for migration and no longer written.

**Desk ranks (step 02, replaced in step 05).** `recordBrushAttempt(brush: BrushProgress, ranks: Ranks): void` writes `ranks.shuji` through `recordRankScore(…, { traced: brush.mode === "trace" })`; `rankProgress(ranks: Ranks, character: BrushCharacter): RankProgress`. `mountBrush(desk, current: () => BrushProgress, ranks: () => Ranks, persist, leave, onScored)`. When the cap blocks, the desk shows 「B からは、なぞらずに かいてみよう。」 (plan copy, `provisional`).

**C4 (step 03).** `recordAnswer(learning, item, result, day, srs: SrsState | null)`; not called by this step directly (step 06's `write` commit goes through `play.ts`).

**C5. Play (step 04) — `src/play.ts`, plus helpers**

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

**Existing code (inspected at `e01fb12`; steps 02–04 will have changed parts of it).** `src/brush-desk.ts` `mountBrush` renders a three-tab lesson picker (雨・土・水), a D→S ladder with meters, three modes (おてほん / じぶんで / なぞり), a 160 px model canvas and an 800 px sheet canvas, coaching, controls (ひとつ もどす, せんせいに みせる, あたらしい かみ, これで よし), a sheet gallery, and 「今日はここまで」 after a tier clears; it calls `onScored` when 「せんせいに みせる」 yields a non-null `brushScore`, and draws the guide over the sheet on low confidence or in なぞり. Ink input is `attachInkInput` / `drawInk` in `src/ink-pad.ts`. `src/main.ts` mounts it as `mountBrush(desk, () => progress.brush, persist, showMap, (character) => { recordBrushScored(progress.learning, character); persist(); })` (lines ~108–111); the trial view's `brush: (character, mode) => { chooseBrushCharacter(progress.brush, character); progress.brush.mode = mode; goTo("brush"); }` (lines ~127–131); `follow({ brush: c })` calls `chooseBrushCharacter` then `goTo("brush")` (lines ~471–473); `goTo` focuses `#brush-title` for place `brush`. `src/quests.ts` `QuestTarget` still has `{ brush: BrushCharacter }` (replaced in step 08). Ruby helper: `ruby()` in `src/scenes.ts`.

## 4. Scope and implementation guidance

### Contract C6 (produce exactly this) — `src/minigames/types.ts`, `src/minigames/shuji.ts`

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

`main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback. `"wall"` is accepted from step 07 (before then it behaves as `"study"`).

**This step's queue filter** (until step 06 builds `write` cards): `{ tasks: ["order"], playable: (k, t) => shuji.content(k, t) }`. Step 06 widens `tasks` to `["order", "write"]`. `shuji.content` itself is already the full C6 definition.

### Files

| File | Change |
| --- | --- |
| `src/minigames/types.ts` (new) | `Minigame`, `MinigameDeps`, `MinigameTarget`, `MinigameView` (C6). Types only. |
| `src/minigames/shuji.ts` (new) | `shuji` adapter: `content`, `mount`. `mount` creates one `Session` via `createSession({ current, day, game: "shuji", filter })`, mounts the desk, and implements `open`/`render`. It owns: opening the current visit or `session.next()` on `"study"`; `session.focus(k)` plus `brush.mode = mode` on a focus target; calling `session.attempt` on each 「せんせいに みせる」; `session.commit()` then `session.next()` on つぎへ; `deps.persist()` once after each of those; toasts, rest card and empty state. |
| `src/brush-desk.ts` (existing) | Becomes the desk view driven by the adapter. Remove the lesson picker and 「今日はここまで」. Add the card header (chip, kanji with ruby, next rank, meter, `<details>` ladder at narrow width), the queue line (`role="status"`), the つぎへ button (full width, ≥ 52 px), the toast line (`role="status"`), the rest card and the empty state. Modes shown on an `order` card: おてほん and なぞり. The draft stays in `brush.draft` (existing autosave behaviour), keyed to the visit's kanji via `brush.character`. Replace the step-02 `mountBrush(desk, current, ranks, persist, leave, onScored)` with whatever signature the adapter needs (internal to the adapter; not a cross-step contract), e.g. a callback `onCheck(score: number \| null, mode: BrushMode)` instead of `onScored`. Show the なぞり cap hint when `AttemptResult.capped` is true, or proactively under the meter while in なぞり and `traceCapped(rank, true)`. |
| `src/main.ts` (existing) | Remove 習字 orchestration: the `mountBrush` call with `recordBrushScored`, and `chooseBrushCharacter` in the trial brush callback and `follow`. Mount `const shujiView = shuji.mount(desk, { current: () => progress, persist, leave: showMap, day: () => day })`. `goTo("brush")` (map pin, 「習字をのぞく」) calls `shujiView.open("study")` after `render()`. Trial view `brush: (character, mode) => { goTo("brush"); shujiView.open({ focus: character, mode }); }` (PD8). `follow({ brush: c })` keeps compiling until step 08: open `{ focus: c }`. `renderView` for `brush` calls `shujiView.render()`. On adopt from another tab and on day change, call `shujiView.render()` so the desk reflects the adopted save (the session's in-memory queue is rebuilt from cards; keep `brush.study`). |
| `src/brush.ts` (existing) | Remove `recordBrushAttempt` / `rankProgress` if no longer used (ranks now go through `play.ts`); keep `chooseBrushCharacter` (used to switch drafts between kanji when a visit opens), `clearDraft`, `saveSheet`, scoring and validation. |
| `src/minigames/shuji.test.ts` (new) | Tests below (no DOM needed for most; the adapter's pure helpers can be exported for test, e.g. `toastFor(result: CommitResult, day)`, `queueLine(remaining)`). |
| `src/*.css` | Desk layout per §4.1 at 390 and 320 widths. |

### Guidance and invariants

- **One write per action.** Each 「せんせいに みせる」, つぎへ, focus or reload-resume performs at most one `persist()`. `persist()` goes through `saveUnlessBehind`; if it adopted a newer save, re-render from it.
- **Resume.** On `open("study")`: if `brush.study` is set, resume it (same card, draft, best result, trace/peek flags); otherwise `session.next()`. Opening a visit calls `chooseBrushCharacter(brush, kanji)` so the previous kanji's draft is parked in `brush.drafts` as today. A focus target while another visit is open commits that visit first only if it has checks (otherwise it is a skip: no grade, card untouched).
- **Grades.** Never computed in the view; always `session.commit()` (design §4.1 table above). Toast text from `CommitResult.due - day`: 0 → 「また すぐ でるよ」, 1 → 「あした また」, n → 「{n}日ご に また」. A skip (commit returns null) shows no toast and opens the next card.
- **Rank clear.** `AttemptResult.cleared` shows 「{字} {R} クリア！」; the meter and ladder update immediately. The sheet still saves through 「これで よし」 as today; `passedRank` in the draft keeps its meaning.
- **Hidden state.** Grade names (again/hard/good/easy) never appear in the DOM.
- **Reading.** The header ruby uses `kanjiReading(kanji)`; the kanji on an `order` card is not a test target, so ruby follows the global furigana setting.
- **Same-day guard and relearn** are the scheduler's job; do not reimplement.
- **Trial isolation.** No change to `trial.ts` or `trial-view.ts` beyond the brush callback in `main.ts`.
- **Exclusions.** No `write` card UI (step 06), no wall or 「字の かべを 見る」 button (step 07), no quest change (step 08), no どんぐり (step 19). Do not edit `kanken10-browser-qa.mjs` or `model-regressions.mjs`; their 習字-picker checks are expected to break here.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, fixtures from `src/test-support/fixtures/saves.ts`).

**Unit tests** (`src/minigames/shuji.test.ts` and additions beside the desk helpers):
- `shuji.content`: `order` true for 雨・土・水, false for 火; `write` true only where `hasGuide` and `practiceWriteItem` both hold.
- Adapter flow on a fresh v4 save that has planted (drive through the adapter's exported logic or `createSession` with the step's filter): first card 雨 `order`, source `"new"`; a check at 55 in おてほん then つぎへ → grade good, toast 「あした また」, next card opened, one `srs.done` increment.
- Skip: つぎへ with no check leaves `srs.cards` byte-identical and opens the next card.
- Resume: open a visit, attempt, persist to `memoryStorage`, reload with `readSave`, mount again → same `brush.study` card, `best`, and `brush.draft`.
- なぞり cap: with `ranks.shuji.土 = { cleared: 2, best: 0 }`, a なぞり check scoring 95 returns `capped: true`, no clear, rank unchanged; the same score in おてほん clears B.
- なぞり cap after a mode switch (PD3): with `ranks.shuji.土 = { cleared: 2, best: 0 }`, draw the sheet in なぞり, switch to おてほん, check at 95 → `capped: true`, rank stays C, and the hint shows; after あたらしい かみ, the same score drawn in おてほん clears B.
- Toast mapping for due offsets 0, 1, 3.
- Rest card after the 10th committed or skipped card in one session; 「つづける」 opens the next card.
- Empty state when `nextCard` returns null: card count and cleared ranks from `today()`.
- Trial errand focus (PD8): `open({ focus: "水", mode: "trace" })` opens 水 with chip 「えらんだ 字」 and mode なぞり.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "05 engineer" -- npm test
$R run --label "05 engineer" -- npm run check
$R run --label "05 engineer" -- npm run build
$R run --label "05 engineer" -- npm run content:check
```

**Browser check** (Playwright, mobile Chromium Pixel 7 and WebKit iPhone 13, `npm run preview` after `npm run build`; script under `$(git rev-parse --git-common-dir)/orchestrator/step05-qa.mjs`, not the working tree; stop the server afterwards):
- Fresh save → greet Mugi, plant (cover, water) → 「習字をのぞく」 → desk shows 雨, chip 「あたらしい 字」, queue line, heading 「おてほんを 見て かこう」, no lesson picker, no 「今日はここまで」.
- Draw 雨 in model order (synthetic touch strokes from the guide), 「せんせいに みせる」, つぎへ → 「あした また」 toast and the next card (or the empty state when nothing else is playable).
- Reload mid-visit with ink on the sheet → same card and ink.
- なぞり mode on a kanji at C shows the cap hint and does not clear B.
- Draw in なぞり on a kanji at C, switch to おてほん, 「せんせいに みせる」 → still capped at C with the hint.
- Layout at 390 × 844 and 320 × 568: no horizontal scroll, tool buttons 2×2, つぎへ full width ≥ 52 px, all targets ≥ 44 px; reduced motion on → the card slide is instant.
- A v3 fixture save with 雨 at B and two sheets (the integration checkpoint after step 02) opens 習字 with 雨 as a review card, ranks intact, sheets and hanging sheet intact.
- Trial errand 「習字で なぞる」 (seed a save with an errand whose `brushLink` is true) opens that kanji in なぞり.

## 6. Completion criteria

- [ ] Contract C6 exported exactly as written; `main.ts` no longer records brush evidence or picks brush characters itself.
- [ ] Lesson picker and 「今日はここまで」 removed; おけいこ layout, queue line, chips, つぎへ, toasts, rest card, empty state and cap hint per §4.1 and §A.1.
- [ ] Unit tests above pass; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Browser check passes on Chromium and WebKit at both sizes, reduced motion on and off.
- [ ] Review confirms the desk sends `mode: "trace"` for a sheet with any stroke drawn under the なぞり guide, even after switching to おてほん (N5), and that the cap hint never implies the next rank was reached (N6).
- [ ] Index row 05 set to `done` with the commit hash; commit `Step 05: 習字 adapter and おけいこ for order cards`.

## 7. Execution record

### Engineer, 2026-12-03 (branch `feature/minigame-progression`, base `510328d`)

**Built.** `src/minigames/types.ts` (C6 types exactly as written), `src/minigames/shuji.ts` (`shuji` adapter, `orderFilter`, copy helpers `toastFor`, `queueLine`, `chipFor`, `emptyLine`, `clearedLine`, and `createOkeiko`, the desk's logic without the DOM: `open`, `show`, `check`, `setMode`, `next`, `resume`, `toast`, `clearLine`, `capHint`, `today`, `remaining`; each action persists once). `src/brush-desk.ts` is now `mountDesk(host, okeiko, deps)`: queue line, card header (chip, kanji with `kanjiReading` ruby, next-rank medal + 「つぎは R」 + meter), clear line, cap hint, `<details>`「ランクの みかた」 ladder, おてほん/なぞり only, つぎへ (full width, 52 px), toast, rest card, empty state; the lesson picker and 「今日はここまで」 are gone. `src/main.ts` mounts `shuji` and no longer records brush evidence or picks characters; `goTo(place, target = "study")` lets the desk's `open` make the one save for entering 習字; the trial brush callback and `follow({ brush })` open `{ focus }`.

**PD3 / N5.** The sheet carries `BrushProgress.traced?: boolean` (`brush.ts`): `appendStroke` sets it when a stroke is drawn in なぞり; it is parked/restored with drafts by `chooseBrushCharacter`, cleared only by `clearDraft` (あたらしい かみ, これで よし, undo to empty), validated as an optional boolean, and survives reload. `createOkeiko.check` sends `mode: "trace"` when `brush.mode === "trace" || brush.traced`. **N6.** The hint is only the C15 line, shown when the last check was capped (while the sheet is checked) or proactively when `traceCapped(rank, mode trace || sheet traced)`; no praise is tied to `capped`.

**Runs (runlog).** Baseline `npm test` #358 (493 passed). Red #359 (28 failing: new shuji and sheet-flag tests against stubs). Green: `npm test` #366 (519 passed), `npm run check` #367, `npm run build` #368, `npm run content:check` #369, all exit 0. Browser #361: `.git/orchestrator/minigame-step05-qa.mjs`, 392/392 checks, Chromium Pixel 7 and WebKit iPhone 13 × 390×844 and 320×568 × reduced motion off/on, screenshots in `.git/orchestrator/reports/minigame-step05/`; preview server stopped.

**Deviations.**
- `recordBrushAttempt` and `rankProgress` removed from `brush.ts` with their four step-02 tests (the task file's option); the cap is now tested through `createOkeiko` (`shuji.test.ts`, "なぞり cap").
- New day: `createOkeiko` starts a fresh `Session` when `deps.day()` changes, so cards shown yesterday can come back and 「きょう」 counts restart (the step-04 session keeps `shown` forever; the task says the queue is rebuilt). The open visit is kept and graded against the new day.
- The rest count is the desk's own count of cards closed by つぎへ (commit or skip), not `QueueSession.count` (not exposed by `Session`).
- The five-tier ladder sits in `<details>`「ランクの みかた」 at every width (the 390 layout sketch shows no ladder row).
- A focus on a kanji 習字 cannot play falls back to the queue.
- The QA script is `minigame-step05-qa.mjs`, because `.git/orchestrator/step05-qa.mjs` already exists from an earlier plan.
- QA found that 「きょう あがった ランク」 is empty after a reload that follows the clear (PD9, as designed).

**For later steps.** `createOkeiko` is the place for step 06's `write` card (widen `orderFilter.tasks`), step 07's "wall" target and buttons (the empty state has no 字の かべ button yet), and step 07b's panel (it replaces the inline `#okeiko-clear` line). `kanken10-browser-qa.mjs` and `model-regressions.mjs` were not run or edited; their 習字-picker checks are expected to fail now.

### Review round 1 (engineer, 2026-12-03)

Report: `.git/orchestrator/reports/05-reviewer-1.md`. All findings fixed in `Step 05: review fixes`; none disputed.

- **B1 (fixed).** A newly opened visit (`next`, `resume`, a focus on another card) calls `clearDraft`, so a returning card (relearn or next-day review) opens on a blank, unchecked sheet and つぎへ grades it. Resuming the open visit keeps its sheet. Tests: "brings an again card back…", "opens a next-day review on a blank sheet…", "keeps the sheet when the open visit is resumed".
- **B2 (fixed in the scheduler, C1 changed).** `QueueSession.skipped` records skills closed ungraded, in skip order (a re-skip moves to the end, a grade removes it). `nextCard` falls back to them after the relearn fallback, only while each is still due/eligible or still allowed as new. Counts and the new-kanji limit are unchanged, so `remainingToday` agrees. C1 is updated in the index and in this file (01, 02, 04 are done and their copies stay as history). The play test that expected `null` after skipping everything now expects 雨 again (coordinator decision).
- **PD9 override.** `Okeiko.today().cards` comes from `gradedToday(p, day)` (習字 `order`/`write` cards with `lastDay === day`). Note: a trial or errand `write` answer graded today also sets a `write` card's `lastDay` and so counts.
- **Cap hint at S** is hidden (`cleared >= 5`).
- **Focus over a checked visit** commits it in the adapter first and shows the same toast as つぎへ (a skip shows none).
- **brush.practice** test restored in `shuji.test.ts` ("never writes brush.practice").
- **Browser.** `minigame-step05-qa.mjs` now also covers B1 (unscorable 雨 → また すぐ でるよ, the other two cards, then 雨 on a blank sheet; check + つぎへ grades it), B2 (skip → the skipped card returns, queue line agrees, map pin re-entry keeps it) and the save-based count after a reload. With only 雨・土・水 playable, the again card returns after the 2 other cards ("or next, if fewer remain"), not 3.
- **Runs (label "05 engineer r2").** Red #379 (12 failing). Green: `npm test` #381 (533 passed), `npm run check` #382, `npm run build` #383, `npm run content:check` #384. Browser #385 from the repo root: 480/480 checks (Chromium Pixel 7, WebKit iPhone 13, 390×844 and 320×568, reduced motion off and on); preview server stopped.
