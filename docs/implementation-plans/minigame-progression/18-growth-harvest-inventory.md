# Step 18: Growth, harvest, もちもの and the garden quest

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.4, §4.5 (手帳), §5.6, §5.10, §A.3 · [Architecture](../../architecture/minigame-progression.md) §5.6

## 1. Identity and objective

**Step 18.** Make planted plots grow over visit days, let ripe plants be harvested, show the もちもの (inventory) dialog from the garden and from 手帳, add the derived `garden` quest, and let the review scenes water the plots. After this step slice 3 is shippable: a player can plant, water on later days, watch a plant go め → はっぱ → つぼみ → とれごろ, harvest it for a seed, and see every seed and tool they hold. Harvest どんぐり (step 19) and the trowel grant `quest:first-harvest` (step 20) are **not** part of this step.

## 2. Requirements and context

- **R17.** A growing plant advances one stage (め → はっぱ → つぼみ → とれごろ) on a visit day after it was watered. Plants never wither. A ripe plant can be harvested, which empties the plot and returns a seed.
- **R18.** **もちもの** lists seeds (with counts), tools and decorations. Seeds are spent by sowing and gained from quests, harvests and the shop.
- **AC8.** Watered on day P, a plant is め on P+1; unwatered on P+1, it stays め on P+2; watered on P+2, it is はっぱ on P+3. A plant left 30 days keeps its stage. A ripe plant harvests to an empty plot and +1 seed of its kind.
- **Growth rule (design §5.6, contract C14 `growPlots`).** Run in `resumeVisit` and on day change: for each `growing` plot with `growth < 4`, if `wateredOn !== null && wateredOn < day && wateredOn >= grewOn`, then `growth++` and `grewOn = day`. At most one stage per day. Unwatered plants wait (a "needs water" badge) and never wilt. A plant left for weeks advances at most one stage on return. Earliest harvest is four days after planting with daily watering. Stages: たね (growth 0, under soil) → め (1) → はっぱ (2) → つぼみ (3) → とれごろ (4).
- **Growth on arrival (§4.4).** Growth happens on arrival, not live: on the first garden render of a day, each plant that grew shows a one-time bounce (instant with reduced motion) and the line 「{n}つ 育ったよ！」.
- **PD11 (planner default).** 「{n}つ 育ったよ！」 has no saved flag: keep it in memory per page load and day; show it on the first garden render after `growPlots` reports growth (`grew > 0`), then not again that day in this page load.
- **Harvest (§4.4).** 「収穫 する」 (komatsuna, daikon) or 「花を つむ」 (flower, red-flower, blue-flower) on a ripe plot. It empties the plot (back to empty, no hole), `harvested++`, and gives +1 seed of the same kind. Lines: 「小松菜が とれたよ！ 種も 一つ とれた。」 or 「花を つんだよ！ 種も 一つ とれた。」 (use the seed's name for other seeds in the same pattern: `{name}が とれたよ！` for vegetables, `{name}を つんだよ！` for flowers; record the generated variants as `provisional` copy in the execution record). Slice 4 adds 「+3」 どんぐり and the first-harvest trowel; not here.
- **Cell labels and actions (§4.4 table).** growing not watered today: label め / はっぱ / つぼみ, action 「水を やる」 (plus 「植え替える」 later with こて, step 22); growing watered today: same plus a dark-soil tint and the disabled 「今日は もう 水を あげたよ」; ripe: label とれごろ, action 「収穫 する」 / 「花を つむ」. A "needs water" pixel badge (not an emoji) marks growing plots not watered today. Cell accessible name 「{n}番：{状態}」, e.g. 「3番：小松菜、葉っぱ、水が ほしい」.
- **もちもの (§4.4).** A button 「持ち物」 in the garden action area opens a `<dialog>` with three sections: **たね** (packet art, name in ruby, count; seeds with 0 not listed), **どうぐ** (じょうろ always; スプリンクラー and こて when owned), **かざり** (owned decorations, with 「飾っている」 when placed). It is read-only; actions happen on the board. The 手帳 おもいで fold also gets a 「持ち物」 row that opens the same dialog, so the inventory is visible from anywhere. Keyboard: focus moves into the dialog on open, Escape and a close button close it, focus returns to the opener. Copy: §A.3 「持ち物 ・ 種 ・ 道具 ・ 飾り ・ 飾っている」.
- **Garden quest (§4.5 手帳).** `garden` 「畑の 世話」: `new` when any plot can be watered today or is ripe (status 「水が ほしい 畑が {n}つ」, or 「とれごろの 畑が あるよ」 when a plot is ripe and none needs water — when both, prefer the water status); hidden otherwise. Target `{ place: "garden" }`. Icon `garden`. Priority after `brush` (C8 order `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`; `shop` arrives in step 21). The opening plot does not count while the `sprout` scene is active (the scene owns its watering). Copy §A.3: 「はたけの せわ ・ 水(みず)が ほしい はたけが {n}つ ・ とれごろが あるよ」.
- **Review scenes (§4.4).** `reviewDry`'s correct 「水を やる」 also waters every growing plot not yet watered today (「はたけに みずを すこし あげたよ。」 already says so). `reviewWet`'s 「じょうろを おいておく」 counts as rain watering: every growing plot gets `wateredOn = day`. No other review behaviour changes (evidence, scheduling and replies stay).
- **Scene crop (§5.1 neighborhood.ts).** The garden scene art in `renderPlace` draws its crop from the opening plot (`openingPlot(garden)`): its seed and growth pick the sprite (none at growth 0 or when the plot is gone after harvest).
- **Art (§5.10).** Per seed: leaf (はっぱ), bud (つぼみ), ripe (とれごろ) sprites; existing `sprout_*` reused for め; existing `gift_flower` / `gift_komatsuna` reused for flower and komatsuna ripe if they read well at cell size (40 px sprite in a ~66–80 px cell). Needs-water badge. All through `art/*.sprite.toml`.
- **Quality.** Japanese UI; ruby on player-facing kanji; tap targets ≥ 44 px (actions ≥ 48 px per §4.4); 320 × 568 and 390 × 844 with no horizontal scroll; reduced motion makes the bounce instant; colour is never the only signal (the watered tint is backed by the disabled label, the badge by the cell name).

## 3. Dependencies and prerequisites

- **Step 17 (board):** the 4×3 board in `src/garden-view.ts`, cell selection, the contextual action row, dig/sow/cover/water/fill, seed picker, the opening flow, plot tile sprites. This step adds growing-stage rendering, harvest and the dialog to that view.
- **Step 16, contract C14 (copied unchanged)** — `src/garden.ts`, `src/progress.ts`:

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

  Step 16 may already have implemented `growPlots` and stubbed or implemented `harvest`; this step owns `harvest` (if absent, add it with the C14 signature) and wires `growPlots` into the app. `harvested` is already in `isBehind` (step 16).
- **Step 15, contract C13 (consumed parts, copied unchanged)** — `src/catalog.ts`, `src/rewards.ts`:

```ts
// catalog.ts
export type CatalogId = SeedId | ToolId | DecorationId;
export interface CatalogEntry { id: CatalogId; kind: "seed" | "tool" | "decoration"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null }   // name is ruby HTML from §A.4
export const catalog: Record<CatalogId, CatalogEntry>;            // prices design §5.8
// rewards.ts (step 15)
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null;   // null when already granted or unknown
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
export function seedCount(p: Progress, seed: SeedId): number;
export function addSeeds(p: Progress, seed: SeedId, count: number): void;
export function takeSeed(p: Progress, seed: SeedId): boolean;
```

  `rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`. `harvest` adds the seed through `addSeeds`, never by writing `inventory` directly. IDs from C3: `seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"]`, `toolIds = ["sprinkler", "trowel"]`, `decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"]`. The watering can is not stored: the dialog always shows じょうろ.
- **Step 14, contract C12 (copied unchanged)** — `src/garden-view.ts`:

```ts
export interface GardenViewDeps { current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void }
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }
export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView;
```

  Deps may be extended additively (for example an `openInventory` callback shared with 手帳).
- **Step 08, contract C8 (copied unchanged)** — `src/quests.ts`:

```ts
export type QuestTarget = { place: Place } | { brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }
  | { trial: "run" } | { trial: "errand" };
```

  `brush` entry: visible once the street is open; `new` while `remaining.due + remaining.fresh > 0` (status 「今日は あと {n}枚」), `tomorrow` otherwise; never `done`; no chips; target `{ brush: "study" }`. `QuestEntry.chips` is removed. Steps 18 and 21 add `garden` and `shop` (`QuestId` grows; priority `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`).

**Existing code (inspected at `e01fb12`, before this plan):** `src/main.ts` `resumeVisit()` runs `promoteGarden` and the review pick; `refreshDay()` calls `resumeVisit()` on a day change and persists when it returns true; `handleSceneAction` handles `reviewDry`/`reviewWet` replies (`water`: 「はたけに みずを すこし あげたよ。」, `leave`: 「じょうろは おいておいたよ。」) and calls `complete`. `src/neighborhood.ts` `renderPlace` draws the garden crop from the old `garden.stage`/`seed` (step 16 will have moved this to `opening`; this step switches it to the opening plot's growth), and the 手帳 おもいで fold is `#notebook-memories`. `src/quests.ts` derives every entry from `Progress`; `quests.test.ts` holds the first-route AC8 fixtures. Steps 14–17 move garden rendering into `src/garden-view.ts`; read the tree as it stands after step 17.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/garden.ts` (existing, v5 from step 16) | `harvest(p, cell, day)` per C14 if not already complete: only a `growing` plot with `growth === 4`; removes the plot; `harvested++`; `addSeeds(p, seed, 1)`; returns the seed, else `null` with no change. A pure helper for "can water today" (`growing` or `covered`, `wateredOn !== day`) and "ripe" is fine. `growPlots` per the rule in §2 (verify or fix step 16's version against AC8). |
| `src/main.ts` | `resumeVisit()` also applies `growPlots(progress.garden, day)` (after `promoteGarden`, so the opening plant becomes め in the same pass) and returns true when anything grew, so the result is persisted once. `refreshDay` already calls it. The playtest 「つぎの ひ」 button runs the same path. `reviewDry` correct `water` and `reviewWet` correct `leave` also water plots (see guidance) inside the same `complete` save. |
| `src/garden-view.ts` | Render growing plots with stage sprite, label, needs-water badge, watered tint; ripe action 「収穫 する」 / 「花を つむ」; harvest handler (one save, line in the plot status, cell becomes empty and selected-cell status updates); the 「{n}つ 育ったよ！」 line and bounce (PD11); the 「持ち物」 button and dialog. |
| `src/inventory-view.ts` (new, or inside `garden-view.ts`) | Builds the もちもの `<dialog>` from `Progress` (`catalog`, `seedCount`, `owns`, `placements`). Exported so both the garden and 手帳 open the same dialog. |
| `index.html` | A single `<dialog id="inventory" aria-labelledby="inventory-title">` if the dialog is static markup (engineer's choice). |
| `src/neighborhood.ts` | おもいで row 「持ち物」 opening the dialog; garden crop from `openingPlot(garden)` growth and seed. |
| `src/quests.ts`, `src/quests.test.ts` | `QuestId` gains `"garden"`; `questPriority` gains it after `brush`; rule and copy per §2. |
| `art/*.sprite.toml` → `src/assets/sprites/` | Leaf, bud and ripe sprites for each seed in `seedIds` (reuse `sprout_*` for め and `gift_*` for flower/komatsuna ripe where they read well; red-flower, blue-flower and daikon need their own — `daikon.sprite.toml` exists and may serve as ripe daikon); needs-water badge. |
| `src/garden.test.ts`, `src/progress.test.ts` (or `src/main`-free tests) | Tests below. |

### Guidance and invariants

- **One save per action.** Harvest, growth on resume and review watering each produce exactly one `persist()` (`saveUnlessBehind`). Growth is applied before render so a reload shows the grown stage; the bounce and line are cosmetic and in memory only.
- **Opening plot.** While `opening === "sprout"`, the opening cell's 「水を やる」 is the scene's water (puddle retry, step 17); the garden quest does not count it as needing water, and review watering skips it only while the `sprout` scene is active. Delivering already sets its `wateredOn = day` (step 16).
- **Review watering.** Write it as a pure helper in `garden.ts` (for example `waterGrowing(g, day): Garden` that sets `wateredOn = day` on every `growing` plot not watered today, never changing `covered` or `seeded` plots — review watering does not plant). Keep it distinct from step 22's `waterAll` (which also plants covered plots and needs the sprinkler).
- **Harvest frees the cell.** After harvest the cell is empty (no hole) and can be dug again. The opening plot may be harvested once `opening === "delivered"`; before then a ripe opening plot cannot be reached in practice (it is め at sprout time), but `harvest` must refuse while `opening !== "delivered"` for the opening cell to keep the story intact; after harvest `openingPlot` returns `undefined` and the scene crop shows nothing.
- **Dialog is read-only.** No buttons inside it except close. Seeds with count 0 are omitted; with no seeds the たね section shows 「種が ないよ。収穫 すると 種が とれるよ。」. Decorations section lists owned decorations (empty until slice 4) with 「飾っている」 when present in `placements`.
- **Quest is derived.** No new save field. Hidden (no entry) when nothing needs water and nothing is ripe, and before the street opens.
- **Exclusions.** No どんぐり, no `quest:first-harvest` trowel grant, no sprinkler, no trowel move, no decorations placement, no shop (steps 19–23). Do not change the scheduler, 習字 or trial code.

## 5. Verification

Write the tests first (Vitest, explicit `day` values, `memoryStorage()` where storage is involved).

- **AC8 growth sequence:** plant (water a covered plot) on day P → growth 0; `growPlots` on P+1 → め (1); not watered on P+1, `growPlots` on P+2 → still 1; water on P+2, `growPlots` on P+3 → はっぱ (2). Watered daily from P → ripe (4) on P+4 and not earlier.
- At most one stage per day: calling `growPlots` twice on the same day grows once; watering on day d and calling `growPlots(d)` does not grow (needs `wateredOn < day`).
- Absence: watered on P, `growPlots` on P+30 → exactly one stage; a further `growPlots(P+31)` with no watering → no change. No plot ever loses growth.
- Growth 4 stays 4.
- **Harvest:** ripe komatsuna in cell 3 → plot removed, `harvested` +1, `seedCount(p, "komatsuna")` +1, returns `"komatsuna"`; on growth < 4, on an empty cell, or on the opening cell before `delivered` → `null`, progress unchanged (deep-equal).
- `resumeVisit` path: a save with a watered plot loaded the next day is grown and persisted once; reload shows the grown stage.
- **Review watering:** `reviewDry` correct water sets `wateredOn = day` on all growing plots not watered today and leaves `covered`/`seeded`/`hole` plots unchanged; `reviewWet` correct leave does the same; neither touches the opening plot while the `sprout` scene is active.
- **Garden quest:** none when no plots; `new` with 「水が ほしい はたけが 2つ」 for two unwatered growing plots; 「とれごろの 畑が あるよ」 when only a ripe plot; hidden once all watered and none ripe; ordered after `brush`. All existing `quests.test.ts` fixtures (first-route AC8 rows and step 08 rows) give the same results.
- `isBehind`: a stale tab that has not harvested adopts a stored save with higher `harvested` (step 16 rule; add one test if absent).

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "18 engineer" -- npm test
$R run --label "18 engineer" -- npm run check
$R run --label "18 engineer" -- npm run build
$R run --label "18 engineer" -- npm run sprites:check
$R run --label "18 engineer" -- npm run content:check
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script under `$(git rev-parse --git-common-dir)/orchestrator/step18-qa.mjs`, against `npm run preview` after `npm run build`, mobile Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, reduced motion on and off), using `?playtest` and its 「つぎの ひ」 button:

1. From a fresh save, play the opening, plant the second packet, water it; advance a day → 「{n}つ 育ったよ！」 once, plants show め with the needs-water badge; reload → the plants keep their stage and nothing grows again (a reload is a new page load, so under PD11 the line itself may show once more; record what happens).
2. Water daily to とれごろ; harvest → line, cell empty, もちもの shows +1 seed.
3. もちもの from the garden and from 手帳 おもいで: three sections, じょうろ listed, focus moves in and returns on close, Escape closes.
4. 手帳 shows 「畑の 世話」 when water is needed and hides it after watering.
5. No horizontal scroll; action buttons ≥ 48 px; bounce instant with reduced motion.

Stop the preview server afterwards.

## 6. Completion criteria

- [x] `growPlots` and `harvest` behave per C14 and §2; growth wired into `resumeVisit`/`refreshDay` with one save.
- [x] Growing and ripe cells render with sprites, labels, badge and tint; harvest works from the board with the §A.3 lines.
- [x] もちもの dialog opens from the garden and 手帳 おもいで, read-only, accessible.
- [x] `garden` quest added with priority after `brush`; existing quest fixtures unchanged.
- [x] `reviewDry`/`reviewWet` water growing plots; garden scene crop follows the opening plot.
- [x] Sprites added through the pipeline; `sprites:check` passes.
- [x] All tests above pass; `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` pass (runlog IDs recorded); browser check passes on both engines and sizes.
- [x] Index row 18 set to `done` with the commit hash; commit `Step 18: Growth, harvest, もちもの and the garden quest`.

## 7. Execution record

**Engineer (sonnet), 2026-12-03.** Commit `3396cad, scene-crop redraw and records in the next commit`.

*Built.* `garden.ts`: `waterGrowing`, `harvest` refuses the opening cell until `delivered`, `evidence.reviewWet.day` joins the rain days (lazy, no `wateredOn` write). `progress.ts`: `growOnVisit` (promotion plus `growGarden`, returns changed cells); `main.ts` `resumeVisit` uses it, one save. `plot-board.ts`: `harvest` action and outcome, `harvestLine`, `growthLine`; `needsWater` is false for ripe plants and for every plot while the opening is `planted`/`sprout`. `quests.ts`: `garden` 「畑の 世話」 counts with `needsWater(…, gardenRain)`. New `inventory-view.ts` (dialog, static `<dialog id="inventory">`, 手帳 おもいで row `#open-inventory`, in the chrome mask), `plant-art.ts` (sprite per seed and stage; scene crop follows the opening plot). Harvest, 持ち物 and board buttons stay behind the 400 ms guard.

*Sprites (11 new, all via `art/`).* leaf_flower (shared by the three flowers), leaf_komatsuna, leaf_daikon, bud_flower, bud_red_flower, bud_blue_flower, bud_komatsuna, bud_daikon, ripe_red_flower, ripe_blue_flower, ripe_daikon, watering_can; palette gains `4`, `5` (blue). め reuses `sprout_*` (daikon uses komatsuna's), ripe flower and komatsuna reuse `gift_*`. `badge_water` already existed.

*Decisions and deviations (coordinator to check).*
1. Existing quest fixtures: F10 (day D+5) had a plant left dry for five days, which now correctly asks for 畑の 世話; the fixture waters it (`wateredOn = D + 5`). F4 (opening still `planted` on day D+1, never reached in play) is kept unchanged by making `needsWater` false while `opening` is `planted`. The three table assertions (titles, targets, priority) gained a `garden` row.
2. Ripe plants never ask for water; the only action on a ripe cell is the harvest (the step text left 「水を やる」 on a ripe plot undefined).
3. Quest title 「畑の 世話」 with ruby (the §A.3 hiragana form is the unruby'd version); statuses with ruby on 水, 畑.
4. The 「{n}つ 育ったよ！」 line replaces the opening's own 「…の めが でたよ。」 status on the sprout morning (the note and title still say it). After a reload the line is not shown again (growth is already saved), so nothing repeats.
5. 持ち物 button on the board only from `sprout` on (not while planting or on the planting day), to keep the guided opening uncluttered. 手帳 row is always there.
6. After harvesting the opening plant, `deps.render()` redraws so the scene crop disappears.
7. Harvest copy for other seeds (provisional): 「大根が とれたよ！ 種も 一つ とれた。」, 「赤い 花を つんだよ！ …」, 「青い 花を つんだよ！ …」. Decorations empty line 「まだ ないよ。」 (provisional). じょうろ has its own sprite.
8. A repeated `reviewWet` overwrites its evidence day. This is safe: growth runs on every page load (`resumeVisit` → `growOnVisit`), and a review needs a page load that day, so the earlier rain day is always applied before a later `reviewWet` replaces it; no promised growth day is lost (reviewer N1, `.git/orchestrator/reports/18-step18-reviewer-1.md`).
9. Red phase: the `garden.ts` tests (waterGrowing, opening-cell harvest, reviewWet) were run after the code was written; the other new tests were run red first.

*Verification (runlog).* Final `npm test` #990 (934 passed), `npm run check`, `npm run build`, `npm run sprites:check` and `npm run content:check` in #991, #992, #993, #994 (all exit 0). Browser: `.git/orchestrator/step18-qa.mjs` (growth over days 1–7 with ?playtest, rain, injected reviewDry and reviewWet, double-tap harvest, もちもの from garden and 手帳, quest count, reload, scene crop) on my preview (port 4842, stopped) at 390×844 and 320×568, reduced motion on and off: Chromium #983 233/233; WebKit iPhone 13 via awake.sh #984 233/233 (sanity click passed). Earlier runs #979, #980, #982 failed only on script bugs (offscreen tap at 320 px, string match, data-URI sprite names), fixed in the script. Screenshots: `/private/tmp/claude-501/s/214708789849/scratchpad/step18/`. Not verified: real devices.
