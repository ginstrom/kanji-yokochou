# Minigame progression (slices 1–4): implementation plan

**Purpose.** Turn 習字 into a spaced-repetition おけいこ with a つぎへ control and a 字の かべ (kanji wall) of all 80 10級 kanji (slice 1). Add stroke guides for the other 77 kanji from KanjiVG, with scorer fixes, credits and kana-prompt writing items (slice 2). Replace the scripted garden with a 4×3 plot board, an inventory and harvests (slice 3). Add どんぐり, Mugi's shed shop, the sprinkler, the trowel and decorations (slice 4). The town trial stays the only 級 gate.

**Source design.** [minigame-progression.md](../../designs/minigame-progression.md) (`399df9d`, approved by the user 2026-12-03), with the [architecture brief](../../architecture/minigame-progression.md) (`9ece025`) and the [feature record](../../features/minigame-progression.md). Plan written against `feature/kanken10-first-route` HEAD `e01fb12`. Requirement IDs R1–R22 and AC1–AC11 refer to the design; its §A copy is the source for every line of Japanese and must be copied exactly (all `provisional`).

**User decision that overrides the design (feature record Q1, 2026-12-03).** Ranks earned while tracing (なぞり) are capped at **C**, on the wall and in rank records; B, A and S need writing without tracing (おてほん mode or a `write` card). The design's §6 "Ranks earned in なぞり are kept as today" and §8 Q1 recommendation are superseded. Contract C2 implements the cap; steps 02, 05, 07 and 09 test it. Harvest stays in (Q2). Points are **どんぐり** (Q3).

**Coordinator decision that departs from the design (step 04 review B1, 2026-12-03; for the user to review).** A kanji counts as introduced (uses one of today's 5 new slots) only when a visit for it is **graded**, not when its card is opened. This covers queue cards and kanji opened from the wall, a quest or the errand (focus). Opening, browsing or skipping uses no slot and leaves scheduler state byte-identical, and 雨 stays the first card while the save has no cards. `play.ts` `commit` calls `introduce` (C1, C5). Design §4.2 "A kanji opened from the wall that has no card yet is introduced now" and R6 "introduced now" are superseded.

**Coordinator decisions from the step 05 review (2026-12-03).** (1) When the queue has nothing left but cards skipped this session, they are offered again in skip order before 「おしまい」; today's counts and the new-kanji limit are unchanged, so 「きょう あと Nまい」 agrees with what is offered (C1 `QueueSession.skipped`, `nextCard` fallback). (2) PD9 is overridden for the card count (see PD9 below). (3) Every newly opened visit starts on a blank, unchecked sheet.

**Coordinator decision, 2026-12-03 (user request, `docs/feedback.md`): progress bar and personal-best feedback, folded into step 07b.** "The progression in the shuuji kyoushitsu should show the bar moving as the player gets closer to earning a rank. If the progress is better than the current best, that should have encouraging feedback, maybe a taiko festival style sound and 'ii zo', 'sono choushi' etc." Step 07b's part PF specifies it. "Progress" is the kanji's best score since the last clear over the next tier's goal (`practicePercent`); the first check on a kanji always gets a warm line and a soft cue (unless it clears); later, the line and cue fire only on a new best that neither clears nor is capped, and a clear uses the celebration instead.

**Progress log.** [log.md](log.md) holds run histories, measurements and review summaries.

**User request and coordinator decisions, 2026-12-03 (plan revision `plan/kanji-copy-revision`).** The user asked: "Let's add the first 10 or so of the 10 kyuu kanji; maybe separate counts by activity; also remember to use real Japanese with furigana rather than all hiragana (but kept simple for elementary kids at lower levels)". This departs from the design's slice order (§1, §6 "Rollback").

- **(A) Served kanji, stroke data first.** Steps 10 (guide registry and scorer) and 11 (KanjiVG import) run right after step 05, then step 13 (write prompts), then 06. Step 12 (credits) runs before step 09, because slice 1 now ships KanjiVG-derived guides and CC BY-SA 3.0 needs the attribution in the build that serves them. The import still derives all 77 guides, but minigames serve only the **served kanji**: the first 10 in ledger order (一 右 雨 円 王 音 下 火 花 貝, checked against `kanji10` in `src/curriculum.ts`) plus the hand-guided 土 and 水, 12 in all. The rest are registered but unserved (じゅんびちゅう on the wall, never queued) until the user approves them in the stroke-order review. The mechanism is the allow-list `servedKanji` in `src/strokes/served.ts` (C9, PD24); widening is a one-line edit, then the widening checklist below.

- **(B) Per-minigame daily counts.** The empty state's 「{n}枚 書いたね」 counts only visits graded by 習字 today, never cards graded by the town trial or errands (which can grade a 習字 `write` card). Each minigame keeps its own count in the save, keyed by minigame ID: optional v4 field `daily` (C16). Built as a step 05 fix round ([05 addendum](05-okeiko-order.md#addendum-2026-12-03-fix-round-per-minigame-counts-and-copy)); it overrides the save-based count from the step 05 review (PD9 row).

- **(C) Copy: natural kanji with furigana.** All player copy moves from all-hiragana to natural Japanese in kanji with furigana, kept simple at 10級 (shared constraint "Copy" below; PD26). Design §A is rewritten and still `provisional`; §A.5 lists every string old → new. The strings step 05 already built are converted in the same step 05 fix round (addendum part C). Task files 06–24 now quote the new copy.

**Widening checklist (when the user approves more guides).** Edit `servedKanji` (one line) and record the approvals in `approvedGuides` in the same file. Then run `npm test` (the step 06 leak test iterates over every served `write` card), `npm run content:check` and the step 09 browser cases. Before serving 手 or 字, resolve the leaks outside the desk: the toolbar's 手帳 button and the document title 漢字横丁 (see PD25).

## Shared constraints (every step)

- **Language and a11y.** All UI, `aria-label`s and errors are Japanese, copied from design §A. Player-facing kanji carry ruby via `ruby()` from `src/scenes.ts` under the global furigana setting, except the target of a `write` card, which never appears in the DOM. Tap targets ≥ 44 × 44 px. Layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. Every new animation is instant under `prefers-reduced-motion: reduce`. Every swipe has a button. Rank frames carry their letter (colour is never the only signal). No harsh failure copy (no 不合格, no 「まちがい」).
- **Copy (decision C, 2026-12-03; design §A rules).** Write natural Japanese in the kanji an adult would use, with ruby via `ruby()` on every kanji, including kanji the child has not learned yet. Keep it simple for the study 級 and let it grow with it: at 10級 and 9級 use everyday words, short friendly sentences and 分かち書き spaces between phrases (as lower-grade textbooks and the first-route copy do); from 8級 on, drop the spaces (PD26). Use kana where children's books do: particles and endings, auxiliary verbs (～てみる), formal nouns (こと, ところ, とき), onomatopoeia, and words such as どんぐり, ちょうちん, かかし, じょうろ, こて, つぼみ, とれごろ, なぞり, おけいこ, おしまい, まいど, まく, つむ, はねる, はらう. Day counts use their counting reading over the whole 「{n}日」 (みっか, とおか…; design §A). In plan prose, kana UI names such as つぎへ or おてほん are identifiers for the control, not copy; the copy is the §A string. Deliberate exceptions:
  1. `write` prompts keep the 10級 exam format (study-級 kanji with ruby, the rest kana; step 13).
  2. While a `write` card's answer is hidden, the target kanji appears nowhere, not even inside another word (一度, お手本, 今日): the desk masks such words to kana (step 06 `maskTarget`; PD25 for the toolbar and title).
  3. Wall cells show the bare kanji without ruby.
  4. `aria-label`s and `title`s use the same words with bare kanji; a native `window.confirm` keeps kana.
  5. Developer-only text, the KanjiVG attribution and the trademark notice are not converted.
  First-route copy outside §A (scenes, trial, errands, 手帳) is not part of this plan and stays as it is.
- **Trial isolation.** `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`. `startRun`, `answerItem`, `finishRun`, `passes` and `grantCollar` read none of `srs`, `ranks`, `wallet`, `grants`, `inventory`, `placements`. Minigames never serve a `t10-` or `m10-` item.
- **Pure logic stays pure.** `scheduler.ts`, `ranks.ts`, `visit.ts`, `play.ts`, `catalog.ts`, `rewards.ts`, `garden.ts`, `kanji-wall.ts`'s `wallCells`, `learning.ts`, `quests.ts` import no DOM and no `main.ts`. Minigames and views never write `Progress` fields owned by another module: evidence, cards and ranks go through `play.ts`; wallet, grants, inventory and placements through `rewards.ts`; plots through `garden.ts`.
- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only; furigana, sound and playtest-clock keys untouched. Every player action is one `saveUnlessBehind` write (the `persist()` in `main.ts`). Migrations are one-way, lose no v1–v3 field, and keep the `:unreadable` backup path. The day is the integer from `src/clock.ts`; no wall-clock time in saved state or logic.
- **Tests.** Logic is test-first with Vitest (`npm test`), beside the code as `src/**/*.test.ts`, using `memoryStorage()` from `src/test-support/memory-storage.ts` and explicit `day` numbers. Save fixtures live in `src/test-support/fixtures/saves.ts` (extend it; keep existing fixtures). Tests must pass `npm run check`. Record a red run before the green run where practical, and say so when not.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "<NN engineer|reviewer>" -- <command>`. Commands that exist: `npm test`, `npm run check`, `npm run build` (check + vite build), `npm run sprites`, `npm run sprites:check`, `npm run content:check`, `npm run content:release-check` (exits 1 while provisional content is served; expected), `npm run dev` (port 5173), `npm run preview` (port 4173). Added by this plan: `npm run kanjivg:import` (step 11).
- **Browser checks** use Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `$(git rev-parse --git-common-dir)/orchestrator/mobile-browser-qa.mjs` and `kanken10-browser-qa.mjs`), mobile Chromium (Pixel 7) and WebKit (iPhone 13), against `npm run preview` after `npm run build`. Scratch scripts and screenshots go under `$(git rev-parse --git-common-dir)/orchestrator/`, never the working tree. Stop servers you start. `kanken10-browser-qa.mjs` and `model-regressions.mjs` are reference only: do not edit them; their 習字-picker and garden-stage checks are expected to break at steps 05 and 16. Step 09 and step 24 write the new QA script `minigame-browser-qa.mjs` there.
- **Trademark wording.** New player-facing copy may name 漢検 only as a plain factual reference to the exam, never as branding or implied endorsement (see `docs/vision.md`, "Trademark usage").
- **Art.** New sprites go through the existing pipeline (`art/*.sprite.toml` → `npm run sprites` → `src/assets/sprites/*.png`, nearest-neighbour), checked by `npm run sprites:check`.
- **Branch and commits.** Implementation runs on a branch stacked on `feature/kanken10-first-route` (planner default PD1: `feature/minigame-progression`, created from the branch tip by the coordinator before step 01). One commit per step, message `Step NN: <title>`. Do not push.

## Tasks

| Step | File | Outcome | Depends on | Tier | Status |
| --- | --- | --- | --- | --- | --- |
| **Slice 1** | | **spaced 習字 and the wall** | | | |
| 01 | [01-scheduler.md](01-scheduler.md) | Pure `scheduler.ts`: cards, SM-2-lite grading, same-day guard, queue, daily new limit | — | opus | done (`f69dd6f`, follow-ups `Step 01: review follow-ups`) |
| 02 | [02-save-v4-ranks.md](02-save-v4-ranks.md) | Save v4 (`srs`, `ranks`, `grants`, `wallet`, `inventory`, `brush.study`), `ranks.ts` with the なぞり cap, `visit.ts`, `catalog.ts` IDs, `isBehind` rules; desk ranks read/write `ranks.shuji` | 01 | opus | done (`3937e3e`, follow-ups `Step 02: review follow-ups`) |
| 03 | [03-items-grade-cards.md](03-items-grade-cards.md) | Trial and errand items grade cards instead of writing `review`; trial-isolation test | 02 | sonnet | done (`0df124b`) |
| 04 | [04-play-session.md](04-play-session.md) | Pure `play.ts`: visit grade, `attempt`, `commit`, `createSession` (queue, relearn, focus) | 02, 03 | opus | done (`149ea19`, follow-up `Step 04: introduce on commit, not open`) |
| 05 | [05-okeiko-order.md](05-okeiko-order.md) | 習字 adapter `minigames/shuji.ts`; おけいこ desk for `order` cards (queue line, つぎへ, toasts, rest, empty, resume); picker removed; 習字 wiring leaves `main.ts` | 04 | opus | done (`6bd8870`, `a89d634`, round 3 `f3c6255`) |
| 06 | [06-write-cards.md](06-write-cards.md) | `write` cards: kana prompt, no target in DOM (target masked in every desk string), peek, reveal, correct view | 05, 13 | opus | done (`e263c2d`, `01ca0e0`, `62b6f18`) |
| 07 | [07-kanji-wall.md](07-kanji-wall.md) | 字の かべ tab, `wallCells`, えらんだ 字 with toggle and return buttons, playtest line | 06 | sonnet | done (`ea6983b`) |
| 07b | [07b-clear-celebration.md](07b-clear-celebration.md) | Clear celebration and progress feedback (user notes, `docs/feedback.md`): confetti, sound through the existing setting, flashing rank frame with its letter, then 字の かべ / もうすこし れんしゅう / つぎへ; plus the desk's bar toward the next rank (best since the last clear over the next goal) animating after each check, and a new personal best without a clear shows a rotating 「いいぞ！」 line and a taiko cue; no scheduling or rank change | 07 | sonnet | done (`88ff2ad`, round 2 `eb9a805`) |
| 07c | [07c-write-sheet-and-new-paper.md](07c-write-sheet-and-new-paper.md) | Pixel 8 playtest notes (2026-12-03): write cards get the full-size sheet (no invisible model box; peek/answer never move the sheet), 新しい紙 clears without a confirm dialog | 07b; runs after 16 | sonnet | done (12ac352) |
| 08 | [08-brush-quest.md](08-brush-quest.md) | Daily `brush` quest, new `QuestTarget`, errand 「習字で なぞる」 → えらんだ 字 in なぞり | 07b | sonnet | done (`69135a0`, follow-ups `91ef5b0`) |
| 09 | [09-slice1-verification.md](09-slice1-verification.md) | Slice 1 browser QA (AC1–AC5, 12 served kanji, v3 → v4 saves, なぞり cap, credits, per-minigame count, furigana copy), full command pass | 08, 12 | sonnet | done (`5f3830e`) |
| **Slice 2** | | **stroke data (runs inside slice 1 since the 2026-12-03 revision; see Execution order)** | | | |
| 10 | [10-guide-registry-scorer.md](10-guide-registry-scorer.md) | `src/strokes/` guide registry, served allow-list `servedKanji`, `BrushCharacter = Kanji10`, aspect-aware size check and normalisation, guide content checks | 05 (with its fix-round addendum) | sonnet | done (`06db151`) |
| 11 | [11-kanjivg-import.md](11-kanjivg-import.md) | Pinned KanjiVG vendoring, reproducible importer, 77 derived guides (9 of them served), type-based coaching, calibration gate, release check | 10 | opus | done (`a432afa` vendor, `840e039` import, `05d6fe5` follow-ups) |
| 12 | [12-credits.md](12-credits.md) | このゲームについて credits panel, wall footer link, README and `docs/assets.md` third-party section | 08, 11 | sonnet | done (`bab296b`) |
| 13 | [13-write-prompts.md](13-write-prompts.md) | 77 provisional `p10-write-*` items; `write` cards for every served kanji | 10 | sonnet | done (`fc2adfd`, follow-ups `c4949d3`) |
| **Slice 3** | | **garden plots** | | | |
| 14 | [14-garden-view-extract.md](14-garden-view-extract.md) | `main.ts` split: garden rendering and handlers move to `garden-view.ts`, no behaviour change | 09 | sonnet | done (`3504951`) |
| 15 | [15-catalog-rewards.md](15-catalog-rewards.md) | `catalog.ts` entries and `rewards.ts` grant/inventory core (idempotent grants, seed counts) | 02 | sonnet | done (`c1220d0`) |
| 16 | [16-garden-v5.md](16-garden-v5.md) | Garden v5 model and pure actions, save v5 migration (drops legacy fields), `isBehind` sown/harvested, opening rules; existing opening UI still plays | 14, 15 | opus | done (`6dfe13f`, follow-ups `4de9902`) |
| 17 | [17-plot-board.md](17-plot-board.md) | 4×3 board, selection, dig/sow/cover/water/fill, seed picker, opening flow §4.4, plot sprites | 16 | opus | done (`8b4e41e`, review fixes `6a9646c`, rain `233376c`, round 2 `8729557`) |
| 18 | [18-growth-harvest-inventory.md](18-growth-harvest-inventory.md) | Growth on visit days, harvest, もちもの dialog and 手帳 row, `garden` quest, review scenes water plots, growth sprites | 17 | sonnet | done (`3396cad, scene-crop redraw and records in the next commit`) |
| **Slice 4** | | **どんぐり, shop and rewards** | | | |
| 19 | [19-donguri.md](19-donguri.md) | `earn`/`balance`, visit points, daily bonus, rank grants, harvest points, balance display and pop | 18 | sonnet | done (`462506a`, `6157361`, records in the next commit) |
| 20 | [20-direct-grants.md](20-direct-grants.md) | Quest and badge grants (seeds, こて, はなまるの ちょうちん), back pay and Mugi's letter note | 19 | sonnet | done (`fb1f2d1`, `3b26349`) |
| 21 | [21-shop.md](21-shop.md) | むぎの なや: `buy`, offers, confirm card, double-tap and two-tab safety, `shop` quest | 20 | opus | done (`79be8ef`, `112ee7b`) |
| 22 | [22-tools.md](22-tools.md) | スプリンクラー `waterAll`, こて move mode | 21 | sonnet | done (`5cb7c98`, follow-ups `ea00c19`) |
| 23 | [23-decorations.md](23-decorations.md) | Decorations: かざる/うごかす/しまう on grid and three house-front spots, scene art, sprites | 22 | sonnet | done (`a235802`, records in the next commit) |
| 23b | [23b-daily-grab-bag.md](23b-daily-grab-bag.md) | User request 2026-12-04: once-a-day free pick from 「おたのしみ ぶくろ」 at むぎの なや; toys (線香花火, シャボン玉, …) are played once in a short scene, then kept as a dated おもいで in 手帳; deterministic per day, no gacha feel; first item that leaves the inventory (rule 5a, memories as progress) | 21, 23 | opus | done (`2e3ccb2`, `0e48869`, review round 1 `a9b03ab`, records in the next commit) |
| 24 | [24-final-verification.md](24-final-verification.md) | Slices 2–4 browser QA (AC6–AC11) plus the 23b grab bag, v1–v5 → v6 fixtures (save v6 since 23b), full command pass, README | 12, 13, 23, 23b | sonnet | done (`21114d4`; user-pending items listed in its execution record) |

**Execution order** (revised 2026-12-03). 01 → 02 → 03 → 04 → 05 (with its fix-round addendum) → 10 → 11 → 13 → 06 → 07 → 07b → 08 → 12 → 09 → 14 → 15 → 16 → 17 → 18 → 19 → 20 → 21 → 22 → 23 → 24.

Why this order: 10 before 11 (the registry and scorer fixes come first, so 一 can score). 13 before 06, so step 06 builds and tests `write` cards for all 12 served kanji, not just 雨・土・水; 13 only needs 10 (`WriteItem.answer: Kanji10`), so it does not strictly have to move, but leaving it after 09 would ship slice 1 with `write` cards for 3 of its 12 kanji. 12 before 09, because slice 1 now serves KanjiVG-derived guides and must show the attribution. 12 after 08, because both edit `neighborhood.ts` and `main.ts`, and 12 needs the wall (07) for its footer.

**Safe parallel groups** (only if the coordinator wants them): {13} with {11} once 10 is done (13 touches `curriculum-items.ts`, `content-check.ts` and their tests; 11 also edits `content-check.ts`, so land 11 first or rebase); {15} with {03 … 14} once 02 is done (15 touches only `catalog.ts`, `rewards.ts` and their tests). Everything else is sequential.

**Integration checkpoints.** After 02: a v3 browser save (with 雨 at B and sheets) loads as v4 and the old desk still plays. After 05 and its fix round: a fresh save that has planted opens 習字 on 雨, つぎへ works across a reload, and the empty state's count is `daily.shuji` only (a trial or errand grade today does not change it). After 10: the game plays exactly as after 05; 雨・土・水 scores unchanged. After 11: the 12 served kanji are playable in おけいこ (writing 一 in model order clears D); the other 68 are never offered. After 13: every served kanji has a `write` prompt. After 07b: a check that beats the best on 雨 moves the progress bar and shows 「いいぞ！」 with the taiko cue (sound on); a first clear (D) on 雨 shows the panel with confetti, the flashing letter and the sound (when on); 字の かべを 見る opens the wall at that cell, もうすこし れんしゅう changes nothing, つぎへ commits and moves on. After 12: the credits panel opens from 手帳 and the wall footer. After 09: slice 1 shippable (12 served kanji, attribution shown). After 16: every pre-feature garden stage loads as v5 and the opening still plays with the old UI. After 18: slice 3 shippable. After 24: whole plan.

## Cross-step contracts

Task files copy these unchanged. "Existing" means in the tree at `e01fb12`. A step may add exports; it may not rename or change one listed here without updating this index and every consuming task file.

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

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card; a sheet with any stroke drawn under the なぞり guide is traced, PD3). Ranks above C already in a save are kept (planner default PD2).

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

`upgradeToV4` (design §5.11): `srs.cards[skill] = cardFromReview(learning.skills[skill].review)` for each non-null review; for 雨・土・水 with `brush.practice[c]` and no `${c}:order` card, a card `{ reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day − 1 }`; `ranks.shuji = brush.practice`; `grants`: `quest:park` if `raincoat.earned`, `badge:collar-10` if the badge is held (rank grants are not seeded); `srs.done = 0`, `srs.intro = { day, kanji: [] }`; `wallet = { earned: 0, spent: 0, today: { day, cards: [], bonus: false } }`; `inventory = { seeds: {}, tools: [], decorations: [] }`; `brush.study = null`. `readSave` reads v1/v2/v3 → v4 and validates v4. Unknown grant IDs and catalog IDs are dropped by `sanitize`.

**`isBehind` additions (run before the existing rules), step 02:** `stored` has a grant ID `next` lacks; `stored.wallet.earned > next.wallet.earned`; `stored.wallet.spent > next.wallet.spent`; `stored.srs.done > next.srs.done`. Step 16 adds `garden.sown` and `garden.harvested`.

**Desk ranks (step 02, replaced in step 05).** `recordBrushAttempt(brush: BrushProgress, ranks: Ranks): void` writes `ranks.shuji` through `recordRankScore(…, { traced: brush.mode === "trace" })`; `rankProgress(ranks: Ranks, character: BrushCharacter): RankProgress`. `mountBrush(desk, current: () => BrushProgress, ranks: () => Ranks, persist, leave, onScored)`. When the cap blocks, the desk shows 「B からは、なぞらずに かいてみよう。」 (plan copy, `provisional`).

### C4. Items grade cards (step 03) — `src/learning.ts`

```ts
export function recordAnswer(learning: LearningState, item: Pick<Item, "id" | "kanji" | "task" | "pool">,
  result: { outcome: Outcome; hinted: boolean; retried: boolean }, day: number, srs: SrsState | null): void;
```

`SkillRecord.review` is never written again (left in place until v5 drops it). When `srs` is a state, a non-`unclear` answer also grades `srs.cards[`${kanji}:${task}`]` with `gradeCard(card, grade, day, { inSession: false })`, where `grade = practiceGrade(result)` for practice items and `practiceGrade({ outcome, hinted: false, retried: outcome === "incorrect" })` for trial and mock items. `srs: null` records evidence only (used by `play.ts`, which grades the card itself). `trial.ts` passes `p.srs` (a `Progress` field, no scheduler import). Grading here does not change `srs.done` (only minigame commits do).

### C5. Play (step 04) — `src/play.ts`, plus helpers

```ts
export interface AttemptInput { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean }
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points 0 until step 19
export function visitGrade(visit: Visit): Grade | null;   // design §4.1 grade table; null = skip
export function openVisit(p: Progress, skill: KanjiSkill, source: CardSource, day: number): Visit;   // sets brush.study; introduces nothing (commit introduces a kanji with no 習字 card)
export function attempt(p: Progress, input: AttemptInput, day: number): AttemptResult;
export function commit(p: Progress, day: number, session: QueueSession): CommitResult | null;   // null for a skip (card byte-identical)
export function reveal(p: Progress): void;   // 「こたえを 見る」 on a write card: sets brush.study.revealed (the visit grades `again`); step 04 adds it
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

### C6. Minigame adapter (step 05) — `src/minigames/types.ts`, `src/minigames/shuji.ts`

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number;
  cue?: (name: "clear" | "progress" | "start") => void;   // 07b: sound cues, main.ts gates them by the sound setting
  playtest?: boolean;                                     // 07: `?playtest` is on (the wall's playtest line)
  maskChrome?: (target: Kanji10 | null) => void }          // 06: PD25 chrome mask (masthead, toolbar, 手帳) while a write answer is hidden
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

`main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback. `"wall"` is accepted from step 07 (before then it behaves as `"study"`).

### C7. Wall (step 07) — `src/kanji-wall.ts`

```ts
export type WallState = "locked" | "untried" | "tried" | PracticeRank;
export interface WallCell { kanji: Kanji10; state: WallState; playable: boolean }
export function wallCells(p: Progress, game: MinigameId, playable: (kanji: Kanji10) => boolean): WallCell[];   // 80, ledger order
export function mountWall(host: HTMLElement, deps: { current: () => Progress; day: () => number; game: MinigameId;
  playable: (kanji: Kanji10) => boolean; open: (kanji: Kanji10) => void; credits?: () => void; playtest: boolean }): { render(): void };
```

`tried` = any card of the kanji for the game's tasks has a non-null `lastDay`, or a rank entry exists. State shows the stored best rank (なぞり-earned tiers are already capped at C by C2).

### C8. Quests (step 08) — `src/quests.ts`

```ts
export type QuestTarget = { place: Place } | { brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }
  | { trial: "run" } | { trial: "errand" };
```

`brush` entry: visible once the street is open; `new` while `remaining.due + remaining.fresh > 0` (status 「今日(きょう)は あと {n}枚(まい)」), `tomorrow` otherwise; never `done`; no chips; target `{ brush: "study" }`. `QuestEntry.chips` is removed. Steps 18 and 21 add `garden` and `shop` (`QuestId` grows; priority `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`).

### C9. Stroke guides (step 10) — `src/strokes/`, `src/brush.ts`

```ts
// src/strokes/types.ts
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order
  numbers: Point[] | null;                       // stroke-number label positions (null: computed from stroke starts)
  types: string[] | null;                        // KanjiVG kvg:type per stroke (null for hand guides)
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point
  coaching: readonly string[] | null;            // hand coaching per stroke (null: from types, step 11)
  source: "hand" | "kanjivg"; reviewStatus: ReviewStatus;
}
// src/strokes/hand.ts: export const handGuides: Record<"雨" | "土" | "水", StrokeGuide>;   // moved verbatim, reviewStatus "approved"
// src/strokes/served.ts (project-owned; the only place that decides what minigames serve)
export const servedKanji: readonly Kanji10[] = ["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "土", "水"];   // widen here
export const approvedGuides: readonly Kanji10[] = [];   // stroke-order review results (user); step 11's loader marks these "approved"
export function isServed(kanji: Kanji10): boolean;
// src/strokes/index.ts
export function guideFor(kanji: Kanji10): StrokeGuide | undefined;   // any registered guide, served or not
export function guidedKanji(): Kanji10[];       // ledger order, every registered guide
// src/brush.ts
export type BrushCharacter = Kanji10;           // widened; handCharacters = ["雨", "土", "水"] replaces brushCharacters
export function hasGuide(kanji: Kanji10): boolean;   // isServed(kanji) && guideFor(kanji) !== undefined: the minigames' playable check
// src/content-check.ts
export function guideProblems(): string[];      // every registered guide: count = ledger strokes; points on plane; self ≥ 96;
                                                // jitter ±8 (fixed seed) ≥ 50; reversed order null or < 50 where ≥ 2 differently shaped strokes
export function unapprovedGuides(): Kanji10[];  // every registered guide not approved; listed (served first) and failing by content:release-check
```

`brushLessons` is removed; callers use `guideFor(k)!.strokes`. 雨・土・水 scores are unchanged by the scorer fixes (regression test).

**Served kanji (coordinator decision A, PD24).** Minigames reach kanji only through `hasGuide` (C5) and `shuji.content` (C6), so the scheduler's filter, the wall's `playable`, `write` eligibility and the quest count all follow `servedKanji` with no other change. `guideFor` stays unfiltered for the trial (雨・土・水 only), the content checks and the scorer. A save that holds a card or rank for an unserved kanji keeps it; the queue never offers that card and the wall shows the kanji as `locked`. Widening is a one-line edit of `servedKanji` (see the widening checklist at the top).

### C10. KanjiVG data (step 11)

- **Pinned release.** KanjiVG `r20260714` (published 2026-07-14), tag commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`. Release page https://github.com/KanjiVG/kanjivg/releases/tag/r20260714. Files fetched from `https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/kanji/<5-digit lowercase hex code point>.svg` (for example 水 → `06c34.svg`), plus `COPYING` and `README.md` at the same tag. Licence: Creative Commons Attribution-Share Alike 3.0 (CC BY-SA 3.0), © Ulrich Apel, https://creativecommons.org/licenses/by-sa/3.0/.
- `vendor/kanjivg/` holds the 77 SVGs unchanged, `COPYING`, `README.md` and `SOURCE.md` (tag, commit, URLs, retrieval date and a SHA-256 per file).
- `scripts/kanjivg-import.mjs`: `--fetch` downloads the files at the pinned tag into `vendor/kanjivg/` and verifies or writes the SHA-256 list; default mode converts `vendor/kanjivg/*.svg` to `src/strokes/kanjivg-k10.json`; `--check` regenerates in memory and exits non-zero if the committed JSON differs. `npm run kanjivg:import` runs the default mode. Output is deterministic (sorted keys, ledger order).
- `src/strokes/kanjivg-k10.json` shape (design §5.5): `{ source: "KanjiVG", release: "r20260714", commit, license: "CC BY-SA 3.0", attribution, changes, guides: { [kanji]: { strokes: [[[x, y], …], …], numbers: [[x, y], …], types: [...], turns: {...}, reviewStatus: "provisional" } } }`.

### C11. Credits (step 12)

`mountNeighborhood` returns `openCredits(): void`; `MinigameDeps`/`mountWall` receive it as `credits`. 手帳 おもいで gains the last row 「このゲームについて」.

### C12. Garden view (step 14) — `src/garden-view.ts`

```ts
export interface GardenViewDeps { current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void;
  render: () => void; focusTitle: () => void; renderNote: (id: SceneId) => void }   // last three added in step 14
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }
export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView;
```

`main.ts` keeps scene notes, `complete`, `retry` and routing, and delegates garden rendering, the soil swipe, `waterSprout` and garden button handling to the view. Later steps add deps (balance, shop, credits) additively. Step 14 also moved `actionLabels`/`choiceButtons` to `src/choice-buttons.ts`. Step 16 made `refresh()` a true render-in-place (it sets the title for every stage) and uses it after a cover; `garden-view.ts` also exports the compatibility helpers `legacyStage`, `chooseOpening`, `tendOpening`, `deliverOpening` until step 17 replaces the opening UI.

### C13. Catalog and rewards (step 15; 19–23 add) — `src/catalog.ts`, `src/rewards.ts`

```ts
// catalog.ts
export type CatalogId = SeedId | ToolId | DecorationId;
export interface CatalogEntry { id: CatalogId; kind: "seed" | "tool" | "decoration"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null }   // name is ruby HTML from §A.4
export const catalog: Record<CatalogId, CatalogEntry>;            // prices design §5.8
// Step 19 additive: AttemptResult.acorns (number); commit(p, day, session, filter?) takes an optional QueueFilter for the daily bonus; Okeiko.balance().
export const rates: { visit: 1; dailyBonus: 5; rank: Record<PracticeRank, number>; harvest: 3 };   // rank D3 C5 B8 A12 S20
export interface GrantSpec { items: { id: CatalogId; count: number }[]; acorns: number; line: string | null }
export function grantSpec(id: GrantId, p: Progress): GrantSpec | null;   // story:first-packets depends on garden.openingSeed
// rewards.ts (step 15)
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null;   // null when already granted or unknown
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
export function seedCount(p: Progress, seed: SeedId): number;
export function addSeeds(p: Progress, seed: SeedId, count: number): void;
export function takeSeed(p: Progress, seed: SeedId): boolean;
// rewards.ts (step 19)
export type EarnReason = { visit: KanjiSkill } | { bonus: true } | { harvest: true };
export function earn(p: Progress, reason: EarnReason, day: number): number;   // applies caps via wallet.today; returns どんぐり added
export function balance(p: Progress): number;                                   // earned − spent
// rewards.ts (step 20)
export function backPay(p: Progress, day: number): GrantId[];                   // sets notes.backPay = day when non-empty
// rewards.ts (step 21)
export const shopOffers: readonly CatalogId[];   // §4.5 order: seeds, sprinkler, decorations
export function buy(p: Progress, id: CatalogId): boolean;   // balance and uniqueness checked; spent += price
// progress.ts (step 21, additive): the shop's pre-buy catch-up; null when not behind, never throws
export function storedAhead(storage: Storage, key: string, progress: Progress, day: number): { progress: Progress; trialReset: boolean } | null;   // r1: readSave's result
// rewards.ts (step 23)
export type FrontSpot = "door" | "post" | "fence";
export type Spot = { cell: number } | { front: FrontSpot };
export function place(p: Progress, id: DecorationId, spot: Spot): boolean;   // owned, free spot, no plot in cell; moves if already placed
export function unplace(p: Progress, id: DecorationId): boolean;
// catalog.ts (step 23b)
export const toyIds = ["sparkler", "bubbles", "pinwheel", "balloon"] as const; export type ToyId;   // CatalogId and kind gain ToyId / "toy"
export type GrantId = … | `grab:${number}`;                                  // the daily pick; validGrantId accepts grab:{safe int}
export interface Memory { toy: ToyId; day: number }
export function grabPrize(day: number, seed: number): ToyId;                // pure; every toy equally likely
// rewards.ts (step 23b)
export const grabId: (day: number) => GrantId;
export function grabTaken(p: Progress, day: number): boolean;
export function pickGrab(p: Progress, day: number): ToyId | null;           // grant(p, grabId(day), day); null when taken
export function toyCount(p: Progress, toy: ToyId): number;
export function useToy(p: Progress, toy: ToyId, day: number): boolean;     // count − 1, memories.push({ toy, day }); false at 0
```

`rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`.

Step 23b as built: `rewards.ts` is now the only writer of `memories` too. The pick is a grant (`grab:{day}`, no どんぐり, no letter line); its toy is `grabPrize(day, p.grabSeed)`, so a reload, a double tap or a second tab finds the same toy and `grant`'s idempotence gives it once. Toys are never sold (`price: null`, not in `shopOffers`). `shopHtml(p, state, day)` takes the day and `ShopState` gains `grab: "ask" | { toy } | null`; `ShopDeps` gains `day`. The bag is the first section of the sheet (`data-grab-open`, `data-grab-pick`, `data-grab-cancel`, `data-grab-done`); the shop calls `storedAhead` (via `catchUp`) when the bag opens and again before the pick, and closes with `shopAvailable` as for purchases. The result card's only button sits where やめる was, never where 手を 入れる was. `src/toy-view.ts` holds the bag row and card, the もちもの おもちゃ rows (`toyRowsHtml`), the scene dialog `#toy-scene` (`mountToyScene`, `sceneMs` 4000), the あそぶ flow (`createToyPlayer`: guard, `storedAhead`, `useToy`, one save, scene only when this tab's save holds the play) and the 手帳 list (`memoriesHtml`, `dateHtml`). Toys are played only where `shopAvailable(p)` holds (the garden); elsewhere もちもの says 「畑で あそべるよ」. `mountInventory(dialog, current, toys?)` returns `{ open, refresh, close, isOpen }` and empties itself on close. On every adopt `main.ts` closes the scene unless `shopAvailable`, and redraws もちもの.

As built (step 21): `src/shop-view.ts` holds the sheet (`shopHtml`, `shopCopy`, `boughtLine`, `canBuy`, `mountShop`) in a `<dialog id="shop">` that is a chrome-mask root and is emptied on close. `garden.ts` exports `shopOpen(g)` (opening `sprout` or `delivered`): the one rule for the もちもの and 納屋 buttons, the picker's shop line and the `shop` quest. Review round 1: `shopAvailable(p)` (garden, map closed, `shopOpen`) is the one rule for the sheet being on screen; `mountShop` takes `available` and closes itself whenever a catch-up, a purchase's save or a `storage` event adopts a save elsewhere (a hidden write card's answer must never show over the desk). `main.ts` `adoptStored` is the single adopt path for the `storage` event and the shop's catch-up (resume, `trialReset` save and message, render). Before every purchase the shop calls `storedAhead` and, when the stored save is ahead, adopts it and buys nothing (the child taps again): two tabs that each bought one item of equal price have equal `spent`, which `isBehind` cannot order. `isBehind` is unchanged. Sections are stacked `<section>`s, so step 23b can add 「おたのしみ ぶくろ」 as another section. `balanceHtml(n, pop)` shows 「−n」 for a negative `pop`; `balancePop` still pops rises only.

### C14. Garden v5 and save v5 (step 16) — `src/garden.ts`, `src/progress.ts`

```ts
export type Seed = SeedId;
export type Opening = "choose" | "planting" | "planted" | "sprout" | "delivered";
export type Growth = 0 | 1 | 2 | 3 | 4;                     // たね, め, はっぱ, つぼみ, とれごろ
export interface Plot { cell: number; stage: "hole" | "seeded" | "covered" | "growing"; seed: Seed | null;
  plantedOn: number | null; wateredOn: number | null; grewOn: number | null; growth: Growth }
export interface Garden { opening: Opening; openingSeed: Seed | null; openingCell: number | null; plantedOn: number | null;
  plots: Plot[]; sown: number; harvested: number }
export const gridCells = 12; export const doorstepCells = [8, 9, 10, 11];
export function plotAt(g: Garden, cell: number): Plot | undefined;
export function openingPlot(g: Garden): Plot | undefined;
export function dig(g: Garden, cell: number, blocked: boolean): Garden;
export function fill(g: Garden, cell: number): Garden;
export function sow(p: Progress, cell: number, seed: Seed): boolean;          // takeSeed + sown++
export function cover(g: Garden, cell: number): Garden;
export function water(g: Garden, cell: number, day: number): { garden: Garden; result: "planted" | "watered" | "float" | "none" };
export function growPlots(g: Garden, day: number): { garden: Garden; grew: number };
export function harvest(p: Progress, cell: number, day: number): Seed | null;   // growth 4; harvested++; +1 seed (step 18)
export function waterAll(g: Garden, day: number): { garden: Garden; count: number };   // step 22
export function move(p: Progress, from: number, to: number): boolean;                   // step 22, needs trowel
// progress.ts — Progress v5 = v4 with version: 5, garden: Garden (v5), plus
placements: { garden: Partial<Record<number, DecorationId>>; front: Partial<Record<FrontSpot, DecorationId>> };
notes: { backPay: number | null };
export function upgradeToV5(p: ProgressV4, day: number): Progress;   // design §5.11 table; drops brush.practice and SkillRecord.review; keeps `daily` (C16) unchanged
```

Opening rules (design §5.6): `isStreetOpen(garden)` = `opening ∈ {planted, sprout, delivered}`; `promoteGarden` moves `planted` → `sprout` on a later day and sets `place = "garden"`; `activeScene()` returns `plant` while `opening === "planting"` and the opening plot is seeded or covered, `sprout` while `opening === "sprout"`. Migration puts the opening plot in cell 8 and records `story:first-packets` for every save past `choose`, giving the other packet ×1.

As built (step 16): `harvest` is implemented and tested; `waterAll` and `move` are not exported yet (step 22). `garden.ts` also exports `newGarden()` and `validGarden()`. `FrontSpot`/`frontSpots` live in `catalog.ts` (re-exported as a type from `rewards.ts`). `ProgressV4` and `LegacyGarden` are exported from `progress.ts`; `validBrush` and `validLearning` take `legacy = false` (v1–v4 saves pass `true`). A migrated `sprout`/`delivered` plot has `plantedOn` = load day − 1 (no older date exists) and `garden.plantedOn` null.

Rain (step 17, coordinator decision): rain waters every growing plot on a garden rain day. `growPlots(g, day, lastRain = null)` takes an additive third argument; `garden.ts` adds `gardenRain(p, day)`, `lastRainBefore(p, day)` and `growGarden(p, day)` (growth with rain, used by `promoteGarden`; step 18's growth on visits must call it too). Rain days are derived from the opening dates and scene evidence already saved (the planting day; while `sprout`, every day since; once delivered, through `evidence.sprout.day`; `parkClosed`/`parkInside` days), so nothing is written on load. Seeded and covered plots are not planted by rain. `needsWater(g, plot, day, rain)` (plot-board.ts) is the one "asks for water" rule: a covered plot always asks (rain days included), except the opening cell while `opening === "planting"`; a growing plot asks when not watered today and it is not a rain day (pass `rain = gardenRain(p, day)`). Step 18: the `garden` quest's 「水が ほしい 畑が {n}つ」 must count with this same `needsWater(…, gardenRain(p, day))`, so the quest and the board agree. `reviewWet`'s 「じょうろを おいておく」 ("counts as rain watering", §4.4) is applied the same lazy way: step 18 adds `evidence.reviewWet?.day` to the rain days in `gardenRain` and `lastRainBefore` (no `wateredOn` writes).

Save safety (step 16 review follow-ups): `saveVersion = 5`. `saveUnlessBehind`, and the forced restart in `main.ts`, refuse to write over a stored save whose `version` is a number above `saveVersion` (`refuseNewerSave` throws `NewerSaveError`; `persist()` shows the unreadable message). **A step that bumps the save version must bump `saveVersion`.** Any other unreadable save is overwritten only once `backupUnreadableSave` holds it: slots `key:unreadable`, then `:unreadable:2`…`:5`, never overwritten, same text not copied twice; with every slot taken by other saves, or a failed backup write, the write is refused. A v5 save with a stray `brush.practice` or `SkillRecord.review` loads: `validBrush`/`validLearning` ignore them when `legacy` is false, and `readSave` strips them.

Step 22 as built: `garden.ts` exports `waterAll(g, day, rain = false)` (additive `rain`; waters exactly `waterableCells`, the cells `needsWater` reports, now defined in `garden.ts` and re-exported by `plot-board.ts`), `waterableCells`, `move(p, from, to)` and `moveTargets(p)`. The sprinkler plants covered plots, skips ripe plants, rain-day growing plots and the opening plot (planting, planted, sprout); `plot-board.ts` adds `moveState`, `moveButton`, `moveName`, `fullBoardLine`, `moveCopy`. Move mode is view state, dropped by any render that finds `moveState !== "ok"`. The もちもの and 納屋 buttons now sit behind the 400 ms tap guard. Tools never leave the inventory; `saveVersion` stays 5.

Step 23 as built: `rewards.ts` exports `place`, `unplace`, `placedAt`, `spotOf`, `unplacedDecorations` and `Spot`. **Decision: しまう keeps the decoration in `inventory.decorations` and only clears its placement; placing never touches `inventory`.** Rule 5a therefore holds unchanged and `isBehind` gained no rule (placements are not progress: a stale tab's placement is last-writer-wins and loses no item, grant or どんぐり). Placement validation moved from `validate` to `sanitize`: a save with a placement over a plot, a decoration placed twice (the garden cell wins over a front spot) or an unowned one now loads with the extras dropped; shape errors (bad cell key, unknown spot, non-string) still reject. `plot-board.ts` adds `cellButtons` (the board's one button list: decoration cells offer 動かす/しまう, empty cells add 飾る when `canDecorate`), `decorationTargets`, `decorationCopy`, `frontName`, `cellDecoration`, `decorationName`. Decorations are offered only once the shop is open (`shopOpen`: opening sprouted or delivered). `neighborhood.ts` returns `setSpots(spots | null)` and takes a last `placeFront(spot)` argument; the scene layer `.scene-front` draws placed front decorations and, in placement mode, 44 px spot buttons. `GardenViewDeps` gained `setSpots` and `focusPage`; `GardenView` gained `pickFront`. New canvas `deco` (24 × 32) in `art/sprite-tool.toml`; the 16 × 16 `lantern_hanamaru` sprite was replaced by `deco_lantern_hanamaru`. `saveVersion` stays 5.

Step 20: `notes` may also carry `backPayIds` (the grants back pay queued for Mugi's letter; optional, still v5). `isBehind` treats a stored tool or decoration this tab lacks as behind, which assumes the inventory only ever grows: steps 22 and 23 must revisit that rule if a tool can be consumed or an item given away.

Step 23b (save v6): `saveVersion = 6`. Progress v6 = v5 plus `inventory.toys: Partial<Record<ToyId, number>>`, `memories: Memory[]` (oldest first, only ever grows) and `grabSeed` (uint32, the per-save pick seed). `upgradeToV6(p: ProgressV5, seed)` adds empty toys and memories and keeps every v5 field; `readSave` migrates v1–v5 through it with `seed = seedFrom(raw)` (FNV-1a of the stored text, so two tabs reading the same save agree), and `newProgress(day, seed = seedFrom("new:" + day))` takes a seed (`main.ts` passes `randomSeed()` for a new player and a restart). Why the bump: a v5 build's `sanitize` rebuilds `inventory` without `toys` and drops `grab:` grant IDs, so it would silently delete toys and reopen the day's pick; at v6 it refuses the save (`refuseNewerSave`) instead. `validV6` requires the three fields (bad shapes reject, then the unreadable backup path); `sanitize` drops unknown toys and memories of unknown toys. **Rule 5a covers tools and decorations only.** Toys leave the inventory, so no toy count is progress; a toy arrives only through a `grab:` grant (the grant rule) and leaves only through `useToy`, so `isBehind` gained one rule: `stored.memories.length > next.memories.length`. Two tabs that each played a different toy have equal counts, which `isBehind` cannot order: the あそぶ flow calls `storedAhead` before `useToy`, as the shop does before `buy` (toys.test.ts pins both the gap and the fix). The rule never adopts a save with fewer memories, so it cannot drop a tab's own play (the step 20 B1 class). Two tabs that play within milliseconds of each other (both past `storedAhead`, before either write lands) are not safe: the later write wins and the other play is undone (its toy returns, its memory is not kept), though that tab showed the scene. Nothing is lost for good and no toy is created, so this is accepted, as for the shop (step 21 N1). **Adding a toy ID needs a `saveVersion` bump:** an older v6 tab's `sanitize` drops the counts and the memories of a toy it does not know and would then write the shorter list, and memories are the record that must only grow.

### C15. Copy added by this plan (provisional)

- なぞり cap hint (02, 05): 「B からは、なぞらずに 書(か)いてみよう。」
- Rank clear toast before slice 4 (05): 「{字} {R} クリア！」 (slice 4 appends 「 +{n}」 per §A.4).
- Credits panel close button (12): 「閉(と)じる」.
- Trowel move mode, empty cell accessible-name suffix (22): 「、ここに 移せる」 (an `aria-label`, so bare kanji).
- Clear celebration (07b): 「よく 書(か)けたね！」 and 「もう 少(すこ)し 練習(れんしゅう)」.
- Progress feedback (07b): 「ベスト {n} / {goal}」, 「最高(さいこう)ランク」, 「なぞらずに 書(か)くと 進(すす)むよ」, and the rotating personal-best lines 「はじめの 一枚(いちまい)、がんばったね！」 (first check on a kanji), 「いいぞ！」, 「その 調子(ちょうし)！」, 「前(まえ)より 上手(じょうず)に なったね！」, 「{R} に 近(ちか)づいたよ！」.

### C16. Per-minigame daily counts (step 05 fix round, coordinator decision B) — `src/progress.ts`, `src/play.ts`

```ts
// src/progress.ts — Progress v4 gains one optional field (no version bump)
export interface DailyCount { day: number; graded: number }       // visits graded by one minigame on `day`
daily?: Partial<Record<MinigameId, DailyCount>>;                   // absent = no counts yet
// src/play.ts
export function gradedToday(p: Progress, game: MinigameId, day: number): number;   // p.daily?.[game]?.day === day ? graded : 0
export function noteGraded(p: Progress, game: MinigameId, day: number): void;      // { day, graded: 1 } when absent or another day; else graded + 1
// Session.commit() (C5) calls noteGraded(p, deps.game, day) after every non-null commit; a skip (null) changes nothing.
```

Only `Session.commit()` writes `daily`; trial and errand grading (`recordAnswer`, C4) never does. The 習字 empty state shows `gradedToday(p, "shuji", day)` and drops the count sentence when it is 0. Validation keeps entries keyed by a known `MinigameId` with safe-integer `day` and `graded ≥ 0` and drops the rest without making the save unreadable; v1–v3 upgrades leave it absent; `upgradeToV5` keeps it. No `isBehind` rule: every graded commit also raises `srs.done`.

## Requirement mapping

| Req / AC | Steps |
| --- | --- |
| R1 shared cards, two 習字 tasks | 01, 02, 04, 05, 06 |
| R2 queue, 5 new/day, first card 雨 | 01, 04, 05 |
| R3 つぎへ, one grade, skip | 04, 05 |
| R4 resume visit and draft | 02 (`brush.study`), 05 |
| R5 wall states | 07 (11 unlocks the served kanji; the rest stay じゅんびちゅう until `servedKanji` widens) |
| R6 えらんだ 字 | 04 (`focus`), 07 |
| R7 per-minigame ranks, ladder, carry-over; **Q1 なぞり cap** | 02, 05, 07, 09 |
| R8 evidence, trial isolation | 03, 04, 06 |
| R9 daily brush quest | 08 |
| Decision A: served kanji (C9 `servedKanji`) | 10, 11, 13, 06, 07, 08, 09, 24 |
| Decision B: per-minigame daily count (C16) | 05 (fix round), 09, 16 |
| Decision C: natural kanji with furigana (design §A, PD26); target masking in `write` cards | 05 (fix round), 06 (`maskTarget`), 13 (exam-format exception), 07–24 (copy) |
| R10 80 guides from pinned KanjiVG (12 served, decision A) | 10, 11 |
| R11 licence, credits, README, assets | 11, 12 |
| R12 guide content checks, release check | 10, 11 |
| R13 write prompts | 13 (06 builds the card) |
| R14 grid, first packet, pocket | 15, 16, 17 |
| R15 dig/sow/cover/water, float | 16, 17 |
| R16 opening story preserved | 14, 16, 17 |
| R17 growth, harvest | 16, 18 |
| R18 もちもの | 15, 18 |
| R19 どんぐり | 19 |
| R20 shop | 21 |
| R21 direct grants, back pay | 15, 19, 20 |
| R22 sprinkler, trowel, decorations | 22, 23 |
| AC1 | 01, 04, 05, 09 (5-a-day now browser-checked with 12 served kanji) · AC2 04, 05, 09 · AC3 07, 09 · AC4 02, 03, 04, 06, 09 · AC5 08 · AC6 10–13, 09, 24 · AC7 16, 17, 24 · AC8 16, 18 · AC9 19, 20, 21, 24 · AC10 22, 23, 24 · AC11 16, 24 |

## Completion criteria (whole plan)

- `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` and `node scripts/kanjivg-import.mjs --check` pass; `npm run content:release-check` exits 1 listing the provisional items, prompts and guides (expected until review).
- Steps 09 and 24 browser QA pass on mobile Chromium and WebKit at 390 × 844 and 320 × 568, reduced motion on and off, furigana on and off.
- Every step row is `done` with its commit hash; the planner defaults below are accepted or overridden.
- Outside this plan and owned by the user: the phone playtest (design §7), handwriting calibration of the 77 derived guides (3 writers × 10 kanji), and stroke-order review of the derived guides and copy review before wider release.

## Planner defaults and open questions

None blocks. Each step proceeds on the stated default unless the coordinator decides otherwise.

| PD | Issue (design ref) | Default used | Steps |
| --- | --- | --- | --- |
| PD1 | Branch: D8 says stack on `feature/kanken10-first-route`; the feature record leaves the branch open. | New branch `feature/minigame-progression` from the `feature/kanken10-first-route` tip. | all |
| PD2 | なぞり cap (Q1) for ranks already saved: rank records do not store the mode they were earned in. | Keep saved ranks as they are (B/A/S earned by tracing before the change stay); the cap applies to every attempt from step 02 on. Back pay (step 20) pays the saved tiers. | 02, 20 |
| PD3 | What counts as "without tracing" for B/A/S. | おてほん mode and `write` cards (and the legacy じぶんで mode until step 05 removes it). An attempt counts as traced when any stroke on the sheet being checked was drawn while the なぞり guide was showing, whatever the mode is at check time: switching to おてほん after drawing does not lift the cap. Only a sheet written entirely without the guide (for example after あたらしい かみ) can clear B and above (coordinator decision after the step 02 review, note 1). Step 02's old desk reads `brush.mode` at check time and is not changed; step 05 replaces it. | 02, 04, 05 |
| PD4 | How trial and errand items grade cards without `trial.ts` importing the scheduler (§5.2 vs §6). | `recordAnswer` takes `srs: SrsState | null` (C4); `trial.ts` passes `p.srs`; `play.ts` passes `null` and grades the card itself. | 03 |
| PD5 | `write` eligibility: AC1 says "after `order` graded good or easy"; §5.2 says `reps ≥ 1` (a `hard` also sets reps). | §5.2 rule (`order` card `reps ≥ 1` and `lastDay < day`). AC1's test uses a good grade, so both hold. | 01 |
| PD6 | `notes.backPay` (§5.7) is in no save version in §5.11. | Add `notes: { backPay: number \| null }` with `placements` in v5, so slice 4 needs no v6. | 16, 20 |
| PD7 | v4 inventory seed IDs before the slice 3 catalog exists. | Step 02 defines all catalog IDs (C3); step 15 adds entries; `Seed` in `garden.ts` becomes `SeedId` in step 16. | 02, 15, 16 |
| PD8 | Before step 07, the trial errand's 「習字で なぞる」 needs a focused visit. | Step 05 routes it to `session.focus(k)` in なぞり with つぎへ; step 08 switches it to `{ brush: { focus, mode: "trace" } }` with the wall's return buttons. | 05, 08 |
| PD9 | 「きょう あがった ランク」 in the empty state has no saved source. | In-memory `Session.today()` for this page load. **Overridden in part by the coordinator (step 05 review, 2026-12-03):** 「{n}まい かいたね」 counts the save's 習字 cards graded today (`lastDay === day`), so it survives a reload; the rank line stays in memory and shows only when its list is not empty. | 04, 05 |
| PD10 | Chip for a `write` card's first appearance (it is not a new kanji, A1). | 「ふくしゅう」; 「あたらしい 字」 only for a `"new"` visit (a kanji with no card offered by the queue; it is introduced when graded). | 05, 06 |
| PD11 | 「{n}つ そだったよ！」 "on the first garden render of a day" has no saved flag. | In-memory per page load and day: shown on the first garden render after `growPlots` reports growth. | 18 |
| PD12 | When the collar lantern grant (`badge:collar-10`) fires, given `trial.ts` must not import rewards. | `backPay` runs on load, on day change and when leaving the trial view; a new pass is granted there and shown with the teacher's line on the next map or garden render. | 20 |
| PD13 | Step 02 (v4) to step 16 (v5): the old garden union lives in v4. | v4 keeps the v3 garden shape unchanged; only v5 maps it. | 02, 16 |
| PD14 | Who drafts the 77 kana prompts (§5.5 "designer or content author"). | The step 13 engineer drafts them under the stated rules with provenance `author "engineer-draft"`, `reviewStatus "provisional"`; copy review is the user's. | 13 |
| PD15 | Shop opening from the garden before slice 4 art exists. | Steps 21–23 add the sprites they need; any missing art uses a labelled placeholder sprite checked by `sprites:check`. | 21–23 |
| PD16 | Hand guides' `reviewStatus`. | `approved` (already reviewed in the first route); only derived guides start `provisional`. | 10, 11 |
| PD17 | Stroke-number positions for hand guides. | Computed from each stroke's start point (as today); KanjiVG guides use converted `StrokeNumbers`. | 10, 11 |
| PD18 | Main.ts split (architect). | 習字 orchestration leaves `main.ts` in step 05 (adapter); garden rendering in step 14 (pure move, no behaviour change) before the v5 rewrite. | 05, 14 |
| PD19 | Cell numbers in 「{n}ばん」 (design sketch shows 11ばん for a doorstep cell). | `n` = cell index + 1 (1–12). | 17–23 |
| PD20 | The full-board line 「あいている ところが ないよ。…」 refers to harvest and the trowel. | Shown from step 18 (harvest exists); step 22 needs no change. | 17, 18 |
| PD21 | Write-item IDs for kanji sharing a kana reading (日/火 ひ, 木/気 き). | Append the on-reading: `p10-write-hi-nichi-01`, `p10-write-hi-ka-01`; pattern `/^p10-write-[a-z]+(-[a-z]+)?-01$/`. | 13 |
| PD22 | A v3 save that already holds the collar badge gets `badge:collar-10` seeded at v4 (C3) but never received the lantern. | `backPay` adds the はなまるの ちょうちん once when the badge is held and it is not owned. | 20 |
| PD23 | Two tabs making different purchases of equal total cost leave equal `spent`, so `isBehind` does not catch it (C3). | Accepted limitation; step 21 tests and records the behaviour, no `isBehind` change. Same class of gap for two tabs committing different cards at equal `srs.done`. | 02, 21 |
| PD24 | How "served" is expressed (decision A). | A project-owned allow-list `servedKanji` in `src/strokes/served.ts`, read by `hasGuide`; not a field in the generated KanjiVG JSON (the importer's `--check` must stay byte-stable, and served is a product choice, not a property of the data). Approvals from the stroke-order review go in `approvedGuides` beside it; step 11's loader marks those guides `approved` over the JSON's `provisional`. The release check still lists every unapproved guide (design R12), served ones first. | 10, 11, 13 |
| PD25 | The `write` card's target must not appear anywhere on screen. Outside the desk, the shared toolbar shows 手帳 (手) and the document title is 漢字横丁 (字). | Not a problem for the 12 served kanji. Before 手 or 字 is served, the coordinator decides (recommendation: the desk asks `main.ts` to show the toolbar label in kana while a `write` answer is hidden, and the title stays, since it is not on the page). Step 06's leak test iterates over every served `write` card, so widening fails the test until this is handled. **Resolved (2026-12-03, coordinator):** 音 is served and the toolbar showed 「音 あり」, so step 06 masks the target in the masthead and toolbar (`src/chrome-mask.ts`, `MinigameDeps.maskChrome`); this also covers 手帳 for widening. The title stays. Review round 2: the mask also covers the 手帳 dialog (`#notebook`: the brush quest chips' text and `data-brush`, re-masked after it renders), and saved sheets of the target are not shown while its answer is hidden. Accepted: sections outside the desk that are hidden (`display: none`), such as `#move-in` (一級), the hidden trial view's last run and the playtest-only 80字 coverage map when closed, may still contain a target; they are neither visible nor exposed to assistive technology. | 06, widening |
| PD26 | How far to go with kanji and spacing (decision C). | 10級/9級 copy keeps 分かち書き spaces and simple words; kanji are used wherever adult writing would use them, each with ruby, even above the study 級. Rare or 熟字訓 words stay kana (list in the shared constraint). The `write` prompt keeps the exam format; the confirm dialog keeps kana. The user's copy review may move individual words either way; §A.5 is the checklist. | 05 (fix round), 06–24 |

## For implementers

Update your step's **Status** and commit hash in the table above (and nothing else here). Record evidence (runlog IDs), deviations and blockers in your task file's **Execution record**. Put anything that accumulates across steps in [log.md](log.md).
