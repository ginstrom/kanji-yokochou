# Step 17: Plot board and the opening planting

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.4, §5.6, §5.10, §A.3 · [Architecture](../../architecture/minigame-progression.md) §5.6

## 1. Identity and objective

**Step 17.** Replace the single scripted `#plot` in the garden with a 4×3 board of soil plots. The player selects a cell and digs, sows (from the inventory), covers and waters it. The first planting is still the opening `plant` scene with the same note, evidence, float-and-retry, completion, teacher invitation and street opening. After the opening plant is watered, the whole board unlocks, and the second packet can be planted the same day. The next-day sprout scene and delivery keep working above the board.

After this step, a fresh save plays the opening on the board (AC7), and every migrated v5 save shows its opening plot in cell 8. Growth display, harvest, もちもの, the `garden` quest and review-scene watering arrive in step 18. Tools, どんぐり, the shop and decorations arrive in steps 19–23.

## 2. Requirements and context

- **R14.** The garden is a fixed 4×3 grid of plots (D7). Choosing Mugi's first packet puts that seed in the inventory and the other packet in the pocket (the inventory), then shows the grid: 「どこに 植える？」.
- **R15.** Planting is: pick a spot → **あなを ほる** → **たねを まく** (choose a seed from the inventory) → **土を かぶせる** → **水を やる**. Watering before covering makes the seeds float up and offers another try, as the opening story does today.
- **R16.** The first planting is the opening `plant` scene: Mugi's note 「土をかぶせて、水を少し。」, the same reading evidence, the same retry, the same completion, the teacher's 習字 invitation and the street opening. The next-day sprout, the 「今日は雨。水やりはお休み！」 note and delivering the seedling to Mugi all still work.
- **AC7 (this step's part).** A fresh save plays the opening: choose はな → こまつな appears in the inventory → pick a cell → dig → sow → water first (float, retry recorded) → cover → water → 「はなの たねを うえたよ。むぎが にっこり。」, the street opens and the teacher invite shows. Next day: the sprout note; water → puddle; deliver → Mugi's line; the plot keeps its sprout. Every pre-feature quest fixture (AC8 of the first-route design) gives the same states. (The もちもの dialog that shows the こまつな arrives in step 18; in this step, assert the inventory count in the save and the seed picker.)
- **Quality constraints (design §2.2).** Japanese UI only; ruby via `ruby()` under the furigana setting. Works at 320 × 568 and 390 × 844 portrait with no horizontal scroll. Tap targets ≥ 44 × 44 px (action buttons ≥ 48 px). Every new animation (dig, water shimmer, doorstep pulse) is an instant state change under `prefers-reduced-motion: reduce`. The soil swipe keeps its button equivalent. One `persist()` per action. No harsh failure copy.

### 2.1 Grid layout (design §4.4)

The garden scene art stays at the top of the lane. Below it, in the actions area, a 4×3 board of soil plots. Cells are numbered 0–11 row-major; row 3 (cells 8–11) is nearest the house. Cells are about 80 px at 390 and 66 px at 320 (four columns over the content width with a 6 px gap), with a 40 px sprite and a one-word stage label under it.

```
390 px
┌──────────────────────────────────────┐
│  [scene: Mugi, house, post, crop…]   │
│ むぎの メモ「土をかぶせて、水を少し。」│  only during the opening scene
│ ┌──────┬──────┬──────┬──────┐        │
│ │  ・  │  ・  │  ・  │  ・  │ row 1  │
│ ├──────┼──────┼──────┼──────┤        │
│ │  ・  │  ・  │  ・  │  ・  │ row 2  │
│ ├──────┼──────┼──────┼──────┤        │
│ │ たね │  ・  │ [選択]│  ・  │ row 3 (doorstep)
│ └──────┴──────┴──────┴──────┘        │
│ 11ばん：あいている                    │  selected cell status (role=status)
│ [ あなを ほる ]                       │  contextual actions, ≥ 48 px
└──────────────────────────────────────┘
```

The "needs water" badge is a pixel sprite, not an emoji. Slice 4 later adds もちもの, むぎの なや and the balance under the board; leave room for a row there but do not add those buttons now.

### 2.2 Interaction model

Tap a cell to select it (a thick ink outline, `aria-pressed="true"`). The action row shows only what that cell can do. Tapping the selected cell again does nothing. Selection is in memory only (not saved; resets on reload and re-render after day change).

Cells in scope for this step:

| Cell | Label under sprite | Actions |
| --- | --- | --- |
| empty | — | 「穴を 掘る」 |
| hole | あな | 「種を まく」 (opens the seed picker); 「埋める」 (fill back) |
| seeded | たね | 「土を かぶせる」, 「水を やる」 |
| covered | つち | 「水を やる」 (「土を かぶせる」 shown disabled) |
| growing, not watered today | め / 葉(は)っぱ / つぼみ (by `growth`; growth 0 shows たね) | 「水を やる」 |
| growing, watered today | same + a dark-soil tint | 「今日は もう 水を あげたよ」 (disabled) |

Out of scope here: the ripe row (しゅうかく / 花を つむ, step 18), 「植え替える」 (こて, step 22), 「飾る」 and the decoration row (step 23). Render a ripe plot (growth 4) with label とれごろ and only 「水を やる」 rules as a growing plot; step 18 adds its actions.

**Accessible names.** Each cell is a `<button>` named 「{n}番：{状態}」 where n is the 1-based cell number shown to the player (planner choice: cell index + 1, consistent with 「11番」 in the sketch; record it), and 状態 is 「空いている」, 「穴」, or 「{seed name}、{stage label}」 plus 「、水が ほしい」 when a growing plot has not been watered today (design example 「3番：小松菜、葉っぱ、水が ほしい」). The selected cell's name is also written to the status line (`role="status"`). Focus order is row by row.

### 2.3 Seed picker

A small sheet over the action row listing seeds with packet art, name in ruby and count: 「花 ×1」. A seed with 0 is not listed. With no seeds: 「種が ないよ。収穫 すると 種が とれるよ。」 (slice 4 later adds 「むぎの 納屋でも 買えるよ。」). Choosing a seed sows it (`sow`) and closes the sheet. The sheet closes with a 「やめる」 button and Escape; focus returns to 「種を まく」.

### 2.4 Float rule

Watering a `seeded` plot (any planting): the seeds float, the plot stays `seeded`, and the plot line says 「種が 浮いてきた！ むぎが 土を 寄せてくれたよ。」. During the opening only, this also records a retry on the `plant` scene (`markAttempt(progress, "plant", "retried")`, as `handleSceneAction` does today).

### 2.5 Dig and water feedback

Dig: the pup sprite does a two-frame paw dig and the cell becomes a hole. Water: a short droplet shimmer on the cell. Both are instant with reduced motion. Growth display on arrival is step 18.

### 2.6 The opening, step by step (copy in §A.3; scene IDs and evidence unchanged)

1. Mugi's greeting ends with the two packets (unchanged): 「花」 / 「小松菜」.
2. Choosing one sets `opening = "planting"`, `openingSeed`, grants the chosen seed and the other packet (grant `story:first-packets`, through `grant()`), and shows 「もう 一つの 袋は ポケットに 入れたよ。」. The title is 「むぎの種」 → 「どこに 植える？」. Mugi's note is shown from here until the opening plant is watered. The doorstep row (cells 8–11) pulses gently (static outline with reduced motion) as a suggestion; any cell can be chosen.
3. Select a cell → 「穴を 掘る」 → hole; that cell becomes `openingCell`. Other cells are inert during the opening (`aria-disabled="true"`, status 「まずは 一つ 植えてみよう」).
4. 「種を まく」 sows the chosen packet directly (the picker is skipped when only the opening seed applies) → `seeded`. The plot line is 「種を まいたよ。」.
5. 「土を かぶせる」 (button, or the existing soil swipe on the cell) → `covered`; 「水を やる」 → planted. Water first → float and retry, as today. Completion is the existing `complete("plant")`: evidence, exposure, 「はなの たねを うえたよ。むぎが にっこり。」 (seed label from `packets`), rain starts, the teacher invite and 「つぎの ひに、はたけを のぞいてみよう。」, and the street opens.
6. The rest of the board unlocks the moment the opening plant is planted. The second packet can be planted the same day.
7. Next visit day: `promoteGarden` sets `opening = "sprout"` and the opening plot grows to め (step 16's `growPlots`/promotion; this step renders it). The watering-can note 「今日は雨。水やりはお休み！」 shows with the scene choices 「水を やる」 / 「むぎに 苗を届ける」 above the board. While it shows, the opening cell's own 「水を やる」 is the scene's water (puddle retry, `waterSprout` behaviour), and a later sprinkler skips it.
8. 「むぎに 苗を届ける」 completes `sprout` as today, sets `opening = "delivered"` and sets `wateredOn = day` on the opening plot (rain watering). The plant stays in its plot: 「むぎに 苗を 一つ 届けたよ。残りは きみの 畑で 育てようね。」. (Slice 4 adds Mugi's thank-you seeds.)

### 2.7 Edge cases

| Case | Behaviour |
| --- | --- |
| All 12 cells used | No empty cell has 「穴を 掘る」. (The 「空いている ところが ないよ。…」 line needs harvest and the trowel; add it in step 18 or 22, not here.) |
| Hole left unused | Stays a hole indefinitely; 「埋める」 refills it. During the opening, 「埋める」 on the opening hole clears `openingCell` and the player may dig elsewhere. |
| Seeded or covered and left | Stays; nothing is lost. Only watering after covering plants it. |
| Watering twice in a day | Disabled button; no state change. |
| Reload mid-action | Every action is one save; the board re-renders the saved stage. Selection resets. |
| Opening plot | Cannot be filled once seeded; it keeps its cell until `delivered` (the trowel rule is step 22). |
| Playtest 「つぎの ひ」 | Runs the same promotion and growth on the next render. |
| Second tab | Each action persists through `saveUnlessBehind`; `sown` (C14) makes a stale tab adopt the stored save. |

### 2.8 Copy (design §A.3, provisional; copy exactly)

| Key | Copy |
| --- | --- |
| pocket | もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。 |
| pick spot | どこに 植(う)える？ |
| opening lock | まずは 一(ひと)つ 植(う)えてみよう |
| actions | 穴(あな)を 掘(ほ)る ・ 埋(う)める ・ 種(たね)を まく ・ 土(つち)を かぶせる ・ 水(みず)を やる ・ 今日(きょう)は もう 水(みず)を あげたよ |
| stage labels | 穴(あな) ・ 種(たね) ・ 土(つち) ・ 芽(め) ・ 葉(は)っぱ ・ つぼみ ・ とれごろ |
| sown | 種(たね)を まいたよ。 |
| float | 種(たね)が 浮(う)いてきた！ むぎが 土(つち)を 寄(よ)せてくれたよ。 (existing first-route line, now converted) |
| no seeds | 種(たね)が ないよ。収穫(しゅうかく) すると 種(たね)が とれるよ。 (slice 4 adds: むぎの 納屋(なや)でも 買(か)えるよ。) |
| delivered | むぎに 苗(なえ)を 一(ひと)つ 届(とど)けたよ。残(のこ)りは きみの 畑(はたけ)で 育(そだ)てようね。 |
| cell name | {n}番(ばん)：{状態} (e.g. 「3番(ばん)：小松菜(こまつな)、葉(は)っぱ、水(みず)が ほしい」) |
| quest plant doing | 畑(はたけ)で 種(たね)を 植(う)えよう ・ むぎの メモを 読(よ)んでね |

`ruby()` renders 字(よみ). Empty-cell state word 「空いている」 comes from the sketch.

**Quest copy.** Design §5.12: the `plant` quest's `doing` status becomes 「畑で 種を 植えよう」 until the opening plot is seeded, then 「むぎの メモを 読んでね」. Make that change in `quests.ts` here (first-route AC8 fixtures must still give the same states).

## 3. Dependencies and prerequisites

- **Step 16 (contract C14, `src/garden.ts`, `src/progress.ts`)** — copied unchanged from the index:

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

  Opening rules (design §5.6): `isStreetOpen(garden)` = `opening ∈ {planted, sprout, delivered}`; `promoteGarden` moves `planted` → `sprout` on a later day and sets `place = "garden"`; `activeScene()` returns `plant` while `opening === "planting"` and the opening plot is seeded or covered, `sprout` while `opening === "sprout"`. Migration puts the opening plot in cell 8 and records `story:first-packets` for every save past `choose`, giving the other packet ×1.

  Step 16 left the old opening UI playing on top of v5 (choosing a packet created a seeded opening plot in cell 8 directly). This step replaces that compatibility path with the board flow. Check step 16's execution record for exactly how the compatibility path was built and where `story:first-packets` is granted on packet choice.

- **Step 15 (contract C13, step 15 part, `src/catalog.ts`, `src/rewards.ts`)** — copied unchanged:

```ts
// catalog.ts
export type CatalogId = SeedId | ToolId | DecorationId;
export interface CatalogEntry { id: CatalogId; kind: "seed" | "tool" | "decoration"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null }   // name is ruby HTML from §A.4
export const catalog: Record<CatalogId, CatalogEntry>;            // prices design §5.8
export const rates: { visit: 1; dailyBonus: 5; rank: Record<PracticeRank, number>; harvest: 3 };   // rank D3 C5 B8 A12 S20
export interface GrantSpec { items: { id: CatalogId; count: number }[]; acorns: number; line: string | null }
export function grantSpec(id: GrantId, p: Progress): GrantSpec | null;   // story:first-packets depends on garden.openingSeed
// rewards.ts (step 15)
export function grant(p: Progress, id: GrantId, day: number): GrantSpec | null;   // null when already granted or unknown
export function owns(p: Progress, id: ToolId | DecorationId): boolean;
export function seedCount(p: Progress, seed: SeedId): number;
export function addSeeds(p: Progress, seed: SeedId, count: number): void;
export function takeSeed(p: Progress, seed: SeedId): boolean;
```

  `rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`.

- **Step 14 (contract C12, `src/garden-view.ts`)** — copied unchanged:

```ts
export interface GardenViewDeps { current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void }
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }
export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView;
```

  `main.ts` keeps scene notes, `complete`, `retry` and routing, and delegates garden rendering, the soil swipe, `waterSprout` and garden button handling to the view. Later steps add deps (balance, shop, credits) additively.

- **Existing code (inspected at `e01fb12`; moved by step 14):** the old `renderGarden` showed the seed choice (`button.seed[data-seed]`), then one `#plot` with `choiceButtons(["cover", "water"])` and the soil swipe (pointer distance ≥ 24 px triggers cover), the float line on water-before-cover via `markAttempt(…, "retried")`, the teacher invite (`data-action="visit-teacher"`) and 「つぎの ひに、はたけを のぞいてみよう。」 after planting, and the sprout scene with `waterSprout()` (puddle, `data-wet`, scale bounce) and delivery. `src/seed-packet.ts` `packets` holds `flower` and `komatsuna` art and labels; `sprout_*` and `gift_*` sprites exist. `neighborhood.ts` `renderPlace` draws the garden scene crop (step 16 points it at the opening plot).
- Sprite pipeline: `art/*.sprite.toml` → `npm run sprites` → `src/assets/sprites/*.png`; `npm run sprites:check`.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/garden-view.ts` (from step 14) | The board: 12 cell buttons, selection state, status line, contextual action row, seed picker sheet, opening lock and doorstep pulse, dig and water feedback. Replaces the compatibility single-plot rendering. The sprout scene's choices render above the board while `opening === "sprout"`. Keeps the soil swipe, now on the selected seeded cell (≥ 24 px, same as today), with the 「土を かぶせる」 button equivalent. |
| `src/garden.ts` (from step 16) | Only if a needed pure helper is missing (for example `cellLabel(plot, day)` or `canWater(plot, day)`); add, do not change C14 signatures. |
| `src/main.ts` | Seed choice now calls the view's packet handler (sets `opening = "planting"`, `openingSeed`, grants `story:first-packets`, shows the pocket line, title 「どこに 植える？」). `activeScene()` and the `plant` completion follow C14 opening rules. Remove the step 16 compatibility path. |
| `src/quests.ts` | `plant` `doing` status per §5.12 (2.8 above). |
| `src/style.css` or `src/neighborhood.css` | Board grid: `grid-template-columns: repeat(4, 1fr)`, 6 px gap, square cells; selected outline; `aria-disabled` look; doorstep pulse under `prefers-reduced-motion: no-preference` only; dark-soil tint for watered today. |
| `art/plot_soil.sprite.toml`, `plot_hole`, `plot_seeded`, `plot_covered` (24 × 24, drawn at 2×); `art/pup_dig.sprite.toml` (2 frames); `art/badge_water.sprite.toml` (needs-water badge) | New sprites (design §5.10) → `src/assets/sprites/*.png`. Growing plots use existing `sprout_*` for め; leaf/bud/ripe art is step 18 (until then reuse `sprout_*` for growth 1–3 and `gift_*` for 4). |
| `src/garden-view.test.ts` (new, or extend step 14's) | Pure helper tests (cell labels, available actions per cell and day, opening lock) and DOM-free flow tests where the view logic is separable. |
| `src/quests.test.ts` | The new `plant` doing statuses; first-route AC8 fixtures unchanged. |

### Guidance and invariants

- **Model through C14 only.** Every board action calls a C14 pure function (`dig`, `fill`, `sow`, `cover`, `water`) and persists once. The view never edits `plots`, `inventory` or `grants` directly. `dig` is called with `blocked = !!progress.placements.garden[cell]` (always false until step 23).
- **Opening ownership.** During `opening === "planting"`: the first dig sets `openingCell`; only that cell is active. `sow` on the opening cell uses `openingSeed` directly when it is the only applicable seed. `water` on the opening cell: `"float"` → float line + `markAttempt("plant", "retried")` + persist; `"planted"` → set `opening = "planted"`, `garden.plantedOn = day`, then `complete("plant", "")` (which persists and renders the completion message, teacher invite and street opening exactly as today). Outside the opening, `"float"` shows the float line without any scene retry.
- **Sprout scene.** While `opening === "sprout"`, the scene choice 「水を やる」 and the opening cell's 「水を やる」 both run the existing `waterSprout` puddle retry (no change to the plot). 「むぎに 苗を届ける」 completes `sprout`, sets `opening = "delivered"` and the opening plot's `wateredOn = day`, then shows the delivered line. The sprinkler rule ("skips the opening plot while the opening is unfinished") is step 22's; just keep `opening` accurate.
- **Seeds.** The picker lists seeds with `seedCount > 0` in catalog order, using `catalog[id].name` and `catalog[id].art` (packet art). Seeds not yet drawn (red-flower, blue-flower, daikon) only appear once owned (slice 4); a placeholder sprite is acceptable per PD15 if one is needed for tests.
- **Status line.** `role="status"`; shows the selected cell's 「{n}番：{状態}」, or the latest action line (sown, float, delivered, pocket). The opening lock line 「まずは 一つ 植えてみよう」 appears when an inert cell is tapped.
- **Focus.** After an action, focus stays on the selected cell or moves to the next sensible action (as today's step to 「水を やる」 after covering). After `complete("plant")`, focus follows the existing title focus.
- **Reduced motion.** Check `matchMedia("(prefers-reduced-motion: reduce)")` for the dig frames, water shimmer and doorstep pulse; state still changes instantly.
- **Scene art.** The garden scene crop keeps drawing the opening plot's seed and stage (step 16). Do not draw other plots in the scene.
- **Exclusions.** No harvest, no もちもの dialog, no growth-on-arrival message, no `garden` quest, no review-scene watering (step 18); no sprinkler or trowel (step 22); no decorations or かざる (step 23); no どんぐり (step 19).

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, no wall clock).

**Unit tests:**
- Actions offered per cell state (empty, hole, seeded, covered, growing not watered, growing watered today) match the 2.2 table; watered-today returns the disabled label only.
- Cell accessible names: empty 「1番：空いている」; hole 「…：穴」; growing komatsuna growth 2 unwatered 「…：こまつな、はっぱ、水が ほしい」.
- Opening lock: with `opening === "planting"` and an `openingCell`, only that cell is actionable; before any dig, every cell may be dug and the first dig sets `openingCell`.
- Packet choice: `opening = "planting"`, `openingSeed = "flower"`, inventory `flower ×1, komatsuna ×1` after `story:first-packets`; choosing twice grants once.
- Float during the opening records `attempts.plant.retried`; float outside the opening does not touch `attempts`.
- Water after cover during the opening: `opening = "planted"`, `plantedOn = day`, `evidence.plant` written, `isStreetOpen` true; the second packet can then be dug, sown, covered and watered on the same day (`sown = 2`).
- Day + 1: `promoteGarden` → `opening = "sprout"`, opening plot め; scene water → puddle retry, plot unchanged; deliver → `opening = "delivered"`, opening plot `wateredOn = day`, plot still present.
- `plant` quest `doing` status before and after the opening plot is seeded; first-route AC8 quest fixtures unchanged.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "17 engineer" -- npm test
$R run --label "17 engineer" -- npm run check
$R run --label "17 engineer" -- npm run sprites:check
$R run --label "17 engineer" -- npm run build
```

**Browser check (AC7).** Write `$(git rev-parse --git-common-dir)/orchestrator/step17-qa.mjs` using Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` against `npm run preview` after `npm run build`, mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, reduced motion on and off, in `?playtest`:
1. Fresh save → greeting → choose はな → pocket line shown; save has `komatsuna: 1`; title 「どこに 植える？」; 12 cells, no horizontal scroll, every cell and action ≥ 44 px.
2. Tap a non-doorstep cell → dig → hole; tap another cell → inert, lock line shown.
3. たねを まく → 「種を まいたよ。」; 水を やる first → float line, `attempts.plant.retried` true; reload → the board shows the seeded cell; 土を かぶせる via the soil swipe once and via the button on a second run; 水を やる → completion line, teacher invite, street open on the map.
4. Dig and sow the こまつな the same day (picker lists こまつな ×1; after sowing, the no-seeds line shows in the picker).
5. 「つぎの ひ」 → sprout note and scene choices above the board; water → puddle; deliver → delivered line; the opening cell still shows め.
6. Reduced motion: no animation runs (dig, shimmer, pulse); states still change.
Record pass counts and screenshots under `$(git rev-parse --git-common-dir)/orchestrator/`. Stop the server.

## 6. Completion criteria

- [ ] Board, selection, actions, seed picker, float rule and the opening flow 1–8 work as specified; the step 16 compatibility path is removed.
- [ ] C12/C13/C14 contracts unchanged (any added helper is additive and noted in the execution record).
- [ ] New sprites built and `npm run sprites:check` passes.
- [ ] Unit tests above pass; `npm test`, `npm run check`, `npm run sprites:check`, `npm run build` pass (runlog IDs recorded).
- [ ] Browser check passes on Chromium and WebKit at both sizes, reduced motion on and off.
- [ ] Index row 17 set to `done` with the commit hash; commit `Step 17: Plot board and the opening planting`.

## 7. Execution record

**Engineer (opus), 2026-12-03.** Built on `d7b8f2e`; commit `8b4e41e`. Baseline `npm test` #877 (870 passed).

*What changed.* New DOM-free module `src/plot-board.ts` (tests `src/plot-board.test.ts`): `stageLabel`, `needsWater`, `cellStatus` (ruby) / `cellName` (bare kanji), `cellLocked`, `cellActions`, `choosePacket`, `act` (dig/fill/sow/cover/water through C14 only; returns an outcome, including `plantedOpening` and `puddle`), `deliver`, `pickerSeeds`. `garden-view.ts` renders the 4×3 board (cell buttons with `aria-pressed`, `aria-disabled` lock, 1-based names), status line (`role="status"`), action row, seed picker (Escape/やめる, focus back to 種を まく), sprout choices above the board, dig/water/bounce feedback (WAAPI, none under reduced motion), doorstep pulse (CSS, static outline under reduced motion), soil swipe on the selected seeded cell (`touch-action: pan-y`, so vertical drags still scroll). `main.ts`: all garden buttons go to the view; the plant note shows for the whole `planting` phase; Mugi's replies keyed on `opening`. `quests.ts`: `plant` doing status 「畑で 種を 植えよう」 until the opening plot is seeded, then 「むぎの メモを 読んでね」. Sprites: `plot_soil/hole/seeded/covered` (new `tile` canvas, 24×24), `badge_water`, `pup_dig` (frames a, b).

*Carried in from step 16.* `legacyStage`, `chooseOpening`, `tendOpening`, `deliverOpening`, `plotArt`, `plotMessage` and `garden-view.test.ts` removed (N4 goes with them). The N2 "migrated sprout delivered on D" test moved to `plot-board.test.ts` on `deliver`. Sowing acts only on success: `act` returns "none" (no change) when `sow` fails, and the view then opens the picker, which explains how to get seeds. Save-safety code untouched.

*Deviations and assumptions.*
1. **`validGarden` widened (C14 additive):** `opening === "planting"` may have `openingCell: null` (between choosing a packet and the first dig, design §4.4 step 3). The save shape is unchanged, so `saveVersion` stays 5. Risk: a step-16 bundle reading such a save would back it up as unreadable. There is no deployed build, so I judged a v6 bump not worth it. **For the coordinator to confirm.**
2. Pure board logic lives in a new `plot-board.ts` rather than inside `garden-view.ts`, so the flow is unit-tested without a DOM.
3. Accessible names use bare kanji (shared constraint 4, design example 「3番：小松菜、葉っぱ、水が ほしい」); §5's kana example 「こまつな、はっぱ」 predates the copy revision.
4. While planting with a dug opening cell, that cell is always selected (also after a reload), since it is the only actionable cell. Selection is otherwise in memory and resets on reload and day change.
5. The opening plot shows no needs-water badge or 「水が ほしい」 on its rainy sprout day (the note says watering is off); its 「水を やる」 is still offered as the puddle trap.
6. Titles: 「どこに 植える？」 until the opening plot is seeded, then the plant scene's title (C14 `activeScene`); 「初めての畑」 after planting, as before. The completion and delivered lines show in the board status line (`complete(id, "")`, as before).
7. Cell images have `pointer-events: none` (found in the browser: native image drag fired `pointercancel` and broke the swipe). The puddle line with a selected opening cell was a defect found by the browser check (#892 red, #894 green); the view has no DOM unit harness, so the QA script is its regression test.

*Verification (runlog).* `npm test` #900 (882 passed), `npm run check` #901, `npm run sprites:check` #902, `npm run build` #903. Red → green: `garden.test.ts` #878 → #879, `plot-board.test.ts` #880 (module missing) → #881, `quests.test.ts` #882 (2 failed) → #883. Browser: `.git/orchestrator/step17-qa.mjs` (fixtures `step17-v4-fixtures.json` from `v4StageSave`) against my preview on port 4817 (stopped afterwards), 390×844 and 320×568, reduced motion off (swipe route) and on (button route), plus six v4 stage saves on the board: Chromium (Pixel 7) #894, 203/203 pass; WebKit (iPhone 13, via `awake.sh`, blank-page sanity click first) #895, 203/203 pass. Screenshots at 390×844: `/private/tmp/claude-501/s/214708789849/scratchpad/step17/`.

*For later steps.* `act`/`cellActions` are where step 18 adds harvest and the full-board line, and step 22 adds the trowel. Growing plots use `sprout_*` for growth 1–3 and `gift_*` for 4 (step 18's sprites replace them in `plantArt`). The status line takes an in-memory `line`. Not verified: real touch hardware (Pixel 8, iPhone); swipes were emulated with mouse pointer events.

**Review round 1 (engineer, opus), 2026-12-03.** Report: `.git/orchestrator/reports/17-step17-reviewer-1.md`. Commit `6a9646c`.
- **B1, fixed.** New `src/tap-guard.ts` (`createTapGuard(now, 400)`, clock injected; tests red #914, green #915). The view ignores board, picker and やめる taps within 400 ms of the last accepted one; the soil swipe arms it too. QA: two taps 150 ms apart (CDP touch on Chromium, mouse on WebKit) at dig, sow, float-water, cover, planting water, and dig and sow outside the opening each run one action. Against the unfixed build (b4ffe44, scratch worktree): dig ×2 gave `seeded` (#919, red).
- **N1, fixed.** The puddle sits 30 px up and the label is drawn above it; QA checks the puddle ends above the label (red #919).
- **N2, coordinator decision, display only.** New `gardenRain(p, day)` (the day-based terms of the rainy-scene rule, now shared with `main.ts`, same result). `needsWater`/`cellStatus`/`cellName` take `rain`: on a rain day, no badge and no 「水が ほしい」 on any plot (tests red #916, green #917). Found: the design gives rain no watering effect except for the opening plot on delivery (§4.4 step 8; §4.4 review scenes, step 18). Growth needs `wateredOn` (§5.6), so the mechanics are unchanged: an unwatered plot on a rain day still does not grow the next day, and 「水を やる」 is still offered. If rain should water every plot, `deliver`/`promoteGarden` would need to set `wateredOn` (a mechanics change, not made).
- **N3, fixed.** `refresh()` keeps the existing `#board-status` element and rebuilds only the content around it; its content changes only when new. `main.ts` renders the garden through `refresh()`, so the element also survives full renders. QA tags the node and checks it after dig/sow/water and across `complete("plant")` (red #919).
- QA waits between taps on different board actions are now 450 ms (the guard). Full pass: `npm test` #922 (887 passed), `npm run check` #923, `npm run sprites:check` #924, `npm run build` #925. step17-qa.mjs on my preview (port 4817, stopped): Chromium #920 235/235; WebKit via awake.sh #921 235/235 (sanity click passed).

**Rain waters every plot (coordinator decision after round 1), 2026-12-03.** Commit `233376c`. This supersedes the round-1 N2 "display only" note.
- *Rule.* On a garden rain day (`gardenRain(p, day)`), every growing plot counts as watered that day. It is applied lazily: `growPlots(g, day, lastRain)` treats `lastRainBefore(p, day)` as a watered day, and `growGarden(p, day)` wraps both. `promoteGarden` uses `growGarden` (step 18 must too). Rain days are derived from saved data: the opening planting day (`plantedOn`, or `evidence.plant.day` for migrated saves); while `sprout`, every day since; once delivered, through `evidence.sprout.day`; and the `parkClosed`/`parkInside` days. Nothing is written on load, and `isBehind` is untouched. `gardenRain` moved from `plot-board.ts` to `garden.ts` (shared with `main.ts`'s weather rule, same result for today). Contract note added to C14.
- *Interpretation.* "Sown plots" is taken as growing plots: rain does not float a seeded plot or plant a covered one. Planting still needs the player's 「水を やる」, as the opening's reading test does.
- *「水を やる」 on a rain day:* kept available and harmless. It sets `wateredOn = day`, and growth is still at most one stage a day, so it adds nothing to the rain. The opening plot's sprout-day puddle trap and delivery are unchanged.
- *Design note.* §5.6 states growth only from `wateredOn`, and §4.4 gives rain-watering only to the delivered opening plot (and step 18's reviewWet). This rule extends both; the design is not edited.
- *Tests.* Red #926 (rain cases missing), green #927; harmless-water test #930 (test bug: compared `wateredOn`) → #931. Cover: unwatered plot on a rain day grows next day; dry day does not; no skipped stage or early ripening/harvest; rain before planting does not count; reload on a rain day leaves the save byte-identical.
- *Verification.* `npm test` #932 (895 passed), `npm run check` #933, `npm run sprites:check` #934, `npm run build` #935. step17-qa.mjs on my preview (port 4817, stopped): Chromium #936 235/235; WebKit via awake.sh #937 235/235 (sanity click passed).

**Review round 2 (engineer, opus), 2026-12-03.** Report: `.git/orchestrator/reports/17-step17-reviewer-2.md`. Commit `8729557`.
- **B1, fixed.** `needsWater`: a covered plot always asks for water (badge and 「水が ほしい」), rain days included, except the opening cell while `opening === "planting"` (it would give away the note's answer). Rain still does not plant covered plots. Unit tests red #943, green #944. QA scenario `covered-on-sprout-day`: a plot covered on the sprout day is badged that day, the next rain day, the delivery day and the dry day after, and watering plants it.
- **N1, done.** The C14 note now says step 18's 「水が ほしい 畑が {n}つ」 counts with the same `needsWater(…, gardenRain(p, day))`, and that `reviewWet` is applied lazily by adding `evidence.reviewWet?.day` to the rain days.
- *Verification.* `npm test` #945 (897 passed), `npm run check` #946, `npm run sprites:check` #947, `npm run build` #948. step17-qa.mjs on my preview (port 4817, stopped): Chromium #949 253/253; WebKit via awake.sh #950 253/253 (sanity click passed).
