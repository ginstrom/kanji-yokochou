# Step 04: River model

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R3–R8, R10–R13), §2.4 (AC3–AC5, AC7, AC9–AC11), §4.4, §4.7, §5.2–§5.5, §7 · [Feature record](../../features/river-fishing.md)

**Intricate: yes** (determinism, the R5 guarantee, two-tab rules). Suggested tier: opus engineer, opus reviewer.

## 1. Identity and objective

**Step 04: River model.** Add the behaviour half of `src/river.ts`: the hash, `rodTier`, `chooseSpot`, `cast` (one worm, a deterministic catch, the new-species guarantee, size, shadow, wait, completion grants), `creaturesToday` and `findCreature`, `boardCells`, `riverQuestState`, `riverOpen` and `tackleAvailable`. Add a `currentSaves.angler()` fixture built from the game's own actions. Prove in unit tests that a cast is a pure function of the save's seed and cast count, that every eligible species arrives within 3 casts while any remain, that rods gate tier and size, and that two tabs can never spend the same worm twice or drop each other's casts. No view, no `main.ts` change: nothing in the browser changes in this step.

## 2. Requirements and context

Restated from the design:

- **R3 Fishing interaction (model half).** One worm is used per cast. Every cast catches something. There is no failure, no timing window. The catch is decided and recorded at 投げる; everything after is presentation (step 07).
- **R4 Rods open more fish.** Each species has a tier. The bamboo rod catches tier 1 at sizes 小 and 中; the reel rod adds tier 2 and size 大. When the spot holds a fish the rod cannot land yet, the cast sometimes reports a shadow (「大きな かげが 見えた……」, shown by step 07).
- **R5 Fair, not gacha.** Outcomes are a pure function of `grabSeed` and `fishing.casts`, so a reload, a double tap or a second tab never rerolls. At a spot with an uncaught fish the rod can land, a new species is guaranteed within 3 casts. Nothing bought is random except which fish comes first.
- **R6 Catch and release.** Nothing is kept as an item; `fishing.catches` records it.
- **R7 Creatures.** Five creatures are found, not caught. カメ is there every day; the others vary by day, each appearing at least once in any 3 consecutive days. Found creatures stay found.
- **R8 Board model.** One space per fish (11) and creature (5); caught fish show the best size and count; empty spaces know their spot and whether a better rod is needed.
- **R10 Completion gifts.** All tier-1 fish → `quest:river-tier1` (こいのぼり); all M3 fish → `quest:river-all` (メダカの 水そう). Once each, through `rewards.grant`.
- **R11 Single writers and isolation.** `river.ts` is the only writer of `progress.fishing`; it changes the inventory only through `rewards.takeBait` and `rewards.grant`. It imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`, and no DOM. Fishing never raises `wallet.earned` and never writes evidence, SRS, ranks or the trial.
- **R12 Saves and tabs.** Every cast saves (the view's job, step 07). `fishing.casts` is the monotonic record; `seen` only grows. Two tabs cannot spend the same worm twice: the view calls `storedAhead` before `cast`.
- **R13 Quest state.** 「川で つり」 is hidden until the river opens, `new` until the first cast, then `done`.
- **AC3 (model half).** A cast uses one worm and writes the catch; reading the save back after a cast shows the catch and the spent worm. The same save and cast count always give the same catch.
- **AC4.** At any spot, casting repeatedly with the bamboo rod catches every tier-1 species there within 3 × (number of species there) casts. (Also checked here for the reel rod and its eligible set.)
- **AC5 (model half).** The bamboo rod never lands tier 2 or size 大; the reel rod can.
- **AC7 (model half).** On a given day and seed the same creatures appear. `findCreature` records one once. カメ appears on every day.
- **AC9 (model half).** Catching the last tier-1 species grants こいのぼり exactly once, including on reload and in two tabs.
- **AC10.** `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts` (the boundary test from step 02 stays green). `wallet.earned` never rises from fishing.
- **AC11 (unit half).** A stale tab that has not seen another tab's cast is behind. The equal-cast race is closed by `storedAhead` before `cast`. No adoption drops this tab's own casts.

Shared constraints that apply here (from the index): pure modules import no DOM and no `main.ts`; single writers (`rewards.ts` for inventory, wallet, grants; `river.ts` for `fishing`); no gacha feel (no rarity labels, nothing rerolls); tests test-first with Vitest in `node`, using `memoryStorage()`, explicit days and explicit seeds (no `Math.random`); fixtures built from `newProgress` and the game's own actions, never hand-written JSON; one commit for the step; engineers do not push. Verbose commands through runlog.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD3 | Granting the completion gifts happens inside `cast` (this step). The specs and decorations come from step 03; the grant card is step 07; the quest entry is step 06. |
| PD7 | `fishing.last` is written by every cast as the design specifies, but it is not progress and the view does not replay the card after a reload (step 07). This step only writes it. |
| PD10 | `tackleAvailable` lives in `river.ts` beside `riverOpen`, not in `garden.ts`. |
| PD12 | The quest's `done` moment is `fishing.casts > 0` (every cast catches, so "first cast" and "first catch" are the same). |

## 3. Dependencies and prerequisites

- **Step 02** must be done: `src/river.ts` holds the C2 tables, the `Fishing` shape, `emptyFishing`, `validFishing`, `sanitizeFishing`, `clueTexts`, and `src/river.test.ts` holds the AC8 kanji test and the import-boundary test.
- **Step 03** must be done: catalog (C3) with rods, worms, the two decorations, `shops`, `rates.baitCap` and the `quest:river-tier1` / `quest:river-all` grant specs; rewards (C4) with `buyCheck`, shop-aware `buy`, `baitCount`, `takeBait`; save v8 (C5) with `fishing` in `Progress`, `"river"` in `places`, the `isBehind` casts and seen rules, and `canVisit("river")`.
- **Existing code at `7ca5f37`** (inspected): `grabPrize(day, seed)` in `src/catalog.ts` (the mixer to reuse: `Math.imul` steps over `(day | 0) ^ 0x9e3779b9`, xor seed, then the 16/15/16 shift finaliser); `shopOpen(g)` in `src/garden.ts` (`opening === "sprout" || "delivered"`); `grant(p, id, day)`, `earn`, `owns` in `src/rewards.ts`; `storedAhead`, `saveUnlessBehind`, `readSave`, `writeProgress` in `src/progress.ts`; the toy two-tab tests in `src/toys.test.ts` (pattern for the race tests); `currentSaves` and `garden(opening)` in `src/test-support/fixtures/saves.ts`.

### Contracts consumed (copied from the index, unchanged)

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

**C5. Save v8 (step 03)** — `src/progress.ts`, `src/street.ts`

```ts
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review", "trial", "river"] as const;
interface Progress { version: 8; /* every v7 field */ fishing: Fishing; inventory: Inventory /* now with bait */ }
export const saveVersion = 8;
```

`newProgress` adds `fishing: emptyFishing()` (and `inventory.bait: {}` through `emptyInventory`). `validCurrent` adds `validFishing(value.fishing)` and the bait record. `sanitize` keeps only `knownBait` keys in `inventory.bait` and replaces `fishing` with `sanitizeFishing(fishing)`. `isBehind` adds, beside the memories rule: `stored.fishing.casts > next.fishing.casts` → behind; `stored.fishing.seen` has a creature ID `next` lacks → behind. Rods and the new decorations stay under rule 5a; worm counts, `fishing.spot`, `fishing.last` and `fishing.dry` are not progress. The rule 5a comment is updated: tools (rods included) and decorations never leave; toys and worms leave, with `memories` and `fishing.casts` as their records. `canVisit("river", p, chapter)` returns `shopOpen(p.garden)` (`src/street.ts`).

## 4. Scope and implementation guidance

### Contract produced (copied from the index, unchanged)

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

### Implementation notes

- **`riverHash`.** Reuse `grabPrize`'s mixer (`src/catalog.ts`) on `n` in place of the day, and mix the salt in before the finaliser (for example xor `Math.imul(salt + 1, 0xc2b2ae35)` into the state). The exact mix is the engineer's choice, but it must be deterministic, return `h >>> 0`, depend on all three inputs, and never call `Math.random`. Do not change `grabPrize` (the おたのしみ ぶくろ pick must stay the same for existing seeds). Salts: 1–6 for a cast (as above), `10 + creature index` for creatures; no other salts are used.
- **Order inside `cast`.** All checks first, then `takeBait`, then every `h(k)` from the pre-increment `n`, then the state writes, then the grants. A refusal leaves the save deep-equal to before (no `takeBait`, no `spot`, `dry` or `last` change).
- **The guarantee.** With `dry[spot] ≥ 2` forcing a new species, at most 3 casts pass between new species at a spot while any remain. `dry` is per spot, so fishing elsewhere never spends another spot's count. A rod upgrade enlarges `eligible`; `dry` is kept as is (it can only make the next new species come sooner).
- **Grants.** `cast` calls `rewards.grant` for both IDs whenever the condition holds; `grant` already refuses an ID that is in `grants`, so only newly granted IDs are listed. Both can fire on one cast (the last tier-1 fish can also be the last fish only when tier 2 is complete; test it anyway). The gifts add a decoration and 0 どんぐり, so `wallet.earned` never rises.
- **`chooseSpot`** changes only `fishing.spot`; a spot is not progress (`isBehind` ignores it). The caller persists.
- **`findCreature`** refuses (false, nothing changed) for a creature absent today or already in `seen`.
- **`riverQuestState`** reads only `Progress` (no day). `quests.ts` wiring is step 06; do not edit `quests.ts` here.
- **No view, no `main.ts`.** This step may run beside step 05 (shop view), which edits `shop-view.ts`, `index.html` and `main.ts`; keep to `src/river.ts`, `src/river.test.ts` and `src/test-support/fixtures/saves.ts` (and `src/progress.test.ts` or `src/toys.test.ts` only if a shared helper must move; prefer new tests in `src/river.test.ts`).

### Fixture: `currentSaves.angler()` — `src/test-support/fixtures/saves.ts`

Add `angler(): Progress` to `currentSaves`, built only through the game's own actions, at `fixtureDay` or earlier days: start from the existing `garden("sprout")` builder (so `shopOpen` is true); earn どんぐり through `rewards.earn` and/or rank grants as `rich()` does (enough for `rod-bamboo` at 40 and a pack of worms); `buy(p, "rod-bamboo", "tackle")` (3 bonus worms); `buy(p, "worms", "tackle")`; `chooseSpot(p, "reeds")`; several `cast(p, day)` calls (at least one new species); `findCreature(p, "kame", day)`. Use the file's `must(…)` helper so a refused action fails loudly. The fixture must round-trip through `writeProgress` and `readSave` unchanged (`reset: false`). Leave the other builders untouched.

### Invariants to preserve

- `river.ts` is the only writer of `fishing`; it writes `inventory` and `grants` only through `takeBait` and `grant`.
- `wallet.earned`, `evidence`, `srs`, `ranks`, `learning`, `trial`, `trials`, `badges` and `errand` are never touched by any river function.
- `river.ts` imports no DOM, no `main.ts`, and nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts` (step 02's boundary test).
- `grabPrize` and every existing hash result are unchanged.

### Exclusions

No views, no CSS, no `index.html`, no `main.ts`, no `quests.ts`, no copy. No save shape change (v8 is step 03's). No edits to step 03's `isBehind` rules: if a test here shows a rule is wrong, stop and report it as a blocker rather than changing it silently.

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (Vitest), `src/river.test.ts`** (design §7):

- **Determinism (AC3, R5).** Two deep copies of the same save cast the same sequence (fish, size, fresh, shadow, wait, grants) over 50 casts; a copy written to storage, read back with `readSave` and cast gives the same next result; different `grabSeed`s give different sequences. `riverHash` is unsigned, stable for fixed inputs, and differs across salts.
- **Refusals change nothing.** No rod, no spot, no worms: `cast` returns null and the save is deep-equal to before.
- **One worm per cast.** Each cast lowers `baitCount` by 1 and raises `fishing.casts` by 1; `last` matches the result; `catches[fish].count` rises by 1, `first` is the day of the first catch, `best` is the max size seen.
- **AC4 guarantee.** For at least 200 seeds and every spot: with the bamboo rod, casting repeatedly from a fresh angler catches every tier-1 species at that spot within 3 × (tier-1 count there) casts, and never more than 3 casts pass between new species while some remain. With the reel rod (from a save that already caught that spot's tier-1 fish, and from a fresh one), every eligible species within 3 × (eligible count). Give the test enough worms through `buy` (respecting the cap) between casts.
- **AC5 gating.** Over many seeds and casts: the bamboo rod never lands tier 2 and never size 2; the reel rod lands tier 2 and size 2 at least once each.
- **Shadow.** Never with the reel rod (no tier 3 in M3); never at a spot whose tier-2 fish are all caught; with the bamboo rod at a spot holding an uncaught tier-2 fish, it is true on some casts and false on others.
- **Wait.** Always an integer in 1500–2999.
- **Grants (AC9).** Catching the last tier-1 species returns `grants: ["quest:river-tier1"]` once, adds `koinobori` to `inventory.decorations`, and no later cast grants it again; the same after a write/read round trip (reload) and after a second tab reads the stored save and casts; `quest:river-all` likewise with `medaka-tank`. `wallet.earned` is unchanged by every cast and grant (AC10).
- **Creatures (AC7).** `kame` is in `creaturesToday` for every day tested; for 100 seeds × 60 days, every other creature is present at least once in every 3 consecutive days; two calls (and two copies of the save) give the same list; another seed gives a different pattern. `findCreature` returns true and sets `seen[id] = day` once, false (unchanged) on a repeat or for a creature absent that day.
- **`boardCells`.** Fresh save: 11 fish cells in `fishIds` order, tier-1 `empty`, tier-2 `needs-rod`, 5 creature cells unfound, counts 0/11 and 0/5. With the reel rod, uncaught tier-2 cells are `empty`. After catches: `caught` with `best` and `count`; `caught`/`found` counts match.
- **`riverQuestState`.** `hidden` before `shopOpen`; `buy-rod` once open with no rod; `try` with a rod; `done` after the first cast (PD12).
- **`rodTier`, `chooseSpot`, `riverOpen`, `tackleAvailable`.** Tier 0/1/2 by owned rods; `chooseSpot` changes only `fishing.spot`; `tackleAvailable` true only at `place === "river"` with the map closed and the river open.
- **Isolation (AC10).** A cast leaves `evidence`, `srs`, `ranks`, `learning`, `trial`, `trials`, `badges`, `errand` and `wallet.earned` deep-equal to before. The step 02 import-boundary test stays green.
- **Fixture.** `currentSaves.angler()` round-trips through `writeProgress` and `readSave` unchanged, has a rod, worms, at least one catch, `casts > 0` and `seen.kame`.

**Two tabs (AC11, unit half)**, as `src/toys.test.ts` does for toys, with `memoryStorage()`:

1. Tab A and tab B load the same angler save. A casts and saves. B (stale, one cast fewer) is behind: `saveUnlessBehind` returns the stored save instead of writing, and `storedAhead` returns it.
2. **Equal-cast race pinned.** A and B each cast once from the same save (equal `casts`, possibly different worms or catches). Show that `isBehind` alone cannot order them (B's write after A's is not refused), then show the closing rule: B calls `storedAhead` before `cast`, adopts A's save, and casts from it, so the stored save ends with `casts` = 2 and one worm spent per cast.
3. **No adoption drops this tab's own casts.** A tab whose `fishing.casts` is ahead of the stored save writes (is never behind); a stored save that differs only in `spot`, `last`, `dry` or worm count is not ahead.
4. **Reload after a cast.** Cast, save, read back: the catch is in `catches`, the worm count is one lower, `casts` is one higher; a second read gives the same.
5. **Seen.** A stored save with a creature in `seen` that this tab lacks is ahead.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 04 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).

**Browser QA.** None: this step changes nothing visible. Say so in the execution record.

## 6. Completion criteria

- [ ] `src/river.ts` exports C6 exactly, with `cast`, `creaturesToday` and `boardCells` following the rules above.
- [ ] `currentSaves.angler()` exists, is built from game actions, and round-trips.
- [ ] The `river.test.ts` cases above pass, including AC4 over at least 200 seeds and every spot, and the five two-tab cases.
- [ ] No file outside `src/river.ts`, `src/river.test.ts` and `src/test-support/fixtures/saves.ts` changed (or the deviation is recorded with its reason); `main.ts` untouched.
- [ ] `npm test`, `npm run check`, `npm run build` green, with runlog IDs (and the red run) recorded below.
- [ ] One commit `River fishing 04: River model` on `main`; not pushed.
- [ ] Index row 04 updated to `done` with the commit hash; deviations recorded below; a log line added to [log.md](log.md).

## 7. Execution record

Engineer (opus), 2026-12-04, against `701fa68`.

**What now works.** `src/river.ts` exports C6 exactly: `riverHash` (grabPrize's mixer over `n` with the salt xor-mixed as `Math.imul(salt + 1, 0xc2b2ae35)` before the finaliser), `riverOpen`, `tackleAvailable`, `rodTier`, `chooseSpot`, `CastResult`/`cast`, `creaturesToday`, `findCreature`, the board types and `boardCells`, `RiverQuestState`/`riverQuestState`. `river.ts` now imports `shopOpen` (garden), `baitCount`/`grant`/`owns`/`takeBait` (rewards) and the `Progress`/`GrantId` types; still nothing from trial, scheduler, ranks, learning, main or the DOM (step 02's boundary test green). `currentSaves.angler()` is built from a 習字 visit (rank grants pay the どんぐり), `buy` of the bamboo rod and a worm pack at つり具屋, `chooseSpot("reeds")`, three casts and `findCreature("kame")`, all through `must`.

**Tests (44 new in `src/river.test.ts`, 62 in the file).** Determinism: two copies over 50 casts per rod, a written/read-back save, another seed differs, the day does not change the catch. AC4: 200 seeds × 3 spots, bamboo from fresh, reel from fresh and after an upgrade from a bamboo sweep; each asserts all eligible caught within 3 × count and no gap between new species above 3 (mutation check: with `dry >= 99` both AC4 tests fail). AC5, shadow, wait, refusals deep-equal, one worm per cast, grants (once; reload; second tab; both on one cast), AC10 isolation on `rich()`, creatures (kame daily, 100 seeds × 60 days 3-day window, determinism, seed difference, find once), board, quest state, and the five two-tab cases (stale adopts; equal-cast race pinned without and closed with `storedAhead`, the closed race ending deep-equal to a single tab casting twice; own casts never dropped and spot/last/dry/worms not ahead; reload; seen), plus a gift won in one tab not re-granted in the other.

**Runs (runlog).** Baseline `npm test` #1909 (1504 passed). Red/green pairs on `src/river.test.ts`: #1910 red (7, functions missing) → #1911 green; #1912 red (21, `cast` missing) → #1913 green; #1914 red (8, `findCreature` missing) → #1915 green; #1916 red (7, `currentSaves.angler` missing), #1917 red (fixture's back-pay step refused: the visit already pays rank grants itself; step removed) → #1918 green. Pre-commit `npm test` #1919 (1548 passed), `npm run check` #1920. Final post-commit runs are listed in the report to the coordinator.

**Deviations.** None from C6. The index row was set to `done` here; the `log.md` line waits for the clean review (coordinator's instruction). Browser QA: none, nothing visible changed.

**Notes for later steps.** `cast` follows the C6 text literally: a non-forced pick (`eligible[h(3) % …]`) can land an uncaught species (`fresh: true`) while still raising `dry`; that only brings the next forced pick sooner. Tests that need どんぐり use `earn(p, { harvest: true })` (uncapped) through the `fund` helper in `river.test.ts`.

**Review round 1 (opus reviewer, clean at `c2c8606`; runs #1925 `npm test` 1548 passed, #1926 `npm run check`, #1927 `npm run content:check`).** Three nits, no code change:

- Nit 1, `dry` wording: the comment on `dry` now says it counts casts since the last forced or rolled new species, that a lucky unforced new species may still raise it, and that this only brings the forced one sooner. Changed in design §5 (`docs/designs/river-fishing.md`), in the C2 copy in the index and in every task file's C2 copy, so the copies stay identical. The algorithm is unchanged. The same comment in `src/river.ts` was left as it was, because this close-out changes docs only.
- Nit 2, indirect import: `river.ts` imports `rewards.ts`, which imports `ranks.ts`. This cannot be avoided while C6 calls `takeBait` and `grant`. R11 and the step 02 boundary test cover direct imports only, and `river.ts` imports none of the forbidden modules directly.
- Nit 3, accepted as is: one shadow test ("never at a spot whose tier-2 fish are all caught") copies the reel-rod save's `koi` and `yamame` catch records into a bamboo-rod save by hand, because a rod cannot be removed through game actions.
