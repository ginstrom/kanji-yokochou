# Step 06: River place, map pin and quest

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R1, R2, R13, R14), §2.2, §2.4 (AC1, AC2), §4.1, §4.2, §4.3, §5.5, §5.6, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet.

## 1. Identity and objective

**Step 06: River place, map pin and quest.** Once Mugi's shed is open (`shopOpen`), the map shows a 川 pin. Tapping it opens the river: a portrait scene with three wooden signs (石の 下, 草の 中, 大きな 木の 下), the つり具屋 hut and the pup on the bank, and below it the controls: the status line, the worm count, one full-width action slot (投げる) and the 川の ずかん and つり具屋 buttons. Tapping a sign moves the pup there and remembers the spot. The hut (and the つり具屋 button) opens the tackle sheet built in step 05. 手帳 gains the quest 「川で つり」.

After this step the player can reach the river, buy a rod and worms, and choose a spot, but 投げる does nothing yet: casting is step 07, creatures step 08, the board step 09. The action button is drawn with `data-phase="idle"` and is disabled with no rod, no worm or no spot; with all three it is enabled but has no click handler until step 07.

## 2. Requirements and context

Restated from the design:

- **R1 River place.** A new map pin, 川, opens a portrait river scene once Mugi's shed is open (`shopOpen`). The scene has three fishing spots, each marked by a wooden sign, plus the つり具屋 hut (and, from step 08, today's creatures).
- **R2 Tackle shop.** The hut opens a sheet like むぎの 納屋 that sells 竹の つりざお (with 3 worms, 40), worms in packs of 5 (5 どんぐり, cap 20) and リールの つりざお (150) once the bamboo rod is owned. The sheet itself is step 05's; this step makes it reachable.
- **R13 手帳 quest.** 「川で つり」 is `new` once the river is open and stays so until the first catch, then `done`.
- **R14 Copy.** All new player copy is from Appendix A, copied exactly.
- **§4.1 Getting there.** `canVisit("river")` = `shopOpen(p.garden)` (step 03). First arrival with no rod: narration 「川の 水が きらきら して いる。」 and the hut glows once (no glow with reduced motion). The controls read 「つりざおが ないよ。つり具屋で 買えるよ。」 with the hut button beside them.
- **§4.2 Scene and controls.** Signs are buttons ≥ 44 × 44 px with visible text. Tapping one moves the pup there (a short slide; instant with reduced motion), sets `fishing.spot` and sets the status line to 「{spot}で つるよ。」. Before any spot is chosen the line reads 「どこで つる？」 and 投げる is disabled. The last spot is remembered across visits. Controls in the thumb zone: status line, 「みみず {n}」, one full-width action button (≥ 56 px tall), then 川の ずかん and つり具屋.
- **§4.4 item 6 (status priority).** With no rod: 「つりざおが ないよ。つり具屋で 買えるよ。」. With a rod but no worms: 「みみずが ないよ。つり具屋で 買えるよ。」. Neither is an error state; the scene stays explorable (signs can still be chosen).
- **§5.5 Quest and map.** `pins.river = { art: map_river, label: 川 }`. Quest `river` 「川で つり」: hidden until the river opens; then `new` with status 「つり具屋で つりざおを 買おう」 while no rod is owned, or 「川で つってみよう」 once a rod is owned; `done` after the first cast (「はじめての 一ぴき」). Target `{ place: "river" }`, icon `river`. Priority right after `shop`.
- **§5.6** The tackle shop opens only at the river: `tackleAvailable(p)` (`place === "river"`, map closed).
- **AC1.** Before Mugi's shed opens, the map has no 川 pin. After it opens, the pin is there, and the 手帳 shows 「川で つり」 as new.
- **AC2.** With 40 どんぐり, buying 竹の つりざお leaves 0 and gives the rod plus 3 worms. Worms cost 5 for 5. At 20 worms the worm button reads いっぱい. リールの つりざお is shown as 「竹の つりざおが 先だよ」 until the bamboo rod is owned. (Model and sheet in steps 03 and 05; this step proves it in the browser from the river.)

### Copy (Appendix A, exact; ruby written 字(よみ), emitted through `ruby()`)

| Key | Copy | Speaker |
| --- | --- | --- |
| map pin, place title | 川(かわ) | — |
| first arrival | 川(かわ)の 水(みず)が きらきら して いる。 | narration |
| choose spot | どこで つる？ | pup |
| spot chosen | {spot}で つるよ。 | pup |
| signs / spot names | `spotNames` from `river.ts` (C2) | — |
| worm count | みみず {n} | — |
| cast button | 投(な)げる | — |
| no rod | つりざおが ないよ。つり具屋(ぐや)で 買(か)えるよ。 | pup |
| no worms | みみずが ないよ。つり具屋(ぐや)で 買(か)えるよ。 | pup |
| board button | 川(かわ)の ずかん | — |
| shop hut button | つり具屋(ぐや) | — |
| quest title | 川(かわ)で つり | — |
| quest status | つり具屋(ぐや)で つりざおを 買(か)おう ・ 川(かわ)で つってみよう ・ はじめての 一(いっ)ぴき | — |

The pup's lines (どこで つる？, {spot}で つるよ。, no rod, no worms) go into `src/pup-voice.test.ts` `pupLines()`, read from the exported `riverCopy`, never by grepping.

### Shared constraints that apply here (from the index)

- **Language and a11y.** Ruby only through `ruby()` (never a hand-written `<rt>`); `aria-label`/`title`/`alt` use bare kanji. Tap targets ≥ 44 × 44 px; the action button ≥ 56 px tall and full width, after the status line and worm count and above 川の ずかん and つり具屋 (design §4.2). Fits 320 × 568 and 390 × 844 portrait without horizontal scroll. Pup slide and hut glow are instant / absent under `prefers-reduced-motion: reduce`. The pup's lines use no first-person pronoun and no gendered ending. New view files with player copy (`src/river-view.ts`) are added to `copyFiles` in `src/copy-check.test.ts`.
- **Kanji rule.** Clue copy (spot names) comes from `river.ts` (already tested against `kanji10` in step 02); chrome words outside 10級 (投げる, つり具屋, 買う) keep ruby.
- **Single writers.** `river.ts` is the only writer of `progress.fishing` (the view calls `chooseSpot`, never sets `fishing.spot` itself). `rewards.ts` remains the only writer of inventory and wallet (purchases go through the step 05 sheet). Pure modules import no DOM.
- **Saves.** One `saveUnlessBehind` write per player action (`persist()` in `main.ts`). No save shape change in this step (v8 is step 03's).
- **Two tabs.** Choosing a spot is not progress (`fishing.spot` is last-writer-wins), so it needs no `catchUp`; it persists once. Purchases keep the step 05 `catchUp` before `buy`. When `main.ts` adopts another tab's save, the river view refreshes from it and the tackle sheet closes if `tackleAvailable` is false.
- **Taps.** Every river button (signs, hut, つり具屋, 川の ずかん, action) uses one 400 ms tap guard from `src/tap-guard.ts`.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`); views tested as HTML strings; `memoryStorage()`; explicit days and seeds; fixtures from `newProgress` and the game's own actions (`currentSaves`, including `currentSaves.angler()` from step 04). Record a red run first.
- **Branch and commits.** `main`; one commit `River fishing 06: River place, map pin and quest`; do not push.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD8 | "First arrival with no rod" has no save flag: every arrival while no rod is owned shows the narration 川(かわ)の 水(みず)が きらきら して いる。 and the hut glows once (no glow under reduced motion). No new save field. |
| PD10 | `tackleAvailable` lives in `river.ts` (C6) beside `riverOpen`, not in `garden.ts`. |
| PD12 | The quest's `done` moment is `fishing.casts > 0` (R13's "first catch" and §5.5's "first cast" are the same moment, since every cast catches). |

## 3. Dependencies and prerequisites

- **Step 01 (art)** done: `map_river.png`, `river_scene.png`, `river_sign.png`, `river_hut.png`, `pup_fish__*.png` exist in `src/assets/sprites/`.
- **Step 02 and 03** done: `river.ts` tables (C2), catalog/rewards (C3, C4), save v8 with `"river"` in `places` and `canVisit("river")` (C5).
- **Step 04** done: `chooseSpot`, `rodTier`, `riverOpen`, `tackleAvailable`, `riverQuestState` (C6); `currentSaves.angler()` fixture.
- **Step 05** done: `tackleShop` config and `<dialog id="tackle">` (C7). Step 05 adds the dialog to `index.html` but does not mount it; this step mounts it in `main.ts`: `mountShop(document.querySelector("#tackle"), { …same deps as the shed…, available: () => tackleAvailable(progress), opener: () => the #river-shop button or the page heading }, tackleShop)`.
- **Existing code at `7ca5f37`** (inspected):
  - `src/neighborhood.ts`: `pins` (line ~53: garden, brush, paint, park, pond, studio) drawn into `#map-pins`, each gated by `canVisit`; `renderPlace(place, rainy)` (line ~191) builds `props` per place, then `stage.innerHTML = props + avatar + rain`; `questIcons: Record<QuestIcon, string>` (line ~281); `speak(html)`.
  - `src/neighborhood.css` line ~135: `.map-pins { grid-template-areas: "garden brush" "paint park" "pond studio"; grid-template-rows: repeat(3, minmax(106px, 1fr)); aspect-ratio: 192 / 200; min-height: 344px }` and per-pin `grid-area` rules. A seventh pin needs a layout change.
  - `src/main.ts`: the place render switch (line ~518: `title.innerHTML` + `actions.innerHTML` per place); `goTo(place)` (line ~538: `canVisit`, sets `place`, `mapOpen = false`, `persist()`, `render()`, focuses the title); `follow(target)` (line ~561); `adopt(next)` (line ~328) closes sheets that are no longer available; the shop mount (line ~220) shows the `catchUp`/`persist`/`changed`/`opener`/`available` deps pattern; `dialogueForPlace` switch (line ~350) lists places returning `null`.
  - `src/quests.ts`: `QuestId`, `QuestIcon`, `questPriority`, `titles`, `icons`, `statuses`, `targets`, rule functions and the `rules` list in `quests()`.

### Contracts consumed (copied from the index, unchanged)

**C1. River sprites (step 01)** — `art/*.sprite.toml` → `src/assets/sprites/*.png`

Built by `npm run sprites` (nearest-neighbour, palette `art/palette.toml`); a multi-frame sprite also writes `<name>__<frame>.png`, as `pup_dig` does. Import paths are `./assets/sprites/<name>.png` (or `<name>__<frame>.png`).

| Sprite | Canvas | Frames | Use |
| --- | --- | --- | --- |
| `river_scene` | engineer's choice, portrait, matching how other place backgrounds are drawn (inspect `.scene-stage` / `[data-place]` rules in `src/style.css` and `lane_world`) | `main` | river stage background: water, bank, a midstream rock, reeds, a big tree with a branch over the water |
| `river_sign` | a new `sign` canvas wide enough that the sign, at its display scale, makes a button of at least 44 × 44 px with readable live text (for example `size = [32, 16]`, `display_scale = 2`) | `main` | one wooden sign board; spot names are live text drawn over it |
| `river_hut` | `landmark` or `resident` | `main` | つり具屋 hut |
| `river_bobber` | `mini` (12 × 12) | `float`, `dip` | bobber |
| `pup_fish` | `resident` (24 × 24) | `cast`, `wait`, `reel` | the pup fishing on the bank |
| `fish_sawagani`, `fish_tenagaebi`, `fish_ayu`, `fish_medaka`, `fish_zarigani`, `fish_dojo`, `fish_namazu`, `fish_oikawa`, `fish_funa`, `fish_koi`, `fish_yamame` | new `fish` canvas: `size = [32, 16]`, `anchor = [16, 8]`, `display_scale = 2`, `outline = ["k"]` | `main` | catch card, board cells; board silhouettes are CSS on the same image (`filter: brightness(0)` at low opacity) |
| `creature_kame`, `creature_kawasemi`, `creature_shirasagi`, `creature_amenbo`, `creature_tonbo` | `resident` (24 × 24) | `main` | scene buttons and board cells |
| `rod_bamboo`, `rod_reel`, `worms` | `icon` (16 × 16) | `main` | catalog art (shop rows, 持ち物) |
| `map_river` | `landmark` (as `map_pond`) | `main` | the 川 map pin and the `river` quest icon |
| `deco_koinobori`, `deco_medaka_tank` | `deco` (24 × 32) | `main` | completion-gift decorations |

Art notes (design §4.7, §5.7): real Japanese river species in a picture-book style; the カメ is a native イシガメ or クサガメ, never a アカミミガメ; nothing but fish, shrimp and crabs is ever shown hooked. The keeper つり具屋さん is not drawn in M3 (PD2).

**C2. River tables and the fishing shape (step 02)** — `src/river.ts`

```ts
export const spots = ["stone", "reeds", "tree"] as const; export type Spot = (typeof spots)[number];
export const fishIds = ["sawagani", "tenagaebi", "ayu", "medaka", "zarigani", "dojo", "namazu", "oikawa", "funa", "koi", "yamame"] as const;
export type FishId = (typeof fishIds)[number];
export const creatureIds = ["kame", "kawasemi", "shirasagi", "amenbo", "tonbo"] as const;
export type CreatureId = (typeof creatureIds)[number];
export type Size = 0 | 1 | 2;                                     // 小 中 大
export interface FishSpec { id: FishId; spot: Spot; tier: 1 | 2; name: string; art: string }
export interface CreatureSpec { id: CreatureId; name: string; hint: string; daily: boolean; art: string }
export const fish: Record<FishId, FishSpec>;                       // design §4.7 table; art = fish_<id>.png
export const creatures: Record<CreatureId, CreatureSpec>;          // design §4.7 table; daily only for kame; art = creature_<id>.png
export const spotNames: Record<Spot, string>;                      // ruby HTML: 石(いし)の 下(した) ・ 草(くさ)の 中(なか) ・ 大(おお)きな 木(き)の 下(した)
export const sizeWords: Record<Size, string>;                      // 小(ちい)さい ・ 中(ちゅう)くらい ・ 大(おお)きい！
export const sizeStamps: Record<Size, string>;                     // 小(しょう) ・ 中(ちゅう) ・ 大(だい)
export const fishHint = (spot: Spot): string => `${spotNames[spot]}に いるよ。`;
export const rodNeeded: string;                                    // リールの つりざおが いるよ。
export const riverKanji = ["川", "石", "草", "木", "上", "中", "下", "大", "小", "水"] as const; // board row order
export function clueTexts(): string[];                             // every clue string above (spot names, hints, sizes, stamps, creature hints, rodNeeded); rod names come from catalog
export interface Catch { first: number; count: number; best: Size }  // first = day first caught
export interface Fishing {
  casts: number;                                  // monotonic: one per worm used (the two-tab record)
  catches: Partial<Record<FishId, Catch>>;
  seen: Partial<Record<CreatureId, number>>;      // creature → day first found; only grows
  dry: Partial<Record<Spot, number>>;             // casts at a spot since its last forced or rolled new species; a lucky unforced new species may still raise it, so the forced one only comes sooner (R5 guarantee)
  spot: Spot | null;                              // last chosen spot (UI; not progress)
  last: { fish: FishId; size: Size; fresh: boolean; shadow: boolean; wait: number } | null; // last cast's result (not progress)
}
export function emptyFishing(): Fishing;          // { casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null }
export function validFishing(value: unknown): boolean;
//   record; casts, every dry value and every catch.count safe integers ≥ 0; catch.first and seen days safe integers;
//   best ∈ {0,1,2}; spot null or a known spot; last null or { fish: string, size ∈ {0,1,2}, fresh: boolean, shadow: boolean, wait: safe int ≥ 0 };
//   keys are not checked here (unknown fish, creature and spot keys are dropped by sanitizeFishing)
export function sanitizeFishing(f: Fishing): Fishing;  // drops unknown fish, creature and dry-spot keys; a `last` naming an unknown fish becomes null
```

Names in `fish` and `creatures` are katakana (Appendix A "species", "creatures"). Creature hints (ruby HTML, Appendix A): kame 石(いし)の 上(うえ)で ひなたぼっこ して いるよ。 · kawasemi 木(き)の 上(うえ)から 川(かわ)を 見(み)て いるよ。 · shirasagi 川(かわ)の 中(なか)に 立(た)って いるよ。 · amenbo 水(みず)の 上(うえ)を すいすい。 · tonbo 草(くさ)の 上(うえ)を とんで いるよ。 `Spot` shares its name with the decoration `Spot` in `rewards.ts`; a module that needs both imports one under an alias.

**C3. Catalog (step 03)** — `src/catalog.ts`

```ts
export const toolIds = ["sprinkler", "trowel", "rod-bamboo", "rod-reel"] as const;
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru", "koinobori", "medaka-tank"] as const;
export const baitIds = ["worms"] as const; export type BaitId = (typeof baitIds)[number];
export const knownBait = (id: string): id is BaitId => …;
export type CatalogId = SeedId | ToolId | DecorationId | ToyId | BaitId;
export type ShopId = "mugi" | "tackle";
export interface CatalogEntry {
  id: CatalogId; kind: "seed" | "tool" | "decoration" | "toy" | "bait"; name: string; art: string;
  stackable: boolean; unique: boolean; price: number | null;
  pack?: number;                                  // units added per purchase (worms: 5)
  requires?: CatalogId;                           // must be owned first (rod-reel → rod-bamboo)
  bonus?: { id: CatalogId; count: number }[];     // given with the purchase (rod-bamboo: worms × 3)
}
export interface Inventory { seeds; tools; decorations; toys; bait: Partial<Record<BaitId, number>> }  // existing fields unchanged
export const shops: Record<ShopId, readonly CatalogId[]> = {
  mugi: ["flower", "komatsuna", "red-flower", "blue-flower", "daikon", "sprinkler", "scarecrow", "lantern", "tanuki"],  // was rewards.shopOffers
  tackle: ["rod-bamboo", "rod-reel", "worms"],
};
export const rates: { …existing; baitCap: 20 };
```

Entries: `rod-bamboo` tool, unique, 40, name 竹(たけ)の つりざお, art `rod_bamboo`, `bonus: [{ id: "worms", count: 3 }]`. `rod-reel` tool, unique, 150, name リールの つりざお, art `rod_reel`, `requires: "rod-bamboo"`. `worms` bait, stackable, not unique, 5, `pack: 5`, name みみず（5ひき）, art `worms`. `koinobori` decoration, never sold (`price: null`), name こいのぼり, art `deco_koinobori`. `medaka-tank` decoration, never sold, name メダカの 水(すい)そう, art `deco_medaka_tank`. Grant specs: `quest:river-tier1` → `koinobori` × 1, 0 どんぐり, line つり具屋(ぐや)さん「すごいね！ お祝(いわ)いに こいのぼりを どうぞ。」; `quest:river-all` → `medaka-tank` × 1, 0 どんぐり, line つり具屋(ぐや)さん「ずかんの 魚(さかな)、ぜんぶ そろったね！ メダカの 水(すい)そうを どうぞ。」. `emptyInventory()` returns `bait: {}`; `validInventory` requires `bait` to be a record of counts ≥ 0 (unknown keys pass; `sanitize` drops them).

**C4. Rewards (step 03)** — `src/rewards.ts`

```ts
export type BuyCheck = "ok" | "unavailable" | "held" | "requires" | "full" | "short";
export function buyCheck(p: Progress, id: CatalogId, shop: ShopId = "mugi"): BuyCheck;
//   "unavailable": not in shops[shop] or price null; "held": unique and owned; "requires": entry.requires not owned;
//   "full": bait with baitCount(p, id) + pack > rates.baitCap; "short": price > balance; else "ok" (checked in this order)
export function buy(p: Progress, id: CatalogId, shop: ShopId = "mugi"): boolean;
//   buyCheck === "ok", else false with nothing changed. Raises wallet.spent by price; adds the item (bait: + pack);
//   then each bonus item (bait bonus clamped so the count never exceeds rates.baitCap). Never touches grants or earned.
export const baitCount: (p: Progress, bait?: BaitId) => number;   // default "worms"; inventory.bait[bait] ?? 0
export function takeBait(p: Progress, bait?: BaitId): boolean;    // default "worms"; −1, false with nothing changed at 0
```

`shopOffers` is removed; every consumer (`shop-view.ts`, `quests.ts` shop rule) reads `shops.mugi`. `give` (grants) handles the `bait` kind (adds counts, clamped to the cap). The single-writer rule is unchanged.

**C6. River model (step 04)** — `src/river.ts`

```ts
export function riverHash(seed: number, n: number, salt: number): number;  // unsigned 32-bit; grabPrize's mixer with a salt; pure
export const riverOpen = (p: Progress): boolean => shopOpen(p.garden);
export const tackleAvailable = (p: Progress): boolean => p.place === "river" && !p.mapOpen && riverOpen(p);
export function rodTier(p: Progress): 0 | 1 | 2;                 // 2 with rod-reel, 1 with rod-bamboo, else 0
export function chooseSpot(p: Progress, spot: Spot): void;       // sets fishing.spot; nothing else
export interface CastResult { fish: FishId; size: Size; fresh: boolean; shadow: boolean; wait: number; grants: GrantId[] }
export function cast(p: Progress, day: number): CastResult | null;
export function creaturesToday(p: Progress, day: number): CreatureId[];   // in creatureIds order
export function findCreature(p: Progress, id: CreatureId, day: number): boolean; // true only when newly recorded
export type FishCellState = "caught" | "empty" | "needs-rod";
export interface FishCell { id: FishId; spot: Spot; tier: 1 | 2; state: FishCellState; best: Size | null; count: number }
export interface CreatureCell { id: CreatureId; found: boolean }
export interface Board { fish: FishCell[]; creatures: CreatureCell[]; caught: number; fishTotal: number; found: number; creatureTotal: number }
export function boardCells(p: Progress): Board;                   // fish in fishIds order (spot, then tier), creatures in creatureIds order
export type RiverQuestState = "hidden" | "buy-rod" | "try" | "done";
export function riverQuestState(p: Progress): RiverQuestState;  // hidden until riverOpen; done once fishing.casts > 0; else buy-rod with rodTier 0, try otherwise
```

`cast` (design §5.3), refusing with `null` and nothing changed when `rodTier(p) === 0`, `fishing.spot === null` or `baitCount(p) === 0`. Otherwise: `rewards.takeBait(p)`; `n = fishing.casts` before the increment; `h(k) = riverHash(p.grabSeed, n, k)`. `eligible` = fish at the spot with `tier ≤ rodTier`, in `fishIds` order; `uncaught` = eligible not in `catches`. New species when `uncaught` is non-empty and (`dry[spot] ≥ 2` or `h(1) % 10 < 4`): fish = `uncaught[h(2) % uncaught.length]`, `dry[spot] = 0`. Otherwise fish = `eligible[h(3) % eligible.length]`, and `dry[spot] += 1` when `uncaught` is non-empty. Size: rod tier 1 → `h(4) % 10 < 6` ? 0 : 1; rod tier 2 → `< 5` 0, `< 8` 1, else 2. `shadow` = the spot holds an uncaught fish with `tier > rodTier` and `h(5) % 3 === 0`. `wait = 1500 + h(6) % 1500`. Update `catches[fish]` (`first` = day if new, `count + 1`, `best = max`), `casts += 1`, `last`. Then `rewards.grant(p, "quest:river-tier1", day)` when every tier-1 fish is caught and `rewards.grant(p, "quest:river-all", day)` when every fish is; `grants` lists the IDs newly granted, in that order. `fresh` = the species was not in `catches` before.

`creaturesToday`: `raw(d, i) = riverHash(p.grabSeed, d, 10 + i) % 2 === 0` for creature index `i`; `kame` is always present; another creature is present on `d` when `raw(d, i) || (!raw(d − 1, i) && !raw(d − 2, i))`. This guarantees a day of presence in any 3 consecutive days with no save state. `findCreature` sets `seen[id] = day` only when the creature is in `creaturesToday(p, day)` and not yet seen.

`boardCells` fish state: `caught` when in `catches`; else `needs-rod` when `tier > Math.max(rodTier(p), 1)`; else `empty`. `best` is the caught `best` or null.

**C7. Tackle shop and shop config (step 05)** — `src/shop-view.ts`, `index.html`

```ts
export interface ShopSection { id: string; heading: string; offers: readonly CatalogId[] }
export interface ShopConfig {
  id: ShopId;                       // passed to buy / buyCheck
  title: string; back: string; greeting: string;   // ruby HTML
  sections: readonly ShopSection[];
  boughtLine: (id: CatalogId) => string;
  grabBag: boolean;                 // おたのしみ ぶくろ section (mugi only)
  extraRows?: (p: Progress, sectionId: string) => string[];  // mugi: the trowel info row in its tools section
}
export const mugiShop: ShopConfig;    // today's sheet, byte-for-byte the same HTML
export const tackleShop: ShopConfig;  // title つり具屋(ぐや); back ‹ 川(かわ)へ; greeting つり具屋(ぐや)さん「いらっしゃい。ゆっくり 見(み)て いってね。」;
                                      // sections さお [rod-bamboo, rod-reel], えさ [worms]; bought lines: rod → つり具屋(ぐや)さん「まいど！ 川(かわ)で ためして ごらん。」,
                                      // worms → つり具屋(ぐや)さん「たくさん つれると いいね。」
export function canBuy(p: Progress, id: CatalogId, shop?: ShopId): boolean;          // buyCheck(p, id, shop) === "ok"
export function shopHtml(p: Progress, state: ShopState, day: number, config?: ShopConfig): string;  // default mugiShop
export function mountShop(dialog: HTMLDialogElement, deps: ShopDeps, config?: ShopConfig): ShopView;  // default mugiShop
```

Row states from `buyCheck`: `held` → 持(も)っている (disabled); `requires` → 竹(たけ)の つりざおが 先(さき)だよ (disabled; built as `${catalog[requires].name}が 先(さき)だよ`); `full` → いっぱい (disabled); `short` → あと {n} (disabled); `ok` → 買(か)う. A `bonus` entry shows みみず 3ひき おまけつき under the name. The confirm card, `catchUp` before purchase, the 「−n」 pop, the tap guard, focus handling and close-on-adopt are shared unchanged. The tackle sheet is `<dialog id="tackle" aria-labelledby="shop-title">` in `index.html`; its inner ids match the shed's (only one sheet is open at a time and a closed sheet is emptied). Section ids: `tackle-rods`, `tackle-bait`.

## 4. Scope and implementation guidance

### Contracts produced (copied from the index, unchanged)

**C8. Map, quest and place (step 06)** — `src/neighborhood.ts`, `src/quests.ts`, `src/main.ts`

- `pins.river = { art: map_river, label: ruby("川", "かわ") }`, shown when `canVisit("river", …)`; the map grid gains a `river` area that keeps every pin ≥ 44 px and the map within 320 × 568.
- `QuestId` adds `"river"`, `QuestIcon` adds `"river"` (art `map_river`), `questPriority` puts `"river"` right after `"shop"`. Title 川(かわ)で つり. From `riverQuestState`: `hidden` → no entry; `buy-rod` → `new`, status つり具屋(ぐや)で つりざおを 買(か)おう; `try` → `new`, status 川(かわ)で つってみよう; `done` → `done`, status はじめての 一(いっ)ぴき. Target `{ place: "river" }`.
- `renderPlace("river")` puts `<div id="river-scene" class="river-scene"></div>` in the stage (no default avatar; the river view draws the pup). Place title 川(かわ).

**C9. River view (step 06 creates; 07 adds casting; 08 adds creatures)** — `src/river-view.ts`, `src/river.css`

```ts
export interface RiverDeps {
  current: () => Progress;
  catchUp: () => boolean;            // storedAhead + adopt; true when it adopted
  persist: () => boolean;            // one saveUnlessBehind write; may adopt instead (current() becomes a new object)
  changed: () => void;               // redraw the page around the river (balance, 手帳 dot)
  day: () => number;
  reducedMotion: () => boolean;
  sound: (cue: "cast" | "bite" | "splash") => void;   // main plays it only when sound is on (step 07)
  openShop: () => void;              // opens the tackle sheet
  openBoard: () => void;             // opens 川の ずかん (step 09; a no-op before)
  speak: (html: string) => void;     // narration line (neighborhood.speak)
}
export interface RiverView { render(): void; refresh(): void; stop(): void }  // refresh after an adopt; stop when leaving the place
export function mountRiver(scene: () => HTMLElement | null, controls: HTMLElement, deps: RiverDeps): RiverView;
export const riverCopy: { … };       // Appendix A view strings (ruby HTML)
```

DOM hooks (QA scripts rely on them): signs `button[data-river-spot="stone|reeds|tree"]` (`aria-pressed` on the chosen one); hut `button[data-river-shop]` in the scene and `#river-shop` in the controls; pup `.river-pup` with `data-spot`; creatures `button[data-creature="<id>"]` (step 08); status line `#river-status`; visually hidden live region `#river-live` (`aria-live="polite"`); worm count `#river-worms` (みみず {n}); action button `#river-action` with `data-phase="idle|waiting|bite|reeling|card"` and `disabled` when it cannot act; catch card `#river-card` with release button `#river-release`; grant card `#river-grant` with its close button `#river-grant-done`; board button `#river-board`.

### Changes

0. **Prep refactor `2c88756` and step 03's stubs.** Step 03 left do-nothing `case "river":` entries in `main.ts` `activeScene` and `render` and in `neighborhood.ts` `renderPlace`, and excluded `"river"` from the `pins` `satisfies` type. Replace the stubs with the real wiring and remove the exclusion, so `pins` must have a `river` entry. Take the scene title from `placeLabel("river")` rather than writing 川 a second time.

1. **`src/river-view.ts` + `src/river.css` (new).**
   - Pure helpers, exported for tests: `riverSceneHtml(p, glow: boolean)` (signs as `<button type="button" data-river-spot>` with the live `spotNames` text over the `river_sign` art, `aria-pressed`; the hut button `data-river-shop` with `aria-label="つり具屋"`; the pup `.river-pup` with `data-spot` and the `pup_fish` wait frame) and `riverControlsHtml(p)` (status, live region, worms, action, buttons).
   - Status line priority: no rod (`rodTier(p) === 0`) → no-rod line; else no worms (`baitCount(p) === 0`) → no-worms line; else no spot → どこで つる？; else `{spot}で つるよ。` with `spotNames[spot]`. With no rod and no spot the no-rod line wins.
   - `#river-action`: label 投(な)げる, `data-phase="idle"`, `disabled` unless rod, worm and spot are all present. No click handler in this step.
   - Sign tap (guarded): `chooseSpot(p, spot)`, `persist()`, redraw scene and controls; the pup slides to the sign (CSS transition; none under reduced motion). If `persist()` adopted another tab's save, redraw from `current()` (its spot wins). A tap on the already chosen sign redraws the same state; skipping its write is optional (one extra write is harmless).
   - Hut and `#river-shop` (guarded) → `deps.openShop()`. `#river-board` (guarded) → `deps.openBoard()`.
   - `render()`: draws into `scene()` (the stage's `#river-scene`; skip the scene part when it is null) and `controls`. On an arrival with `rodTier(p) === 0` (PD8) it calls `deps.speak(riverCopy.arrival)` and adds a one-shot glow class to the hut unless `reducedMotion()`. `refresh()` redraws without narration or glow. `stop()` clears any pending timers (none yet; steps 07–08 use it).
   - Layout: controls stack below the scene; the action button ≥ 56 px tall and full width, above 川の ずかん and つり具屋; 川の ずかん and つり具屋 side by side, each ≥ 44 px. Scene signs and hut ≥ 44 × 44 px at 320 × 568.
2. **`src/neighborhood.ts` / `src/neighborhood.css`.** Add `pins.river` (C8). Change the map grid to fit a seventh pin (for example a fourth row or a `river` area beside `pond`; keep `aspect-ratio`/`min-height` sensible and every pin ≥ 44 px at 320 wide). Place the pin near the river drawn in `map_ground` if it has one. `renderPlace("river")` emits `<div id="river-scene" class="river-scene"></div>` as props and omits the default avatar; set the stage background to `river_scene` through a `[data-place="river"]` rule. Add `river: image(riverPin)` to `questIcons`.
3. **`src/quests.ts`.** Add the `river` quest per C8, with a rule `river(p)` built on `riverQuestState(p)` (status per state via the rule's `status`), `titles.river`, `icons.river = "river"`, `targets.river = { place: "river" }`, `statuses.river` (`tomorrow` unused → dash), and the rule in `quests()`'s list. `questPriority`: insert `"river"` after `"shop"`.
4. **`src/main.ts`.**
   - Mount the river view once: `mountRiver(() => document.querySelector("#river-scene"), actions, deps)` with `catchUp`/`persist`/`changed`/`day`/`reducedMotion` as the shop uses them, `openShop: () => tackle.open()`, `openBoard: () => {}`, `speak: neighborhood.speak`, `sound: () => {}` (step 07 replaces it with the cue player).
   - Render switch: `case "river": title.innerHTML = ruby("川", "かわ"); riverView.render();` (after `neighborhood.renderPlace`, so `#river-scene` exists). Add `"river"` to the switch that returns no dialogue scene (line ~350).
   - Leaving the river (`goTo` another place, opening the map) calls `riverView.stop()`. `adopt(next)`: if the page is at the river, `riverView.refresh()`; close the tackle sheet when `!tackleAvailable(progress)` (as the shed closes on `!shopAvailable`).
   - Mount the tackle sheet here (step 05 does not; see §3).
5. **`index.html`.** Nothing new for the river (the scene and controls are drawn into existing containers); `<dialog id="tackle">` exists from step 05.
6. **Tests' registries.** Add `src/river-view.ts` to `copyFiles` in `src/copy-check.test.ts`. Add the four pup lines to `pupLines()` in `src/pup-voice.test.ts`, read from `riverCopy`.

### Invariants to preserve

- The view never writes `fishing` except through `chooseSpot`, and never writes inventory or wallet.
- No pin, no quest and no reachable river before `shopOpen(p.garden)`.
- Mugi's shed behaves exactly as before; the tackle sheet opens only while `tackleAvailable`.
- No save shape change; `isBehind` untouched.

### Exclusions

No casting, timers, sound cues, catch or grant cards (step 07); no creatures (step 08); no 川の ずかん sheet or 手帳 button (step 09). Do not change `river.ts` behaviour, the catalog, rewards or the save.

## 5. Verification

Test-first: write the failing tests, record a red run, then implement.

**Unit tests (Vitest).**

- `src/quests.test.ts`: a fresh save and a save at `planted` have no `river` entry; at `sprout` with no rod the entry is `new` with status つり具屋で つりざおを 買おう (compare with `ruby()` output); with `rod-bamboo` bought (via `buy(p, "rod-bamboo", "tackle")`) it is `new` with 川で つってみよう; with `fishing.casts > 0` (use `currentSaves.angler()` or a real `cast`) it is `done` with はじめての 一ぴき and no target; `hasNewQuest` is true while it is `new`; `questPriority` has `"river"` immediately after `"shop"`; the target is `{ place: "river" }`.
- `src/river-view.test.ts` (new), HTML strings:
  - three sign buttons with `data-river-spot` in `spots` order, visible `spotNames` text, `aria-pressed="true"` only on `fishing.spot`; hut button `data-river-shop`; `.river-pup[data-spot]` matches the chosen spot.
  - status line for: no rod (no-rod line even with no spot), rod + 0 worms (no-worms line), rod + worms + no spot (どこで つる？), rod + worms + spot (「石の 下で つるよ。」 as ruby HTML).
  - `#river-worms` reads みみず {n} from `baitCount`; `#river-action` has `data-phase="idle"`, label 投げる, and `disabled` in each of the three missing cases and not when all are present.
  - `#river-board` and `#river-shop` present; `#river-live` present with `aria-live="polite"`.
  - no `<rt>` without `aria-hidden` (also covered by `ruby-aria.test.ts`).
- `src/street.test.ts` (or neighborhood tests if they exist): `canVisit("river")` false before `sprout`, true at `sprout` and `delivered` (already step 03; keep passing).
- `src/pup-voice.test.ts` passes with the four new lines; `src/copy-check.test.ts` passes with `river-view.ts` listed.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 06 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step06-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs`, `minigame-browser-qa.mjs`). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on and off. Run as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seeded saves are built in Node from `currentSaves` and the game's actions and injected into storage. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards. Cases:

1. **AC1, before.** A save at `planted` (shed not open): the map has no 川 pin; 手帳 has no 「川で つり」.
2. **AC1, after.** A save at `sprout`: the 川 pin is visible, ≥ 44 px, inside the map without horizontal scroll at 320 wide; 手帳 shows 「川で つり」 as new with status つり具屋で つりざおを 買おう; following the quest opens the river.
3. **Arrival.** With no rod: narration 川の 水が きらきら して いる。 shows; `#river-status` has the no-rod line; `#river-action` disabled; the hut has its glow class only with reduced motion off.
4. **AC2.** Seed exactly 40 どんぐり (earned through game actions in the Node builder). Open つり具屋 from the hut: リールの つりざお row reads 竹の つりざおが 先だよ (disabled); buy 竹の つりざお through the confirm card: balance 0, `#river-worms` みみず 3, the bought line shows. Seed more どんぐり and buy worms: 5 どんぐり for 5 worms. Buy up to the cap: from 16 worms the worm row reads いっぱい (PD4) and the count never exceeds 20. Double tap on 買う buys once.
5. **Spot choice.** Tap 草の 中: status 「草の 中で つるよ。」, `aria-pressed` moves, `.river-pup[data-spot="reeds"]`; reload: the spot is remembered; `#river-action` enabled with rod and worms. Double tap on a sign changes nothing more.
6. **Layout.** At both sizes: action button ≥ 56 px tall and full width, above 川の ずかん and つり具屋; signs, hut, 川の ずかん and つり具屋 ≥ 44 × 44 px; no horizontal scroll; screenshots with furigana on and off.
7. **Mugi's shed unchanged.** From the garden the shed opens with its usual sections and the tackle sheet does not.

## 6. Completion criteria

- [ ] C8 holds: pin, map grid, quest (states, statuses, priority, icon, target), `renderPlace("river")`.
- [ ] C9 first half holds: `mountRiver`, `riverCopy`, the DOM hooks listed for this step, status priority, disabled rules, tap guard, PD8 narration and glow.
- [ ] The tackle sheet opens from the hut and `#river-shop` and closes when an adopted save leaves the river.
- [ ] `river-view.ts` in `copyFiles`; the pup's river lines in `pup-voice.test.ts`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step06-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 06: River place, map pin and quest` on `main`; not pushed.
- [ ] Index row 06 updated to `done` with the commit hash; deviations recorded below; a log line added to [log.md](log.md).

## 7. Execution record

Engineer (sonnet), 2026-12-04, against `fbe212f`.

**What now works.** Once Mugi's shed is open the map shows a 川 pin (a fourth grid row, bottom right by the river, only while the pin is shown; the map is unchanged before). The pin and 手帳 quest 「川で つり」 open the river: stage background `river_scene` (`#destination-art[data-place="river"]`, aspect 80:104), three sign buttons with live ruby text, the hut button, the pup (`pup_fish__wait`) at the chosen spot, and below it the controls (`#river-status`, `#river-live`, `#river-worms`, `#river-action` disabled and without a handler, `#river-board` and `#river-shop` as no-op and sheet openers). `src/river-view.ts` (`riverSceneHtml`, `riverControlsHtml`, `riverCopy`, `mountRiver`) and `src/river.css` are new. The tackle sheet is mounted in `main.ts` with `available: () => tackleAvailable(progress)`; `adopt` closes it when not available, the `storage` handler calls `tackle.refresh()`, and `#tackle` is in the chrome mask list. `pins` no longer excludes `"river"`; `river` quest after `shop` in `questPriority`.

**Tests.** New `src/river-view.test.ts` (signs, aria-pressed, pup spot, hut, status priority, worms, action disabled cases, hooks, no bare `rt`); `quests.test.ts` (river quest states, priority, target, copy; F10 fixture now also lists `river`, a deliberate change since the shed is open there); `pup-voice.test.ts` (choose, three spot lines, no rod, no worms from `riverCopy`); `copy-check.test.ts` (`src/river-view.ts` in `copyFiles`; five approved-copy allow-list entries). Red run #1947 (`npm test`: missing `river-view`, quest ids), then #1948 (4 failing: copy runs and the old quest fixtures), green #1949 (1595 passed); `npm run check` #1950.

**Behaviour notes.** `main.ts` keeps `riverShown` so the arrival narration and hut glow happen once per arrival (PD8) and later redraws (adopt, day change) call `riverView.refresh()`. A sign tap patches the pup's `data-spot` and `aria-pressed` in place so the CSS transition slides the pup; the controls redraw. `catchUp` is passed to the view but not used in this step (choosing a spot is not progress).

**Deviations.** (1) Sign canvas: signs are `clamp(88px, 29.5%, 112px)` wide, wider than the 64 px of step 01, so the longest name 大きな 木の 下 fits with ruby; positions moved to 16.5 / 47.5 / 79% (step 01: 15 / 47.5 / 80) so no two signs overlap and nothing leaves the stage at 320, sign anchor y 78 (was 80) so the signs clear the hut. The pup stands at y 63 (was 67) and sits behind the sign tops. (2) The map is stretched to a 192:262 aspect when the pin is shown (`background-size: 100% 100%`), not redrawn. (3) AC2 "from 16 worms the row reads いっぱい" is covered by unit tests (step 03/05); the browser buys 3 to 8 to 13 to 18 and checks いっぱい at 18 (a pack cannot land on 16 from 3). (4) The rain overlay can show on the river (the page's weather is shared).

**Browser QA.** Fixtures built in Node (`reports/river-fishing/step06-fixtures.mjs`, from `currentSaves`, `buy`, `chooseSpot`). Script `.git/orchestrator/river-step06-qa.mjs`, run through `awake.sh` on port 4174.
Final matrix, `river-step06-qa.mjs`: Chromium (Pixel 7) 288/288 and WebKit (iPhone 13, preflight passed) 288/288 at 390 x 844 and 320 x 568, furigana on and off, reduced motion on (plus off with furigana on); results `reports/river-fishing/step06-qa-chromium.json` and `step06-qa-webkit.json`, screenshots `step06-<engine>-<width>-f<on|off>-{map,quest,river,tackle-full}.png`. Cases: AC1 before (planting save: no pin, no quest) and after (pin >= 44 and inside the map, quest new with the buy-rod status, following it opens the river); arrival narration, no-rod status, disabled action, hut glow only with motion; AC2 (40 どんぐり: reel row 先だよ and disabled, rod bought once on a double tap, balance 0, 3 worms; then packs 5 for 5 up to 18 worms, いっぱい, never over 20); spot choice, aria-pressed, pup, reload, double tap across signs, slide instant or animated; layout (signs, hut, 川の ずかん, つり具屋 >= 44; 投げる >= 56 and full width; sign text fits; no overlap; no horizontal scroll); rod with no worms; 川の ずかん is a no-op; two tabs (another tab's save at the garden closes the sheet); quest done after casts; shed unchanged. Earlier runs found and fixed: sign text laid out one character per line (a grid span), a sign wider than the stage at 320, two sign overlaps after widening, WebKit text overflow at 320 (text box height 66%).

**Provisional strings.** None: every new line is from Appendix A. The sign, hut and pup carry no extra text; `aria-label="つり具屋"` on the hut is the bare Appendix A name.

**Open questions.** The map is stretched, not redrawn, for the fourth row; an art pass could add a taller `map_ground`.

### Review round 1 (found 1, fixed 1)
Blocking: the pup was hidden behind the chosen sign (signs 88 to 112 px wide, pup anchored at 63/104, so only ears and eyes showed; the rod was hidden and the signs crowded step 08's creature spots). Fixed in `src/river.css` by going back to step 01's geometry: signs `clamp(72px, 24%, 80px)` at 4:3, anchor 80.8/104 at 15 / 47.5 / 80%; pup at 66/104 (`pup_fish__wait` has opaque rows 2 to 22, so its feet clear the sign top and its ears clear the bobber water); hut anchored at 103.3/104 so its bottom edge matches step 01's (y 100 plus 12 px) and the tree sign clears its roof. Labels wrap to two lines inside the smaller sign at the same size as before (0.7rem, ruby 0.5rem, line-height 1). The CSS has no unit-testable positions, so the check is the browser script: it now asserts that the pup does not sink behind the board, that none of the step 01 creature boxes (kame, kawasemi, shirasagi, amenbo, tonbo at 44 px) and none of the step 01 bobber squares touch a sign, the hut or the pup, and that signs, hut and labels stay inside; Chromium 300/300 and WebKit 300/300 (preflight passed), both sizes, furigana on and off, reduced motion on and off. Screenshots `step06-{chromium,webkit}-{390,320}-f{on,off}-river.png` checked by eye.

### Review round 2 (found 1) → round 3 fix, engineer escalated sonnet→opus
Blocking: the sign labels. With furigana on, 大きな 木の 下 wrapped as 大きな 木の / 下 and the lone 下 spilled over the board onto the posts (WebKit: 4 px over at 390, 8 px at 320). With furigana off, every label sat on the board's top frame (`min-height: 60%`, `margin-top: 3%`), centred only by accident when ruby added height. Fixed:
- `src/river-view.ts`: the tree sign's text breaks after 大きな (`signLabel`, a `<br>` after the word space, so the text is still the name; `spotNames` unchanged, C2). Each sign button now has `aria-label` set to the bare, unbroken name (`plainText(spotNames[id])`), and its text sits in an inner `.river-sign-label`. Unit test added in `river-view.test.ts`. It was red (#1987: no break) before the change and green after (#1988).
- `src/river.css`: `.river-sign-text` is an absolute flex box over the board face (sprite `river_sign.png` 32 x 24, board inside the dark outline x 1..31, y 1..18), centred both ways, `white-space: nowrap`. Single-line labels keep 0.7rem with ruby at 0.5rem. WebKit (Hiragino) makes each ruby line about 1.3em tall whatever `line-height` says, so the two-line label needs 43 px and the 4:3 face at 72 px wide is 38 px. So the tree sign alone is 4:3.5 (`aspect-ratio: 32/28`, `translate(-50%, -100% * 24/28)`), growing downward with its top level with the others (the pup's feet are 1 px above the sign tops at 320). Its text is 0.64rem with ruby at 0.44rem, readings 1 px nearer the kanji. The extra height falls on the hut's transparent top rows (`river_hut.png` rows 0..4 of 44); signs get `z-index: 1`, so the posts tap the sign there.
- Measured label heights at 320: WebKit tree 41.3 px in a 44.6 px face, single 22.9 px in 38.3 px; Chromium tree 32.2 px, single 19.2 px.
- Browser script `.git/orchestrator/river-step06-qa.mjs` new checks: every label's box (range plus each ruby and rt) lies inside the board face; the tree label is 大きな / 木の 下 and the other two are one line (checked word by word); every label is centred vertically (gaps within 2 px); the tree sign's top is level with the others; the signs don't overlap the hut's drawn roof; the tree's posts tap the sign and the hut body taps the hut. Red against the round-2 build: #1991, 602/636 (both defects on both engines, plus the WebKit spill). Green: #1995, 660/660, Chromium (Pixel 7) and WebKit (iPhone 13, preflight passed), 390 x 844 and 320 x 568, furigana on and off, reduced motion on and off. Pup, rod, bobber water and step 01 creature boxes are re-verified by the existing checks. The 8 `step06-{chromium,webkit}-{390,320}-f{on,off}-river.png` were checked by eye.
- Not done: the optional nit, giving the pup's feet 1–2 px of clearance. It has 1 px at 320 and 5 px at 390, unchanged.

The round 3 fix is commit `983257b` (amended by the coordinator only to drop the trailer; the tree is unchanged).

### Review round 3 (opus): clean at `983257b`
Reviewer runs #2006 (`npm test` 1596 passed), #2007 (`npm run check`), #2008 (`npm run content:check`). Two nits deferred:
- (a) In Chromium with furigana on, the tree sign's second-line ruby nearly touches the 大きな line (`src/river.css:44-45`, line-height 1).
- (b) The sign `aria-label` (`src/river-view.ts:56`) is not HTML-escaped. That is safe for the current names, which contain no markup characters.
