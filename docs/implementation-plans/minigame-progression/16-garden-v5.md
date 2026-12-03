# Step 16: Garden v5 model and save v5

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.4, §5.6, §5.7, §5.11, §6 · [Architecture](../../architecture/minigame-progression.md) §5.6, §7

## 1. Identity and objective

**Step 16.** Replace the one-plot garden union with the v5 `Garden` (an opening story beat plus up to 12 plots), add its pure actions, and move the save to version 5: map every v4 garden stage, add `placements` and `notes`, drop the legacy `brush.practice` and `SkillRecord.review`, and extend `isBehind` with `garden.sown` and `garden.harvested`. **The player sees no change.** The existing single-plot opening UI (seed choice, cover, water, float, sprout, puddle, deliver, teacher invite, street opening) keeps playing identically on top of v5 until step 17 replaces it with the 4×3 board.

**Tier:** opus (save migration, cross-tab guard).

## 2. Requirements and context

- **R14–R17 (model part).** The garden is a fixed 4×3 grid (D7). Planting is dig → sow → cover → water; watering before covering makes the seeds float up. A growing plant advances one stage (め → はっぱ → つぼみ → とれごろ) on a visit day after it was watered and never withers. A ripe plant harvests to an empty plot and +1 seed. This step builds the model and the actions; the board UI is step 17, growth wiring and harvest UI step 18.
- **R16.** The opening `plant` scene keeps Mugi's note「土をかぶせて、水を少し。」, the same reading evidence, the same float retry, the same completion, the teacher's 習字 invitation and the street opening. The next-day sprout, the「今日は雨。水やりはお休み！」 note and delivering the seedling to Mugi all still work.
- **AC8 (model part).** Watered on day P, a plant is め on P+1; unwatered on P+1, it stays め on P+2; watered on P+2, it is はっぱ on P+3. A plant left 30 days keeps its stage. A ripe plant harvests to an empty plot and +1 seed of its kind.
- **AC11 (save part).** v1, v2, v3 and v4 fixtures (each garden stage, with brush ranks, sheets, a trial run, a passed badge) load into v5 without losing any listed field.
- **Design §6.** v5 is one-way, protected by the existing `:unreadable` backup. `brush.practice` and `review` were kept read-only for one version (v4) and are dropped now.
- **Design §5.6, actions** are pure, return a new garden (or the same object when not allowed), and enforce: one plot per cell; no plot in a cell with a placed decoration; `sow` takes one seed from inventory (through `rewards.ts`) and `sown++`.
  - `cover`: seeded → covered.
  - `water(cell, day)`: covered → growing with `plantedOn = wateredOn = grewOn = day`, `growth = 0`; growing → `wateredOn = day` if not already today; seeded → unchanged (the caller shows the float line).
  - `growPlots(garden, day)`: for each growing plot with `growth < 4`, if `wateredOn !== null && wateredOn < day && wateredOn >= grewOn`, then `growth++` and `grewOn = day`. At most one stage per day.
  - `harvest(cell)`: requires growth 4; removes the plot; `harvested++`; grants +1 seed of its kind.
  - `move(from, to)`: requires こて, an empty unblocked `to`, and not the opening plot before `delivered` (implemented in step 22; this step may leave it out or stub it, see §4).
- **Design §5.6, opening.** `isStreetOpen` = `opening ∈ {planted, sprout, delivered}`. Watering the opening plot when it becomes growing sets `opening = "planted"` and `plantedOn`, through `complete("plant")`. `promoteGarden`: if `opening === "planted"` and `day > plantedOn`, set `opening = "sprout"` and `place = "garden"`; `growPlots` makes the opening plant め in the same pass. Delivering sets `opening = "delivered"` and `wateredOn = day` on the opening plot. `activeScene()` returns `plant` while `opening === "planting"` and the opening plot is seeded or covered, and `sprout` while `opening === "sprout"`. The rainy-scene rule reads `opening` and `plantedOn` instead of `stage`.
- **Design §5.11, v5 migration** (maps `garden`, adds `placements: { garden: {}, front: {} }`):

| v4 `garden` | v5 |
| --- | --- |
| `choose` | `opening: choose`, no plots |
| `seeds` | `opening: planting`, plot in cell 8 `seeded`, `openingCell 8`; inventory gets the other seed |
| `covered` | as above with `covered` |
| `planted(plantedOn)` | `opening: planted`, `plantedOn` kept; plot 8 growing, growth 0, `wateredOn = grewOn = plantedOn`; other seed in inventory |
| `sprout` | `opening: sprout`; plot 8 growing, growth 1, `grewOn` = load day, `wateredOn null`; other seed |
| `delivered` | `opening: delivered`; plot 8 growing, growth 1, `grewOn` = load day, `wateredOn null`; other seed |

  `openingSeed` = the old `seed`. `story:first-packets` is recorded as granted for every migrated save past `choose`. `sown` = 1 when a plot exists. `quest:sprout` and `quest:paint` are not seeded, so slice 4 back-pays them. (A8: migrated saves put the opening plant in cell 8.) "The other seed" is the packet not chosen (`flower` ↔ `komatsuna`), ×1.
- **Design §5.11, validation.** New validators for every field (plot cells 0–11 and unique, growth 0–4, seeds known, counts ≥ 0, placements consistent). Unknown catalog IDs and grant IDs are dropped by `sanitize`, as unknown item IDs are today. The `:unreadable` backup path stays.
- **Design §5.11, two tabs.** `isBehind(next, stored)` also returns true when `stored.garden.sown` or `stored.garden.harvested` is higher (added to the v4 checks that run before the existing ones).
- **Plan defaults** (index "Planner defaults"):
  - **PD6:** v5 also adds `notes: { backPay: number | null }` (default `null`), so slice 4 needs no v6.
  - **PD13:** v4 kept the v3 garden union unchanged; only v5 maps it (this step).
  - **PD7:** `Seed` in `garden.ts` becomes `SeedId` from `catalog.ts` here.
- **Story grant on choose.** Choosing Mugi's first packet in a new game records grant `story:first-packets` through `rewards.grant`, which puts the chosen seed ×1 and the other ×1 into inventory (design §4.5 table). In this step's compatibility flow the chosen seed is then sown into cell 8 at once (`sow`, which takes it from inventory and sets `sown = 1`), so the inventory ends holding the other packet ×1 — the same end state as a migrated `seeds` save. The「もう 一つの 袋は ポケットに 入れたよ。」 line and the dig/pick-a-spot flow are step 17; do not show them here.

## 3. Dependencies and prerequisites

- **Step 02 (save v4), contract C3, copied unchanged:**

```ts
// src/catalog.ts (IDs only in step 02; entries added in step 15)
export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export function validGrantId(id: string): id is GrantId;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }

// src/progress.ts — Progress v4 = v3 fields with version: 4, plus
srs: SrsState; ranks: Ranks; grants: Partial<Record<GrantId, number>>;   // grant id → day granted
wallet: Wallet; inventory: Inventory;
// brush: BrushProgress gains study: Visit | null; `practice` is read only for migration and no longer written
export function upgradeToV4(p: ProgressV3, day: number): Progress;
```

  **`isBehind` additions (run before the existing rules), step 02:** `stored` has a grant ID `next` lacks; `stored.wallet.earned > next.wallet.earned`; `stored.wallet.spent > next.wallet.spent`; `stored.srs.done > next.srs.done`. Step 16 adds `garden.sown` and `garden.harvested`.

  v4 keeps the v3 garden union (`src/garden.ts` at `e01fb12`):
  `{ stage: "choose" } | { stage: "seeds" | "covered"; seed } | { stage: "planted"; seed; plantedOn } | { stage: "sprout" | "delivered"; seed }` with `seed: "flower" | "komatsuna"`. A v4 `Progress` type must stay available to the reader as `ProgressV4` (export it from `progress.ts` if step 02 did not), the same way `ProgressV2` is exported today.
- **Step 03:** `SkillRecord.review` is no longer written by anyone (contract C4); this step drops the field.
- **Step 14, contract C12 (`src/garden-view.ts`), copied unchanged:**

```ts
export interface GardenViewDeps { current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void }
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }
export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView;
```

  `main.ts` keeps scene notes, `complete`, `retry` and routing, and delegates garden rendering, the soil swipe, `waterSprout` and garden button handling to the view.
- **Step 15, contract C13 (the parts consumed here), copied unchanged:**

```ts
// catalog.ts
export type CatalogId = SeedId | ToolId | DecorationId;
export interface CatalogEntry { id: CatalogId; kind: "seed" | "tool" | "decoration"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null }   // name is ruby HTML from §A.4
export const catalog: Record<CatalogId, CatalogEntry>;            // prices design §5.8
export interface GrantSpec { items: { id: CatalogId; count: number }[]; acorns: number; line: string | null }
export function grantSpec(id: GrantId, p: Progress): GrantSpec | null;   // story:first-packets depends on garden.openingSeed
// rewards.ts (step 15)
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null;   // null when already granted or unknown
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
export function seedCount(p: Progress, seed: SeedId): number;
export function addSeeds(p: Progress, seed: SeedId, count: number): void;
export function takeSeed(p: Progress, seed: SeedId): boolean;
```

  `rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`. Note `grantSpec("story:first-packets", p)` reads `garden.openingSeed`, so set `openingSeed` **before** calling `grant` on choose. If step 15 implemented `grantSpec` against the v4 garden (`garden.seed`), update it here to read `openingSeed`.
- **Existing code (inspected at `e01fb12`; locations may have moved into `garden-view.ts` in step 14).** Readers of `garden.stage` / `garden.seed` / `plantedOn` that must switch to `opening` / `openingSeed` / `plantedOn` / the opening plot:
  - `src/street.ts` `isStreetOpen(garden)` (planted | sprout | delivered).
  - `src/progress.ts` `promoteGarden`, `readGarden` (v1/v2 reader), `normalize` (`metMugi` default from `garden.stage !== "choose"`), `readSave` v1 branch (`metMugi`).
  - `src/quests.ts` lines ~131–133: the `plant`/`sprout` rules read `stage` and `plantedOn` (planted on the same day → `tomorrow`, delivered → `done`).
  - `src/neighborhood.ts` `renderMap` (`has-letter` on the garden pin while `stage === "sprout"`) and `renderPlace("garden")` (scene crop: sprout sprite while `sprout`, gift sprite while `delivered`, by `seed`).
  - `src/main.ts` `showSaveStatus` (`stage === "choose"`), `activeScene()` (`plant` for seeds/covered, `sprout` for sprout), the rainy rule in `renderView` (`garden.stage === "sprout" || (garden.stage === "planted" && garden.plantedOn === day)`), `talkToMugi` replies keyed by stage (`seeds`, `covered`, `planted`, `sprout`, `delivered`), `handleSceneAction` (`tendGarden` for cover/water; sprout deliver sets `delivered`), the seed-choice click (`stage === "choose" && metMugi`), the soil swipe (`stage === "seeds"`).
  - `src/garden-view.ts` (step 14): `renderGarden` and `plotArt` keyed by stage, messages per stage.
  - Tests and fixtures that build gardens: `src/test-support/fixtures/saves.ts`, `progress.test.ts`, `quests.test.ts`, `street.test.ts`, `evidence-wiring.test.ts` and any other test constructing `garden: { stage: … }`.

## 4. Scope and implementation guidance

### Contract C14 (produce exactly this; `harvest`, `waterAll`, `move` bodies may land in steps 18 and 22)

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

`FrontSpot` is `"door" | "post" | "fence"` (C13, step 23). Define the type now (in `rewards.ts` or `catalog.ts`, exported, so step 23 reuses it) because the v5 `placements` shape needs it; placements stay empty until step 23.

### Files

| File | Change |
| --- | --- |
| `src/garden.ts` (existing) | Replace the union and `tendGarden` with C14 types, constants and pure actions. `sow` and `harvest` take `Progress` because they touch inventory through `rewards.ts` (`takeSeed`, `addSeeds`). `harvest` may be implemented now (tested) or left for step 18; `waterAll` and `move` may be omitted until step 22 — whichever you choose, record it and do not export a stub that silently does nothing. Add `newGarden(): Garden` (`opening: "choose"`, nulls, no plots, counters 0) and `validGarden(value): boolean`. |
| `src/progress.ts` (existing) | v5 `Progress`; export `ProgressV4`; `newProgress()` returns v5; `upgradeToV5`; `readSave` reads v1/v2/v3/v4 → v5 and validates v5; `validV5`; `sanitize` also drops unknown seed IDs from inventory and unknown IDs from placements; `isBehind` adds the `sown`/`harvested` rules; `promoteGarden` on `opening` (it also runs `growPlots` so the opening plant becomes め in the same pass). v1/v2 legacy readers keep building the old union internally and then go through v3 → v4 → v5. |
| `src/learning.ts` (existing) | Drop `review` from `SkillRecord` and from `validLearning` for v5 (v4 saves with `review` must still read: strip it in `upgradeToV5`, not by rejecting). Remove the `scheduleReview` import if unused. |
| `src/brush.ts` (existing) | Drop `practice` from `BrushProgress` and `validBrush` for v5 (strip in `upgradeToV5`; `migrateLearning` and `upgradeToV4` still read it from older saves — keep a local legacy type for them). |
| `src/street.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts`, `src/garden-view.ts` (existing) | Switch every reader listed in §3 to `opening`, `openingSeed`, `plantedOn` and `openingPlot`. See "Compatibility" below. |
| `src/rewards.ts`, `src/catalog.ts` (step 15) | Export `FrontSpot`; ensure `grantSpec("story:first-packets", p)` reads `garden.openingSeed`. |
| `src/test-support/fixtures/saves.ts` | Add v4 fixtures (one per old garden stage, with brush ranks and sheets, an active trial run, a passed badge, `srs` cards, grants, wallet) and v5 fixtures (fresh; opening mid-planting; delivered with two plots, one ripe; placements empty; `notes.backPay` set). Keep every existing fixture. |
| `src/garden.test.ts` (new), `src/progress.test.ts`, `src/quests.test.ts`, `src/street.test.ts` and other affected tests | Tests in §5. Update existing tests that construct the old union to the v5 shape without weakening what they assert. |

### Compatibility: the existing opening UI on top of v5

Until step 17, the player must see exactly what they see today. Map the old UI onto the model:

| Old UI state | v5 state |
| --- | --- |
| seed choice (`choose`) | `opening: "choose"`, no plots |
| 「たねを はたけに おいたよ。」 + cover/water buttons (`seeds`) | `opening: "planting"`, opening plot (cell 8) `seeded` |
| `covered` | `opening: "planting"`, opening plot `covered` |
| `planted` (teacher invite, street opens) | `opening: "planted"`, opening plot `growing`, `plantedOn = day` |
| `sprout` (watering-can note, water → puddle, deliver) | `opening: "sprout"`, opening plot growing |
| `delivered` | `opening: "delivered"` |

- **Choosing a packet.** Set `opening = "planting"`, `openingSeed = chosen`, `openingCell = 8`; `grant(p, "story:first-packets", day)` (chosen ×1, other ×1); dig cell 8 and `sow(p, 8, chosen)`; one `persist()`. No new copy; title and messages as today.
- **Cover / soil swipe.** `cover(g, openingCell)`. **Water.** `water(g, openingCell, day)`: `"float"` → today's float line and `markAttempt(…, "retried")`; `"planted"` → set `opening = "planted"`, `garden.plantedOn = day`, then `complete("plant", "")` exactly as today.
- **Sprout scene.** Wrong answer → today's puddle retry (no change to the plot). 「むぎに 苗を届ける」 → `opening = "delivered"` and the opening plot's `wateredOn = day` (counts as rain watering), then `complete("sprout", "")`. Keep today's delivered message; the new「残りは きみの 畑で…」 line is step 17.
- **Messages, art and replies.** `plotArt`, the plot messages, `talkToMugi` replies and the scene crop derive their old key from `opening` and the opening plot stage: planting+seeded → `seeds`, planting+covered → `covered`, then `planted` / `sprout` / `delivered`. A small private helper (`legacyStage(garden)`) in `garden-view.ts` is fine; it is removed in step 17. Do not export it from `garden.ts`.
- **Rainy rule.** `rainy = !dryReview && (opening === "sprout" || (opening === "planted" && garden.plantedOn === day))`.
- **Neighborhood.** `has-letter` while `opening === "sprout"`; scene crop from `openingSeed` and `opening` (sprout → `sprout_*`, delivered → `gift_*`).
- **Quests.** `plant`/`sprout` rules read `opening` and `garden.plantedOn` with the same outcomes as today (planted on the same day → `tomorrow`; delivered → `done`). Every existing quest fixture (first-route AC8 fixtures F1–F8 and later rows) must give the same states.
- **`metMugi` default** in `normalize` and the v1 branch: `opening !== "choose"` after mapping (the old rule, same result).
- Growth is **not** wired into `resumeVisit` or `refreshDay` here (step 18), except the `growPlots` call inside `promoteGarden` that makes the opening plant め on the sprout day.

### Guidance and invariants

- **Validation rejects, never repairs:** `opening` literal; `openingCell` null when `opening === "choose"`, otherwise 0–11 (a migrated or new opening always has its plot there until a later step's harvest or move); `openingSeed` null iff `opening === "choose"`; plots: `cell` integer 0–11 and unique, `stage` literal, `seed` null only for `hole` (and a known seed otherwise), `growth` 0–4 and 0 unless `growing`, `plantedOn`/`wateredOn`/`grewOn` safe integers or null (non-null for `growing`), at most 12 plots; `sown`, `harvested` safe integers ≥ 0; `placements.garden` keys 0–11, values decoration IDs, no plot in a placed cell, each decoration at most once across `garden` and `front`, only if owned; `front` keys in `FrontSpot`; `notes.backPay` null or a day. A rejected v5 save throws, so `main.ts` backs it up and shows the existing unreadable message.
- **Sanitizing is separate:** unknown seed IDs in `inventory.seeds`, unknown decoration/tool IDs, unknown grant IDs, and placements naming unknown or unowned decorations are dropped, not rejected (same pattern as `knownItem`).
- **Purity.** `garden.ts` actions never mutate their input `Garden`; `sow`/`harvest` mutate the `Progress` they are given (like `trial.ts` rules). No DOM, no `main.ts` import. `rewards.ts` never imports `garden.ts` at runtime.
- `dig` refuses a cell that has a plot or is `blocked` (the caller passes whether a decoration sits there). The model has no opening restriction on other cells; the opening lock (「まずは 一つ 植えてみよう」) is a UI rule in step 17.
- `water` on a growing plot already watered today returns `"none"` and the same object. `water` on a hole or empty cell returns `"none"`.
- `readSave` must not write to storage. `upgradeToV5` does not mutate its input.
- `isBehind`: add `stored.garden.sown > next.garden.sown` and `stored.garden.harvested > next.garden.harvested` alongside the v4 rules, before the existing badge/chapter/trial rules.
- Keep `kanji-no-sanpo:furigana`, `:sound` and the playtest clock keys untouched.
- **Exclusions:** no board UI, no dig/pick-a-spot flow, no pocket line, no seed picker, no もちもの, no growth on visits, no harvest UI, no どんぐり, no shop, no decorations UI (steps 17–23).

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, no wall clock).

**`src/garden.test.ts`:**
- Every action's allowed and refused transitions: `dig` (empty → hole; occupied or blocked → same object), `fill` (hole → empty; other stages refused), `sow` (hole + seed in inventory → seeded, seed count −1, `sown++`; no seed or not a hole → false, nothing changed), `cover` (seeded → covered; others refused), `water` (seeded → `"float"` and unchanged; covered → `"planted"` with `plantedOn = wateredOn = grewOn = day`, growth 0; growing → `"watered"`; growing watered today → `"none"`).
- AC8 growth sequence: watered on P → growth 1 on P+1; unwatered on P+1 → still 1 on P+2; watered on P+2 → growth 2 on P+3. `growPlots` twice on the same day grows at most once. A plant left 30 days unwatered keeps its stage. Growth stops at 4.
- If implemented here: `harvest` at growth 4 empties the plot, `harvested++`, +1 seed of its kind; at growth < 4 returns null.
- One plot per cell; at most 12 plots.

**`src/progress.test.ts`:**
- **AC11:** v1 (each loadable stage), v2, v3 and v4 fixtures (each garden stage `choose`, `seeds`, `covered`, `planted`, `sprout`, `delivered`; with brush ranks and sheets, an active trial run, a passed badge) load to `version: 5`; the garden matches the §2 table row exactly (cell 8, growth, `wateredOn`/`grewOn` = `plantedOn` or load day, `openingSeed`, other seed ×1 in inventory, `story:first-packets` in `grants` past `choose`, `sown` 1 when a plot exists); every other listed field is deep-equal to the source (`street`, `evidence`, `reviews`, `raincoat`, `paint`, `mailbox`, `homeDoor`, `brush` drafts/sheets/hanging/study, `ranks`, `srs`, `daily` (C16, optional: absent stays absent), `learning` minus `review`, `trial`, `trials`, `badges`, `errand`, `wallet`, other grants); `brush.practice` and every `review` are gone; `placements` empty; `notes.backPay` null. `quest:sprout` and `quest:paint` are not in `grants`.
- v5 round-trip: `writeProgress` then `readSave` is deep-equal.
- Invalid v5 rejected (throws): duplicate plot cell, cell 12, growth 5, `growing` with null `plantedOn`, `seed: null` on a `seeded` plot, decoration placed on a cell with a plot, a decoration in two places, negative `sown`.
- Sanitizing: an unknown seed ID in inventory, an unknown grant ID and a placement naming an unknown decoration are dropped; the save still loads.
- `isBehind`: stored `sown` higher → true; stored `harvested` higher → true; a stale tab that sows (sown 1 vs stored 2) adopts the stored save through `saveUnlessBehind`.
- `promoteGarden`: `planted` on day P, called on P → false; on P+1 → `opening: "sprout"`, `place: "garden"`, opening plant growth 1.
- Unreadable save: a corrupt v5 string is backed up under `:unreadable` once (existing helper still wired).
- Furigana and sound keys are byte-identical after load + write.

**Readers:**
- `street.test.ts`: `isStreetOpen` true for `planted`, `sprout`, `delivered`; false for `choose`, `planting`.
- `quests.test.ts`: every existing fixture (first-route AC8 fixtures and later rows) converted to v5 gives the same states and statuses as before.
- A test (or the existing evidence-wiring test) that the compatibility opening flow reaches `complete("plant")` once with the same evidence and retry flag when watering first, then covering, then watering.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "16 engineer" -- npm test
$R run --label "16 engineer" -- npm run check
$R run --label "16 engineer" -- npm run build
$R run --label "16 engineer" -- npm run content:check
```

`model-regressions.mjs` and `kanken10-browser-qa.mjs` in `.git/orchestrator/` are expected to break on garden stages from this step on (index shared constraints); do not edit them, and note in the execution record what fails.

**Browser check** (Playwright, mobile Chromium and WebKit, 390 × 844 and 320 × 568, against `npm run preview` after `npm run build`; script and screenshots under `$(git rev-parse --git-common-dir)/orchestrator/`, e.g. `step16-qa.mjs`):
- Fresh save: greeting → choose はな → cover/water buttons appear as today → water first → float line → cover (button, and once via the soil swipe) → water → 「はなの たねを うえたよ。むぎが にっこり。」, teacher invite, street opens. Reload at each step resumes at the same state.
- `?playtest` 「つぎの ひ」: the garden pin shows the letter, the sprout scene shows the watering-can note; water → puddle; deliver → today's delivered message; rain shows on the planted day and the sprout day as today.
- Each v4 fixture (choose, seeds, covered, planted, sprout, delivered) pasted into `localStorage["kanji-no-sanpo:save"]` loads, renders the same garden screen as on step 15, and after one action saves `version: 5`. Repeat one fixture under the playtest key.
- A corrupt v5 string shows the unreadable message and leaves the `:unreadable` copy.

## 6. Completion criteria

- [ ] Contract C14 exported as written (types, constants, `plotAt`, `openingPlot`, `dig`, `fill`, `sow`, `cover`, `water`, `growPlots`, `upgradeToV5`; `harvest`/`waterAll`/`move` either implemented and tested or explicitly left to steps 18/22 and noted), `ProgressV4` exported, `FrontSpot` exported for step 23.
- [ ] Save v5 reads v1–v4, validates, sanitizes, round-trips; `brush.practice` and `SkillRecord.review` dropped; `placements` and `notes.backPay` added.
- [ ] `isBehind` has the `sown`/`harvested` rules, tested.
- [ ] Every reader of the old `garden.stage` switched; the opening plays identically in the browser on Chromium and WebKit at both sizes; quest fixtures unchanged.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Index row 16 set to `done` with the commit hash; commit `Step 16: Garden v5 model and save v5`.

## 7. Execution record

**Engineer (opus), 2026-12-03.** Built on `b64cab6`; `ae7ce77` (docs only: step 07c plan, feedback cleared) landed on the branch mid-step and touches no step-16 file.

*What changed.* `src/garden.ts` is the C14 model: types, `gridCells`, `doorstepCells`, `newGarden`, `plotAt`, `openingPlot`, `dig`, `fill`, `sow`, `cover`, `water`, `growPlots`, **`harvest` (implemented and tested now)**, `validGarden`. `waterAll` and `move` are **not exported** (step 22). `progress.ts`: `Progress` v5 (`placements`, `notes`), exported `ProgressV4` and `LegacyGarden`, `upgradeToV5`, `validV5` (garden, placements, notes; brush and learning must lack `practice`/`review`), `sanitize` drops placements naming unknown or unowned decorations, `isBehind` adds `garden.sown`/`garden.harvested` after the v4 rules and before the badge rules, `promoteGarden` on `opening` (runs `growPlots`). `brush.ts`/`learning.ts`: `practice`/`review` leave the v5 types; `LegacyBrush`, `LegacySkillRecord`, `LegacyLearningState` keep them for the v3/v4 readers; `validBrush(value, legacy = false)` and `validLearning(value, legacy = false)`. `catalog.ts` exports `frontSpots`/`FrontSpot`; `rewards.ts` re-exports `FrontSpot`. `grantSpec("story:first-packets")` needed no change (it already returns both packets whatever was chosen). Readers switched: `street.ts`, `quests.ts`, `neighborhood.ts`, `main.ts`, `garden-view.ts`.

*Compatibility opening.* `garden-view.ts` exports `legacyStage(garden)` (also used by `main.ts` `talkToMugi`) and three compat helpers, `chooseOpening`, `tendOpening`, `deliverOpening`, which the view calls and the unit tests drive (no DOM in Vitest). Step 17 removes all four. `refresh()` is now a true render-in-place: it sets the scene title for the plant/sprout stages (render() already sets the others) and is used after a cover (was `deps.render()`); carried-in reviewer note from step 14 done. The rewards "two tabs" test lost its vacuous `adopted ?? stored` line and gained the case where tab B lacks tab A's grant (`isBehind(b, storedAfterA)` true, B adopts); carried-in note from step 15 done.

*Deviations and assumptions.*
1. **Migrated `sprout`/`delivered` plot `plantedOn` = load day − 1.** The v4 union kept no date past `planted`, the design table leaves it open, and validation requires a growing plot to have `plantedOn`. `garden.plantedOn` stays null for these (only `planted` reads it).
2. `validGarden` also requires `plantedOn`/`wateredOn`/`grewOn` to be null on non-growing plots and `garden.plantedOn` non-null while `opening === "planted"` (rejects, never repairs).
3. The `metMugi` default in `normalize` and the v1 branch still reads the legacy `stage` before mapping (same result as `opening !== "choose"`).
4. Test-first order: `garden.test.ts` was red first (#811, #812). `progress.ts` was written before its v5 tests; to show the tests bite I ran four mutations (no story grant, `practice` kept, no `sown` rule, sprout plot dated load day): 8, 21, 3 and 5 failures, then restored.
5. Existing tests converted without weakening: v3 → v4 assertions now call `upgradeToV4` directly (readSave goes on to v5 and is covered by the new AC11 tests); `review: null` expectations became "no `review` property"; quest/trial fixtures build v5 gardens with `src/test-support/fixtures/gardens.ts` (not through the migration).

*Verification (runlog).* Baseline `npm test` #810 (764 passed). Final: `npm test` #827 (854 passed), `npm run check` #816, `npm run build` #817 (includes check), `npm run content:check` #818. Browser: `.git/orchestrator/step16-qa.mjs` against this build (port 4861) and the step-15 build (`b64cab6`, port 4862), Pixel 7 Chromium and iPhone 13 WebKit (WebKit via `awake.sh`, blank-page sanity click first), 390×844 and 320×568: fresh opening by swipe and by buttons (water first → float → cover → water → planted, teacher invite, street opens), reload at every stage, つぎの ひ → garden pin letter, sprout, puddle, deliver; rain on the planted and sprout days; the six v4 stage fixtures in `kanji-no-sanpo:save` and one under the playtest key load, show the same screen, save `version: 5` after one action without `practice`/`review`, and reload; a corrupt v5 string shows the unreadable message and keeps `:unreadable`. Chromium #821 (new) / #822 (base), WebKit #823 / #824: all pass, and 68 of 68 recorded screens (actions, title, weather, map pins, save status) are byte-identical between the builds on each engine. (#819/#820 were a script selector bug, fixed.)

*Reference scripts (not edited).* `kanken10-browser-qa.mjs` fails at `planted` (#826): it reads `save.garden.stage`, expected from this step. `model-regressions.mjs` fails before any garden check, on a stale copy assertion (`/みじかく/` vs 「短く」, the step 05 copy revision) (#825).

*For later steps.* New openings and migrated saves both put the opening plot in cell 8. `chooseOpening` leaves `inventory.seeds[chosen] = 0` (a zero entry; `takeSeed` keeps the key) where a migrated save has no key: compare with `seedCount`. `harvest(p, cell, day)` ignores `day` for now (step 18/19 may use it for どんぐり).

**Review follow-ups (round 1, opus), 2026-12-03.** Report: `.git/orchestrator/reports/16-step16-reviewer-1.md`. Baseline `npm test` #861 (857 passed); red #864 (11 failing for the expected reasons).
- **N1, fixed.** `saveVersion = 5`, `refuseNewerSave` and `NewerSaveError` (progress.ts). `saveUnlessBehind` refuses a stored save with a numeric `version` > 5 (and `persist(true)`, the restart, refuses it too); `persist()` then shows the unreadable message, not 「きろく できなかったよ。」. *Choice:* a non-newer unreadable save is still overwritten, so a corrupt save cannot block play forever, but only once it is in a backup. `backupUnreadableSave` now returns whether the save is held: it uses up to 5 slots (`:unreadable`, `:unreadable:2`…`:5`), never overwrites a slot, and does not copy the same text twice. With every slot taken by other saves, or a failed backup write, `saveUnlessBehind` throws and leaves the save in place. Old bundles already deployed (a step-15 tab against v5) cannot be fixed. This guard protects every later bump, as long as that step raises `saveVersion` (noted in C14).
- **N2, tests added** (they pass against the existing code, which they pin): migrated sprout/delivered grow 0 unwatered (D+1, D+30), reach growth 2 the day after watering, and are never harvestable; migrated planted (198 → 200) promotes to め once, then waits for water; for every v4 stage, a stored unmigrated v4 save does not hold back a tab that migrated it a day earlier. The `deliverOpening` case (D → growth 2 on D+1) is in `garden-view.test.ts` beside the helper, so step 17 deletes the test with it.
- **N3, fixed.** In v5, `validBrush`/`validLearning` ignore `practice`/`review`, and `readSave` strips them (`stripLegacyKeys`), so they are never written back. Legacy validation still checks their shape. The two v5 rejection cases became a "strips and still loads" test; the `brush.test.ts`/`learning.test.ts` expectations changed with the behaviour.
- **N4, skipped** per the brief (step 17 removes the helper).
- *Verification:* `npm test` #869 (870 passed), `npm run check` #870, `npm run build` #871. Browser (own preview on port 4871, stopped afterwards): `step16-qa.mjs` Chromium #872 and WebKit via `awake.sh` #873, all pass, with 68/68 screens byte-identical to step 16's `step16-*-new.json`. A scratch v6 probe, Chromium #874 and WebKit #875: a v6 save shows the unreadable message, is backed up, and is left byte-identical after play. The restart path was skipped in the browser (the button is hidden on that screen); its guard is in `persist(true)`.

