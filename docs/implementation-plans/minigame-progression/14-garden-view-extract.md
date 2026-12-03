# Step 14: main.ts split: garden view

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.1 (`garden-view.ts`), §6 "Main.ts" · [Architecture brief](../../architecture/minigame-progression.md) §2 "Integration"

## 1. Identity and objective

**Step 14.** Move the garden's rendering and input handling out of `src/main.ts` into a new `src/garden-view.ts`, behind contract C12, **without changing behaviour**. The player sees exactly the same garden, the same opening (seed choice → cover → water → planted → teacher invite → next-day sprout → puddle retry → delivery), the same copy, the same focus moves and the same saves. This step prepares slice 3: steps 16–18 rewrite the garden model and board inside `garden-view.ts` instead of growing `main.ts` further.

## 2. Requirements and context

- **Architect's concern.** `main.ts` is about 35 KB and wires every screen; it has no minigame abstraction and no garden module. The design (§5.1, §6) moves garden rendering to `garden-view.ts`, which takes `current`, `persist`, `day` and scene callbacks in the `mountBrush` style, so `main.ts` shrinks. Step 05 already moved 習字 orchestration into `src/minigames/shuji.ts`; this step does the garden (planner default PD18).
- **R16 (preparation).** The opening `plant` and `sprout` scenes must keep their evidence, retries, completion, teacher invitation, street opening and Mugi lines. This step only relocates the code that produces them.
- **No behaviour change.** No DOM id, class, `data-*` attribute, copy string, focus target, `aria` attribute or save field changes. `#plot`, `#plot-message`, `.plot[data-stage]`, `data-wet`, `.plot-sprout`, `.choices`, `button.seed[data-seed]`, `[data-action="cover"|"water"|"deliver"|"visit-teacher"]` and `.teacher-invite` keep their exact markup. The save is v4 at this point (the garden is still the v3 union `choose → seeds → covered → planted(plantedOn) → sprout → delivered`, PD13).
- **Shared constraints** (index): Japanese UI copied exactly, ruby via `ruby()`, 44 px targets, reduced motion respected (the sprout bounce in `waterSprout` stays gated on `prefers-reduced-motion`), one `persist()` per action through `saveUnlessBehind`, pure modules stay pure (`garden.ts` keeps no DOM), tests in Vitest with `memoryStorage()` and explicit days.

## 3. Dependencies and prerequisites

- **Step 09 (slice 1 done).** `main.ts` already mounts the 習字 adapter (C6) and no longer holds 習字 wiring. The `visit-teacher` button calls `goTo("brush")`, which opens the adapter on `"study"`.
- **Existing code (inspected at `e01fb12`; line numbers will have moved after slice 1):**
  - `src/main.ts`: `plotArt(seed, stage)`; `renderGarden(): string` (seed choice, greeting card before `metMugi`, plot messages, teacher invite); the constants `sprouts`, `gifts`, `puddleMessage`, `gardenTitle`, `firstGardenTitle`, `seedLabels`; `waterSprout()`; `showSeedChoices()`; the `plant` branch of `handleSceneAction` (`tendGarden` cover/water, float retry 「たねが ういてきた！ むぎが つちを よせてくれたよ。」, `complete("plant", "")` when planted, focus on the water button); the `sprout` delivery branch (`progress.garden = { stage: "delivered", … }; complete(id, "")`) and the wrong-answer `waterSprout()` call; the seed-choice branch of the `actions` click listener (`data-seed` while `stage === "choose" && metMugi`); the soil-swipe `pointerdown`/`pointerup`/`pointercancel`/`lostpointercapture` listeners on `#actions` with `soilSwipe` state (≥ 24 px on `.plot[data-stage="seeds"]` → cover).
  - `renderView()` calls `actions.innerHTML = renderGarden()` for `case "garden"`.
  - `src/garden.ts`: `Seed`, `Garden`, `tendGarden(garden, action, day)` (pure, unchanged here).
  - `src/seed-packet.ts`: `packets` (art and labels).

### Contract C12 (produce exactly this)

```ts
export interface GardenViewDeps { current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void }
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }
export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView;
```

`main.ts` keeps scene notes, `complete`, `retry` and routing, and delegates garden rendering, the soil swipe, `waterSprout` and garden button handling to the view. Later steps add deps (balance, shop, credits) additively.

## 4. Scope and implementation guidance

### Moves to `src/garden-view.ts` (new)

| From `main.ts` | Into the view |
| --- | --- |
| `plotArt`, `sprouts`, `gifts`, `puddleMessage`, `gardenTitle`, `firstGardenTitle`, `seedLabels` and the sprite imports only they use | module-private |
| `renderGarden()` | `GardenView.render()` (returns the same HTML; sets the title through `deps.setTitle`) |
| `waterSprout()` | private, called from `handle` |
| `showSeedChoices()` | exported helper or a `GardenView` method used by `main.ts`'s greeting flow (an additive export is allowed; record it in the execution record) |
| `plant` branch and `sprout` delivery/wrong-answer branch of `handleSceneAction` | `handle(action, button)` returns `true` when it consumed the action |
| seed-choice branch of the `actions` click listener | `handle("seed", button)` or equivalent reading `button.dataset.seed` |
| soil-swipe listeners and `soilSwipe` state | attached to `actions` inside `mountGarden` |

`refresh()` re-renders the garden in place (used where `main.ts` today calls `render()` right after a garden action and then focuses the water button or title); the engineer may keep `render()` calls in `main.ts` via deps if cleaner, as long as the C12 shape is exported.

### Stays in `main.ts`

`complete`, `retry`, `finishScene`/`recordSceneExposure` calls, `renderNote` and scene notes, `activeScene`, `goTo`, `follow`, `showMap`, routing in `renderView`, the greeting dialogue (`showGreeting`, `advanceGreeting`, `talkToMugi`, `greetingCard` use; the view may import `greetingCard` itself for the pre-`metMugi` card), park, paint, studio and review scenes (including `reviewDry`/`reviewWet` replies), `promoteGarden` in `resumeVisit`, the `visit-teacher` → `goTo("brush")` branch, and the playtest/day controls.

### Invariants

- The click listener order is preserved: dialogue buttons and `visit-teacher` first, then garden handling, then coat/preview/paint. `handle` must return `false` for anything that is not a garden action so other places are unaffected.
- `handle` for `sprout` runs only when `activeScene() === "sprout"` (main passes control the same way it does now); the plant branch only when the scene is `plant`.
- Exactly one `persist()` per action, the same as today (the float retry goes through `deps.retry`-equivalent `markAttempt` + persist, identical feedback text in `#plot-message`).
- No new save fields; `garden.ts` unchanged.
- Exclusions: no v5 model, no grid, no inventory, no copy changes, no CSS changes beyond moving nothing (CSS stays where it is).

## 5. Verification

Refactor, so the proof is unchanged behaviour:

- **Unit tests** (`src/garden-view.test.ts`, Vitest with a minimal DOM is not available in the Node environment, so test what is pure): if any helper becomes pure (for example a `gardenMessages(garden, attempts)` or `plotArt` returning a string), cover each stage's text and markup. Existing tests (`npm test`) must pass unchanged. Do not add jsdom just for this step.
- **Size check:** record `wc -c src/main.ts src/garden-view.ts` before and after in the execution record.
- **Browser regression** (Playwright, `$(git rev-parse --git-common-dir)/orchestrator/step14-qa.mjs`, mobile Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, against `npm run preview` after `npm run build`), comparing against the same script run on the step 13 (pre-change) build:
  1. Fresh save: greeting → choose はな → title 「むぎの種」 flow, `#plot[data-stage="seeds"]`.
  2. Water before cover → float text in `#plot-message`, `attempts.plant.retried` true in the save.
  3. Soil swipe (≥ 24 px pointer drag on the plot) covers; also the 「土を かぶせる」 button path on a second fresh save.
  4. Water → planted message, teacher invite visible, street pins open, `evidence.plant` saved.
  5. 「習字をのぞく」 opens 習字.
  6. Playtest 「つぎの ひ」 → sprout scene; wrong answer → puddle (`data-wet`), reduced motion on and off; deliver → delivered message, Mugi reply.
  7. Reload after each of steps 1–6 renders the same state.
  8. Capture `#actions` `innerHTML` at each stage on both builds and assert they are identical; assert no page errors.
- **Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "14 engineer" -- npm test
$R run --label "14 engineer" -- npm run check
$R run --label "14 engineer" -- npm run build
$R run --label "14 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/step14-qa.mjs"
```

Stop the preview server afterwards.

## 6. Completion criteria

- [ ] `src/garden-view.ts` exports contract C12 exactly; `main.ts` delegates garden rendering, the soil swipe, `waterSprout` and garden button handling to it.
- [ ] No DOM id, class, attribute, copy or save change; the browser regression shows identical `#actions` markup at every stage on both engines and sizes.
- [ ] `npm test`, `npm run check`, `npm run build` and the step 14 QA script pass (runlog IDs recorded); `main.ts` size before/after recorded.
- [ ] Any additive export (for example `showSeedChoices`) listed in the execution record for steps 16–18.
- [ ] Index row 14 set to `done` with the commit hash; commit `Step 14: main.ts split: garden view`.

## 7. Execution record

### Engineer record

- Moved `plotArt`, `renderGarden` (now `GardenView.render`), `waterSprout`, the plant cover/water branch, the sprout deliver/wrong-answer branch, the seed-choice branch and the soil-swipe listeners into `src/garden-view.ts` (`mountGarden`, C12 shape). `main.ts` routes: seed button first (`handle("seed", button)`), then `plant`/`sprout` scene actions via `handle(action, button)`, before the generic `handleSceneAction`.
- `src/garden-view.test.ts`: `plotArt` and `plotMessage` per stage (2 tests, written red first).
- Size (bytes): `main.ts` 36760 -> 30538; `garden-view.ts` 8183; `choice-buttons.ts` 925.
- Verification (runlog): `npm test` #776 (747 pass, was 745), `npm run check` #775, `npm run build` #777, `step14-qa.mjs` #778 (all pass). The QA script ran on a pre-change build (worktree at 6d8df3f) and on this build: `#actions` + title markup at every stage is byte-identical (106 snapshots, Pixel 7 Chromium, 390x844 and 320x568, reduced motion on/off, swipe route and button route, reloads, float retry, 習字 link, sprout, puddle, delivered).
- Deviations / additive exports for steps 16-18:
  - `GardenViewDeps` gained `render`, `focusTitle`, `renderNote` (additive; the view re-renders and focuses through main's helpers; `waterSprout` needs `renderNote("sprout")`).
  - New module `src/choice-buttons.ts` (`choiceButtons`, `actionLabels` moved verbatim) because both main and the view build choice buttons.
  - `garden-view.ts` also exports `gardenTitle` (main's move-in button uses it), `puddleMessage`, `plotArt`, `plotMessage`. `showSeedChoices` stayed in `main.ts` (it only scrolls/focuses and belongs to the greeting flow); `GardenView.refresh()` is implemented but unused by main.
  - `handle` returns false for sprout actions unless the garden stage is `sprout`; main still gates on `activeScene()`.
- Not verified: WebKit iPhone 13 (brief limited this to a Chromium smoke).
