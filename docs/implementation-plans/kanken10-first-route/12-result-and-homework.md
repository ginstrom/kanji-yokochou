# Step 12: Result screen, pass ceremony and しゅくだい practice

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) (§4.1, §4.3, §5.5) · [Content appendix](../../designs/kanken10-first-route-content.md) (suggestion and result copy, practice bank)

## 1. Identity and objective

**Step 12.** Finish the trial screen's end-of-run experience and its practice mode:

- The result screen with four task rows, item reveal and the suggestion card.
- The pass ceremony (collar, 花丸 line,「くびわを つける」 → map at 9級).
- The not-passed path (encouraging line, errand button).
- Errand (しゅくだい) practice on the same `trial` screen, with hints, gentle retries and answer reveal.

This replaces the end-of-run placeholder that step 10 left in `src/trial-view.ts`.

## 2. Requirements and context

Requirements covered: **R9** (per-task result), **R10** (suggestion leading to a playable errand), **R11** (single grant, UI side), **R12** (collar shown on pass), and the UI parts of **AC5** and **AC6**.

### Result screen (design §4.1)

The teacher sprite shows a 花丸 (`stamp_hanamaru.png`) on a pass, or an encouraging line otherwise. Four rows follow, in this order. Each row shows a stamp:

| Row label | Task | Stamp |
| --- | --- | --- |
| よみ | `read` | ◎ all correct · ○ some correct · △ none correct |
| かく | `write` | Same stamps. An `unclear` item counts as △ for that item and adds the note「見えなかった」 to the row. |
| かきじゅん | `order` | Same stamps |
| かくすう | `count` | Same stamps |

- Stamps come from `trials[trialId].last` (`Record<Task, TaskTally>`). They use `correct === total` → ◎, `correct > 0` → ○, and `correct === 0` → △. Show the「見えなかった」 note when `unclear > 0`.
- **Tapping a row reveals that task's items**, taken from `trials[trialId].lastRun`. Each item shows its sentence or character and the correct answer. Here the assessed kanji may carry ruby, because it is no longer being assessed. Make each row a disclosure button (`aria-expanded`) at least 44 px tall.
- **Writing rows draw the player's own ink** (`response.ink`) on a small canvas beside the model, which is the `brushLessons[answer].guide` drawn with `drawInk` from `src/ink-pad.ts`. This is a small reward and a learning moment.
- **The suggestion card sits below the rows.** It shows `errand.line` (the `{字}` placeholder is already filled with ruby by `errandLine`) and the errand button. The button reads「しゅくだいを する」 after a run that did not pass, and「やってみる」 after a pass. Hide the card when `p.errand` is `null`, which happens on a pass with every answer correct. The errand button starts the errand with `startErrand(p, day)` and then `persist()`.
- Correctness appears for the first time here. Never use the word 不合格.

### Pass

- The collar appears with the 2-frame glint animation from `collar_10.png`. Under `prefers-reduced-motion: reduce` it shows a static frame.
- The teacher says「はなまる！ 10級の しるしだよ。」(`resultLines.perfect`), or「ごうかく！ 10級の しるしだよ。{suggestion}」(`resultLines.passWithMisses`) when some items were missed.
- The button「くびわを つける」 calls `deps.leave()`. The map then reads 9級 (from `progress.chapter`), and the ペンキ工房 pin shows its ribbon, which step 11 provides.
- The grant itself already happened in `finishRun` (step 06). The UI never grants anything and never reads `previewRank`.

### Not passed

- The teacher says「あと すこし！ せんせいの しゅくだいを やってみてね。」(`resultLines.notPassed`).
- The suggestion card appears with「しゅくだいを する」.
- The trial stays locked until `retryUnlocked(p, day)` is true, which happens when the errand is done or on a later day. Leaving keeps all existing places as they are.

### Result and suggestion copy (appendix, provisional, verbatim)

| Situation | Line (brush teacher) |
| --- | --- |
| Writing missed or unclear; reading of the same kanji correct in this run or unaided before | 「{字}は 読めたね。こんどは 書いてみよう。」 |
| Writing missed or unclear, otherwise | 「{字}を 書く れんしゅうを しようね。」 |
| Reading missed | 「{字}の よみかた、もういちど たしかめよう。」 |
| Stroke order missed | 「{字}の かきじゅんを、なぞって おぼえよう。」 |
| Stroke count missed | 「{字}は なんかくかな？ ゆびで かぞえてみよう。」 |
| Pass, all correct | 「はなまる！ 10級の しるしだよ。」 |
| Pass with misses | 「ごうかく！ 10級の しるしだよ。{suggestion}」 |
| Not passed | 「あと すこし！ せんせいの しゅくだいを やってみてね。」 |

In these lines, `{字}` is shown with ruby under the global setting. All of these strings already exist as `suggestionLines` and `resultLines` in `src/curriculum-items.ts` (step 03). Use those constants and do not retype the copy. Other kanji in the copy (読, 書, 級) also carry ruby.

### Errand play (design §4.3)

- **Errand play uses the same `trial` screen** with a「しゅくだい」 header. It runs on a `p.trial` of `kind: "practice"`. The progress pips count the errand's items, and there is no rest card.
- **Reading items** use the same tile UI as the trial. They add a「ヒント」 button on the assessed term, which reveals one correct tile (appends the next answer kana to `pending.tiles`) and calls `useHint(p)`. **Q9:** there are no word-gloss buttons on the surrounding words in this feature, because the items define no glosses.
- **Writing items** add「おてほんを ちらっと 見る」. It shows the model (`brushLessons[answer].guide`) for 1.5 s, then hides it again, and calls `useHint(p)`. While the model shows, the sheet keeps the player's ink.
- **Order and count items** use the same number buttons as the trial.
- **A wrong answer** returns `"missed-once"` from `answerItem`. The teacher shows「もういちど 見てみよう。」, and the player tries again with the input cleared (tiles cleared, choice cleared, or fresh paper).
  - **Q6:** in practice, writing that scores below `writeAcceptScore` or `null` counts as a miss. Practice never shows the trial's uncertain card.
- **A second wrong answer** returns `"advanced"`. Before moving on, the UI reveals the answer: the reading in kana, the correct number, or the model with the target character and its reading. Then the player taps「つぎへ」.
  - Detect this case as "previous result was `missed-once` and this one is `advanced` with outcome `incorrect`". Alternatively, read `responses[itemId].outcome === "incorrect"` after the call.
- **Order errands** (`errand.brushLink === true`) show a「習字で なぞる」 link. It calls `deps.brush(errand.kanji, "trace")`, which opens the 習字 desk on that character in trace mode. That character always has a brush lesson when `brushLink` is true.
- **Finishing the errand.** When `answerItem` returns `"finished"`, the errand is done (`errand.done = true`, `p.trial = null`). Show a short closing card,「しゅくだい できた」, with a button back to the map (`deps.leave()`). Starting a new trial run is not offered here. It happens from 手帳 (step 13).
- **Practice items never stamp.** They never show a result stamp and never appear in the trial result history. Only `trials[trialId].lastRun` feeds the result screen, and practice never writes to it.
- **Pending input persists** on every change (tiles, choice, draft, hinted), so a reload during an errand resumes the same item with the same input.

### Shared constraints (from the index)

- All copy and `aria-label`s are in Japanese, and kanji carry ruby, except that a reading item's assessed term during practice has no ruby (R14 holds in practice too).
- Tap targets are at least 44 px. The screen fits 320 × 568 with no horizontal scroll. The result rows and the reveal scroll vertically.
- Animation runs only under `prefers-reduced-motion: no-preference`.
- No 不合格, and no harsh failure.
- Pure logic stays in `trial.ts`. The view only calls the C7/C8 functions and `persist()`.
- Tests use Vitest with `memoryStorage()` and explicit day numbers.
- Run verbose commands through runlog.

## 3. Dependencies and prerequisites

These steps must be done first:

- **03:** `suggestionLines`, `resultLines`, `items`, `itemById`, `tileLayout`.
- **06:** trial rules and `finishRun`/`grantCollar`.
- **07:** `suggest`, `errandLine`, `startErrand`, `useHint`, and practice `answerItem`.
- **10:** `mountTrial`, the item renderers, and the placeholder this step replaces.
- **11:** sprites `collar_10.png` and `stamp_hanamaru.png`, and `collarStamp()`.

Contracts consumed, copied from the index unchanged:

**C7** (`src/trial.ts`):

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

`street.ts` `canVisit` gains `case "trial": return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand)`.

**C8** (`src/trial.ts`):

```ts
export function suggest(p: Progress, run: Pick<TrialRun, "order" | "responses">, passed: boolean, day: number): Errand | null;
export function errandLine(errand: Pick<Errand, "kanji" | "task">, readingKnown: boolean): string;   // fills {字} with ruby
export function startErrand(p: Progress, day: number): boolean;   // errand open, not done, p.trial null → practice run, place "trial"
export function useHint(p: Progress): void;                        // sets pending.hinted
```

Practice `answerItem`:

- A wrong answer on the first try returns `"missed-once"` and sets `pending.tries = 1`. Writing below `writeAcceptScore` or `null` also counts as wrong (Q6).
- A second wrong answer records `incorrect` and returns `"advanced"`. The UI reveals the answer.
- Answering the last practice item sets `errand.done = true` and `p.trial = null`, and returns `"finished"`.

**C11** (`src/trial-view.ts`):

```ts
export type TrialScreen = "auto" | "intro";
export function mountTrial(section: HTMLElement, deps: {
  current: () => Progress; persist: () => void; leave: () => void; day: () => number;
  soundOn: () => boolean; brush: (character: BrushCharacter, mode: BrushMode) => void;
}): { render(screen?: TrialScreen): void };
```

- `index.html` gains `<section id="trial-view" aria-labelledby="trial-title" hidden>`, and `main.ts` routes `place === "trial"` to it.
- `"auto"` picks the screen:
  - an active run shows its current item, or the rest card;
  - `p.trial === null` with `trials[trialId].lastRun` present shows the result screen;
  - otherwise it shows the intro.
- `"intro"` forces the intro card. `follow({ trial: "run" })` uses it when no run is active.
- The intro's「はじめる」 calls `startRun`.

**C12:**

- Sprites `art/collar_10.sprite.toml` (2 frames) and `art/stamp_hanamaru.sprite.toml` export to `src/assets/sprites/collar_10.png` and `stamp_hanamaru.png`.
- The studio pin gets `data-new` while `badges["collar-10"] && homeDoor === null`. Painting the door clears the ribbon (Q2).
- `.scene-pup` gets class `has-collar` while the badge is held.
- `neighborhood.ts` exports `collarStamp(): string`, the HTML for the 手帳 rank block.

Relevant types (C6): `TrialRecord.last: Record<Task, TaskTally> | null` and `lastRun: Pick<TrialRun, "order" | "responses"> | null`. Also `Errand { kanji; task; items; line; createdOn; done; brushLink }` and `TrialResponse { outcome; answer; score; ink?; day }`.

**Deps wiring in `main.ts`:**

- If step 10 did not already wire `deps.brush`, implement it here: `chooseBrushCharacter(progress.brush, c)`, set `progress.brush.mode = mode`, then `goTo("brush")`.
- `deps.leave` must open the map (`showMap`), which then renders `progress.chapter`.

## 4. Scope and implementation guidance

**Files** (all exist after the earlier steps):

- `src/trial-view.ts`
- `src/style.css`, or a new `src/trial.css` imported by `trial-view.ts`
- `src/main.ts`, only for the `deps.brush` wiring if it is missing
- `src/trial-view.test.ts` or `src/trial.test.ts`, for pure helpers only

**Changes:**

1. **Pure helper.** Add `taskStamp(tally: TaskTally): "◎" | "○" | "△"` with no DOM. Put it in `src/trial.ts`, or export it from a small pure module that `trial-view.ts` imports. If you add it to `trial.ts`, it is a new export beyond C7/C8. Record it in the execution record. Write the test first.
2. **Result screen renderer.** Replace step 10's placeholder.
   - Build the row data from `trials[trialId].last` and `lastRun`.
   - Group items by `itemById(id).task`, take the response from `lastRun.responses`, and keep slot order. For a deferred item, use its single response.
   - Writing rows get small canvases: player ink in dark ink, and the model beside it.
3. **Pass/not-passed header.** Detect a pass with `passedOn` equal to the run's finish day and the badge present. Simpler: use `passes(last)`. Show the 花丸 stamp, the collar visual and the matching line.
   - For `passWithMisses`, `{suggestion}` is `p.errand?.line`. Show it once: either in the header line or on the card, not both. Prefer the header, with the card holding only the button.
4. **Errand button** calls `startErrand(current(), day())`, then `persist()` and `render("auto")`.
5. **Practice mode in the item renderers.**
   - Branch on `run.kind === "practice"` to show the header, add the hint buttons, and handle `"missed-once"` and the reveal-then-「つぎへ」 flow.
   - The reveal is transient view state. If the player reloads during a reveal, the item has already advanced, which is acceptable.
   - Show the「習字で なぞる」 link for order errands.
6. **Errand finish card.**
7. **Focus management.** Move focus to the result heading on arrival. A revealed row's content follows the button in DOM order.

**Invariants:**

- The view never calls `grantCollar` or `finishRun` directly, never mutates `badges` or `chapter`, and never reads `previewRank`.
- Practice responses never enter `trials[*].lastRun`.
- Repeated taps on the final answer are already ignored by `answerItem` (the `"ignored"` result). Disable the submit button after the first tap until the next render anyway.
- The 手帳 entry for the errand is step 13 and out of scope. So is the map ribbon, which is step 11.

**Out of scope:**

- quest log UI;
- any change to pass rules or `suggest`, beyond reporting a defect in the execution record;
- a retake after a pass (non-goal).

## 5. Verification

**Unit (Vitest, test-first):**

- `taskStamp`:
  - `{correct:3,total:3}` → ◎
  - `{correct:1,total:3}` → ○
  - `{correct:0,total:2,unclear:2}` → △
- If you extract a pure row-grouping helper, test that it orders items by slot and that a deferred item appears once.

**Browser (Playwright, mobile Chromium Pixel 7 and WebKit iPhone 13, at 320 × 568 and 390 × 844).**

Run against `npm run build && npm run preview` (port 4173). Seed saves by writing v3 JSON to `localStorage` before reload. Keep the script and screenshots under `$(git rev-parse --git-common-dir)/orchestrator/`.

- **AC5.**
  - Seed an active trial run at item 8 of 8 with 4 correct responses recorded. Alternatively, play the 8 items through the UI with 5 correct, ink taken from `brushLessons` guides, and wrong numbers or tiles elsewhere.
  - Check that the result shows four rows with the expected stamps and「あと すこし！ せんせいの しゅくだいを やってみてね。」, with no 不合格 anywhere.
  - Check that `save.errand.kanji` and `task` match the expected `suggest` target.
  - Check that the card shows「しゅくだいを する」.
  - Check that the trial stays locked: `retryUnlocked` is false, and the intro/start path is not offered.
  - Tap「しゅくだいを する」 and complete the errand, including one miss → 「もういちど 見てみよう。」 and a second miss → reveal. Then check that `save.errand.done === true` and the retry is unlocked.
  - Separately, with `?playtest`, check that「テスト：つぎの ひへ」 unlocks the retry without doing the errand.
- **Practice hints.**
  - On a reading practice item, check that「ヒント」 adds one tile and that `pending.hinted` is true after a reload.
  - On a writing item, check that「おてほんを ちらっと 見る」 shows the model, which disappears after about 1.5 s.
  - On an order errand, check that「習字で なぞる」 lands on the desk with that character in trace mode.
- **AC6** (normal play, no `?rank`, no `?playtest` unless a check needs the clock):
  - A passing run shows the 花丸 line, the collar and「くびわを つける」. The map then shows 9級, and the save has `badges["collar-10"]` and `chapter: 9`.
  - Double-tapping the final answer leaves exactly one badge and `runs === 1`.
  - Reloading on the result screen keeps one badge.
  - With two pages in the same context both on the last item, submitting in both leaves exactly one badge in the final save.
- **Layout.**
  - No horizontal scroll at 320 px with result rows expanded.
  - Tap targets are at least 44 px.
  - With reduced motion emulated, the collar is static.
  - With furigana off, the reveal and the lines still render.
- **Commands** (runlog, label `12 engineer`):
  - `runlog run --label "12 engineer" -- npm test`
  - `runlog run --label "12 engineer" -- npm run check`
  - `runlog run --label "12 engineer" -- npm run build`

  `runlog` is `/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.

## 6. Completion criteria

- [x] `taskStamp` (and any other pure helper) has passing Vitest tests.
- [x] Result screen: four rows, correct stamps, the「見えなかった」 note, tap-to-reveal with answers, and writing rows with the player's ink beside the model.
- [x] Pass ceremony and the not-passed line match the appendix copy. The errand button label depends on pass state.
- [x] Errand practice works: the header, both hints persisted, the miss → retry → reveal flow, the「習字で なぞる」 link, and finishing marks `errand.done`.
- [x] The AC5 and AC6 browser checks pass on Chromium and WebKit at both sizes, with screenshots saved under the git dir.
- [x] `npm test`, `npm run check` and `npm run build` pass, with runlog IDs recorded.
- [x] **To-do from step 10 review (N1): extend the stale-tab guard to practice runs.** `isBehind` in `src/progress.ts` covers only trial-kind runs. Finishing a practice run clears `p.trial` without counting it, so a stale tab can wipe an errand practice run and the learning records written during it. Extend `isBehind` for `kind: "practice"`, for example by comparing `errand.done` and the practice run's responses. Add a unit test and a two-page check.
- [x] One commit, `Step 12: Result screen, pass ceremony and homework practice`. The index row is updated to `done` with the hash.

## 7. Execution record

- **Housekeeping (commit 286b297).** Step 11's outcome line appended to `log.md`. Studio: `renderStudioDoor(color, intro = true)` in `src/paint.ts`; `main.ts` passes `intro = homeDoor !== null`, so the older「おうちの 戸を、すきな いろに ぬろう。」 line is hidden while the painter's invitation shows; the「ペンキやさん」 tag stays. Test `src/paint.test.ts` (red before the change, green after). Browser: 320 px studio screenshot shows the tag and the line with no orphan, no old intro (`reports/kanken10/12/*-320-reduce-studio.png`).
- **Stale-tab guard for practice runs (N1).** `isBehind` now falls through to `errandBehind(next, stored)` when the stored save has no trial-kind run (equal finished-run count). Same errand (`createdOn`, `kanji`, `task`): stage order unstarted (0) → practising (1 + answered) → done (∞); stored ahead ⇒ behind. Different/absent errand in this tab (only `startRun` drops an errand at an equal count): behind only when this tab lacks a `learning.items` record (day, outcome, hinted) that the stored errand's practice wrote. So a stale tab never wipes a practice run or its learning, and a tab that started the next run after its own practice keeps it. 7 new tests in `src/progress.test.ts` (4 red first for the expected reason).
- **Pure helpers (in `src/trial-view.ts`, C11 "local to the result screen"):** `taskStamp(tally)`, `resultRows(record)` (four rows in task order, items once each in slot order, deferred items once), `hintTiles(answer, chosen)` (correct prefix + next kana; null when complete). Tests in `src/trial-view.test.ts`, red first (not-a-function).
- **View.** Result screen replaces the step 10 placeholder: 花丸 stamp on the teacher on a pass, pup with collar + glint (`collar_10__glint.png`, animated only under `no-preference`), four disclosure rows (`aria-expanded`, ≥ 48 px) with ◎/○/△ and「見えなかった」, reveal with answers (assessed term with ruby), writing rows drawing the player's ink beside the model. Line: `perfect`, `passWithMisses` (suggestion in the line, card holds only「やってみる」) or `notPassed` (card shows the line and「しゅくだいを する」); a done errand shows「しゅくだい できた」 instead of the button. Practice: 「しゅくだい」 heading, pips per errand item, no rest card, no stamp sound, 「ヒント」 (reading), 「おてほんを ちらっと 見る」 (writing, 1.5 s model under the ink), 「習字で なぞる」 (order errands with `brushLink`), nudge「もういちど 見てみよう。」 (derived from `pending.tries`, survives reload), reveal card「こたえは これだよ。」+「つぎへ」 after the second miss, closing card「しゅくだい できた」 →「地図へ」. `deps.brush` was already wired in step 10.
- **Copy not in the appendix (assumptions):** row labels よみ/かく/かきじゅん/かくすう (design table), reveal line「こたえは これだよ。」, answer labels「こたえ：…」「Nかくめ」「Nかく」, captions「きみの じ」「おてほん」, stamp aria labels, collar aria「10級の くびわ」, and a「地図へ」 button on the not-passed result.
- **Behaviour note.** After a perfect pass (badge, no errand) `canVisit("trial")` is false, so a reload on the result screen lands on the map at 9級 (badge and `runs` unchanged). The ceremony is not shown again; `くびわを つける` leads to the same map.
- **Verification.** runlog #194/#195 (housekeeping test/check), #196 `npm test` 289 passed, #197 `npm run check` exit 0, #198 `npm run build` exit 0. Browser QA `.git/orchestrator/step12-qa.mjs` against `npm run preview`: 326 checks passed on Chromium (Pixel 7) and WebKit (iPhone 13) at 390×844 and 320×568 (pass ceremony also under reduced motion on and off): full UI run → 4 stamped rows, row reveal with ruby answers and ink beside model, AC5 not-passed line/card/locked retry, errand with hint (persisted over reload), miss → nudge → reveal → done, retry unlocked, writing peek ~1.5 s, order trace link, furigana off, AC6 perfect pass with double tap (1 badge, runs 1), reload, くびわを つける → 9級 + studio ribbon, pass-with-misses「やってみる」, playtest next-day, two pages (one badge; stale tab keeps practice run / finished errand + learning; this tab's newer practice saved over an older stored save), no horizontal scroll, buttons ≥ 44 px, no page errors. Screenshots in `.git/orchestrator/reports/kanken10/12/`.
- **Fixed during QA.** 「くびわを つける」 lost its green style to `.choices button` specificity; now `.choices .wear-collar`.
- **QA environment note.** In this Playwright build, WebKit (iPhone 13 emulation) delivers `page.mouse` events to `<html>` at far off-page coordinates, and `dblclick` is intercepted the same way. The script draws in WebKit by dispatching touch-type `PointerEvent`s on the sheet, and double-taps with `page.touchscreen`. The step 10 QA script (`step10-qa.mjs`) also fails at its first drawing assertion when run against a HEAD (pre-step-12) build, so this is environmental, not a step 12 regression (cause in that script not investigated); against this step it additionally fails at the placeholder copy「おつかれさま！」, which this step replaces (expected).
