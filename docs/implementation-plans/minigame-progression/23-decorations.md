# Step 23: Decorations and placements

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §2.1 R22, §4.4, §4.5 "Decorations", §5.7, §5.8, §5.10, §8 A4, §A.4 · [Architecture](../../architecture/minigame-progression.md) §5.6

## 1. Identity and objective

**Step 23 (slice 4).** Let the player place owned decorations (かかし, ちょうちん, たぬきの おきもの, はなまるの ちょうちん) in an empty garden plot cell or at one of three house-front spots, move them, and put them away. Placed front-spot decorations are drawn in the garden scene art. After this step the garden board shows decoration cells, digging is blocked under a decoration, もちもの marks placed items 「飾っている」, and every placement is one save that survives reload and a second tab.

## 2. Requirements and context

- **R22 (decoration part).** Decorations (the かかし and others) are placed in an empty plot cell or one of three spots in front of the house, and can be moved or put away freely. No tool is needed to move decorations.
- **§4.5 Decorations.**
  - 「飾る」 on an empty cell opens a picker of **unplaced** owned decorations (art, name in ruby). Choosing one places it in that cell.
  - Three fixed **house-front spots** sit in the garden scene: 玄関の 横 (`door`), ポストの 横 (`post`), 塀の 前 (`fence`). They appear as small dashed outlines in the scene **only in placement mode**, each a 44 × 44 px button with its Japanese name as accessible name.
  - Placed at a front spot, the decoration is drawn in the garden scene art (part of the house the player sees on every garden visit).
  - 「動かす」 lets the player choose any free cell or free front spot; 「しまう」 returns it to もちもの.
- **§4.4 cell table.** An empty cell offers 「穴を 掘る」 and 「飾る」 (when at least one owned decoration is unplaced). A decoration cell shows its name under its sprite and offers 「動かす」, 「しまう」. Cell status line uses `{n}ばん：{状態}` (state = the decoration's name).
- **Placement invariant (§5.7).** A decoration appears at most once across `placements` (garden + front), only if owned; a cell with a placed decoration has no plot, and `dig` is refused there.
- **もちもの (§4.4).** The かざり section lists owned decorations, with 「飾っている」 when placed.
- **AC10 (decoration part).** A decoration placed in cell 3 blocks digging there until moved; one placed at the door shows in the garden scene.
- **A4.** Decorations are unique and placed only in the garden grid or the three house-front spots; other neighbourhood places come later through `placements[place]`.
- **Copy (§A.4, provisional, copy exactly; ruby via `ruby()`):** 飾(かざ)る ・ 動(うご)かす ・ しまう ・ 玄関(げんかん)の 横(よこ) ・ ポストの 横(よこ) ・ 塀(へい)の 前(まえ); item names かかし ・ ちょうちん ・ たぬきの 置物(おきもの) ・ 花丸(はなまる)の ちょうちん; 持(も)ち物(もの) 飾(かざ)っている. Planner default PD15: any missing art uses a labelled placeholder sprite checked by `sprites:check`.
- **Shared constraints (index).** Japanese UI with ruby via `ruby()`; tap targets ≥ 44 px; 320 × 568 and 390 × 844 with no horizontal scroll; instant state changes under `prefers-reduced-motion: reduce`; every swipe has a button (placement is tap-only); one `saveUnlessBehind` write per action through `persist()`; `rewards.ts` is the only writer of `placements`; pure modules import no DOM; `trial.ts` untouched.

## 3. Dependencies and prerequisites

- **Step 16 (C14), `src/garden.ts` and save v5 — copied unchanged:**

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
export function upgradeToV5(p: ProgressV4, day: number): Progress;   // design §5.11 table; drops brush.practice and SkillRecord.review
```

  `placements` already exists (empty `{ garden: {}, front: {} }`) and is validated by step 16. `dig`'s `blocked` argument exists; this step makes callers pass "a decoration is placed in this cell". Check whether step 16 also validates the invariant on load; if not, add it (see §4).

- **Steps 15, 19, 21 (C13), `src/catalog.ts` and `src/rewards.ts` — consumed parts copied unchanged:**

```ts
// catalog.ts
export type CatalogId = SeedId | ToolId | DecorationId;
export interface CatalogEntry { id: CatalogId; kind: "seed" | "tool" | "decoration"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null }   // name is ruby HTML from §A.4
export const catalog: Record<CatalogId, CatalogEntry>;            // prices design §5.8
// rewards.ts (step 15)
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
// rewards.ts (step 21)
export const shopOffers: readonly CatalogId[];
export function buy(p: Progress, id: CatalogId): boolean;
```

  From step 02 (C3): `export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId`, and `Inventory.decorations: DecorationId[]`. Decorations reach the inventory by `buy` (かかし 60, ちょうちん 40, たぬき 100) and by the `badge:collar-10` grant (はなまるの ちょうちん, step 20).

- **Step 22:** the trowel move mode and the board's mode handling in `garden-view.ts`; `move(p, from, to)` already refuses a `to` cell with a placed decoration (verify; if not, fix it here).
- **Step 14/17/18 (C12):** `mountGarden(actions, deps): GardenView` in `src/garden-view.ts` with `render()`, `handle(action, button)`, `refresh()`; the 4×3 board, selection, action row and もちもの dialog.

**Existing code (inspected at `e01fb12`; check the current tree):** `src/neighborhood.ts` `renderPlace` draws the garden scene (`case "garden"`: crop, door, post, hanging sheet) into `#destination-art` with `stage.innerHTML`; `image(src, className)` builds sprite `<img>`s. Sprites are built from `art/*.sprite.toml`.

## 4. Scope and implementation guidance

### Contract C13 additions (produce exactly this)

```ts
// rewards.ts (step 23)
export type FrontSpot = "door" | "post" | "fence";
export type Spot = { cell: number } | { front: FrontSpot };
export function place(p: Progress, id: DecorationId, spot: Spot): boolean;   // owned, free spot, no plot in cell; moves if already placed
export function unplace(p: Progress, id: DecorationId): boolean;
```

If step 16 already declared `FrontSpot` in `progress.ts`, export it from one place and re-export from the other; the name and literals stay as above. `rewards.ts` imports only types from `garden.ts` (no runtime cycle); read plots directly from `p.garden.plots`.

### Rules

- `place` returns false (and changes nothing) when: the decoration is not owned; the cell is outside 0–11; the cell has a plot; the cell or front spot already holds a **different** decoration. Otherwise it removes the decoration from any current spot and puts it in the new one (a move), returning true. Placing at its current spot is a no-op returning false.
- `unplace` removes it from wherever it is; false when not placed.
- Placing never changes `inventory` (placed items stay owned; もちもの derives 「飾っている」 from `placements`).
- Helper (exported or local, engineer's choice): `placedAt(p, spot)` and `spotOf(p, id)`.
- Garden actions: every `dig` call passes `blocked = p.placements.garden[cell] !== undefined`; `move` (trowel) and the sprinkler never touch decoration cells.
- Load validation: unknown decoration IDs are dropped by `sanitize` (existing rule); a placement of a decoration not owned, a duplicate placement, or a placement on a cell with a plot is dropped on load rather than rejecting the save (sanitize, not validate). Add tests.

### UI (`src/garden-view.ts`, `src/neighborhood.ts`, CSS)

- Empty cell action row: 「穴を 掘る」 and, when an owned decoration is unplaced, 「飾る」. 「飾る」 opens a picker sheet (same pattern as the seed picker) of unplaced decorations: sprite, ruby name, ≥ 44 px rows, 「やめる」. Choosing places it and closes the picker.
- Decoration cell: decoration sprite (24 × 32 drawn to fit the cell), name label, `aria-label` 「{n}番：{name}」; action row 「動かす」, 「しまう」. Tapping a decoration cell selects it like any cell.
- 「動かす」 enters **placement mode** (like the trowel move mode): status 「どこに 移す？」 (reuse §A.4 trowel copy), free cells get a dashed outline, the three front-spot buttons appear in the scene, action row shows 「やめる」. Tapping a free cell or free spot places it there; anything else does nothing; 「やめる」 exits.
- House-front placement: also reachable from 「飾る」? Default: the かざる picker places in the selected cell; to put a decoration at a front spot, the player places it then uses 「動かす」, **or** the picker offers the three front spots when opened from a placed decoration. Keep to the design: front spots are targets of placement mode only. Additionally, when the player has unplaced decorations and no free cell, 「動かす」 is the route; document any further shortcut in the execution record.
- Front spots in the scene: `renderPlace("garden")` draws each placed front decoration as an `image()` at its spot (CSS classes `scene-deco scene-deco-door|post|fence`, positioned to sit beside the door, beside the post, in front of the fence). In placement mode, empty spots render as `<button type="button" class="front-spot" data-front="door">` with a dashed outline, 44 × 44 px, accessible names 玄関の 横 / ポストの 横 / 塀の 前. The scene must expose a way for `garden-view.ts` to request placement mode rendering (for example a `renderPlace` option or a `neighborhood.setPlacementMode(on)` export — engineer's choice; record the export in the execution record). Scene buttons must not be covered by other scene elements and must fit at 320 px.
- 「しまう」 calls `unplace`; the cell becomes empty.
- もちもの かざり section: each owned decoration with 「飾っている」 when `spotOf` is non-null.
- Every action is one `persist()`. Reduced motion: no placement animation beyond an instant change.
- Placement mode and selection are not saved; reload returns to normal mode.

### Art (§5.10)

Sprites 24 × 32 in `art/`: `deco_scarecrow`, `deco_lantern`, `deco_lantern_hanamaru`, `deco_tanuki` (if step 21 already added any for the shop, reuse them). Wire `catalog[id].art` to them. Run `npm run sprites` and commit the generated PNGs.

### Exclusions

No decorations outside the garden board and the three front spots (A4); no free placement off the grid; no selling; no new save fields or version.

## 5. Verification

Write tests first (Vitest, `memoryStorage()`, explicit days).

**Unit tests (`src/rewards.test.ts`, `src/garden.test.ts`, `src/progress.test.ts`):**
- `place` succeeds for an owned decoration on an empty cell; refuses unowned, out-of-range cell, a cell with a plot (any stage, including a hole), and a spot held by another decoration; moving an already-placed decoration leaves it in exactly one spot; placing on its current spot returns false.
- `unplace` empties the spot and leaves `inventory` unchanged; returns false when not placed.
- AC10: decoration in cell 3 → `dig(g, 3, true)` returns the same garden; after `place` to cell 5, `dig` on 3 succeeds.
- `move` (trowel) and `waterAll` never touch a decoration cell.
- Sanitize on load drops an unowned placement, a duplicate placement and a placement over a plot; the rest of the save loads.
- Two tabs: a placement written in one tab, then a stale tab's unrelated action, behaves per the existing `isBehind` rules (no grant/wallet regression); record the result.

**Commands** (through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "23 engineer" -- npm test
$R run --label "23 engineer" -- npm run check
$R run --label "23 engineer" -- npm run build
$R run --label "23 engineer" -- npm run sprites:check
$R run --label "23 engineer" -- npm run content:check
```

**Browser check** (Playwright, script under `$(git rev-parse --git-common-dir)/orchestrator/step23-qa.mjs`, mobile Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, reduced motion on and off, against `npm run preview` after `npm run build`; seed a v5 save owning かかし and ちょうちん):
- Empty cell 3 → 「飾る」 → かかし → cell shows かかし; 「穴を 掘る」 is absent for cell 3; reload keeps it.
- 「動かす」 → front spots appear as 44 px buttons in the scene → choose 玄関の 横 → the scene draws かかし by the door; cell 3 is empty and diggable.
- 「しまう」 from the board (after moving back to a cell) empties it; もちもの shows かかし without 「飾っている」, then with it after re-placing.
- 「やめる」 exits placement mode; no horizontal scroll; screenshot each viewport.
Stop the preview server afterwards.

## 6. Completion criteria

- [ ] `place`, `unplace`, `FrontSpot`, `Spot` exported from `rewards.ts` exactly as in C13.
- [ ] Decoration cells, かざる picker, placement mode with front spots, scene drawing, しまう and もちもの 「飾っている」 work as above.
- [ ] Digging, trowel moves and the sprinkler respect decoration cells; load sanitizing keeps the invariant.
- [ ] Decoration sprites added and built; `sprites:check` passes.
- [ ] All tests and commands pass (runlog IDs recorded); browser check passes on both engines and viewports.
- [ ] Index row 23 set to `done` with the commit hash; commit `Step 23: Decorations and placements`.

## 7. Execution record
