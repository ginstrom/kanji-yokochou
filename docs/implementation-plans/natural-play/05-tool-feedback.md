# Step 05: Tool feedback and motion

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R2, R5, R6, R18), §2.4 (AC13), §4.2 (wrong-tool note), §4.3, §4.4 (glow), §5.8 · [Feature record](../../features/natural-play.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet. Why: pattern-following on the existing `animate()` and CSS keyframes; the rules and view state are already in place from steps 03 and 04.

## 1. Identity and objective

**Step 05: Tool feedback and motion.** After step 04 the garden plays on tools but feedback is minimal (dig overlay, water shimmer, bounce). This step adds the action feedback the design asks for: sow, fill, harvest, a can tilt and a trowel dip, the wrong-tool shake with a 2 s glow on the right tool, the suggestion pulse, the ripe sparkle, the held-tool styling polish and the mouse cursor. Every motion is skipped under `prefers-reduced-motion: reduce`; the final state is always drawn. No rule, save or copy changes.

## 2. Requirements and context

Restated from the design:

- **R2 (part).** A cell the held tool cannot act on changes nothing and gets a short hint. §4.2: "Wrong-tool hints change nothing and persist nothing. The cell gives a small shake (§4.3), and the right tool glows for 2 s."
- **R5 Held tool is visible on a phone.** The held tool's button is raised and pressed. The board marks every cell that tool can act on. The tool's sprite plays its action on the tapped cell. On a mouse or pen, the cursor becomes the tool.
- **R6 (part).** The tool the board needs next glows.
- **R18 / AC13 Accessibility.** Every animation is skipped under `prefers-reduced-motion: reduce`, and no state is shown only by motion. Under reduced motion no element animates.

Design §4.3:

- **Held state.** The held tool's button is pressed: raised, with a 3 px ink outline and the sprite nudged up 2 px. It has `aria-pressed="true"` and `data-held` (step 04 sets the attributes; this step finishes the styling if step 04 left it plain). The board gets `data-tool="trowel|seed|can"`.
- **Targets.** Cells with `data-tool-target` show a dashed inset outline in the tool's colour: こて brown, 種 green, じょうろ blue. Static, so identical under reduced motion. The water badge stays.
- **Cursor.** On `(hover: hover) and (pointer: fine)` only, `.board[data-tool] .cell` uses the tool sprite as a cursor (`cursor: url(...) 8 24, pointer`). Touch phones get the pressed button and the targets.
- **Action animations** run on the tapped cell, 300–520 ms each (fill 200 ms). None run under reduced motion; the new state is drawn either way.

| Action | Animation |
| --- | --- |
| dig | the existing `pup_dig` two-frame overlay, plus a 4 px trowel sprite dip |
| fill | the hole tile fades to soil (200 ms) |
| sow | the packet sprite tips over the cell, `plot_seeded` shows briefly, then `plot_covered` replaces it (the cover, now automatic, 480 ms) |
| water | the existing shimmer, plus the can sprite tilting over the cell |
| harvest | the plant sprite rises 12 px and fades, then the existing どんぐり pop (`balancePop`) |
| lift / put down | the existing `bounce` |
| wrong tool | a horizontal shake of ±3 px, 2 cycles in 240 ms |

- **Sprites.** All exist in `src/assets/sprites`: `trowel`, `watering_can`, `seed_*`, `plot_seeded`, `plot_covered`, `pup_dig__a/b`, `plot_soil`, `plot_hole`. **PD9: no new sprites** (the optional `plot_sow`, `watering_can_pour` and 64 px teacher are follow-ups).

Design §4.4 glow:

- The suggested tool gets `data-suggested`: a soft 2-cycle pulse (1.2 s) when it first appears for a state, then a static ring. Under reduced motion, the static ring only.
- **PD13.** A ripe plant (`data-ripe`, set by step 04 when `suggestion.glow === "ripe"`) uses the existing `bounce` once per render of a new ripe set, plus a static sparkle class.

## 3. Dependencies and prerequisites

- **Step 04 (done before this step)** produces contract C4, copied unchanged from the index:

  > View state (in memory only): `held: Held`, `fresh: number | null`, existing `selected`, `picking`, `moving`, decoration modes. `held` and `fresh` reset on a new day, on leaving the garden (`leave()`), and when `persist()` adopted another tab's save.
  >
  > - Tool bar `<div class="tool-bar" role="group" aria-label="どうぐ">` directly after the board and before `#board-status`; shown from `planting` on, absent during `choose`; present but every button `disabled` in move or placement mode.
  > - Tool buttons `button.tool[data-tool="trowel|seed|can"]` with `aria-pressed="true|false"`, `data-held` on the held one, `data-suggested` on the glowing one; each ≥ 56 × 56 px with a 32 px sprite (`trowel.png`, the seed art, `watering_can.png`) above a one-word label.
  > - スプリンクラー: the existing `button[data-sprinkler]`, moved into the bar, no `aria-pressed`.
  > - Board `.board` gets `data-tool="trowel|seed|can"` while a tool is held. Cells `button.cell[data-cell]` get `data-tool-target` when in `toolTargets`, and their `aria-label` ends with `toolSuffix`. Ripe cells get `data-ripe` when `suggestion.glow === "ripe"`. The 納屋 button `[data-shop]` gets `data-suggested` when `glow === "shop"`.
  > - Status line `#board-status` (live region, kept across refreshes).
  > - `animate(cell, kind)` keeps `"dig" | "water" | "bounce"` in this step; step 05 extends it.
  >
  > Flow: … Change → `persist()` once → if adopted, stop → line, refresh, animate, focus the cell; hint → line + no persist.

- **Step 03** produces `Hint`, `ToolOutcome`, `Tool`, `suggestion(p, day): { glow: Tool | "shop" | "ripe" | null; line: IdleKey }` in `src/plot-board.ts`. The "right tool" for a hint comes from step 03/04: the view already knows it (the tool whose `toolTargets` contains the cell, or `suggestion(...).glow`); use whatever step 04 exposes, and if it exposes nothing, derive it as: needHole → trowel, needSeed → seed, otherwise `suggestion(p, day).glow` when it is a `Tool`.
- **Existing** (in the tree at `8a90822`): `animate(index, kind: "dig" | "water" | "bounce")` in `src/garden-view.ts` (bounce: `.cell-art` scale via WAAPI 360 ms; dig: `.cell-dig` overlay with `pup_dig__a/b` frames, 480 ms steps; water: `.cell-shimmer` overlay 520 ms; returns at once when `cellButton(index)` is null or `reducedMotion()`); `reducedMotion()` reads `window.matchMedia("(prefers-reduced-motion: reduce)")`; `balancePop` in `src/balance-view.ts`; the grown-plants bounce via `noteGrowth`.

## 4. Scope and implementation guidance

**Produce contract C5** (copied unchanged from the index):

> `animate(cell, kind: "dig" | "fill" | "sow" | "water" | "harvest" | "bounce" | "shake")`, each 200–520 ms, nothing under reduced motion, final state drawn either way (design §4.3 table). Wrong-tool hint: `shake` on the cell and the right tool gets `data-hinted` for 2 s. `data-suggested` pulses twice (1.2 s) when it first appears for a state, then a static ring. `data-ripe` cells bounce once per new ripe set plus a static sparkle. Cursor: `@media (hover: hover) and (pointer: fine) { .board[data-tool="…"] .cell { cursor: url(<sprite>) 8 24, pointer } }`. No new sprites (PD9).

Files: `src/garden-view.ts`, `src/style.css`, tests in `src/garden-view*.test.ts` (new file allowed, e.g. `src/garden-view-motion.test.ts`).

Guidance:

- **`animate` kinds.** Extend the union; keep the early return for reduced motion and a missing cell so *no overlay element is created* in that case. Overlays are `aria-hidden="true"` and removed when their animation finishes (or is cancelled), as today.
  - `dig`: today's overlay plus a trowel sprite dipping 4 px.
  - `fill`: hole tile fading to soil over 200 ms (an overlay of `plot_hole` fading out over the soil tile is enough).
  - `sow`: packet sprite (the sown kind's art) tipping over the cell, `plot_seeded` briefly, then the drawn `plot_covered`; 480 ms total. The cell is already drawn covered by `refresh()`; the overlay only plays on top.
  - `water`: today's shimmer plus the `watering_can` sprite tilting over the cell.
  - `harvest`: the plant sprite rises 12 px and fades (the cell is empty after `refresh()`, so the overlay carries a copy of the plant's art), then `balancePop` as step 04 already triggers for the gain (do not pop twice).
  - `shake`: ±3 px horizontal, 2 cycles, 240 ms, on the cell button itself (WAAPI or a class removed on `animationend`).
  - Map outcomes in the change path: dug → dig, filled → fill, sown → sow, planted/plantedOpening/watered → water, harvested → harvest, lifted and put-down → bounce. Hints → shake.
- **Wrong-tool glow.** On a hint other than `noTool`, `locked` and `openingLocked` (which are not about the wrong tool), set `data-hinted` on the right tool's button for 2000 ms, then remove it. One timer: a new hint replaces the old one. A `refresh()` during the 2 s must keep it (store the hinted tool and its expiry in view state and render the attribute from it), and leaving the garden, a new day or an adopted save clears it. `data-hinted` uses the same static ring as `data-suggested` (no motion needed under reduced motion; the ring is the state).
- **Suggestion pulse.** Keep a view-state signature of the last suggestion (`glow` + `line`). Add a `data-pulse` (or equivalent class) only on the render where the signature changed; CSS runs the 1.2 s 2-cycle pulse on it, then the static ring of `data-suggested` remains. A later `refresh()` with the same signature must not restart the pulse. Under reduced motion, CSS disables the pulse.
- **Ripe sparkle.** `data-ripe` cells get a static sparkle (CSS only). Bounce them once (existing `bounce`) when the set of ripe cells differs from the last rendered set; not on every refresh.
- **Held styling and targets** (CSS): pressed button raised with a 3 px ink outline, sprite `translateY(-2px)`; `data-tool-target` dashed inset outline in brown / green / blue by `.board[data-tool]`. Static.
- **Cursor** (CSS): per tool, inside `@media (hover: hover) and (pointer: fine)`, using the imported sprite URLs (`trowel.png`, a seed sprite, `watering_can.png`) with hotspot `8 24`; the fallback is `pointer`. Since the URLs are bundled assets, set them as CSS custom properties from TS (as `neighborhood.ts` does with `--map-art`) or reference them from `style.css` by relative path, whichever vite resolves.
- **Reduced motion.** Every new keyframe has a `@media (prefers-reduced-motion: reduce)` override with `animation: none`. TS animations check `reducedMotion()` first.
- **Layout.** No animation may change layout: overlays are absolutely positioned inside the cell; the tool bar's height does not change when a tool is held, hinted or suggested (outlines, not borders that add size).

**Exclusions.** No change to `plot-board.ts` rules, copy, saves or the tool bar's structure. No new sprites or `art/` edits. No sound cues.

## 5. Verification

Shared constraints restated: tests are Vitest in environment `node` (no jsdom, PD7); view tests use stub containers as in `src/garden-view-adopt.test.ts` (`vi.stubGlobal("window", { matchMedia: () => ({ matches }) })`, stubbed `performance.now`); explicit days, no `Math.random`; record a red run before green. Verbose commands through `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 05 <role>" --timeout <s> -- <command>`.

Unit tests (test-first):

1. With `matchMedia` reporting reduced motion, `animate` for each of `dig`, `fill`, `sow`, `water`, `harvest`, `bounce`, `shake` creates no overlay and calls no `.animate` (spy on a stub cell).
2. With motion on, each kind creates its overlay (or animates the cell for `shake`/`bounce`) and the overlay is removed when the animation's `finished` resolves.
3. A wrong-tool hint sets `data-hinted` on the right tool; with fake timers (`vi.useFakeTimers()`), it is still present after a `refresh()` at 1.9 s and gone after 2 s; a hint persists nothing (persist spy count unchanged).
4. The pulse marker appears on the first render of a new suggestion and not on a second render with the same suggestion; it appears again when the suggestion changes.
5. Ripe bounce runs once for a new ripe set and not again on a refresh with the same set.

Commands (all green): `npm test` (`--timeout 300`), `npm run check`, `npm run content:check`, `npm run build`.

Browser check: write `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step05-qa.mjs` (pattern `river-step09-qa.mjs`: Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, saves built in Node through a vite lib bundle with `root` = `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`, injected into `localStorage`, `writes()` save counter). After `npm run build`, serve `npm run preview -- --port 4174 --strictPort` (or another free port, **never 4173**), and run `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node <script>` with the blank-page click preflight that aborts WebKit with exit 3 when it misses. Matrix: Pixel 7 Chromium and iPhone 13 WebKit, 390 × 844 and 320 × 568, reduced motion on and off, furigana on.

- Motion on: screenshot each animation mid-flight (dig, fill, sow, water, harvest, lift bounce, wrong-tool shake with the hinted tool ring, suggestion pulse, ripe sparkle).
- Motion off: the same actions leave no overlay element in the DOM at any time (poll for `.cell [aria-hidden="true"]` overlays) and `getAnimations()` on the board is empty; the final states and rings are drawn.
- `data-hinted` is gone after 2 s; a hint writes no save.
- No layout shift: the board's and the tool bar's bounding boxes are identical before, during and after each action, hold, hint and pulse.
- Chromium only (fine pointer emulation off device, a desktop context): the cell cursor is the tool sprite while a tool is held.

Evidence (screenshots, JSON results) under `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/reports/natural-play/`, never the working tree. Stop the server you started.

## 6. Completion criteria

- [ ] `animate` handles the seven kinds of C5; nothing animates or is created under reduced motion; final state is always drawn.
- [ ] Wrong-tool shake plus the 2 s `data-hinted` glow; suggestion pulse only on first appearance; ripe sparkle and once-per-set bounce; held styling, target outlines and the fine-pointer cursor.
- [ ] Unit tests 1–5 written red first, then green; `npm test`, `npm run check`, `npm run content:check`, `npm run build` green (runlog IDs recorded).
- [ ] Browser QA passes on Chromium and WebKit at both sizes, motion on and off; evidence path recorded.
- [ ] One commit `Natural play 05: Tool feedback and motion` on branch `natural-play` (no attribution trailers); the step 05 row in [index.md](index.md) updated with status and hash; a line in [log.md](log.md).

## 7. Execution record

**Outcome.** C5 as written. `animate(index, kind, art?)` in `src/garden-view.ts` handles `dig | fill | sow | water | harvest | bounce | shake`; it returns before creating anything under reduced motion or with no cell; overlays are `aria-hidden`, absolutely positioned, and removed when all their animations settle (`Promise.allSettled`). Outcome mapping in `applyTool`: dug, filled, sown (packet art), planted/watered, harvested (the plant's art, captured before the change), lifted, and every hint except locked/openingLocked gets a shake. The lifted branch now bounces too (it returned before any animation).

**State.** `hinted` (one 2 s timer; cleared by `putToolDown`, so by a new day, `leave()` and an adopted save; a `refresh()` renders `data-hinted` from state); `pulseSig` (the `glow|line` signature, updated only on a render that shows a glow, so a held tool hiding the glow does not eat the pulse); `ripeSig` (ripe cell set; bounces on change, not on a repeat). `data-pulse` goes on the suggested tool (and the 納屋 button) on the first lit render of a signature. Right tool for a hint: needHole to こて, needSeed to 種, else `suggestion().glow` when it is a tool (none otherwise: the shake still plays).

**CSS.** Overlays (`.cell-dig/-fill/-sow/-harvest/-shimmer`, `.cell-tool/-packet/-can/-fx-tile`), `.tool[data-hinted]` shares the suggested ring, `data-pulse` animates the ring (0.6 s x 2) only under `no-preference`, cursors under `(hover: hover) and (pointer: fine)` referencing the sprites from `style.css` (vite resolves them). Held styling and target outlines were already finished in step 04. The sparkle stays static.

**Deviation (cursor).** The sprites are 16 x 16, so the design's hotspot `8 24` lies outside the image. The rule is `url(sprite) 4 12` first, then `-webkit-image-set(url(sprite) 0.5x) 8 24, url(sprite) 4 12, pointer` (32 px where supported). The seed cursor uses `seed_flower.png` whatever kind is held. No new sprites. Whether WebKit draws the scaled cursor is unchecked (browser QA reads computed style in Chromium only, as the plan says).

**Tests.** New `src/garden-view-motion.test.ts` (21 tests, stub container and stub `document` recording created elements and `.animate` calls): reduced motion creates and animates nothing for each of the seven kinds; with motion each plays on the tapped cell and overlays are removed on `finished`; shake frames; hint glow present at 1.9 s across a `refresh()`, gone at 2 s, replaced by a new hint, cleared by `leave()`, no persist; pulse once per suggestion; ripe bounce once per set and none under reduced motion. Fake timers fake only `setTimeout`/`clearTimeout` (faking `performance` stalls the tap guard).

**Commands (runlog, label `natural-play-05-engineer`).** Red #2259 (11 failed of 21), then #2260 (2 failed: one test fault, the guard under fake timers, and a wrong suggestion premise in my pulse test, both test-side), green #2263. `npm test` #2266 (1791 passed, 69 files), `check` #2265, `build` #2267. Final runs at the committed head are in the report and `log.md`.

**Browser (`.git/orchestrator/natural-step05-qa.mjs`, saves from the step 04 bundle).** Preview on 4174, stopped after. Pixel 7 Chromium and iPhone 13 WebKit at 390 x 844 and 320 x 568, furigana on, reduced motion on and off: 311/311. Motion on: the overlay of each of dig, fill, sow, water, harvest played, something animated for lift and shake, overlays gone afterwards, pulse ended by 1.5 s. Motion off: no overlay element ever created and zero animations on the board during every action. Both: `data-hinted` gone after 2 s with no save written, ripe sparkle present, board and tool bar rects (document coordinates) unchanged through hold, every action, hint and pulse. Chromium desktop: three distinct sprite cursors for the three tools, none with no tool; Pixel 7 (coarse): no sprite cursor. Evidence: `.git/orchestrator/reports/natural-play/step05-results.json` and `step05-*.png` (mid-flight shots, motion on). The script's first run flagged a 22 px "shift" at 320 px that was the page scroll (rects were viewport-relative); fixed in the script, not the app.

**For later steps.** Step 11 can rerun `natural-step05-qa.mjs`. `animate`'s third argument is optional and internal.

**Review.** Reviewer (sonnet): clean after 1 round (runlog #2275 `npm test` 1791, #2276 `check`, #2277 `content:check` at `2bd1db4`). All four deviations accepted. Two nits accepted as-is: `ripeSig` is not reset on `leave()` (a ripe set already bounced does not bounce again on return), and a `refresh()` during the 1.2 s pulse drops the pulse (the static ring stays). Step 11 carries a note to verify the WebKit cursor.
