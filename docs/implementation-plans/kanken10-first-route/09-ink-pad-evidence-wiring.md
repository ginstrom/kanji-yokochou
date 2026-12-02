# Step 09: Ink pad extraction and evidence wiring

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) (§5.1, §5.4, §5.6) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 09.** Move the brush desk's pointer-to-ink input and ink drawing into a reusable `src/ink-pad.ts` that the trial writing sheet (step 10) will share. Brush desk behaviour must not change. Also connect the existing play to the new learning evidence:

- a finished scene records reading exposures;
- a scored「せんせいに みせる」 records hinted stroke-order practice.

When this step is done, `brush-desk.ts` draws and takes input through `ink-pad.ts`, `mountBrush` reports scored attempts, and `progress.learning` gains exposure and brush evidence during normal play.

## 2. Requirements and context

- **R5.** Learning evidence is keyed by kanji and task. Exposure, hinted practice, unaided answers in a fresh context and misses are counted separately. Existing scene evidence, review dates and brush ranks are preserved.
- **R7, partly.** Writing items are answered on blank paper using the brush desk's ordered-ink input. This step provides that input. Step 10 uses it.
- **Design §5.6 (writing input reuse).** `ink-pad.ts` exports `attachInkInput` and `drawInk`, extracted verbatim from `brush-desk.ts`. That covers:
  - the pointer events `pointerdown`, `pointermove`, `pointerup`, `pointercancel` and `lostpointercapture`;
  - `setPointerCapture` on `pointerdown`;
  - the single active pointer, with other pointers ignored while a stroke is active;
  - primary button only (`event.button !== 0` is ignored);
  - the `addPoint` thinning from `brush.ts`;
  - the 2-unit move threshold (`Math.hypot(dx, dy) >= 2`);
  - mapping client coordinates to the 400-unit `plane`, clamped to 0..1 and rounded to integers;
  - `touch-action: none` on the sheet. Today this lives in CSS (`.brush-sheet` in `src/style.css`). Keep it there. Step 10 gives its own sheet the same rule.

  The trial never calls `recordBrushAttempt`, and desk drafts stay separate from `trial.pending.draft`. Neither changes in this step.
- **Design §5.4 rows wired here** (the rules themselves live in `learning.ts` from step 04):

  | Event | Effect | Review |
  | --- | --- | --- |
  | A scene finishes (`complete()`) | `exposures++` and `lastSeen` (and `firstSeen` if null) on `{k}:read` for each `k` in `sceneKanji[id]` | none |
  | Brush「せんせいに みせる」 with a non-null `brushScore` | `hinted++` on `{char}:order`, because the model is available on the desk | none |

  Old `reviews` and `evidence[sceneId]` are untouched. `finishScene` keeps doing exactly what it does today.
- **Step 02 behaviour that must survive.**
  - **S2.** When a touch arrives on a checked sheet, the status reads「かきつづける を おすと、また かけるよ。」. After extraction, this comes through the `onBlocked` option: the pad calls it when `pointerdown` is refused because `canDraw()` is false.
  - **S1.** In practice, a stroke-count mismatch shows「せんの かずが ちがうみたい。おてほんは {n}かくだよ。」 with the numbered overlay. It lives in `render()` and is not affected, but verify it still works.
- **Shared constraints** from the [index](index.md#shared-constraints-every-step) apply:
  - Japanese UI with ruby;
  - pure modules stay DOM-free;
  - tests use `memoryStorage()` and explicit days;
  - verbose commands go through runlog;
  - commit as `Step 09: Ink pad extraction and evidence wiring`.

## 3. Dependencies and prerequisites

- **Step 05 (save v3) must be done.** `Progress` is version 3 with `learning: LearningState`, which `newProgress()` and migrated saves populate. `brush.ts` exports `validInk`.
- **Step 04** produced `src/learning.ts` (contract C5, unchanged):

  ```ts
  export function recordExposure(learning: LearningState, skill: KanjiSkill, day: number): void;
  export function recordBrushScored(learning: LearningState, character: BrushCharacter): void;   // hinted++ on `${c}:order`, no review
  ```

- **Step 03** produced `src/curriculum.ts`, which provides `sceneKanji: Record<SceneId, Kanji10[]>` and the `KanjiSkill = \`${Kanji10}:${Task}\`` type.
- **Step 02** added the S1 message and the S2 blocked-touch status to `brush-desk.ts`.
- **Can run in parallel with steps 06–07.** Those touch only `trial.ts`, `street.ts` and tests. Do not edit those files here.

## 4. Scope and implementation guidance

**Contract C10 (copy unchanged from the index):**

```ts
// src/ink-pad.ts
export function drawInk(context: CanvasRenderingContext2D, ink: Ink, color: string, width: number): void;
export function attachInkInput(canvas: HTMLCanvasElement, options: {
  canDraw: () => boolean; onStroke: (stroke: Stroke) => void; onRedraw: (active: Stroke | null) => void; onBlocked?: () => void;
}): { cancel(): void };
```

`mountBrush(desk, current, persist, leave, onScored: (character: BrushCharacter) => void)`. `onScored` fires on「せんせいに みせる」 when `brushScore` is non-null. `main.ts` records `recordBrushScored` and, in `complete()`, `recordExposure(…, \`${k}:read\`, day)` for each `sceneKanji[id]`.

**Files.**

- **`src/ink-pad.ts` (new).** Move `drawInk` here unchanged from `src/brush-desk.ts`: round caps and joins, and a single-point stroke drawn as a filled dot.
  - Move the input logic here as `attachInkInput`: `point()`, `extendStroke()`, the four pointer listeners and `lostpointercapture`.
  - Behaviour:
    - `pointerdown` with an active stroke, or with a non-primary button, is ignored.
    - When `canDraw()` is false, the pad calls `onBlocked?.()` and returns.
    - Otherwise it starts the stroke, calls `setPointerCapture` and then `onRedraw(active)`.
    - `pointermove` extends the stroke with the ≥ 2-unit threshold via `addPoint`, then calls `onRedraw(active)`.
    - `pointerup` extends the stroke, clears the active stroke, then calls `onStroke(stroke)`. The caller does `appendStroke`, `persist` and `render`.
    - `pointercancel` and `lostpointercapture` drop the active stroke and call `onRedraw(null)`.
    - `cancel()` drops any active stroke without calling back. The desk uses it where it sets `active = undefined` today: undo-free paths such as save, clear, finish, character switch and `render()`.
  - Keep `paintInk(canvas, ink)` available. Either move it to `ink-pad.ts` and update `src/neighborhood.ts` (`import { paintInk } from "./brush-desk"`), or re-export it from `brush-desk.ts`. Either way, no module may import a stale path.
- **`src/brush-desk.ts`.**
  - Import `drawInk` and `attachInkInput` from `ink-pad.ts`. Delete the moved code.
  - `draw()` now takes the active stroke from the pad's `onRedraw` argument (or from a local variable the pad's callbacks update) and draws it as before.
  - Pass `canDraw: () => !current().checked` and `onBlocked` for the S2 status message.
  - Add the fifth parameter `onScored`. In the check handler, after `recordBrushAttempt`, call `onScored(brush.character)` only when the sheet has just become checked and `brushScore(brush.character, brush.draft) !== null`. Do not call it on「かきつづける」.
  - The rank ladder, meters, coaching, S1 message and gallery must not change.
- **`src/main.ts`.**
  - Pass `onScored` to `mountBrush`: `(c) => { recordBrushScored(progress.learning, c); persist(); }`. The check handler already persists; a single persist is fine if ordering allows.
  - In `complete(id, message)`, after `finishScene(progress, id, day)` and before `persist()`, add `for (const k of sceneKanji[id]) recordExposure(progress.learning, \`${k}:read\`, day)`. `complete()` also runs for review scenes (`reviewDry` and others), and they count too: every scene in `sceneKanji` is a scored scene.
- **Inspected, not changed:** `src/brush.ts` (`addPoint`, `appendStroke`, `plane`), `src/style.css` (`.brush-sheet { touch-action: none; }`) and `src/progress.ts` (`finishScene`).

**Invariants.**

- The pointer and ink logic moves verbatim; no thresholds change.
- `brush.draft`/`drafts`, `practice` ranks and `sheets` behave exactly as before.
- `finishScene`, `evidence` and `reviews` are byte-identical to the result before this step for the same actions.
- Learning updates touch only `progress.learning`.

**Exclusions.**

- No trial writing sheet: that is step 10.
- No practice-item or trial evidence: that is steps 06–07.
- No change to `learning.ts` rules.
- Do not touch `trial.ts`, `street.ts` or `quests.ts`.

## 5. Verification

**Tests first (Vitest).**

- **Unit tests are optional.** `ink-pad.ts` is DOM code and step 01's Vitest config uses the Node environment, so unit tests for it are not required. If you add a jsdom or happy-dom environment for one file, use a per-file `// @vitest-environment` comment and add the dev dependency. Do not change the global environment.
- **Wiring test.** Add `src/evidence-wiring.test.ts`, or extend `src/learning.test.ts`. It covers the composition main uses, through a small pure helper that `main.ts` calls, for example `recordSceneExposure(learning, id, day)` exported from `learning.ts` or `curriculum.ts`:
  - finishing `paint` on day 100 gives `白:read`, `赤:read`, `花:read` and `一:read` `exposures === 1`, `firstSeen === lastSeen === 100`;
  - `parkInside` touches only `雨:read` and `犬:read`;
  - no `:write`, `:order` or `:count` skill is created;
  - `recordBrushScored(learning, "水")` twice gives `水:order.hinted === 2` with `review === null`.

  If you add such a helper, export it from a pure module and keep C5 signatures unchanged.

**Commands (each through runlog).** `R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.

- `$R run --label "09 engineer" -- npm test`: all pass.
- `$R run --label "09 engineer" -- npm run check`: exit 0.
- `$R run --label "09 engineer" -- npm run build`: exit 0.
- `$R run --label "09 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"`: passes as before. It covers the pure brush and progress checks. If an assertion depends on save version 2, record it in the execution record rather than editing the script.

**Browser regression (mobile Chromium with touch, and WebKit).**

- Run `npm run build && npm run preview` (port 4173).
- Use a Playwright script under `$(git rev-parse --git-common-dir)/orchestrator/`, importing from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`. Use the Pixel 7 and iPhone 13 devices and the `?playtest` save. The touch-gesture helper pattern is in `mobile-browser-qa.mjs`.
- Seed or play to an open street, open 習字 and confirm:
  - drawing a stroke adds exactly one stroke to `brush.draft` in the saved JSON, with integer points inside 0..400;
  - a tiny jitter under 2 units adds no extra points;
  - the page does not scroll while drawing;
  - 「ひとつ もどす」 removes one stroke;
  - 「せんせいに みせる」 shows coaching. A touch on the checked sheet shows the S2 status and adds no stroke.
  - a wrong stroke count shows the S1 message with the numbered overlay;
  - 「かきつづける」 re-enables drawing;
  - switching 雨→土→雨 restores the 雨 draft;
  - reloading mid-draft restores it;
  - the D–S meters and ranks behave as before.
- **Evidence in the saved JSON.**
  - After a scored check, `learning.skills["雨:order"].hinted` has increased by 1.
  - A check whose `brushScore` is `null` (wrong stroke count) does not increase it.
  - After completing the garden `plant` scene, `learning.skills["土:read"].exposures` and `["水:read"].exposures` are 1.
- `neighborhood.ts` still renders the hung sheet thumbnail in the garden through `paintInk`.
- No `pageerror` events.
- Save screenshots under `.git/orchestrator/reports/` (outside the working tree).

## 6. Completion criteria

- [x] `src/ink-pad.ts` exports `drawInk` and `attachInkInput` exactly as in C10, and `brush-desk.ts` uses them with the moved code deleted.
- [x] `paintInk` still resolves for `neighborhood.ts`.
- [x] `mountBrush` takes `onScored`, which fires only on a non-null scored check, and `main.ts` records `recordBrushScored`.
- [x] `complete()` records `read` exposures for each `sceneKanji[id]`, and `evidence`/`reviews` are unchanged.
- [x] S1 and S2 messages still work after extraction.
- [x] `npm test`, `npm run check`, `npm run build` and `model-regressions.mjs` pass, with runlog IDs recorded.
- [x] The mobile Chromium and WebKit desk regression and the evidence checks pass, with screenshots and the script path recorded.
- [x] One commit, `Step 09: Ink pad extraction and evidence wiring`. The index row is set to `done` with the commit hash.

## 7. Execution record

**Engineer (sonnet).**

- Added `src/ink-pad.ts` (`drawInk`, `attachInkInput`, and `paintInk` moved here; `neighborhood.ts` now imports it from `./ink-pad`). `brush-desk.ts` uses the pad, with `onBlocked` carrying the S2 line. The desk clears the status text on the first `onRedraw(stroke)` of a stroke, because C10 has no start hook. `mountBrush` has the fifth parameter `onScored`, called when a check makes the sheet checked and `brushScore` is non-null.
- Added pure helper `recordSceneExposure(learning, id, day)` in `learning.ts` (type-only import of `SceneId`); `main.ts` calls it in `complete()` after `finishScene`, and records `recordBrushScored` in the `onScored` callback. C5 signatures are unchanged.
- Tests: `src/evidence-wiring.test.ts` (4 tests). Tests and code were written in one pass, so no separate red run was recorded. runlog #132 `npm test` 244 passed, #131 `npm run check` exit 0, #133 `npm run build` exit 0, #134 `model-regressions.mjs` PASS. The final runs are listed in the report.
- Browser: `.git/orchestrator/step09-qa.mjs` (Chromium Pixel 7 with CDP touch, WebKit iPhone 13 with mouse; 390x844 class viewports). It passed on the new build and, with `BASE=1` (evidence asserts skipped), on a baseline build of HEAD. It covers: one stroke gives one saved stroke with integer 0..400 points; 1-unit jitter adds no points; undo; no scroll during strokes; reload restores the draft; check shows coaching and `雨:order.hinted` +1; touch on the checked sheet shows S2 and adds no stroke; かきつづける re-enables drawing and adds no hint; 9 strokes shows S1 and no hint; 雨→土→雨 restores the draft; the plant scene gives 土:read and 水:read exposures 1 and no other skills; the hung sheet renders in the garden (screenshot); no pageerror. Screenshots in `.git/orchestrator/reports/step09/`.
- Deviation or note: the page's scrollY shrinks after かきつづける hides the feedback block. This is the same on the baseline, so it is not a regression, and the script skips the scroll assertion for that one stroke.
