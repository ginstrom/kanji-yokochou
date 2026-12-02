# Step 10: Trial screen (active run)

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) §4.1, §4.4, §5.6 · [Content appendix](../../designs/kanken10-first-route-content.md) (shared item rules, prompt lines, result copy)

## 1. Identity and objective

**Step 10 — `trial` place UI for an active town-trial run.** Build `src/trial-view.ts` and the `#trial-view` section so a player can start a run from the intro card, answer all 8 items one at a time (reading tiles, stroke-order numbers, stroke-count numbers, blank-paper writing), handle unreadable writing (retry, defer, give up), see the rest card after the 4th distinct item, leave at any time with「‹ 地図へ」, and resume exactly where they left off after a reload.

Out of scope here: the result screen, pass ceremony and errand practice mode (step 12), and the 手帳 entry that opens the trial (step 13). After the last item this step shows a **minimal placeholder** (see §4) that step 12 replaces.

## 2. Requirements and context

Requirements satisfied (fully or the UI half): **R6** (one item at a time, resume at the same item), **R7** (tiles, number buttons, ordered-ink writing without model), **R8** (uncertain card: retry ×2, defer ×1, `unclear`), **R14** (assessed term without ruby; writing target absent), **AC3** (UI half), **AC4** (UI half). Quality constraints from the index apply (Japanese, ruby, 44 px, 320 × 568, reduced motion, no correctness shown, no 不合格).

### Screen (design §4.1)

- New place `trial` rendered in `<section id="trial-view" aria-labelledby="trial-title" hidden>`. It shows the brush teacher sprite (`src/assets/sprites/brush_teacher.png`), progress pips (●●○○○○○○: filled = `answeredCount(run)`, total 8) and the shared place toolbar. The toolbar's「‹ 地図へ」 is the pause: the run is already saved, `showMap()` just returns to the map.
- **Intro card.** Teacher line「まちの おためしだよ。8もん あるけど、とちゅうで やめても だいじょうぶ。」 and one button「はじめる」, which calls `startRun(p, day)`, then `persist()` and renders the first item.
- **Prompt line** above each item (spoken by the teacher, verbatim from `trialPrompts[task]`):
  - read「―せんの かん字の よみかたを、もじを ならべて こたえてね。」
  - order「ふとい あかい せんは、なんばんめに かくかな？」
  - count「この かん字は、ぜんぶで なんかくで かくかな？」
  - write「□に はいる かん字を、かみに かいてね。」
- **Reading item.** Sentence = `before` + `<span class="assessed">term</span>` (underlined) + `after`. `term` is inserted as plain text, never through `ruby()`, so no `<rt>` exists inside it regardless of the furigana toggle; `before`/`after` keep their ruby and obey the global setting (which this step never changes). Below: a row of answer cells that grows as tiles are tapped (no fixed box count — that would reveal the length), the kana tiles in `tileLayout(item)` order (deterministic, seeded by item ID, so reload shows the same layout), 「けす」 (removes the last tile), and「これで こたえる」 (disabled while no tile is chosen). Tapped tiles are stored in `pending.tiles` (the chosen sequence, persisted on every tap); a tile already used is shown disabled. Submit answer = `pending.tiles.join("")`.
- **Stroke-order item.** A 200 px (CSS) canvas draws every guide stroke of `brushLessons[item.kanji].guide` in grey and stroke `item.stroke` (1-based) thick and red. Number buttons 1…N (N = guide length) in a grid. Tapping a number sets `pending.choice` (persisted, shown pressed via `aria-pressed`); a「これで こたえる」 button submits it. (Single-tap submit is acceptable instead if the coordinator prefers; record the choice.)
- **Stroke-count item.** The character at about 120 px in a font stack that prefers 教科書体 (e.g. `"UD Digi Kyokasho N-R", "YuKyokasho", "Klee", serif` then system fonts), with no ruby; four number buttons from `item.choices`. Same `pending.choice` + submit pattern as order.
- **Writing item.** Sentence = `before` + `□` + small `kana` beside it + `after`. Below: an 800 × 800 canvas on the same 400-unit plane (so `brushScore` works unchanged), drawing only a faint centre cross — no guide, no stroke numbers, no coaching box, no red mark, no model. Buttons「ひとつ もどす」「かきなおす」「これで こたえる」. Input uses `attachInkInput` from `src/ink-pad.ts` (C10); each finished stroke is appended to `pending.draft` and persisted. The view never calls `recordBrushAttempt` and never touches `brush.draft`/`brush.drafts`. The recall-mode desk chrome (lesson tabs, ladder, model) is not shown.
- **Submitting** plays a soft stamp sound ("ぽん") only when `soundOn()` is true, then advances. Nothing indicates correct/incorrect.
- **Writing the scorer cannot read** (`answerItem` returns `"uncertain"`, `pending.uncertain === true`): teacher says「うーん、よく 見えなかったよ。」 with
  - 「もういちど かく」 → `retryWriting(p)` (fresh paper); offered while `pending.tries < maxWritingRetries` (2).
  - 「あとで かく」 → `deferItem(p)`; offered while `!isDeferred(run, id)`.
  - When neither remains, only「つぎへ」 → `giveUpUnclear(p, day)` (recorded `unclear`).
  The uncertain card is restored after reload because `pending.uncertain` is saved. No model is ever shown.
- **Rest card.** When `restDue(p)` (trial kind, `!restSeen`, `answeredCount === 4`):「ここで ひとやすみ できるよ。」 with「つづける」 (set `restSeen = true`, persist, render next item) and「地図へ もどる」 (set `restSeen = true`, persist, `leave()`).

### Edge cases (design §4.4)

| Case | Behaviour |
| --- | --- |
| Reload mid-item | Resume at `order[current]` with saved `pending.tiles`, `pending.choice`, `pending.draft`, and the uncertain card if `pending.uncertain`. |
| Repeated tap / double submit | `answerItem` ignores a stale `itemId` or an item that already has a response; the view also disables submit while handling and re-renders from state. |
| Storage write fails | Play continues in memory; existing「きろく できなかったよ。」 status shows (from `persist()`). |
| Two tabs | Existing `storage` listener reloads progress and re-renders; the view must render purely from `current()`. |

**Note (step 06 review N3): stale second tab.** A stale tab that saves before it reloads could overwrite a badge earned in another tab (badge lost, ceremony replays). Step 10's reload-and-save order must guard against it: re-read storage before persisting, and never write a save with fewer badges or lower progress than storage already holds.

## 3. Dependencies and prerequisites

- **Step 06** (`src/trial.ts` rules) and its types from step 05. Contract C7, unchanged:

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

  `street.ts` `canVisit` has `case "trial": return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand)`. `answerItem` calls `finishRun` itself when the last trial item is answered (returns `"finished"`); the view must not call `finishRun`.

  From step 05 (C6): `TrialRun { kind; trial; run; order: ItemId[]; current; responses; pending: Pending; restSeen; startedOn }`, `Pending { tries; deferred; uncertain; draft: Ink; tiles: string[]; choice: number | null; hinted }`, `trialId = "trial-k10-town"`, `readSave` / `Progress` v3, `places` includes `"trial"`.

- **Step 03** item bank. Contract C4, unchanged:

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

  `before`/`after` are HTML built with `ruby()`; `term` and `kana` are plain text, never wrapped in ruby.

- **Step 09** ink input. Contract C10, unchanged:

```ts
export function drawInk(context: CanvasRenderingContext2D, ink: Ink, color: string, width: number): void;
export function attachInkInput(canvas: HTMLCanvasElement, options: {
  canDraw: () => boolean; onStroke: (stroke: Stroke) => void; onRedraw: (active: Stroke | null) => void; onBlocked?: () => void;
}): { cancel(): void };
```

- **Existing code** (inspected at `73e9f7e`): `src/main.ts` (`render()` view switching by `progress.place`, `goTo`, `showMap`, `persist`, `soundEnabled`, place toolbar `#place-toolbar` with `#back-to-map`), `src/brush.ts` (`brushLessons`, `plane = 400`, `Ink`, `Stroke`), `src/brush-desk.ts` (`mountBrush` style to imitate), `src/dialogue-sound.ts` (`makeDialogueSound`), `src/scenes.ts` (`ruby`), `src/style.css` (`.furigana-off rt { visibility: hidden; }`), `index.html`.
- No blockers. Open question Q6/Q9 do not affect this step.

## 4. Scope and implementation guidance

**Proposed files**

- `src/trial-view.ts` (new). Contract C11, unchanged:

```ts
export type TrialScreen = "auto" | "intro";
export function mountTrial(section: HTMLElement, deps: {
  current: () => Progress; persist: () => void; leave: () => void; day: () => number;
  soundOn: () => boolean; brush: (character: BrushCharacter, mode: BrushMode) => void;
}): { render(screen?: TrialScreen): void };
```

  `"auto"`: active run → its current item (or the rest card when `restDue`); `p.trial === null` and `trials[trialId].lastRun` present → result screen; else intro. `"intro"` forces the intro card. In this step the "result screen" branch is the **placeholder**: a card with the teacher and「おつかれさま！」 plus a「地図へ」 button calling `leave()`, marked in code with a `// step 12 replaces this` comment. `deps.brush` is accepted but unused until step 12.
  - Render purely from `current()` on every call; keep only transient UI state (active pointer stroke, a "submitting" guard) in the closure.
  - Every mutation: call the `trial.ts` function, then `persist()`, then re-render and move focus to the item heading (`#trial-title`, `tabindex="-1"`) with `preventScroll`.
  - Use `drawInk` for the order canvas (grey guide width ~10, asked stroke red `#b53c31` width ~18) and for the writing sheet.
  - The stamp sound: a short soft synthesized tone (Web Audio, like `dialogue-sound.ts`) or a reuse of that module; skip entirely when `soundOn()` is false or audio is unavailable.
- `index.html`: add `<section id="trial-view" aria-labelledby="trial-title" hidden></section>` beside `#brush-desk`.
- `src/main.ts`: mount `mountTrial(...)`; in `render()` add a `trialing` branch (like `brushing`) that hides lane/desk, shows the toolbar and calls `trialView.render()`; handle `"trial"` in `activeScene()` (returns `null`) and the place switch; `goTo("trial")` focuses `#trial-title`. Provide a temporary internal `openTrial()` used only by code paths that step 13 will call (no new visible entry point in this step).
- `src/style.css` (or a new `src/trial.css` imported by `trial-view.ts`): pips, prompt bubble, underlined `.assessed`, answer cells, tile grid, number grid, count glyph, writing sheet (square, `touch-action: none`, max width fits 320 px), uncertain/rest cards. All buttons ≥ 44 px. Stamp/pip animations only under `prefers-reduced-motion: no-preference`.

**Invariants**

- R14: with furigana on, `.assessed` contains no `<rt>`; on a writing item, the target character (`item.answer`) appears nowhere in `#trial-view` — not in text, `aria-label`, `title`, `alt` or data attributes (the canvas `aria-label` is generic, e.g.「こたえを かく かみ」). Count items show the character but never its ruby.
- Never reveal correctness during a run; never show 不合格.
- Never call `recordBrushAttempt`, never modify `progress.brush`, never change the furigana setting.
- The view never calls `finishRun`/`grantCollar` directly.

**Exclusions.** Result rows, pass ceremony, suggestion card, practice/errand mode and hints (step 12); 手帳 entry and `follow()` (step 13); collar art and studio ribbon (step 11).

## 5. Verification

**Unit tests (Vitest, test-first where logic is added).** Any pure helper added in this step (for example a function returning which uncertain-card buttons are available from `Pending` and the run, or pip state from a run) gets tests in `src/trial-view.test.ts` or alongside the helper. DOM rendering is checked in the browser below.

**Commands** (through runlog):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "10 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "10 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "10 engineer" -- npm run build
```

**Seeded save fixture.** There is no 手帳 entry yet, so seed an active run. Write this JSON to `localStorage["kanji-no-sanpo:save"]` (normal play, no `?playtest`, no `?rank`) and reload. Adjust only if step 05/06 landed a field the validator requires (record any change):

```json
{
  "version": 3,
  "garden": { "stage": "delivered", "seed": "flower" },
  "place": "trial", "mapOpen": false, "introSeen": true, "chapter": 10,
  "attempts": {}, "evidence": {}, "reviews": {},
  "raincoat": { "earned": false, "wearing": false },
  "paint": { "door": null, "flower": null, "count": null },
  "reviewPaint": { "door": null, "flower": null, "count": null },
  "mailbox": { "body": "white", "flower": null },
  "homeDoor": null, "painterPreview": false, "activeReview": null, "lastReviewDay": null,
  "brush": { "mode": "model", "character": "雨", "draft": [], "checked": false, "passedRank": null,
    "practice": {}, "drafts": {}, "sheets": [], "hanging": null },
  "street": { "metMugi": true, "greetingLine": null, "discoveries": [] },
  "studyGrade": 10,
  "learning": { "skills": {}, "items": {} },
  "trial": {
    "kind": "trial", "trial": "trial-k10-town", "run": 1,
    "order": ["t10-read-ame-01", "t10-read-do-01", "t10-read-aka-01", "t10-order-ame-01",
      "t10-write-ame-01", "t10-count-hana-01", "t10-write-tsuchi-02", "t10-order-tsuchi-01"],
    "current": 0, "responses": {},
    "pending": { "tries": 0, "deferred": false, "uncertain": false, "draft": [], "tiles": [], "choice": null, "hinted": false },
    "restSeen": false, "startedOn": 0
  },
  "trials": {}, "badges": {}, "errand": null
}
```

A second fixture with `"trial": null` and `"place": "trial"` must show the intro card, and「はじめる」 must create the same run-1 order (variants a).

**Browser checks** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, mobile Chromium `Pixel 7` and WebKit `iPhone 13`, viewport 320 × 568, against `npm run preview` after `npm run build`; script and screenshots under `$(git rev-parse --git-common-dir)/orchestrator/`):

1. Complete a run of 8 items (draw guide-like ink for writing items from `brushLessons` scaled to the canvas), with no correctness shown on any item; the placeholder appears at the end and the save has `trial: null` and `trials["trial-k10-town"].runs === 1`.
2. Reload on item 3 (after tapping one tile): same item, same tile order, the chosen tile still in the answer cell.
3. Reload mid-writing after 2 strokes: the same 2 strokes are drawn.
4. Wrong stroke-count ink on a writing item → uncertain card with「もういちど かく」「あとで かく」; retry clears the paper; after reload the uncertain card is still showing.
5. Defer moves the item to the end exactly once (save `order` contains it twice; the card later offers no「あとで かく」); exhausting both shows only「つぎへ」, recorded `unclear`.
6. Rest card appears after the 4th distinct item;「地図へ もどる」 returns to the map and the run resumes at item 5 via the seeded place (or `openTrial()`).
7. Double-tapping「これで こたえる」 records one response.
8. R14: with furigana on, `#trial-view .assessed rt` count is 0 on reading items; on writing items `#trial-view` `outerHTML` does not contain the target kanji.
9. No horizontal scroll (`scrollWidth <= innerWidth`) on every item type; every button's bounding box ≥ 44 × 44.
10. Repeat 2, 3 and 9 at 390 × 844 in one engine as a smoke check.

## 6. Completion criteria

- [x] `src/trial-view.ts` matches C11 and renders intro, four item types, uncertain card, rest card, and the marked step-12 placeholder.
- [x] `#trial-view` section in `index.html`; `main.ts` routes `place === "trial"`; toolbar「‹ 地図へ」 pauses.
- [x] Browser checks 1–10 pass on mobile Chromium and WebKit; screenshots saved; runlog IDs recorded.
- [x] `npm test`, `npm run check`, `npm run build` pass (runlog IDs).
- [x] No change to `progress.brush` or the furigana key during a run; `recordBrushAttempt` is not called from the trial.
- [x] Index row 10 set to `done` with the commit hash; commit `Step 10: Trial screen`.

## 7. Execution record

Engineer (opus), 2026-12-02. Housekeeping commit 75ad768 (step 09 log line, brush-desk indentation).

**Built.** `src/trial-view.ts` (C11 unchanged, plus pure helpers `trialScreenFor`, `uncertainChoices`, `pipStates`, `usedTiles`), `src/trial.css`, `#trial-view` in `index.html`, `main.ts` routing (`trialing` branch, `goTo("trial")` focuses `#trial-title`, internal `openTrial()` for step 13, restart hidden on the trial). Step-12 placeholder marked `// step 12 replaces this`. `deps.brush` is wired in main (select character + mode, open 習字) but not called yet.

**Stale-tab guard (step 06 review N3).** `progress.ts` gains `isBehind(next, stored)` (stored holds a badge `next` lacks, a lower chapter number, more finished trial runs, or more answered items in the same active run) and `saveUnlessBehind(storage, key, progress, day)`, which re-reads storage before writing and returns the stored save instead of writing when this tab is behind. `main.ts` `persist()` uses it and adopts the stored save (same path as the `storage` listener, via a new `adopt()`); the restart button forces the write. No new copy is shown when a save is adopted.

**Tests (test-first).** Guard: red runlog #144 (`isBehind is not a function`), green #145. View helpers: red #146 (stubs threw), green #148 (one test fixed in #147: the first writing item comes after the rest card). Double-tap ink defect: QA assertion red with the fix removed, green #155.

**Verification.** `npm test` #159 (266 passed), `npm run check` #160, `npm run build` #161, all exit 0. Browser QA `.git/orchestrator/step10-qa.mjs` against `npm run preview`: runlog #155, all pass in Chromium (Pixel 7) and WebKit (iPhone 13): checks 1–9 at 320×568, check 10 at 390×844 in both engines (also uncertain and rest cards), reduced motion on/off (pip stamp animates only under no-preference), furigana on/off (`.assessed` has no `rt`; surrounding 日 keeps ruby), intro fixture → はじめる gives the run-1 order, 「‹ 地図へ」 pauses, `progress.brush` and the furigana key unchanged, and a two-page stale-tab check (page B blocks storage events, page A writes a badge, B's tile tap adopts the stored save and the badge survives). Screenshots: `.git/orchestrator/reports/step10/`. Preview server stopped.

**Decisions and deviations.**
- Number items use choose + 「これで こたえる」 (not single-tap submit).
- Focus: card changes (submit, rest, retry, defer, つぎへ, はじめる) focus `#trial-title`; edits inside an item (tile, けす, number, もどす, かきなおす) put focus back on the same control (or submit) so keyboard users are not thrown to the heading on every tap.
- After a card change, taps and new strokes are ignored for 400 ms. Without this, the second tap of a double tap on「これで こたえる」 could hit「あとで かく」 or ink a dot on the next writing sheet (the second case was seen in QA and fixed).
- 「かきなおす」 clears the trial draft without a confirm dialog (one character; the desk's confirm stays).
- Heading copy「まちの おためし（10級）」 from the appendix quest title; pips have the label「8もんの うち Nもん おわったよ」; the empty answer row says「まだ えらんで いないよ」; order canvas label「ふとい あかい せんが ある かん字の え」. These are not in the appendix; the reviewer may want them checked as provisional copy.
- The count glyph font stack lives in CSS (no kanji font names in the markup).

**For later steps.** Step 12 replaces the `result` card in `render()` and can use `trialScreenFor`. Step 13 calls `openTrial()` or `trialView.render("intro")`. A practice-kind run already renders through the same item views (no hints yet).

**Review round 1** (report `.git/orchestrator/reports/10-reviewer-1.md`): 1 blocking, 3 non-blocking.
- B1, fixed. When finished-run counts are equal, a stale tab with no run (or a different run) overwrote a trial run in progress in storage. `isBehind` now treats a stored trial-kind run as ahead unless this tab is in that same run. Unit tests red at #166 and green at #168. The old "different runs" test used an unreachable state (stored run 1 still active with `runs` 1) and now uses the reachable one (stored `runs` 0). The new two-page QA case (B on the intro card, A saves 3 answers, B taps「‹ 地図へ」, then「はじめる」) failed without the fix and passes with it.
- N2, fixed. `transition()` skips the re-render and heading focus when an adopted save leaves the trial place. The QA asserts that the hidden heading never has focus. That check can't tell the fix from the old code, because focusing an element inside a hidden section does nothing either way.
- N1, deferred. Added as a to-do in `12-result-and-homework.md` §6: practice runs are not guarded yet.
- N3, no change. The orchestrator decided to keep adoption silent.
- Verification: `npm test` #171 (all pass), `npm run check` #172, `npm run build` #173, browser QA #174 (12 lines, all pass in Chromium and WebKit). Preview server stopped.
