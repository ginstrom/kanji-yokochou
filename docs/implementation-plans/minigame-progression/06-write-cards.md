# Step 06: `write` cards in おけいこ

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §5.3, §A.1 · [Feature record](../../features/minigame-progression.md) (D4)

## 1. Identity and objective

**Step 06.** Teach the 習字 desk to play `write` cards: the player sees a kana phrase with the target kana boxed and writes the kanji from memory, with no model, no mode buttons and no target kanji anywhere in the DOM. Add 「お手本を ちらっと 見る」 (peek), 「答えを 見る」 (reveal), the unscorable-check message, and the 「正解！」 view that shows the お手本 after a correct check. After this step the queue serves `write` cards for the 12 served kanji (一 右 雨 円 王 音 下 火 花 貝 土 水: each has a served guide from steps 10–11 and a prompt from step 13) and a `write` visit records practice writing evidence once per visit (D4).

**Re-sequenced (2026-12-03).** Steps 10, 11 and 13 now run before this step (coordinator decision A). Guides come from `guideFor` (C9; `brushLessons` is gone), and the served list decides which kanji are playable.

## 2. Requirements and context

- **R1.** One shared card per `kanji:task`. 習字 plays `order` (step 05) and `write` (this step): write from a kana prompt, no model.
- **R8 / D4.** A `write` visit records practice writing evidence through the existing practice-item rules (`recordAnswer`): `unaided` on the first unpeeked correct answer to that item, `hinted` when peeked or after a retry, `missed` when the visit ends with no correct check. It never feeds the trial (`startRun`, `passes`, `grantCollar` read none of the new state). Model and trace stay hinted `order` evidence (step 05).
- **R13 (slice 1 part).** A kanji's `write` card is playable only when `shuji.content(k, "write")` holds: a served guide (`hasGuide`, which includes `isServed`) and a practice write item. After steps 11 and 13 that is the 12 served kanji: 雨 (`p10-write-ame-01`), 土 (`p10-write-tsuchi-01`), 水 (`p10-write-mizu-01`) and the 9 step 13 prompts for 一 右 円 王 音 下 火 花 貝 (IDs `p10-write-*-01`; read them from `src/curriculum-items.ts`). Nothing here should assume a fixed number; the served list widens later.
- **Eligibility (scheduler, step 01, PD5).** A `write` card becomes eligible as a new card that does **not** count toward the 5 new kanji once its `order` card has `reps ≥ 1` and `lastDay < day`. Due `write` cards sort after `order` cards on the same due day. This step only renders and grades the card; the queue already serves it.
- **AC4 (write part).** A `write` visit with a correct first check and no peek adds `unaided` once for that kanji's `write` skill; a peeked visit adds `hinted`.

**Design §4.1 card types** (the `write` column is this step):

| | `order` card | `write` card |
| --- | --- | --- |
| Heading | 「お手本を 見て 書こう」 | 「言葉を 漢字で 書こう」 |
| Prompt | the kanji, with ruby | the practice item's kana phrase with the target kana boxed, e.g. 「［あめ］の 中を あるく。」. The kanji never appears in the DOM. |
| Modes shown | お手本(てほん), なぞり | none (the card is the じぶんで mode) |
| Model | visible in おてほん; overlay in なぞり | hidden. 「お手本を ちらっと 見る」 shows it for 1.5 s and marks the visit hinted. |
| On a check that cannot be scored | the existing low-confidence overlay and stroke-count message | 「うーん、よく 見えなかったよ。もう 一度 書いてみよう。」 No overlay (it would give the answer). |
| After a correct check | coaching as today | the model appears beside the sheet with 「正解！」 and the kanji's reading in ruby, so the player sees what they wrote against the お手本 |
| Scoring | `brushScore` (order-strict) for the rank and the grade | correct when `brushScore ≥ 40` (the trial's accept score, `writeAcceptScore`); `brushScore` also feeds the rank |
| Evidence | hinted `order` (as today) | the practice item through `recordAnswer`: unaided on the first unpeeked correct answer, hinted when peeked or after a retry, missed when the visit ends with no correct check |

"Retry" on a `write` card means a second or later check in the same visit.

**Grade for a `write` visit** (committed at つぎへ from the best attempt; the player never sees grade names):

| Grade | `write` card |
| --- | --- |
| skip | no check yet |
| again | no correct check, or 「答えを 見る」 used |
| hard | correct only after peeking |
| good | correct, not on the first check, no peek |
| easy | correct on the first check, no peek |

`write` cards also offer 「答えを 見る」 after one unscorable or incorrect check: it shows the model and the reading, and the visit becomes `again`.

**Copy (design §A.1, `provisional`, copy exactly; 字(よみ) means `ruby()`):**

| Key | Copy |
| --- | --- |
| write heading | 言葉(ことば)を 漢字(かんじ)で 書(か)こう |
| peek | お手本(てほん)を ちらっと 見(み)る |
| reveal | 答(こた)えを 見(み)る |
| write unclear | うーん、よく 見(み)えなかったよ。もう 一度(いちど) 書(か)いてみよう。 |
| write correct | 正解(せいかい)！ |
| chips | 復習(ふくしゅう) ・ 新(あたら)しい 字(じ) ・ 選(えら)んだ 字(じ) |

Kanji tested by the current card are never given ruby and never rendered (not in text, `aria-label`, `title`, `alt`, `data-*` attributes or hidden elements) until a correct check or a reveal. Other kanji in the prompt phrase keep ruby under the furigana setting (the item's `before`/`after` are already ruby HTML).

**Masking the target inside other words (index "Copy", exception 2; design §A rules).** Since the copy revision, desk strings contain real kanji, so the target can appear inside another word: 「もう 一度(いちど)」 on the 一 card, 「お手本(てほん)」 on a 手 or 本 card, 「今日(きょう)」 on a 日 card, 「先生(せんせい)」 on a 先 or 生 card, 「見(み)る」 on a 見 card, 「出(で)るよ」 on a 出 card, 「漢字(かんじ)」 and 「字(じ)の 壁(かべ)」 on a 字 card. While the answer is hidden:
- Add `maskTarget(html: string, target: Kanji10): string` in `src/brush-desk.ts` (or a small `src/minigames/mask.ts`). It replaces every `<ruby>base<rt>reading</rt></ruby>` whose `base` contains `target` with its `reading` (plain kana), and replaces any bare `target` left over (outside ruby) with its `kanjiReading`. Strings never mix the two forms for one word, so this is enough.
- Every desk string goes through it while a `write` card's answer is hidden: headings, buttons, hints, coaching, toasts, the queue line, chips, status lines and the rest card. `aria-label`s and `title`s are written as ruby HTML in the source, passed through `maskTarget`, then stripped to plain text (`textContent` of a detached element), so they mask the same way.
- After a correct check or 「答えを 見る」, render normally.
- The toolbar and anything outside `#brush-desk` are not masked; PD25 covers the 手帳 and 漢字横丁 title leaks, which only matter once 手 or 字 is served.

**Rank and the なぞり cap.** A `write` attempt is untraced: `attempt` passes `mode` that is not `"trace"`, so `recordRankScore(…, { traced: false })` can clear B, A and S (user decision Q1; PD3). The rank meter on the card header behaves as for `order` cards.

**Planner defaults that apply** (index):
- **PD3.** `write` cards count as "without tracing" for B/A/S.
- **PD5.** `write` eligibility is `order` `reps ≥ 1` and `lastDay < day`.
- **PD10.** A `write` card's chip is 「復習」 (it never introduces a kanji); 「選んだ 字」 when opened by focus (step 07).

## 3. Dependencies and prerequisites

- **Steps 10, 11 and 13 (done before this, re-sequenced):** `guideFor(k)` gives every registered guide (80); `hasGuide(k)` = `isServed(k) && guideFor(k) !== undefined` with `servedKanji` in `src/strokes/served.ts` (the 12 above); `practiceWriteItem(k)` returns a prompt for all 80 kanji. Draw the model and the peek from `guideFor(k)!.strokes`.
- **Step 05 (done before this):** the 習字 adapter and おけいこ desk for `order` cards: card header with chip, kanji, next rank and meter; queue line; つぎへ with toasts; rest card; empty state; resume from `brush.study`; lesson picker and 「今日はここまで」 removed. This step extends that desk with a second card layout.
- **Step 04:** `play.ts` (`visitGrade` already implements the `write` rows above; `commit` already records `write` evidence), `hasGuide`, `practiceWriteItem`, `kanjiReading`.
- **Steps 01–03:** scheduler, v4 save with `brush.study: Visit | null`, `recordAnswer(…, srs: SrsState | null)`.

**Contracts consumed (copied unchanged from the index):**

C1 (step 01) — `src/scheduler.ts`, the parts used here:

```ts
export type Grade = "again" | "hard" | "good" | "easy";
export type CardSource = "queue" | "new" | "focus";
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
```

C2 (step 02) — `src/ranks.ts`, the parts used here:

```ts
export const practiceRanks = ["D", "C", "B", "A", "S"] as const;      // moved from brush.ts; brush.ts re-exports
export type PracticeRank = (typeof practiceRanks)[number];
export interface RankProgress { cleared: number; best: number }       // moved from brush.ts
export const traceCap = 2;                                             // tiers clearable while tracing: D and C
export function recordRankScore(ranks: Ranks, game: MinigameId, kanji: Kanji10, score: number,
  opts: { traced: boolean }): PracticeRank | null;   // returns the tier cleared now, else null
```

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card). Ranks above C already in a save are kept (planner default PD2).

C3 (step 02) — `src/visit.ts`:

```ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}
export function validVisit(value: unknown): boolean;   // Visit | null
```

C4 (step 03) — `src/learning.ts`:

```ts
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number, srs: SrsState | null): void;
```

`SkillRecord.review` is never written again (left in place until v5 drops it). When `srs` is a state, a non-`unclear` answer also grades `srs.cards[`${kanji}:${task}`]` with `gradeCard(card, grade, day, { inSession: false })`, where `grade = practiceGrade(result)` for practice items and `practiceGrade({ outcome, hinted: false, retried: outcome === "incorrect" })` for trial and mock items. `srs: null` records evidence only (used by `play.ts`, which grades the card itself). `trial.ts` passes `p.srs` (a `Progress` field, no scheduler import). Grading here does not change `srs.done` (only minigame commits do).

C5 (step 04) — `src/play.ts`, plus helpers:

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

The session never persists; the caller persists once after each mutating call. `attempt` on an `order` card records `recordBrushScored` (hinted `order`) for a non-null score and calls `recordRankScore` with `traced: mode === "trace"`, where the desk passes `mode: "trace"` for any sheet with a stroke drawn while the なぞり guide was showing, whatever the selected mode at check time (PD3). `commit` grades the card once (`gradeCard(…, { inSession: true })`), introduces the kanji when it had no 習字 card before this grade, records a `write` visit through `recordAnswer(p.learning, practiceWriteItem(k), result, day, null)` (evidence only, so the card is graded once), where `result` is `{ outcome: "correct", hinted: peeked || revealed, retried: !firstCorrect }` after a correct check and `{ outcome: "incorrect", hinted: false, retried: false }` otherwise (design §4.1: a visit with no correct check is missed only), increments `srs.done`, calls `noteShown`, and sets `brush.study = null`.

C6 (step 05) — `src/minigames/types.ts`, `src/minigames/shuji.ts`:

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

`main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback. `"wall"` is accepted from step 07 (before then it behaves as `"study"`).

**Existing code (inspected at `e01fb12`; steps 10 and 13 changed `brushLessons` to `guideFor` and added 77 prompts):** `src/curriculum-items.ts` `WriteItem { task: "write"; before: string; kana: string; after: string; answer: BrushCharacter }` (`before`/`after` are ruby HTML; `kana` is plain text, never wrapped in ruby); the three items `p10-write-ame-01` (「［あめ］の 中を あるく。」), `p10-write-tsuchi-01` (「［つち］で だんごを つくる。」), `p10-write-mizu-01` (「［みず］たまりを とびこえる。」). `src/trial.ts` exports `writeAcceptScore = 40`. `src/trial-view.ts` already renders a trial writing item with a boxed kana and a timed peek (`peekUntil`) — reuse its pattern, not its module (the desk must not import `trial-view.ts`; importing the constant from `trial.ts` is fine, or re-declare it in `play.ts`/`shuji.ts` with a test that it equals `writeAcceptScore`). `src/brush-desk.ts` draws the model on `.brush-model` and the low-confidence overlay via `drawGuide`.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/brush-desk.ts` / `src/minigames/shuji.ts` (from step 05) | A `write` layout: heading, boxed-kana prompt, no mode buttons, model hidden, peek and reveal buttons, unscorable message without overlay, 「正解！」 view with model and reading. `attempt` input for write: `{ score, correct: score !== null && score >= 40, mode: "recall", peeked }`. |
| `src/play.ts` (step 04) | Only if step 04 left gaps: `attempt` on a `write` card sets `checks`, `best`, `correct`, `firstCorrect` (true only when the first check is correct and unpeeked), `peeked`; a reveal sets `revealed`. Add a `reveal()` path if absent (e.g. `Session.reveal(): void` or an `AttemptInput`-free helper); record the addition in the execution record and the index's C5 note is unchanged otherwise. |
| `src/brush.ts` | No scoring change. |
| `src/style.css` (or the desk stylesheet) | Boxed kana style; side-by-side model + sheet in the correct view at 390 px, stacked at 320 px. |
| tests | `src/play.test.ts` additions; a DOM test for the write layout (jsdom/happy-dom only if the project already has one; otherwise cover the DOM rules in the browser check). |

### Behaviour

1. **Prompt.** Render `practiceWriteItem(k).before`, then the kana in a box (`<span class="write-target">` with a visible border; screen-reader text 「［{kana}］」 via the box brackets in the text itself), then `.after`. Never render `k`. The card header shows the chip, **no kanji**, the next rank and meter. Set the model canvas `aria-label` to 「お手本」 without the kanji while the answer is hidden.
2. **Peek.** 「お手本を ちらっと 見る」 draws the model for 1.5 s (canvas only; instant show/hide with reduced motion — the 1.5 s timer still applies), sets `visit.peeked = true` and persists. Peek is available before or between checks, never after a correct check or reveal.
3. **Check (「先生に 見せる」).** Score with `brushScore(k, draft)`.
   - `null` → message 「うーん、よく 見えなかったよ。もう 一度 書いてみよう。」; no overlay, no stroke-count hint (the count would leak the answer's shape — keep the S1 stroke-count message off on `write` cards).
   - `< 40` → counts as an incorrect check; the line is the same gentle unclear-style prompt to try again (no 「まちがい」).
   - `≥ 40` → correct: show the model beside the sheet, 「正解！」 and the kanji with its reading in ruby (`ruby(k, kanjiReading(k))`). Only now may the kanji enter the DOM.
   - After the first unscorable or incorrect check, show 「答えを 見る」. Using it shows the model and the reading, sets `revealed`, and the visit can only grade `again`. Drawing may continue after reveal (practice), but further checks do not change the grade.
4. **Rank.** Every scored check (non-null) goes through `attempt` → `recordRankScore(…, { traced: false })`; a tier clear shows the step 05 toast 「{字} {R} クリア！」 — but on a `write` card show the toast only after the answer is visible (correct or revealed), otherwise it leaks the kanji; defer it until then.
5. **Commit.** つぎへ (and the step 07 return buttons later) call `session.commit()`; grade per the table; one `recordAnswer` per visit (evidence only); skip (no check) leaves everything byte-identical. Resume: reload mid-visit restores the prompt, the draft, `peeked`, `revealed`, `checks`, and — if already correct — the correct view.
6. **Queue line and toasts** unchanged from step 05.

### Invariants and exclusions

- The target kanji appears in no DOM text or attribute before a correct check or reveal, including the page `<title>`, toasts, the chip, the rank toast, the wall link and `aria-live` regions.
- One answer per visit in `learning.items` (first-answer rule gives `unaided` once per kanji across visits).
- `write` evidence never touches `trial`, `trials`, `badges` or `errand`.
- Exclusions: no new prompts (step 13), no wall toggle 「お手本で / 自分で」 (step 07), no どんぐり (step 19).

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values).

**Unit tests (`src/play.test.ts` and any desk tests):**
- Grade rows: correct first check unpeeked → `easy`; incorrect then correct unpeeked → `good`; peek then correct → `hard`; only incorrect/unscorable → `again`; reveal after an incorrect check, then a correct check → `again`; no check → `null` and the card JSON is identical.
- Evidence: correct first check, no peek → `learning.skills["雨:write"].unaided` +1 once and `items["p10-write-ame-01"]` recorded; a second visit another day adds no further `unaided`; a peeked visit adds `hinted`; a missed visit adds `missed`. Exactly one `recordAnswer` per committed visit; `srs.cards["雨:write"]` graded exactly once (compare with a single `gradeCard` call).
- Rank: a `write` attempt with score ≥ 73 on a kanji at `cleared: 2` clears B (no なぞり cap).
- Trial isolation: after a `write` commit, `trial`, `trials`, `badges`, `chapter`, `errand` are deep-equal to before.
- Masking (`maskTarget`): `maskTarget(ruby("一度","いちど"), "一")` gives 「いちど」; `maskTarget(ruby("お手本","おてほん"), "手")` gives 「おてほん」; a string without the target is returned unchanged; a bare target outside ruby becomes its `kanjiReading`. For every served kanji k, render the desk's `write` card for k with the answer hidden (DOM test or the desk's string builder) and assert k appears in no text node and no attribute; the 一 card's unclear line reads 「…もう いちど 書いてみよう。」 with 書 still in ruby.
- Eligibility smoke (scheduler already tested in 01): with 雨 `order` graded good on day D, `nextCard` on D+1 can return `雨:write` with source `"queue"`, and it does not reduce `newAllowance`.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "06 engineer" -- npm test
$R run --label "06 engineer" -- npm run check
$R run --label "06 engineer" -- npm run build
$R run --label "06 engineer" -- npm run content:check
```

**Browser check** (Playwright, mobile Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, reduced motion on and off, against `npm run preview` after `npm run build`; script under `$(git rev-parse --git-common-dir)/orchestrator/step06-qa.mjs`, untracked). Seed a v4 playtest save where 雨 `order` was graded good yesterday so `雨:write` is due (and, for the loop below, a save where every served kanji's `order` card was graded good yesterday):
- The write card shows 「言葉を 漢字で 書こう」 and the boxed あめ phrase; `document.documentElement.outerHTML` (and every `aria-label`/`title`/`alt`) contains no 雨 except inside ruby of non-target words — assert the string 雨 is absent entirely for this prompt.
- No mode buttons are visible; the model canvas is hidden.
- Peek shows the model for about 1.5 s, then hides it; the saved `brush.study.peeked` is true.
- A scribble check shows the unclear line, no overlay, and 「答えを 見る」 appears; reveal shows the model and 雨 with ruby.
- Drawing the 雨 guide strokes (synthetic touch, guide order) on a fresh visit gives 「正解！」 with the model beside the sheet; つぎへ shows a toast; the saved `learning.skills["雨:write"].unaided` is 1.
- Reload mid-visit (after a peek and one check) restores the prompt, ink and flags.
- No horizontal scroll; peek, reveal and つぎへ targets ≥ 44 px.
- **Every served `write` card** (loop over the 12, opening each in turn): the target kanji is absent from the desk and the toolbar (text, attributes, `aria-label`s) before a correct check or reveal. Derive the list from the build (for example by reading `servedKanji` into the script from `src/strokes/served.ts`), not a hard-coded 3.
- Unserved kanji never get a `write` card: in a save with `srs.cards["森:order"]` graded yesterday, 森 is never offered.

Stop the preview server when done.

## 6. Completion criteria

- [ ] `write` cards render, check, peek, reveal and commit as specified; the grade table and evidence rules hold.
- [ ] The target kanji never appears in the DOM before a correct check or reveal, including inside other words such as 一度 (`maskTarget`, unit- and browser-asserted).
- [ ] Unit tests above pass; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Browser check passes on Chromium and WebKit at both sizes, reduced motion on and off.
- [ ] Any addition to `play.ts` (e.g. a reveal path) recorded in the execution record.
- [ ] Index row 06 set to `done` with the commit hash; commit `Step 06: write cards in おけいこ`.

## 7. Execution record

**Engineer (2026-12-03).** Baseline `npm test` 642 passed (#531, before the step 13 follow-up commit `c4949d3`). Red: `play.test.ts` #541 (`peek` missing; one wrong expectation of mine fixed: `learning.items` stores `hinted`, not retries); `minigames/` #543 (`mask.ts`, `queueFilter`, `writeCopy` missing). Green: `npm test` #554 (668 passed), `npm run check` #555, `npm run build` #553 (same tree state), `npm run content:check` #556, all exit 0.

**What changed.**
- `src/play.ts`: added `peek(p)` (sets `peeked` on the open visit, so a peek before any check makes a later correct check `hard`). `reveal(p)` already existed; `Session` is unchanged (the adapter calls `peek`/`reveal` directly). No other C5 change.
- `src/minigames/mask.ts` (new): `maskTarget(html, target)` and `plainText(html)` (ruby readings and tags dropped, for `aria-label`s).
- `src/minigames/write-card.ts` (new): `writeCopy` (§A.1 strings) and `writePrompt(item)`. A separate module because `shuji.ts` ↔ `brush-desk.ts` import each other, and the desk's copy table reads `writeCopy` at load time. `shuji.ts` re-exports both.
- `src/minigames/shuji.ts`: `orderFilter` → `queueFilter` (tasks `order` and `write`). Write checks call `attempt` with `{ score, correct: score ≥ writeAcceptScore (imported from trial.ts), mode: "recall", peeked }`. New `Okeiko` methods: `peek`, `reveal`, `canPeek`, `canReveal`, `answerHidden`, `hiddenTarget`. The rank clear line is withheld while the answer is hidden. The cap hint is off on write cards. A write card leaves `brush.mode` alone, so the player's おてほん/なぞり choice carries over to the next order card.
- `src/brush-desk.ts`: the template is now structure plus copy keys (`data-copy`, `data-copy-label`) from `deskCopy`, with no Japanese, so every fixed string is painted through the mask. Dynamic strings go through `put`/`label`. The keyed copy and the saved-sheet labels are repainted when the masked kanji changes. The write layout has the heading, the boxed prompt, no mode buttons, peek and reveal buttons, the unclear line, and no overlay, coaching, stroke count or example line. The model is shown for `peekMs` = 1500 ms, after a reveal, and after a correct check, with `#write-answer` 「正解！ 字(よみ)」 or, after a reveal, just 「字(よみ)」. The header kanji is empty while the answer is hidden.
- `src/style.css`: boxed kana; brackets visually hidden but read aloud; the hidden model keeps its slot on write cards (`display: block !important; visibility: hidden`).
- Tests: `play.test.ts` (peek, reveal-then-correct → again, skip byte-identical, card graded once like one `gradeCard`, B clear untraced, trial isolation, eligibility smoke). `minigames/shuji.test.ts` (queue filter, 復習 write card, 40/39 boundary, peek, reveal, untraced B, resume, prompt, copy). `minigames/mask.test.ts`. `brush-desk.test.ts` (template has no Han characters; for every served kanji no masked desk string or label contains it; the 一 card reads 「ひとつ 戻す」 and 「もう いちど 書いてみよう」). `strokes/strokes.test.ts` (step 11 queue test): it now answers write cards correctly, since the queue serves them.

**Deviations and choices.**
- The hidden model keeps its place beside (390 px) or above (320 px) the sheet, so a peek or the correct view never moves the sheet under the pen. On a 390 px write card the sheet is therefore the same size as in おてほん mode (about 207 px), not full width.
- The sheet's label uses the mask's reading (「あめを 書く 紙」), as do saved-sheet labels. The model's label is 「お手本」 while hidden, as specified.
- A scored check below 40 shows the same unclear line as an unscorable check (the task's "same gentle unclear-style prompt").
- Saved sheets in the gallery (これで よし) still show the player's own ink as pictures on a write card. Only their labels are masked.

**Browser check** (`.git/orchestrator/step06-qa.mjs`, Pixel 7 Chromium and iPhone 13 WebKit, 390×844 and 320×568, reduced motion on/off, furigana on/off, real mouse strokes; evidence in `.git/orchestrator/reports/step06/`). Everything passes except one check: on the 音 card, the place toolbar's sound button 「音(おと) あり」 shows 音, which is outside the desk (see the open question). Covered:
- 雨 card: heading, the 「［あめ］の 中を あるく。」 prompt, the box border, no modes, hidden model labelled お手本, and 雨 absent from the whole document.
- Peek: about 1.5 s, the sheet stays in place, `peeked` is saved.
- Scribble: the unclear line, the sheet pixels unchanged (no overlay), then 答えを 見る.
- Reload: restores the prompt, ink and flags.
- Reveal: shows 雨 with ruby, and つぎへ records missed.
- Fresh 雨 and 花 visits: correct checks show 正解！ with ruby and the model beside or above the sheet; つぎへ toasts and records `unaided` 1.
- All 12 served write cards (list read from `served.ts`): the target never appears in the desk; 森 is never offered.
- No horizontal scroll, targets ≥ 44 px, and no page errors.

Final run 736/752; the 16 failures are the toolbar 音 check, one per configuration. In an earlier full run, one WebKit 390 configuration timed out on the peek click; it did not recur in that run's 8 reruns or in the final run.

**Open question (blocks completion).** PD25 says the toolbar leaks matter only for 手 or 字, but 音 is served and the toolbar's sound toggle reads 「音 あり」. Recommendation, following PD25's own recommendation: while a write answer is hidden, the desk asks `main.ts` to show the sound label in kana (おと), as PD25 proposes for 手帳. The step stays `in progress` until the coordinator decides.

**For later steps.** Step 07's return buttons should call `next()`/commit like つぎへ. Any new desk string must be a `deskCopy` key or go through `put`/`label`; `brush-desk.test.ts` fails if Japanese text enters the template.

**Follow-up: mask the target in the toolbar (2026-12-03; coordinator decision, resolves PD25's mechanism).** The coordinator accepted the recommendation and generalised it: any served write target in the persistent chrome is masked like the desk.
- `MinigameDeps` gains the optional `maskChrome?(target: Kanji10 | null)`. The 習字 adapter calls it with `hiddenTarget()` after `open`, `show`, `check`, `setMode`, `next`, `resume` and `reveal`.
- `src/chrome-mask.ts` (new) is a reversible mask over the masthead and the place toolbar. Ruby words containing the target become their reading; bare targets in text become `kanjiReading`; `aria-label`, `title` and `alt` become the masked plain text. `apply(null)` restores every changed node that is still on the page.
- `main.ts` applies the mask only while the desk is on screen and reapplies it after its own `render()`. So reveal, a correct check, a card change and leaving the desk all restore the chrome. On the 音 card the sound toggle reads 「おと あり」.
- This also covers 手帳 (手) for widening. The document `<title>` stays, as PD25 recommends, since it is not on the page.

Red #557 (hook never called); green #558, refactor #559. `npm test` #561 (670 passed), `npm run check` #562, `npm run build` #560, `npm run content:check` #563, browser matrix #564: 832/832. That is the earlier 752 plus 5 new 音 checks in each of the 16 configurations: masked label, still masked after an unscorable check, restored with ruby on reveal, masked after reload, restored after leaving the desk.

**Step 06 done.** Commits: `Step 06: write cards in おけいこ` (`e263c2d`), `Step 06: mask the target in the toolbar`.

**Review round 2 (2026-12-03; reviewer report `06-step06-reviewer-1.md`, coordinator decisions).** Found 2 blocking, 4 non-blocking; all fixed, none disputed.
1. Fixed (blocking): the 手帳 showed the 雨・土・水 chips (text and `data-brush`) on a hidden card. The chrome mask roots now include `#notebook`. It masks every attribute holding the target, not just labels, and `main.ts` re-masks after the notebook opens, after any click inside it and after `refreshNotebook` in `persist()`. `neighborhood.ts` keeps each chip's kanji in a `WeakMap` taken at render, so a masked chip still opens its kanji and focus restore still works.
2. Fixed (blocking): saved sheets of the target are left out of the gallery while its answer is hidden (`visibleSheets`), and come back on reveal or a correct check (`maskFor` repaints the gallery). Gallery focus now finds a sheet by `data-sheet`, not by position.
3. Fixed: C6 in the index and 07b's copy list `maskChrome?`.
4. Fixed: chrome-mask undo restores a text or attribute only while it still holds the masked value (`restoreValue`).
5. Fixed: PD25 notes that hidden sections outside the desk (`#move-in`, the hidden trial view, the closed playtest coverage map) may still contain a target, and that this is accepted.
6. Fixed: unit tests `chrome-mask.test.ts` (pure `maskValue`/`restoreValue`; no DOM test environment) and `visibleSheets` in `brush-desk.test.ts`.

Red: #572 (helpers missing); for findings 1 and 2 in the browser, the reviewer's probe #571 at `01ca0e0`. Green: #573. The QA script gains the reviewer's probes A (手帳: absent while hidden, chip still opens 雨 order, 雨 back after reveal) and B (saved 雨 sheet hidden, 花 shown, both after reveal). Probe D is corrected to check only while a write answer is hidden, since after rapid つぎへ the queue can serve an order card. Runs (label "06 engineer r2") are recorded below.
Round 2 runs: `npm test` #576 (674 passed), `npm run check` #577, `npm run build` #578, `npm run content:check` #579, browser matrix #580: 944/944 across the 16 configurations (59 checks each). Probe D's conditional target check never fired in this matrix: after rapid つぎへ the current card was never a hidden write card. Its toolbar-intact check ran and passed. Step 06 stays done; the review fixes are in `Step 06: review round 2 (notebook and saved-sheet leaks)`.
