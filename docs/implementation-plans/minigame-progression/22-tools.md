# Step 22: Sprinkler and trowel

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) R22, §4.4, §4.5 "Tools", §5.6, §5.8, §5.10, AC10, §A.4

## 1. Identity and objective

**Step 22.** Make the two garden tools work. The **スプリンクラー** (bought in the shop, step 21) waters every plot that can take water today in one tap. The **こて** (granted by `quest:first-harvest`, step 20) moves a growing or ripe plant to another empty plot with its stage, dates and watered state intact. Add the pure `waterAll` and `move` functions to `garden.ts`, the board UI for both, and the sprinkler and trowel sprites (plus the watering-can icon if step 18 did not add it). Decorations are step 23.

## 2. Requirements and context

- **R22 (tool parts).** The スプリンクラー waters every plot that can take water today in one tap. The こて moves a plant to another empty plot. (Decoration placement is step 23.)
- **§4.5 スプリンクラー.** When owned and at least one covered or growing plot has not been watered today, a button 「スプリンクラーで ぜんぶ 水やり」 appears above the board. One tap waters all of them: **covered plots become planted** (growing, as a normal `water` does), growing plots get `wateredOn = day`. It **skips seeded plots** (they would float) and **skips the opening plot while the opening scene is unfinished** (opening `planting`, and `sprout` while the sprout scene's watering-can note shows; during `sprout` the opening cell's own 「水を やる」 is the scene's puddle retry, §4.4 step 7). Feedback: 「{n}つの はたけに 水を あげたよ。」. The button is absent when the count would be 0.
- **§4.5 こて.** On a growing or ripe plot, 「うえかえる」 enters move mode: the status line says 「どこに うつす？」, empty cells get a dashed outline, and the action row shows only 「やめる」. Tapping an empty, unblocked cell moves the plant with its stage, dates (`plantedOn`, `wateredOn`, `grewOn`), growth and watered state. Tapping anything else does nothing. 「やめる」 leaves move mode with no change. The trowel is granted, never sold.
- **§4.4 edge cases.** The opening plot cannot be moved until `opening === "delivered"` (「うえかえる」 hidden or disabled on it before then). A full board's status line 「あいている ところが ないよ。しゅうかく するか、こてで うごかそう。」 already exists (step 17); with no empty cell, 「うえかえる」 is disabled. A cell with a placed decoration is not empty (blocks the move target); step 23 places decorations, so treat `placements.garden[cell]` as blocking now.
- **§4.4 cell action table.** 「うえかえる」 appears (with こて owned) on growing (watered or not today) and ripe plots.
- **AC10 (tool parts).** With the sprinkler, one tap waters all covered and growing plots not watered today and skips the opening plot while the opening is unfinished. The trowel moves a plant with its stage and dates intact.
- **Two tabs.** Each tap is one `persist()` (`saveUnlessBehind`). `waterAll` and `move` raise no monotonic counter; existing `isBehind` rules (grants, wallet, `srs.done`, `garden.sown`, `garden.harvested`) still apply. No new save fields.
- **Copy (§A.4, `provisional`, copy exactly):** 「スプリンクラーで ぜんぶ 水(みず)やり」, 「{n}つの はたけに 水(みず)を あげたよ。」, 「どこに うつす？」, 「やめる」, 「うえかえる」 (§A.3). Ruby via `ruby()`.
- **Art (§5.10).** Tools: sprinkler, trowel, watering-can icon, in `art/*.sprite.toml`, nearest-neighbour, drawn at cell or もちもの size. Step 21 may have added a placeholder sprinkler for the shop row (PD15); replace it with the real sprite here if so.

## 3. Dependencies and prerequisites

- **Step 16 (C14), copied unchanged:**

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
```

  Opening rules: `isStreetOpen(garden)` = `opening ∈ {planted, sprout, delivered}`; `promoteGarden` moves `planted` → `sprout` on a later day; `activeScene()` returns `plant` while `opening === "planting"` and the opening plot is seeded or covered, `sprout` while `opening === "sprout"`. Watering the opening plot when it becomes growing completes `plant` (`opening = "planted"`).

- **Step 15/19–21 (C13), consumed parts copied unchanged:**

```ts
export type CatalogId = SeedId | ToolId | DecorationId;
export const catalog: Record<CatalogId, CatalogEntry>;
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
// rewards.ts (step 23)
export type FrontSpot = "door" | "post" | "fence";
```

  `ToolId = "sprinkler" | "trowel"` (C3). `rewards.ts` imports only types from `garden.ts`; `garden.ts` may import `rewards.ts` (so `move` may call `owns`).

- **Step 14/17 (C12):** `mountGarden(actions, deps): GardenView` with `render()`, `handle(action, button)`, `refresh()`; deps are added additively. Step 17 built the 4×3 board, cell selection (`aria-pressed`, not saved), the contextual action row, and the `role=status` selected-cell line. Step 18 added growth, harvest, もちもの (which lists スプリンクラー and こて under どうぐ when owned). Step 20 grants the trowel on the first harvest; step 21 sells the sprinkler.
- **Inspected:** `src/garden.ts`, `src/garden-view.ts`, `src/rewards.ts`, `src/catalog.ts` as they stand after step 21 (read them first; the names above are the contract, internal helpers may differ).

## 4. Scope and implementation guidance

### Pure model (`src/garden.ts`), test-first

- `waterAll(g, day): { garden, count }`: for each plot that is `covered`, or `growing` with `wateredOn !== day`, apply the same transition as `water(g, cell, day)` (covered → growing with `plantedOn = wateredOn = grewOn = day`, `growth = 0`; growing → `wateredOn = day`). Skip `hole` and `seeded` plots. Skip the opening plot (`openingCell`) while `opening` is `"planting"` or `"sprout"`. Returns the same garden object and `count: 0` when nothing changes. Does not check ownership (the caller does); does not complete scenes.
- Watering a covered plot through the sprinkler never completes the opening (the opening plot is skipped while `planting`), so no `complete("plant")` path is needed.
- `move(p, from, to): boolean`: requires `owns(p, "trowel")`; a plot at `from` that is `growing` (any growth including ripe 4); `to` in 0..11, `to !== from`, no plot at `to`, no `placements.garden[to]`; and not the opening plot (`from === openingCell`) before `opening === "delivered"`. On success the plot keeps every field except `cell`; if it was the opening plot, `openingCell = to`. Returns false and changes nothing otherwise.
- Add a helper if useful, e.g. `waterableCount(g, day)` for the button's visibility; keep it pure.

### UI (`src/garden-view.ts`)

- Sprinkler button above the board, only when `owns(p, "sprinkler")` and `waterAll` would water ≥ 1. Tap → `waterAll`, `persist()` once, re-render, status 「{n}つの はたけに 水を あげたよ。」, short droplet shimmer per watered cell (instant with reduced motion). Guard double taps (the second tap finds count 0 and does nothing).
- 「うえかえる」 on growing/ripe plots when the trowel is owned (hidden without it; disabled with no empty cell or on the locked opening plot). Move mode is transient view state (not saved; a reload or day change leaves it): status 「どこに うつす？」, empty unblocked cells get a dashed outline and remain buttons ≥ 44 px, other cells are inert (`aria-disabled`), action row shows only 「やめる」. Tapping a valid cell → `move`, `persist()` once, exit move mode, select the destination. Keyboard: cells stay focusable buttons; Escape acts as 「やめる」.
- Accessible names: the dashed state must not be colour/outline only; append e.g. 「、ここに うつせる」 to empty-cell names in move mode (plan copy, provisional, record it in the execution record).
- While the sprout scene note shows, the opening cell's own 「水を やる」 remains the scene's puddle retry (unchanged from step 17).

### Art

- `art/sprinkler.sprite.toml`, `art/trowel.sprite.toml`, and `art/watering_can.sprite.toml` if absent, → `npm run sprites` → `src/assets/sprites/*.png`. Wire them into `catalog` entries (`art`) and the sprinkler button. Use the existing palette.

### Exclusions

No decorations or placement UI (step 23), no shop changes beyond swapping a placeholder sprite, no new save fields, no change to `trial.ts`.

## 5. Verification

Write the tests first (Vitest, explicit `day`, `memoryStorage()` where storage is involved).

**Unit tests (`src/garden.test.ts`):**
- `waterAll`: a garden with a hole, a seeded, a covered, a growing-unwatered and a growing-watered-today plot → count 2; covered becomes growing with `plantedOn = wateredOn = grewOn = day`, growth 0; the growing plot gets `wateredOn = day`; hole, seeded and watered-today plots are unchanged.
- `waterAll` skips the opening plot while `opening` is `planting` (covered) and `sprout` (growing, unwatered); waters it once `opening` is `delivered`.
- `waterAll` with nothing to water returns the same object and count 0; calling it twice on one day waters nothing the second time.
- `move`: refused without the trowel; refused onto an occupied cell, onto a cell with a placed decoration, onto the same cell, out of range, from an empty/hole/seeded/covered cell; refused for the opening plot before `delivered`, allowed after (and `openingCell` follows). A ripe plot (growth 4) moves. The moved plot deep-equals the original except `cell`.
- A follow-on `growPlots` after a move behaves exactly as without the move (dates preserved).

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "22 engineer" -- npm test
$R run --label "22 engineer" -- npm run check
$R run --label "22 engineer" -- npm run sprites:check
$R run --label "22 engineer" -- npm run build
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script under `$(git rev-parse --git-common-dir)/orchestrator/step22-qa.mjs`, against `npm run preview` after `npm run build`; mobile Chromium Pixel 7 and WebKit iPhone 13; 390 × 844 and 320 × 568; reduced motion on and off). Seed a v5 save in `localStorage["kanji-no-sanpo:save"]` with the sprinkler and trowel owned, `opening: "delivered"`, plots: covered, growing-unwatered, growing-watered-today, seeded, ripe. Check:
- The sprinkler button shows; one tap → status 「2つの はたけに 水を あげたよ。」 (the counts from the fixture), the button disappears, reload keeps the watered state; a double tap waters once.
- With `opening: "sprout"` and the opening plot unwatered, the sprinkler skips it.
- 「うえかえる」 on the ripe plot → 「どこに うつす？」, dashed empty cells, only 「やめる」; tapping an occupied cell does nothing; tapping an empty cell moves the plant (same sprite and label), persisted after reload. 「やめる」 cancels with no change.
- No sprinkler button and no 「うえかえる」 when the tools are not owned.
- No horizontal scroll; tap targets ≥ 44 px; no page errors. Stop the server.

## 6. Completion criteria

- [ ] `waterAll` and `move` exported from `src/garden.ts` exactly as in C14, with the tests above passing.
- [ ] Sprinkler button and こて move mode work as in §4.5, including the opening-plot rules.
- [ ] Sprinkler, trowel (and watering-can, if missing) sprites built; `npm run sprites:check` passes.
- [ ] `npm test`, `npm run check`, `npm run build` pass (runlog IDs recorded); browser check passes on both engines and both sizes.
- [ ] Index row 22 set to `done` with the commit hash; commit `Step 22: Sprinkler and trowel`.

## 7. Execution record
