# Step 04: Tool bar and tool taps in the garden view

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R1–R7, R9, R18, R19), §2.2, §2.4 (AC1–AC6, AC13, AC14), §4.1, §4.2, §4.4, §4.5, §4.6, §4.10, §5.1, §5.3, Appendix A.1 · [Feature record](../../features/natural-play.md)

**Intricate: yes** (view state across held tool, fresh hole, selection, move and decoration modes; the tap guard; the opening; the adopt path). Suggested tier: engineer opus, reviewer opus.

## 1. Identity and objective

**Step 04: Tool bar and tool taps.** The garden is played with tools. Once the opening packet is chosen, a tool bar sits directly under the board with こて, 種 and じょうろ (plus the existing スプリンクラー when owned and useful). Tapping a tool picks it up; tapping a cell applies it through step 03's `useTool`. With no tool held, a cell tap selects (status line, and decoration buttons where relevant), and a ripe plant is harvested. The tool the board needs next glows (`data-suggested`) and the status line gives the next step. The per-cell plot action row (穴を 掘る, 埋める, 種を まく, 水を やる, 収穫 する, 植え替える) is removed, together with `act`, `cellActions` and their types in `plot-board.ts`.

After this step a new game can be played from the dig to the delivery and on to a harvest with tools only, by touch and by keyboard. The richer motion (sow, fill, harvest, shake, can tilt, glow pulse, cursor) is step 05; this step keeps the existing `dig`, `water` and `bounce` animations.

## 2. Requirements and context

Restated from the design:

- **R1 Tool bar.** Once the opening packet is chosen, a tool bar sits directly under the board with こて, 種 and じょうろ. The スプリンクラー joins it when owned. Tapping a tool picks it up; tapping the held tool puts it down; one tool at a time; picking another swaps.
- **R2 Tool use.** With a tool held, tapping a cell applies it (C3 rules). A cell the tool cannot act on changes nothing and gets a short hint line.
- **R3 No cover step.** The 土を かぶせる button and the soil swipe are already gone (step 02); this step removes the remaining plot buttons.
- **R4 Harvest by tapping.** A ripe plant is picked by tapping it with any tool or none. The opening plant cannot be picked before it is delivered.
- **R5 Held tool visible.** The held tool's button is pressed (`aria-pressed="true"`, `data-held`); the board marks every cell the tool can act on (`data-tool-target`); the cells' accessible names end with what the tool would do there.
- **R6 What next.** With no tool held and nothing selected, the status line gives the board's next step and the matching tool glows (`data-suggested`). Tapping a cell with no tool shows its status.
- **R7 Opening.** Planting the opening plant uses the same tools. Mugi's note, the `plant` scene's evidence, the sprout scene and its puddle retry keep working.
- **R9 Decorations and the sprinkler.** Decorations are placed, moved and put away as today, from a cell tapped with no tool or from the garden's 「飾る」 button. The sprinkler waters in one tap.
- **R18 Accessibility**, **R19 Two tabs and taps**: every tool tap on a cell goes through the tap guard; two-tab save rules unchanged.

**§4.1 The bar.**

- Placement: directly under the board and above the status line `#board-status`. The garden tools row (もちもの, 納屋, 飾る, balance) stays below, unchanged.
- Buttons ≥ 56 × 56 px, a 32 px pixel sprite above a one-word label. こて uses `trowel.png` (`catalog.trowel.art`); 種 uses the held packet's art and shows `toolCopy.seedHeld(name, n)` while held, else `toolCopy.names.seed` with the first owned seed's art (any seed art when none is owned); じょうろ uses `watering_can.png`; スプリンクラー uses `catalog.sprinkler.art`. Four buttons fit 320 px (4 × 64 px plus gaps).
- Picking up and putting down as R1. The held tool is view state only, like `moving`. Leaving the garden, a new day, or a save adopted from another tab puts it down.
- **種 with several kinds.** If more than one seed kind is owned, tapping 種 (not held) opens the existing seed sheet, labelled `toolCopy.sheet` (「どの 種を まく？」); picking a kind holds it; the sheet's やめる cancels. With one kind it is picked up at once. With none, the sheet shows the existing no-seeds line and shop pointer. To change kind, put 種 down and pick it up again. When the held kind runs out, 種 is put down with `toolCopy.ranOut(name)`.
- **PD16.** While `garden.opening === "planting"`, tapping 種 picks up `{ tool: "seed", seed: garden.openingSeed }` at once, with no sheet (the opening sows `openingSeed` whatever is held, and both packets are owned).
- **スプリンクラー** is an action, not a held tool: shown only when owned and something is waterable (as today), one tap waters everything with one save, it puts any held tool down first, and it has no `aria-pressed`.
- **When the bar shows.** From `planting` on; absent during `choose` (no board). In move or placement mode it stays in the DOM with every button `disabled`, so the page does not shift under a double tap (the step 23 rule); only やめる acts.

**§4.2 notes.**

- `fresh` hole: a hole dug by the view's last tool action answers the next こて tap with hint H11 and is then no longer fresh; a third tap fills it. `fresh` is view state: the last action's cell when it was a dig, else null (a hint clears it too).
- Opening cell: 種 on the opening hole sows `openingSeed`; じょうろ on the covered opening plot gives `plantedOpening`; in `sprout`, じょうろ on the opening cell gives `puddle`; before `delivered` the opening plant cannot be lifted (H20b) or harvested.
- Wrong-tool hints change nothing and persist nothing (the shake and 2 s glow are step 05).
- Taps with no tool: selection works as today (outline, `aria-pressed`, status line). The action row shows only decoration buttons (飾る, 動かす, しまう). Plot buttons are gone.
- Harvest: focus stays on the now-empty cell; the held tool stays held; the first-harvest grant card shows as today (contents are 大根 since step 02).

**§4.4 idle line.** `suggestion(p, day)` gives `{ glow, line }`. The suggested tool gets `data-suggested` (static ring in this step). The idle line shows only when no tool is held, nothing is selected, and no result line is pending; a result or hint line replaces it until the next tap. Holding a tool shows that tool's pick line (H6–H8). `line === "opening"` shows the opening's own line (`openingLine`, unchanged). **PD13:** `glow === "ripe"` marks every ripe cell `data-ripe` (static sparkle class). `glow === "shop"` puts `data-suggested` on the 納屋 button `[data-shop]`.

**§4.5 opening, step by step.**

| Stage | After this step |
| --- | --- |
| choose | Mugi's greeting, then the packet choice. Unchanged; no bar. |
| planting, no hole | Title 「どこに 植える？」 and the doorstep hint (unchanged). Bar shows, こて glows, idle line H25a. Dig with こて. |
| planting, hole | 種 glows, H24c. With 種 held (PD16), tap the hole: the opening packet is sown and covered. Other cells are locked (`cellLocked`), as today. |
| planting, sown | The `plant` scene note shows (title `scenes.plant.title` when the opening plot is `covered`). じょうろ glows, H25c. Water: `plantedOpening`, the scene completes, the street opens. |
| planted | Teacher invite and 「次の 日に…」 unchanged. |
| sprout | Scene buttons 水を やる and 届ける unchanged. じょうろ on the cell gives the puddle. |
| delivered | Normal board with the bar. |

The note text and the `plant` scene's `actions` stay as data; they are not drawn as buttons. Mugi's greeting and the pocket line are unchanged.

**§4.6 Decorations and moving.** With no tool held, tapping a decoration cell selects it with 動かす and しまう; tapping an empty cell offers 飾る when `canDecorate`. The garden's 「飾る」 button is unchanged. こて on a growing plant that is not ripe lifts it (`"lifted"`): the status shows 「どこに 移す？」 (`moveCopy.prompt`), targets are marked (`data-move-target`, existing), やめる and Escape cancel, tapping a target puts it down (existing `putDown`, one save), the bar is disabled meanwhile. `moveState`, `moveTargets` and `move` are reused (no trowel ownership check since step 02).

**§4.10 Accessibility.**

- Bar: `<div class="tool-bar" role="group" aria-label="どうぐ">` of `<button aria-pressed>`; the スプリンクラー is a plain button.
- Picking a tool announces the pick line (H6–H8) through `#board-status`.
- Cells keep their status name (`cellName`); with a tool held, a target cell's `aria-label` gets `toolSuffix` appended. Cells the tool cannot act on are **not** `aria-disabled` (a tap gives a hint). Locked cells stay `aria-disabled`.
- Focus: after a tool action focus stays on the acted cell; after a lift it goes to やめる; after a harvest it stays on the cell.
- Every result goes to `#board-status`, kept across refreshes (existing `refresh`). Glow and targets are visual extras with text equivalents (idle line, suffixes).

**§5.3 flow (C4).**

```
tap tool ─▶ guard.allow()? ─▶ held = tool (or null when it was held) ─▶ refresh() ─▶ status = pick line
tap cell ─▶ held === null && not ripe ─▶ select(cell)                      (unguarded, as today)
         └▶ otherwise: guard.allow()? ─▶ useTool(p, held, cell, day, fresh)
               hint      ─▶ status = hintLine(hint) (noTool → select(cell)); fresh = null; no persist
               lifted    ─▶ moving = cell, refresh, focus やめる                         (no persist)
               change    ─▶ persist() ─▶ adoptedElsewhere? stop (held = null) ─▶ line, refresh, animate(cell), focus cell
                             fresh = (outcome === "dug" ? cell : null)
                             seed tool: count hit 0 ─▶ held = null, line = toolCopy.ranOut(name)
                             plantedOpening ─▶ deps.complete("plant", "") as today
                             puddle ─▶ existing puddle(cell) path
```

On a new day (`selectedDay !== day`), `held` and `fresh` reset with the rest of the view state.

**Shared constraints (from the index).**

- Japanese UI copied exactly from Appendix A via `toolCopy` (step 03); ruby through `ruby()`; `aria-label`s bare kanji. Tap targets ≥ 44 × 44 px, tool buttons ≥ 56 × 56 px. Fits 320 × 568, 375 × 667, 390 × 844 with no horizontal scroll; at 375 × 667 the board and the bar are both visible without scrolling past the board. No animation under reduced motion; no state shown by motion alone. No 6+ hiragana run; `garden-view.ts` and `plot-board.ts` are already in `copyFiles`.
- Saves: `saveVersion` stays 8; one `persist()` per action that changes something; hints, selections, pick-ups and lifts persist nothing. Two-tab rules unchanged.
- Taps: every tool-bar tap and every cell tap that can act goes through the view's 400 ms guard; selection taps stay unguarded.
- Tests: Vitest, environment `node`, stub containers (PD7), explicit days and seeds, fixtures from the game's own actions. Red run before green where practical.

## 3. Dependencies and prerequisites

- **Step 03 (C3)** must be done. It provides in `src/plot-board.ts`:

```ts
export type Tool = "trowel" | "seed" | "can";
export type Held = { tool: "trowel" } | { tool: "seed"; seed: SeedId } | { tool: "can" } | null;
export type Hint = "needHole" | "needSeed" | "freshHole" | "alreadyWatered" | "planted" | "decorated" | "locked"
  | "openingLocked" | "full" | "noTool";
export type ToolOutcome =
  | "dug" | "filled" | "sown" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "lifted"
  | { hint: Hint };   // nothing changed
export type IdleKey = "openingDig" | "openingSow" | "openingNote" | "opening" | "ripe" | "water" | "sow" | "dig" | "shop" | "rest";

/** Applies `held` to `cell`. Mutates `p` only for non-hint outcomes other than "lifted". `fresh` is the cell dug by the view's last action. */
export function useTool(p: Progress, held: Held, cell: number, day: number, fresh: number | null): ToolOutcome;
/** The cells `held` would change (non-hint outcomes, "lifted" included), ascending. `fresh` as in useTool (PD2). */
export function toolTargets(p: Progress, held: Exclude<Held, null>, day: number, fresh?: number | null): number[];
/** The accessible-name suffix (bare kanji) for `cell` under `held`, or "" (null held, or not a target). */
export function toolSuffix(p: Progress, held: Held, cell: number, day: number, fresh?: number | null): string;
/** The board's next step (design §4.4 table, first match wins). */
export function suggestion(p: Progress, day: number): { glow: Tool | "shop" | "ripe" | null; line: IdleKey };
export function hintLine(h: Hint): string | null;
export const toolCopy: {
  group: "どうぐ";                                                     // [H1] bare, aria
  names: { trowel: "こて"; seed: string /* ruby 種 */; can: "じょうろ" }; // [H2–H4]
  seedHeld: (name: string, n: number) => string;                       // [H5] `${name}×${n}`
  pick: { trowel: string /* H6 */; seed: (name: string) => string /* H7 */; can: string /* H8 */ };
  sheet: string;                                                       // [H9] どの 種を まく？
  dug: string; freshHole: string; filled: string; sown: string; watered: string; wateredAll: string; alreadyWatered: string; // H10–H16
  needHole: string; needSeed: string; planted: string; openingLocked: string; decorated: string;                              // H17, H17b, H19, H20b, H21
  ranOut: (name: string) => string;                                    // [H22]
  idle: Record<IdleKey, string>;   // openingDig H25a, openingSow H24c, openingNote H25c, opening "" (view uses its opening line), ripe H24a, water H24b, sow H24c, dig H24d, shop H24e, rest H24f
  suffix: { dig; sow; water; harvest; fill; lift };                    // bare: 、穴を 掘れる / 、種を まける / 、水を やれる / 、収穫 できる / 、埋められる (PD1) / 、植え替えられる (PD1)
};
```

  Rule summary (C3): locked cell → `{ hint: "locked" }` for any `held`; ripe → `"harvested"` for any `held` (or `openingLocked` for the opening plant before delivery); `held === null` otherwise → `{ hint: "noTool" }`; decoration → `decorated`; trowel digs empty / `freshHole` on `fresh` / fills other holes / `planted` on covered / `lifted`, `openingLocked` or `full` on growing; seed: `needHole` on empty, `sown` on a hole (`openingSeed` on the opening hole while planting), `planted` on covered or growing; can: `needHole` on empty, `needSeed` on a hole, `puddle` on the opening cell in `sprout`, `planted`/`plantedOpening` on covered, `watered`, or `alreadyWatered`. Hint lines: `needHole` H17, `needSeed` H17b, `freshHole` H11, `alreadyWatered` H16, `planted` H19, `decorated` H21, `locked` `toolCopy.locked`, `openingLocked` H20b, `full` `moveCopy.full`, `noTool` null (selection).

- **Step 03 also** moved `src/test-support/fixtures/saves.ts` (and any other fixture) from `act` to `useTool`, so this step can delete `act`. If a caller of `act`, `cellActions`, `moveButton` or `BoardAction` remains outside `garden-view.ts` and tests, move it to `useTool` here.
- **Step 02 (C2)** is in: no `seeded` stage is produced, `cover` and `float` are gone, `move`/`moveState` have no trowel check, the soil swipe is gone, `quest:first-harvest` gives 大根.
- **Step 01 (C1)** is in (not used directly here).
- No unresolved blockers.

## 4. Scope and implementation guidance

**Inspected (at `8a90822`, after steps 02–03 apply):**

- `src/garden-view.ts` `mountGarden(actions, deps)`: view state `selected`, `selectedDay`, `line`, `picking` (seed sheet), `moving` (trowel move mode), decoration state (`picker`, `placing`, `selectedFront`, `modeSig`), `grown`, `letter`; `guard = createTapGuard(...)`; `title()` (planting title switches on the opening plot's stage); `cell()` builds each `button.cell` with `data-cell`, `data-stage`, `aria-pressed`, `aria-label`, `aria-disabled`, `data-move-target`; `actionRow()` builds the decoration sheet, placement row, front selection row, move やめる, the seed sheet (`aria-label="種を まく"`, `button[data-pick]`, `[data-board-close]`) and the plot buttons from `cellButtons` + `moveButton`; `parts()` assembles top (letter, sprout scene buttons, sprinkler, board), status, bottom (front row, action row, garden tools row, teacher invite); `refresh()` keeps the `#board-status` element; `focusNext()`; `setStatus()`; `animate(index, "dig" | "water" | "bounce")` (nothing under reduced motion); `select()`; `pickUp()`, `cancelMove()`, `putDown()`; decoration functions; `adoptedElsewhere(before)` (drops modes and focuses the page when `persist()` adopted); `sprinkle()`; `sceneWater()`, `puddle()`; `boardAction()`; `closePicker()`; `handle(action, button)` (guarded list of attributes, routes to all of the above); the Escape `keydown` handler (move, placement, decoration sheet, seed sheet); `leave()` resets `letter`, `moving`, decorations.
- `src/plot-board.ts`: `act`, `cellActions`, `BoardAction`, `Outcome`, `ButtonAction`, `labels`, `harvestLabels`, `button()`, `moveButton`, `cellButtons` (calls `cellActions`), `fullBoardLine`, `moveName`, `moveCopy`, `decorationCopy`.
- `src/main.ts`: mounts the view with `mountGarden(actions, { … })`; `activeScene()` returns `"plant"` while planting with the opening plot `covered`; `renderView()` calls `gardenView.refresh()` for the garden and `gardenView.leave()` when leaving.
- `src/style.css` around lines 297–370: `.board`, `.cell`, `.cell[aria-pressed="true"]`, `.cell[aria-disabled]`, `.hint-doorstep`, `.cell-dig`, `.cell-shimmer`, `.sprinkler-button`, `.garden-tools`.

**Proposed changes:**

1. **View state.** Add `let held: Held = null;` and `let fresh: number | null = null;`. Reset both where `selected` resets on a new day, in `leave()`, in `adoptedElsewhere()`, and when the opening returns to `choose`.
2. **Tool bar markup** in `parts()`, inserted in `top` right after the board (so it sits between the board and `#board-status`). Not rendered while `garden.opening === "choose"`. Buttons per §4.1 and C4 hooks: `button.tool[data-tool="trowel|seed|can"]` with `aria-pressed`, `data-held` on the held one, `data-suggested` on `suggestion.glow` when nothing is held (and the glow is a tool); the existing `button[data-sprinkler]` moves into the bar (remove it from its old place above the board). In move or placement mode every bar button is `disabled` but present. The sprinkler keeps its show condition (owned and `waterableCells` non-empty) and is `disabled` in those modes.
3. **Board attributes.** `.board` gets `data-tool="trowel|seed|can"` while a tool is held. In `cell()`: when `held` and not in move/placement mode, `data-tool-target` for cells in `toolTargets(p, held, day, fresh)` and the `aria-label` gets `toolSuffix(p, held, index, day, fresh)` appended; `data-ripe` when `suggestion(p, day).glow === "ripe"` and the cell is ripe. Do not set `aria-disabled` on non-targets; keep it on locked cells and in move/placement mode as today. 納屋 `[data-shop]` gets `data-suggested` when `glow === "shop"`.
4. **Status line priority** in `parts()`: placement prompt; move prompt; pending `line` (result or hint); held tool → pick line (`toolCopy.pick.trowel`, `pick.seed(catalog[seed].name)`, `pick.can`); `selectedFront` text; selected cell status (plus the full-board line as today); otherwise `toolCopy.idle[suggestion.line]`, or `openingLine(garden, puddle)` when `line === "opening"` (and when the idle text is empty). Clear `line` on the next tap (tool or cell), as `select` does today.
5. **Title.** `title()` keeps `scenes.plant.title` when the opening plot is `covered` (no `seeded` branch).
6. **handle().** Add `data-tool` to the guarded attributes. A `data-tool` tap:
   - `trowel` / `can`: `held = held?.tool === tool ? null : { tool }`; `selected = null`; `picking = false`; `line = null`; refresh; keep focus on the tapped button (re-query it after refresh).
   - `seed`: if held is seed → put down. Else if planting → `{ tool: "seed", seed: openingSeed }` (PD16). Else `pickerSeeds(p)`: exactly one → hold it; zero or two+ → `picking = true` (sheet) and focus the first sheet button. A `data-pick` tap holds that kind, closes the sheet, focuses the 種 button. `[data-board-close]` closes the sheet and focuses the 種 button.
   - スプリンクラー: `held = null` then the existing `sprinkle()`.
   - Cells: `data-cell` taps now route through a new `tapCell(index)`: if `moving !== null` or `placing !== null` → existing `select()` path (putDown / putDecoration, already guarded inside). Else if `held === null` and the cell is not ripe → `select(index)` (unguarded). Else `if (!guard.allow()) return;` then `useTool` per the §5.3 flow. Because cell taps are currently not in the guarded attribute list, the guard call lives in `tapCell`, not in the `guarded` pre-check.
   - Remove the `board !== undefined` plot-action branch and the `board === "move"` branch; keep `decorate`, `shift`, `stow`.
7. **Tool outcome handling** (replaces `boardAction`): mirror today's `boardAction` for the change path: record `picked` seed and balance before; for `"harvested"` compute `harvestLine(picked)` + `gainHtml(gained)` + `grantCardHtml(grant(p, "quest:first-harvest", day))` as today, then `deps.persist()`; `if (adoptedElsewhere(p)) return;`; set `line` (`toolCopy.dug`, `filled`, `sown`, `watered` or `wateredAll` when `waterableCells` is now empty, `planted` → `toolCopy.watered`); `deps.render()` when the harvested cell was the opening cell, else `refresh()`; focus the cell; `animate(cell, "dig")` for dug, `"water"` for planted/watered, `"bounce"` for sown/filled/harvested (step 05 replaces these). `"plantedOpening"` → `line = openingLine(...)`, `deps.complete("plant", "")`, `animate(cell, "water")`, as today. `"puddle"` → existing `puddle(cell)`. Seed ran out (`seedCount(p, seed) === 0` after `"sown"`) → `held = null`, `line = toolCopy.ranOut(catalog[seed].name)`. Hint → `line = hintLine(h)`, `fresh = null`, refresh, focus stays on the cell, no persist; `noTool` → `select(index)`. `"lifted"` → `selected = cell`, `moving = cell`, refresh, focus `[data-move-cancel]`.
8. **Selection with no tool.** `actionRow()` with a selected cell shows only `cellButtons(p, selected, day)` (decoration buttons). Remove the `moveButton` call. The seed sheet's `aria-label` becomes `plainText(toolCopy.sheet)`; it now appears whenever `picking` is true, not only with a selected cell. `select()` no longer sets `picking = false` for sowing purposes beyond closing the sheet.
9. **Escape.** Append to the handler, after the seed sheet: `else if (held !== null) { event.preventDefault(); held = null; line = null; refresh(); focus the tool button }`. The handler must also see Escape when focus is on a tool button (it is inside `actions`).
10. **Removals in `plot-board.ts`:** `act`, `cellActions`, `BoardAction`, `Outcome`, the `ButtonAction` members for plot actions, `labels.dig`/`fill`/`sow`/`water` (keep `labels.watered` only if still used, else remove), `harvestLabels`, `button()`, `moveButton`, `moveCopy.start` if unused. `cellButtons` returns decoration buttons only (飾る on an empty cell when `canDecorate`, 動かす and しまう on a decoration cell; `[]` on a locked cell). Update `plot-board.test.ts` accordingly (delete tests of removed functions; keep decoration and move tests).
11. **main.ts.** No change expected beyond imports. Confirm `activeScene()` and the sprout scene buttons still work.
12. **style.css.** `.tool-bar` (flex, gap, centred, fits 320 px), `.tool` (min 56 × 56, sprite 32 px pixelated, label), `.tool[aria-pressed="true"]` raised with a 3 px ink outline and sprite nudged up 2 px, `.tool[data-suggested]` static ring, `.tool:disabled`, `.board[data-tool] .cell[data-tool-target]` dashed inset outline in the tool colour (こて brown, 種 green, じょうろ blue; static, same under reduced motion), `.cell[data-ripe]` static sparkle. Keep the board + bar within 375 × 667 without scrolling past the board; tighten margins if needed, never below 44 px targets.

**Invariants to preserve:** the status line element is never replaced (live region); one persist per change; the guard covers every acting cell tap and every bar tap; locked cells stay `aria-disabled`; decorations, front spots, the letter, the sprout scene buttons and the 納屋/もちもの flows are unchanged; `isBehind` rules unchanged.

**Exclusions:** no new animations, shake, glow pulse or cursor (step 05); no README (step 11); no copy outside `toolCopy` and existing strings; no changes to `garden.ts` rules.

## 5. Verification

**Unit and view tests (write first, record a red run).** In `src/garden-view.test.ts` and/or a new `src/garden-view-tools.test.ts`, over a stub container as in `src/garden-view-adopt.test.ts` (stub `window.matchMedia` with `matches: true` for reduced motion, `requestAnimationFrame`, `performance.now` advancing 1000 ms per call so the guard allows; a variant advancing by 10 ms to test the guard). Use fixtures built from `newProgress`, `choosePacket` and `useTool`:

- Pick up こて: `aria-pressed="true"` and `data-held` on it, status H6, `.board` has `data-tool="trowel"`; tap again → put down, status back to the idle line; pick じょうろ while こて held → swap.
- 種 with 0 kinds → sheet with the no-seeds line; 1 kind → held at once with `seedHeld(name, n)` label; 2+ kinds → sheet labelled `どの 種を まく？`, a pick holds it; during `planting` → `openingSeed` held at once (PD16).
- AC1: with こて, an empty cell becomes a hole (one persist); the same hole tapped again with こて → H11, no persist (`fresh`); a third tap fills it (one persist); with 種, a hole → `covered` with the seed (one persist) and the cell shows the water badge; with じょうろ → `growing`, `wateredOn === day` (one persist).
- AC3: a ripe plant tapped with no tool, こて, 種 and じょうろ each harvests (+1 seed, +3 どんぐり), focus stays on the cell, the held tool stays held.
- AC4: with a tool held, every cell in `toolTargets` has `data-tool-target` and its `aria-label` ends with `toolSuffix`; non-targets are not `aria-disabled`; locked cells are.
- AC5: no tool, nothing selected → status equals `toolCopy.idle[suggestion(p, day).line]` and the matching tool has `data-suggested`; `glow: "ripe"` marks ripe cells `data-ripe`; `glow: "shop"` marks `[data-shop]`.
- A hint (e.g. 種 on empty soil) persists nothing and shows H17.
- AC14 (guard): two cell taps 10 ms apart with こて on an empty cell → one hole, one persist.
- Adopt: `persist` that adopts (as in `garden-view-adopt.test.ts`) → nothing said, `held === null` afterwards (no `aria-pressed="true"` tool).
- Escape order: with the seed sheet open, Escape closes the sheet first; next Escape puts the tool down; in move mode Escape cancels the move first.
- Seed ran out: sowing the last seed of the held kind → 種 put down, status H22.
- Lift: こて on a growing plant → move mode (`data-move-target` on free cells, bar buttons `disabled`), no persist; putting down persists once. The opening plant before delivery → H20b.
- Opening (AC6, unit half): from `choose` → `planting` the bar appears; dig, sow, water on the opening cell → `plantedOpening` and `deps.complete("plant", "")` called; in `sprout`, じょうろ on the opening cell → puddle path (`attempts.sprout.retried`).
- Removed API: `plot-board.ts` no longer exports `act`, `cellActions`, `moveButton` (`npm run check` proves no caller remains).

Commands (each through runlog, label `natural-play 04 engineer`):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 04 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 04 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 04 engineer" --timeout 300 -- npm run content:check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 04 engineer" --timeout 600 -- npm run build
```

**Browser check.** Write `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step04-qa.mjs` (pattern: `river-step09-qa.mjs` in that folder: device matrix, blank-page click preflight that aborts WebKit with exit 3, `writes()` save counter, saves injected into `localStorage`). Build saves in Node through a vite lib bundle as `reports/river-fishing/step09-build.mjs` does, with `root` set to `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`. Serve with `npm run build && npm run preview -- --port 4174 --strictPort` (another free port if taken; **never 4173**). Run as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node /Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step04-qa.mjs`. Matrix: Pixel 7 Chromium and iPhone 13 WebKit; 390 × 844, 375 × 667 and 320 × 568; furigana on and off; reduced motion on. Checks:

- New game (fresh save past onboarding, or the fixture at `choose` with `metMugi`): choose a packet → bar visible, こて `data-suggested`; dig the opening cell with こて (one save); 種 → held at once; sow (one save), the `plant` note shows, じょうろ suggested; water → `plantedOpening`, the street opens. Next day (playtest offset or a save built for `plantedOn + 1`): じょうろ on the opening cell → puddle line; 届ける delivers.
- A delivered save with seeds: dig, sow and water two more plots with tools; a save with a ripe plant: tap it with no tool → harvest line and どんぐり; tap another ripe plant with じょうろ held → harvest, じょうろ still pressed.
- Double tap (two clicks ~50 ms apart) on an empty cell with こて → exactly one save and one hole (AC14).
- Keyboard only (AC13): Tab to こて, Enter, Tab to a cell, Enter digs, Escape puts the tool down; harvest a ripe plant with Enter and no tool; `#board-status` text changes after each.
- Layout: at 375 × 667 the board's bottom and the whole tool bar are within the viewport after scrolling the board into view (`getBoundingClientRect` of the board top ≥ 0 and the bar bottom ≤ viewport height); no horizontal scroll at 320 px; every tool button ≥ 56 × 56 px and every other target ≥ 44 × 44 px.
- No page errors. Screenshots per combo to `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/reports/natural-play/` (never the working tree). Stop the preview server you started.

If the WebKit preflight fails (display asleep), record it and rerun under `awake.sh`; do not treat a first-click miss as an app bug.

## 6. Completion criteria

- [ ] Tool bar, held/fresh state, guarded acting cell taps, targets, suffixes, suggestion glow and idle line implemented per C4; seed sheet as kind picker with PD16; Escape order extended; lift into move mode.
- [ ] `act`, `cellActions`, `BoardAction`, `Outcome`, `moveButton`, `harvestLabels` and the plot action row removed; `cellButtons` returns decoration buttons only.
- [ ] View tests for every bullet in §5 written test-first (red run recorded, then green).
- [ ] `npm test`, `npm run check`, `npm run content:check`, `npm run build` green (runlog IDs recorded).
- [ ] Browser QA passes on Chromium and WebKit at 390 × 844, 375 × 667 and 320 × 568, furigana on/off, reduced motion on; evidence path recorded.
- [ ] Commit `Natural play 04: Tool bar and tool taps` on branch `natural-play` in the worktree, no attribution trailers, not pushed.
- [ ] Index row 04 updated to `done` with the commit hash; a log.md line with tiers, rounds, run IDs and test count.

## 7. Execution record

**Outcome.** C4 as written. `garden-view.ts` holds `held` and `fresh` (reset on a new day, on `choose`, in `leave()`, in `adoptedElsewhere()` and by the sprinkler). The tool bar (`.tool-bar`, `role="group"`, `aria-label="どうぐ"`) follows the board, before `#board-status`; こて, 種 and じょうろ are `button.tool[data-tool]` with `aria-pressed`, `data-held`, `data-suggested`; the sprinkler moved into it (visible label スプリンクラー, `aria-label` keeps 「スプリンクラーで 全部 水やり」, no `aria-pressed`). In move or placement mode the bar stays with every button `disabled`. Cell taps go through `tapCell`: move/placement → existing put-down; no tool on a non-ripe cell → `select` (unguarded); otherwise the tap guard, then `useTool` (`applyTool`). Targets get `data-tool-target` and the `toolSuffix` in their `aria-label`; ripe cells `data-ripe` when the board suggests a harvest; 納屋 `data-suggested` for `glow: "shop"`. Status priority: placement, move, pending line, held tool's pick line, front selection, selected cell, idle line (`toolCopy.idle`, or the opening's own line). The seed sheet is the kind picker (`aria-label` 「どの 種を まく？」, the status says it too), PD16 while planting. Escape: move, placement, decoration sheet, seed sheet, then the held tool. In `plot-board.ts`, `act`, `cellActions`, `BoardAction`, `Outcome`, `labels`, `harvestLabels`, `button`, `moveButton` and `moveCopy.start` are gone; `cellButtons(p, cell)` returns decoration buttons only; `toolCopy.alreadyWatered` now holds its own string.

**Tests.** New `src/garden-view-tools.test.ts` (40 tests, stub container per PD7: HTML read back, focus recorded by selector) covers every §5 bullet. `plot-board.test.ts` moved from `act`/`cellActions`/`moveButton` to `useTool`/`toolTargets`/`moveState` (tests only of removed functions dropped); `progress.test.ts` and `garden-view-adopt.test.ts` moved to `useTool` and tool taps. Mutation check: removing the guard in `tapCell` fails the AC14 test.

**Commands (runlog, label `natural-play-04-engineer`).** Baseline `npm test` #2235 (1730 passed). Red #2236 (`garden-view-tools.test.ts`: 38 failed, 2 passed). Green `npm test` #2246 (1769 passed), `check` #2240, `content:check` #2242, `build` #2247. Runs #2239 and #2241 failed only on step 03's property test timing out at 5 s while the machine was loaded (it takes about 3.7 s alone at the base commit too); it passed in #2246 unchanged. Final runs at the committed head are in the engineer's report.

**Browser (`.git/orchestrator/natural-step04-qa.mjs`, saves from `reports/natural-play/step04-build.mjs`, built on today's day number).** Preview on 4174, stopped after. Pixel 7 Chromium and iPhone 13 WebKit at 390 × 844, 375 × 667 and 320 × 568, furigana on and off, reduced motion on: 324/324 (new game dig/sow/water with tools, one save each, PD16, the plant note, じょうろ suggested, `plantedOpening`; next day the puddle with じょうろ and 届ける; two plots dug, sown from the sheet and watered, the last seed puts 種 down; double tap 50 ms apart = one hole, one save; harvest with no tool and with じょうろ held; keyboard; tool buttons ≥ 56 px, other targets ≥ 44 px; no horizontal scroll; board and bar fit together at 375 × 667; no page errors). Evidence: `.git/orchestrator/reports/natural-play/step04-results.json` and `step04-*.png`. Reduced motion off was not run (this step adds no animation).

**Found in the browser and fixed.** (1) Focus after a tool tap went to `<body>`: `[data-tool="…"]` also matched the board, which carries `data-tool` while a tool is held; the view now queries `button.tool[data-tool]` (unit expectations updated). (2) The dashed target outline was invisible: a cell's outline is painted under its positioned tile image, so it is drawn on `.cell-tile`, in light tints of the tool colours.

**Deviations and notes.** (a) The forced selection of the opening cell while planting is removed: the opening's idle lines (H24c, H25c) show only with nothing selected. (b) Keyboard: the bar follows the board (§4.1), so from こて the cells are reached with Shift+Tab; WebKit (like Safari's default) does not Tab to buttons, so its keyboard check focuses the cell directly. (c) Sowing the opening's only packet seed puts 種 down with H22, by the run-out rule. (d) In `planted`, the idle line follows `suggestion` (こて, H24d) where the old status showed the opening line; the opening line still shows as the result of the planting tap. (e) `planted` (first watering of a covered plot) says H14; `watered` says H15 when nothing is left to water, as the task says.

**For step 05.** `animate(cell, "dig" | "water" | "bounce")` is called from `applyTool` (dug → dig, planted/watered → water, everything else → bounce); targets are on `.cell-tile`'s outline; `.cell[data-ripe]::before` is the static sparkle; `.tool[data-suggested]` is a static ring.

**Review.** Reviewer (opus): clean after 1 round at `707f555` (runlog #2251 `npm test` 1769, #2252 `check`, #2253 `content:check`); decisions (a)–(d) accepted. Two follow-ups done in the review commit: (1) step 03's property test (`plot-board.test.ts`) now compares with plain checks and `JSON.stringify` and calls `expect` only on a mismatch, with an explicit 30 s timeout; the >1000 target and hint floors stay; it runs in about 0.5 s instead of about 0.9 s alone (3.7 s and timeouts under load before), and still fails when `judge` drops the seed-count check. (2) Nit: `tapCell` reuses `pickable`, so a tap with no tool on the undelivered ripe opening plant selects it (unguarded) instead of going through the guard to an H20b hint; new view test (red, then green). Runs: `npm test` #2254 (1770 passed), `check` #2255; final runs at the committed head are in the engineer's report.
