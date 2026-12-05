# Step 03: Catalog, rewards and save v8

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R2, R10, R11, R12), §2.4 (AC2, AC10, AC11), §4.3, §4.8, §5.1, §5.2, §5.4, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: yes** (save shape, two-tab rules, purchases). Suggested tier: opus engineer, opus reviewer.

## 1. Identity and objective

**Step 03: Catalog, rewards and save v8.** Add the river's items to the catalog (two rods, worms as a new `bait` kind, two gift decorations), replace the single `shopOffers` list with a per-shop `shops` table, and add the two completion grant specs and `rates.baitCap`. Teach `rewards.ts` to buy from a named shop with `requires`, `pack`, `bonus` and the bait cap (through one `buyCheck` that the shop view will also use), and to use up worms (`takeBait`). Raise the save to v8: `Progress` gains `fishing` (the C2 shape from step 02) and `inventory.bait`, `places` gains `"river"`, validation and `sanitize` cover both, and `isBehind` gains the casts and seen rules. `canVisit("river")` follows the shed.

After this step a stored v7 save starts a fresh game with the existing reset line, a fresh game plays exactly as before, and むぎの 納屋 sells the same items with the same HTML. Nothing in the UI reaches the river or the tackle shop yet (steps 05 and 06).

## 2. Requirements and context

Restated from the design:

- **R2 Tackle shop (data and purchase half).** つり具屋 sells 竹の つりざお (40 どんぐり, comes with 3 worms), worms in packs of 5 for 5, and リールの つりざお (150) once the bamboo rod is owned. Rods are unique tools. Worms stack, up to a cap of 20. The view is step 05.
- **R10 Completion gifts (data half).** Grants, once each: all tier-1 fish → こいのぼり (decoration); all M3 fish → メダカの 水そう (decoration). They are placed like other decorations. This step adds the decorations and grant specs; step 04 grants them from `cast`, step 07 shows the card.
- **R11 Single writers.** `rewards.ts` stays the only writer of `inventory`, `wallet` and `grants`; worms leave only through `rewards.takeBait`. `river.ts` is the only writer of `fishing` (this step only creates the empty shape in `newProgress` and sanitizes it on load). Fishing never earns どんぐり (D6).
- **R12 Saves and tabs.** Save v8 with no migration from v7 (release-plan §4.2). Two-tab safety follows the toys' rules, with `fishing.casts` as the monotonic record.
- **D1 (§4.8).** One worm per cast; packs of 5 for 5; cap 20; rule 5a stays tools and decorations only. Rods are tools and never leave, so 5a covers them unchanged; an upgrade adds `rod-reel` beside `rod-bamboo` and never replaces it. The worm count is not progress: buying raises `wallet.spent` (already compared), using one raises `fishing.casts` (compared from this step).
- **D7 prices.** Rod 40 (+3 worms), worms 5 for 5, reel rod 150. They live in the one catalog table and are tuned in playtest.
- **§5.4 Save v8.** `saveVersion = 8`. A v7 save fails `validCurrent` and starts fresh with the approved reset line. The bump is needed regardless: a v7 build's `sanitize` would drop the new tools, decorations and `bait` and then write the shorter save; at v8 an old tab refuses instead (`refuseNewerSave`). `isBehind` adds, beside the memories rule: `stored.fishing.casts > next.fishing.casts`, and `stored.fishing.seen` has an ID `next` lacks. `spot` and `last` are not progress (last writer wins). Update the rule 5a comment and its note.
- **AC2 (data half).** With 40 どんぐり, buying 竹の つりざお leaves 0 and gives the rod plus 3 worms. Worms cost 5 for 5. At the cap the worm purchase is refused (いっぱい in step 05). リールの つりざお cannot be bought until the bamboo rod is owned.
- **AC10 (part).** `wallet.earned` never rises from fishing: nothing added here writes `earned`; the gift specs carry 0 どんぐり.
- **AC11 (part).** A v7 save starts a fresh game with the existing reset line. A stale tab that has not seen another tab's cast adopts the stored save instead of writing (`isBehind` casts rule). The equal-cast race through `cast` is step 04's test.

### Shared constraints that apply here (from the index)

- Pure modules (`progress.ts`, `catalog.ts`, `rewards.ts`, `river.ts`, `street.ts`, `quests.ts`, `garden.ts`) import no DOM and no `main.ts`. `trial.ts` gains no imports. `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`.
- Copy: every new name and line is copied exactly from Appendix A, with ruby on every kanji through `rb()` notation in `catalog.ts` (or `ruby()`), never a hand-written `<rt>`. Half-width digits. Rod names are clue copy: their kanji (竹) must be in `kanji10`.
- Saves: one `saveUnlessBehind` write per player action; any change to the save's shape raises `saveVersion` (this plan's one bump, 7 → 8, is here); older saves start fresh; no migrations. Adding a fish, creature, tool, decoration or bait ID later needs another bump.
- Tests: test-first with Vitest (`npm test`, environment `node`); beside the code as `src/**/*.test.ts`; `memoryStorage()` from `src/test-support/memory-storage.ts`; explicit days and seeds; fixtures built from `newProgress` and the game's own actions (`buy`, `takeBait`, `grant`, `earn`), never hand-written JSON. Record a red run before green. Must pass `npm run check`.
- Branch: `main`, one commit, not pushed.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD3 | Grant specs and the two decorations land here; granting them from `cast` is step 04, the grant card step 07. |
| PD4 | Strict bait cap: a pack is refused when `count + 5 > 20`, so the button reads いっぱい from 16 worms up and the count never exceeds 20. The rod's 3 bonus worms are clamped to the cap. |
| PD5 | `rewards.buyCheck` (C4) returns the reason an item cannot be bought; `buy` and the shop rows both use it. |
| PD9 | 持ち物 (`inventory-view.ts`) is unchanged: rods appear under 道具 through the existing tools list; worms are not listed; the gift decorations appear as other decorations. Check that adding the `bait` kind breaks no exhaustive switch there. |

## 3. Dependencies and prerequisites

- **Step 01 (river art)** must be done: `src/assets/sprites/rod_bamboo.png`, `rod_reel.png`, `worms.png`, `deco_koinobori.png`, `deco_medaka_tank.png` exist (C1).
- **Step 02 (river tables)** must be done: `src/river.ts` exports `Fishing`, `emptyFishing`, `validFishing`, `sanitizeFishing`, `creatureIds`, `fishIds`, `spots` (C2), and `src/river.test.ts` holds the AC8 kanji test and the import-boundary test.
- **Existing code at `7ca5f37`** (inspected): `catalog.ts` (`toolIds`, `decorationIds`, `CatalogEntry`, `unique()`, the `direct` grant table, `rates`, `emptyInventory`, `validInventory`); `rewards.ts` (`shopOffers`, `buy`, `give`, `owns`); `progress.ts` (`places`, `Progress` v7, `newProgress`, `validCurrent`, `sanitize`'s inventory rebuild, `isBehind` with the rule 5a comment and the memories rule, `saveVersion = 7`); `street.ts` `canVisit`; `quests.ts` `shop` rule (reads `shopOffers`); `shop-view.ts` (imports `shopOffers`, defines `canBuy`); `src/toys.test.ts` pins the version numbers 7 and 8; `src/test-support/fixtures/saves.ts` (`currentSaves`). `main.ts` holds the reset line (`resetMessage`) and needs only the compile-only `river` cases below.
- **Prep refactor `2c88756` (lands before this step; the plan was written at `7ca5f37`).** `rewards.ts` now has one exported `addItem(p, id, count)` with `switch (entry.kind)` and `assertNever` (`src/assert-never.ts`); `give` and `buy` both call it, and the already-owned tests in `buy`, `shop-view.ts` `held` and `quests.ts` use `catalog[id].unique`. Add the `bait` case **in `addItem` only** (stacking, cap per C3); do not add another per-kind branch to `buy`. `ItemKind` lives in `catalog.ts`. `canVisit` lists every place explicitly with a never default, so add `case "river"` there (shopOpen). Adding `"river"` to `places` is now a compile error in `main.ts` (`activeScene`, `render`) and `neighborhood.ts` (`pins`, `renderPlace`) as well: in this step add explicit do-nothing `case "river":` entries to those three switches, and exclude `"river"` from the `pins` `satisfies` type (`Exclude<Place, "review" | "trial" | "river">`) so no pin shows yet; step 06 removes that exclusion and fills the cases. Map titles come from `placeLabel(place)` in `neighborhood.ts`.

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

## 4. Scope and implementation guidance

### Contracts produced (copied from the index, unchanged)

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

**C5. Save v8 (step 03)** — `src/progress.ts`, `src/street.ts`

```ts
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review", "trial", "river"] as const;
interface Progress { version: 8; /* every v7 field */ fishing: Fishing; inventory: Inventory /* now with bait */ }
export const saveVersion = 8;
```

`newProgress` adds `fishing: emptyFishing()` (and `inventory.bait: {}` through `emptyInventory`). `validCurrent` adds `validFishing(value.fishing)` and the bait record. `sanitize` keeps only `knownBait` keys in `inventory.bait` and replaces `fishing` with `sanitizeFishing(fishing)`. `isBehind` adds, beside the memories rule: `stored.fishing.casts > next.fishing.casts` → behind; `stored.fishing.seen` has a creature ID `next` lacks → behind. Rods and the new decorations stay under rule 5a; worm counts, `fishing.spot`, `fishing.last` and `fishing.dry` are not progress. The rule 5a comment is updated: tools (rods included) and decorations never leave; toys and worms leave, with `memories` and `fishing.casts` as their records. `canVisit("river", p, chapter)` returns `shopOpen(p.garden)` (`src/street.ts`).

### Changes by file (inspected at `7ca5f37`)

- **`src/catalog.ts`.** Extend `toolIds` and `decorationIds` (append; existing order kept). Add `baitIds`, `BaitId`, `knownBait`, `ShopId`, `shops`. Widen `CatalogId`, `CatalogEntry.kind` and add the optional `pack`, `requires`, `bonus`. Add `bait` to `Inventory`, `emptyInventory` and `validInventory`. Import the five C1 PNGs. `unique()` already builds tools and decorations; give it (or a small sibling) a way to set `requires`/`bonus`, and add a `bait` builder. Add the two specs to the `direct` table and `baitCap: 20` to `rates` (and its type). `validGrantId` already accepts `quest:river-tier1` and `quest:river-all`; add a test that says so.
- **`src/rewards.ts`.** Remove `shopOffers`. Add `buyCheck`, `baitCount`, `takeBait`; make `buy` shop-aware per C4 (bait adds `pack`; tool/decoration push; bonus items through the same adding code; bait clamped at `rates.baitCap`). Extend `give` with the `bait` kind (clamped). Keep the header comment's single-writer list accurate (inventory includes bait). `owns` is unchanged.
- **`src/progress.ts`.** `places` += `"river"`; `Progress.version: 8`; `fishing: Fishing`; `newProgress` adds `fishing: emptyFishing()`; `validCurrent` adds `validFishing(value.fishing)` (the bait record is covered by `validInventory`); `sanitize`'s inventory rebuild keeps `bait` filtered by `knownBait`, and `progress.fishing = sanitizeFishing(progress.fishing)`; `isBehind` gains the two rules beside the memories rule and an updated rule 5a comment; the `isBehind` doc comment lists casts and found creatures; `saveVersion = 8`.
- **`src/street.ts`.** `case "river": return shopOpen(progress.garden);` (import `shopOpen` from `garden.ts`). No pin exists until step 06, so nothing reaches the place yet.
- **`src/quests.ts`.** The `shop` rule reads `shops.mugi` instead of `shopOffers`; behaviour unchanged.
- **`src/shop-view.ts`.** Minimal change only, so the code compiles and the shed is unchanged: import `shops` instead of `shopOffers`; `canBuy(p, id)` returns `buyCheck(p, id, "mugi") === "ok"`; the `kind()` filter reads `shops.mugi`. The `ShopConfig` generalisation and tackle rows are step 05; do not start them here. The shed's HTML must stay byte-identical (existing `shop-view.test.ts` passes untouched, or with only import changes).
- **`src/inventory-view.ts`** (PD9): no behaviour change; if a `switch` over `kind` or a `Record<kind, …>` stops compiling, add the `bait` case as "not listed".
- **`src/test-support/fixtures/saves.ts`.** `currentSaves` builders keep working at v8 (they start from `newProgress`). Optionally extend `rich()` with a bought `rod-bamboo` and worms through `buy(p, "rod-bamboo", "tackle")` after granting enough どんぐり through the game's own earn/grant paths; record what you did. `currentSaves.angler()` (with casts) is step 04's.
- **`src/toys.test.ts`** and any other test that pins versions 7 / 8: move to 8 / 9 (a "newer" save is now `version: 9`).
- **`src/river.test.ts`** (step 02's AC8 test): extend it so the clue-kanji check also covers `catalog["rod-bamboo"].name` and `catalog["rod-reel"].name` (ruby stripped), all in `kanji10`.

### Invariants to preserve

- `rewards.ts` is the only writer of `inventory` (bait included), `wallet` and `grants`. Nothing outside `rewards.ts` assigns `inventory.bait` (tested by a source scan of `src/` non-test files for `inventory.bait` writes, or an equivalent check).
- A purchase is not a grant: `buy` never touches `grants` or `wallet.earned`. Gift specs carry 0 どんぐり (D6, AC10).
- Rule 5a unchanged in substance: a stored tool or decoration this tab lacks means behind; rods and the gift decorations are covered by it.
- `isBehind` gains no rule for worm counts, `fishing.spot`, `fishing.last` or `fishing.dry`.
- Mugi's shed: same offers, same order, same rows, same HTML. `buy(p, id)` with the default shop behaves exactly as today for every Mugi item.
- `pup` and `start` stay non-progress; every other existing `isBehind` rule is unchanged.

### Exclusions

No river view, no map pin, no quest entry, no `cast`, no `ShopConfig`, no `<dialog id="tackle">`, no grant card. No new player-facing string beyond the catalog names and the two grant lines above.

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (Vitest).**

- `src/catalog.test.ts`:
  - The five new entries match C3 exactly (kind, price, unique, stackable, `pack`, `requires`, `bonus`, art import, name ruby with every `<rt aria-hidden="true">`).
  - `shops.mugi` equals the former `shopOffers` list in order; `shops.tackle` is `["rod-bamboo", "rod-reel", "worms"]`; every offered entry has a price.
  - `rates.baitCap === 20`; `knownBait("worms")` true, `knownBait("dango")` false.
  - `grantSpec("quest:river-tier1", p)` and `("quest:river-all", p)` give the decoration × 1, 0 どんぐり, the Appendix A line; `validGrantId` accepts both.
  - `validInventory` rejects a missing `bait`, a negative or non-integer count; accepts unknown bait keys.
- `src/rewards.test.ts`:
  - **AC2:** with exactly 40 balance, `buy(p, "rod-bamboo", "tackle")` is true, balance 0, `owns(p, "rod-bamboo")`, `baitCount(p) === 3`.
  - `buy(p, "rod-bamboo")` (default shop `mugi`) is false (`unavailable`); `buy(p, "lantern", "tackle")` is false.
  - `buyCheck` order: a held rod → `held`; `rod-reel` without `rod-bamboo` → `requires` (even with 150 balance); with the bamboo rod and 149 → `short`; with 150 → `ok`, then `buy` adds `rod-reel` beside `rod-bamboo` (neither replaced).
  - Worms: `+5` per purchase, `spent + 5`; at 15 worms a pack is `ok` (→ 20); at 16–20 it is `full` and `buy` changes nothing (PD4); `full` is reported before `short`.
  - Bonus clamp: a save holding 19 worms (built by buying and using) that buys `rod-bamboo` ends at 20, not 22.
  - `takeBait`: −1 per call; false and unchanged at 0; never changes `wallet`.
  - `give` with a bait item adds counts clamped to the cap (a test-local spec, or through a grant whose spec you add only in the test via a stub, if `grantSpec` cannot be stubbed, test `buy`'s bonus path instead and note it).
  - No purchase or `takeBait` changes `grants` or `wallet.earned`.
  - Source scan: no non-test file except `src/rewards.ts` writes `inventory.bait` (pattern for assignment or mutation, e.g. `inventory.bait[` followed by `=`, `inventory.bait =`).
  - Every existing Mugi purchase test still passes unchanged.
- `src/progress.test.ts` (v8):
  - `saveVersion === 8`; `newProgress` has `version: 8`, `fishing` deep-equal to `emptyFishing()`, `inventory.bait` `{}`; `places` includes `"river"`.
  - Every `currentSaves` fixture round-trips through `writeProgress` and `readSave` unchanged (`reset: false`).
  - **AC11 (v7 part):** a v7 save (a current fixture with `version: 7` and `fishing` and `inventory.bait` removed) loads as a fresh game with `reset: true`; the first `saveUnlessBehind` writes a v8 save over it. A save with `place: "river"` round-trips.
  - Fresh game with `reset: true` for each invalid v8 shape: missing `fishing`; `fishing.casts: -1`; `fishing.casts: 1.5`; a catch with `best: 3`; `spot: "bridge"`; `last` with `size: 5`; missing `inventory.bait`; `inventory.bait.worms: -2`.
  - A stored `{"version":9,…}` save: `readSave` throws `NewerSaveError`; `saveUnlessBehind` throws and leaves the stored string byte-identical; `storedAhead` returns null.
  - `sanitize`: a v8 save with `inventory.bait.dango`, `fishing.catches.iwana`, `fishing.seen.hotaru`, `fishing.dry.bridge` and `last.fish: "iwana"` loads with those keys dropped and `last` null, `reset: false`.
  - `isBehind`: stored `fishing.casts` 3 vs next 2 → behind; equal casts → not behind on that rule; next 3 vs stored 2 → not behind. Stored `seen.kame` that next lacks → behind; next with an extra seen creature → not behind. A stored save that differs only in worm count, `fishing.spot`, `fishing.last` or `fishing.dry` is not ahead. A stored `rod-bamboo` (or `koinobori`) this tab lacks → behind (rule 5a). Buying worms in the stored tab raises `spent` → behind (existing rule). No adoption drops this tab's own casts: when next has more casts, `saveUnlessBehind` writes.
  - The rest of the two-tab suite still passes.
- `src/street.test.ts`: `canVisit("river", …)` is false before `shopOpen` (openings `choose` … `planted`) and true at `sprout` and `delivered`.
- `src/quests.test.ts`: the `shop` entry behaves as before.
- `src/toys.test.ts`: version pins moved to 8 / 9; all pass.
- `src/river.test.ts`: the AC8 test now also covers the catalog rod names.
- `src/ruby-aria.test.ts` and `src/copy-check.test.ts` pass.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 03 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`): red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).
- `npm run sprites:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step03-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs` and `minigame-browser-qa.mjs` in the same folder). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Run it as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seeded saves are built in Node from `currentSaves` and the game's own actions, then injected into storage. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards. Cases:

1. Seeded v7 save (a shed-open garden fixture with `version: 7`, no `fishing`, no `inventory.bait`): the page opens as a fresh game with the reset line in `#save-status`; after the first action the stored save has `version: 8`, `fishing.casts: 0`, `inventory.bait: {}`.
2. Seeded `{"version":9,"x":1}`: the stored string is byte-identical after load and after an action; the newer-save message shows.
3. Fresh game plays: name sheet, move-in, the garden opening; reload resumes; stored `version` is 8.
4. Mugi's shed unchanged: seed a v8 save at `sprout` with どんぐり; open むぎの 納屋; the same sections, rows, prices and order as before; buy a seed (confirm card, balance drops, Mugi's line); double-tap 買う buys once. The map shows no 川 pin.

## 6. Completion criteria

- [ ] `catalog.ts` matches C3 exactly; `rewards.ts` matches C4 exactly; `progress.ts` and `street.ts` match C5 exactly.
- [ ] `shopOffers` is gone; `quests.ts` and `shop-view.ts` read `shops.mugi`; the shed's HTML and behaviour are unchanged.
- [ ] `saveVersion = 8`; v7 saves reset with the reset line; v9 is refused and left byte-identical (AC11, v8 part).
- [ ] `isBehind` has the casts and seen rules and the updated rule 5a comment; worm counts, `spot`, `last` and `dry` are not progress.
- [ ] PD4 cap and bonus clamp tested; the source scan proves `rewards.ts` is the only writer of `inventory.bait`.
- [ ] AC8 test covers the rod names.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check`, `npm run sprites:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step03-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 03: Catalog, rewards and save v8` on `main`; not pushed.
- [ ] Index row 03 updated to `done` with the commit hash; deviations recorded below; a log line added to [log.md](log.md).

## 7. Execution record

Engineer, 2026-12-04, from `f0d6a9e` (steps 01, 02 and the prep refactor `2c88756` in place). One commit, `River fishing 03: Catalog, rewards and save v8`; not pushed.

**Runs** (runlog label `river-fishing 03 engineer`):

| Run | Command | Result |
| --- | --- | --- |
| #1890 | `npm test` (baseline at `f0d6a9e`) | 1445 passed |
| #1891 | `npm test` (red: new and changed tests, no implementation) | 71 failed / 1414 passed, all assertion failures on the missing behaviour |
| #1892 | `npm run check` | exit 0 |
| #1893 | `npm test` | 4 failed: three older tests pinning the v7 shape (`validCurrent` version list, two literal inventories without `bait`) and the copy check on the two approved grant lines; fixed as deliberate shape changes and allow-list entries |
| #1894 | `npm test` (green) | 1504 passed |
| #1895 | `npm run build` | exit 0 |

Final checks after the commit (state with no `+` suffix) are listed in the engineer's report to the coordinator.

**What changed.**

- `catalog.ts`: C3 exactly. `toolIds` / `decorationIds` appended, `baitIds`, `BaitId`, `knownBait`, `ShopId`, `shops`, `CatalogEntry` gains optional `pack`, `requires`, `bonus` (`ItemKind` gains `"bait"`), `Inventory.bait`, `emptyInventory` and `validInventory` (bait a record of counts ≥ 0, unknown keys pass), the five entries with their C1 art, the two grant specs (0 どんぐり), `rates.baitCap: 20`. `unique()` takes an optional `{ requires, bonus }`; a `bait()` builder sits beside it.
- `rewards.ts`: `shopOffers` removed; `buyCheck` (order unavailable → held → requires → full → short → ok), shop-aware `buy` (`pack`, then each `bonus`, all through `addItem`), `baitCount`, `takeBait`. The `bait` case is in `addItem` only (clamped to the cap; non-positive counts ignored), so `give` and the rod bonus share it. Header comment names bait.
- `progress.ts`: `places` + `"river"`, `version: 8`, `fishing: Fishing`, `newProgress` (`emptyFishing()`), `validCurrent` (`validFishing`), `sanitize` (bait filtered by `knownBait`, `sanitizeFishing`), `isBehind` casts and seen rules beside the memories rule, rule 5a comment extended (rods and gifts covered; toys and worms leave, with `memories` and `fishing.casts` as records), doc comment, `saveVersion = 8`.
- `street.ts` `case "river": return shopOpen(...)`; `quests.ts` and `shop-view.ts` read `shops.mugi`; `canBuy` is `buyCheck(p, id, "mugi") === "ok"`. Do-nothing `case "river":` in `main.ts` (`activeScene`, `render`) and `neighborhood.ts` (`renderPlace`); `pins` satisfies `Exclude<Place, "review" | "trial" | "river">`.
- `inventory-view.ts` unchanged (PD9): it lists `inventory.tools` / `decorations` directly and has no switch over `kind`, so rods and gifts show as tools and decorations and worms are not listed.

**Tests.** `catalog.test.ts` (C3 entries with art imports and `<rt aria-hidden>`, `shops`, `baitCap`, `knownBait`, river grant specs, `validGrantId`, bait validation), `rewards.test.ts` (AC2, per-shop availability, `buyCheck` order, worms and PD4 cap at 15–20, full before short, bonus clamp 19 → 20, `addItem` bait clamp, `takeBait`, no grants/earned, gifts, Mugi default unchanged, and a source scan proving only `rewards.ts` writes `inventory.bait`), `progress.test.ts` (v8 pins, v7 reset rows and AC11 first write, invalid v8 shapes, sanitize of bait/fish/creature/dry/last, `place: "river"` round trip, v9 refused, two new two-tab rows, and an `isBehind fishing rules` block), `street.test.ts` (`canVisit("river")` per opening; characterization tables gain `river`), `toys.test.ts` (8 / 9), `river.test.ts` (AC8 covers both rod names), `shop-view.test.ts` (import only; the shed's HTML tests pass untouched).

**Deviations and notes.**

- `cast` does not exist until step 04, so the casts and seen `isBehind` tests set `fishing.casts` / `fishing.seen` directly, as the existing `isBehind field rules` tests set `garden.sown`. Everything else in those tests (rod, worms, gifts) comes from `buy`, `takeBait` and `grant`. The equal-cast race is step 04's.
- `give` has no bait grant to test through, so the clamp is tested on `addItem` (the code `give` and `buy`'s bonus share) and through `buy`'s bonus path.
- `currentSaves.rich()` is not extended (optional in the step): adding a rod would change `rich`'s `spent` and the counts other suites pin. `currentSaves.angler()` is step 04's.
- `copy-check.test.ts` allow-list gains five runs from the two Appendix A grant lines (approved copy; reasons recorded per entry).
- Older tests that pinned the v7 shape were updated as deliberate shape changes: `newProgress` pins, `validCurrent` version list, newer-save rows 8 → 9, literal inventories gain `bait: {}`.

**Browser QA.** `.git/orchestrator/river-step03-qa.mjs` through `awake.sh`, against `npm run preview` after `npm run build`: 184/184 on Pixel 7 Chromium and iPhone 13 WebKit (preflight passed), 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Cases: v7 shed-open save resets with the reset line and the first action writes v8 with `fishing.casts: 0` and `inventory.bait: {}`; `{"version":9,"x":1}` byte-identical after load and an action with the newer-save message; fresh game name sheet → move-in → garden, reload resumes at v8; the shed at sprout with 48 どんぐり shows the same rows, prices and order, a double tap on the card's 買う buys once, and the map has no 川 pin. Fixtures `reports/river-fishing/step03-fixtures.json` (built in Node from `currentSaves` and `grant`), results `step03-qa.json`, screenshots `step03-*.png`. My preview server was stopped; another `vite preview --host 0.0.0.0` on 4173 (PID 74121, started 10:30, not mine) was left running.

**For later steps.** `buy(p, id, "tackle")` and `buyCheck` are ready for step 05's rows (`canBuy` takes no shop yet; C7 adds it). `takeBait` and `baitCount` default to worms. Grant specs `quest:river-tier1` / `quest:river-all` exist for step 04's `cast`. `places` includes `"river"` with empty switch cases and no pin, for step 06 to fill.

**Review round 1** (opus reviewer, clean at `0c8b664`; reviewer runs #1906 `npm test` 1504 passed, #1907 `npm run check`, #1908 `npm run content:check`). No findings to fix. Two nits deferred:

- (a) `sanitize` does not clamp `inventory.bait` counts above `rates.baitCap`, so a hand-edited save can load 25 worms, though the `Inventory.bait` comment (`catalog.ts:48`) says counts never exceed the cap. No game action can exceed it (`addItem` clamps, `buyCheck` reports `full`).
- (b) The browser QA used port 4173 while the user's own preview server (PID 74121) also listens there. Later steps must use a different port (index.md Shared constraints, Browser checks).

