# River fishing (つり具屋, the river and 川の ずかん): implementation plan

**Purpose.** Add a second どんぐり sink and a new walk. A 川 pin opens a portrait river scene once Mugi's shed is open. つり具屋 sells 竹の つりざお (with 3 worms), worms in packs of 5 (cap 20) and リールの つりざお. Each cast uses one worm and always catches something; the catch is a pure function of the save's seed and cast count, and a new species is guaranteed within 3 casts at a spot while one remains. Five creatures are found by tapping them on the days they appear. 川の ずかん keeps a space for every fish and creature, with 10級 kanji hints and a 「川で 見た 字」 row that opens 習字. Two completion gifts are decorations. Save v8.

**Source design.** [river-fishing.md](../../designs/river-fishing.md), approved by the user 2026-12-04 with the D1–D7 recommendations (§8) accepted and the Appendix A copy approved (design commit `7ca5f37`, grounded at `90798b5`). [Feature record](../../features/river-fishing.md). Requirement IDs R1–R14 and AC1–AC12 are the design's. Appendix A is the source for every new line of Japanese and must be copied exactly; strings added later are `provisional`. Plan written against `main` at `7ca5f37`, where 1409 tests pass (runlog #1841).

**Decisions in force (do not reopen).** D1 one worm per cast, packs of 5 for 5, cap 20, `fishing.casts` is the two-tab record, rule 5a unchanged. D2 kanji decide where to fish; no evidence. D3 creatures are found, not caught. D4 M3 scope: 2 rods, 11 fish, 5 creatures, 2 decorations. D5 names つり具屋 / つり具屋さん / 川の ずかん. D6 fishing never earns どんぐり. D7 prices 40 (+3 worms), 5 for 5, 150.

**Progress log.** [log.md](log.md) holds run histories, measurements and review summaries.

## Shared constraints (every step)

- **Language and a11y.** All UI, `aria-label`s and errors are Japanese, copied from design Appendix A. Player-facing kanji carry ruby through `ruby()` from `src/scenes.ts` (or the catalog's `rb()` notation), which emits `<rt aria-hidden="true">`; never write `<rt>` by hand (`src/ruby-aria.test.ts`). `aria-label`, `title` and `alt` use bare kanji. Tap targets ≥ 44 × 44 px; the river's action button (投げる / 引く！) is ≥ 56 px tall and full width, after the status line and worm count and above 川の ずかん and つり具屋 (design §4.2). Layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. Animation is instant or a still frame under `prefers-reduced-motion: reduce`. Every sound cue has a text equivalent; cues play only when sound is on. Size is shown by a kanji stamp, never by colour alone. The pup's lines use no first-person pronoun and no gendered ending and are added to `src/pup-voice.test.ts`. New view files with player copy are added to `copyFiles` in `src/copy-check.test.ts`.
- **Kanji rule (R9, AC8).** Every kanji in river clue copy (sign and spot names, board hints, creature hints, size words and stamps, rod names) is in `kanji10`. Chrome words outside 10級 (投げる, 引く, つり具屋, 魚, 何, 買う, お祝い) keep ruby as everywhere else.
- **No gacha feel.** No rarity labels, no countdowns, no near-miss effects, nothing bought that rerolls. Nothing depends on reaction time; 引く！ waits forever.
- **Single writers and isolation (R11).** `rewards.ts` stays the only writer of `inventory`, `wallet` and `grants` (worms leave only through `rewards.takeBait`). `src/river.ts` is the only writer of `progress.fishing`. `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`, and no DOM. Fishing never writes evidence, SRS, ranks, the trial or `wallet.earned`. Pure modules (`progress.ts`, `catalog.ts`, `rewards.ts`, `river.ts`, `street.ts`, `quests.ts`, `garden.ts`) import no DOM and no `main.ts`. `trial.ts` gains no imports.
- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only. One `saveUnlessBehind` write per player action (`persist()` in `main.ts`). Any change to the save's shape raises `saveVersion` (this plan: 7 → 8, once, in step 03); older saves start fresh with the existing reset line; there are no migrations. Adding a fish, creature, tool, decoration or bait ID later needs another bump. The day is the integer from `src/clock.ts` (playtest offset included).
- **Two tabs.** Every river and tackle-shop action that changes progress calls `storedAhead` (through the view's `catchUp` dependency) before acting, as the shop does before `buy` and the toys before `useToy`. A view whose `persist()` adopted another tab's save shows nothing won and redraws from the adopted save.
- **Taps.** Every river, board and shop button uses the 400 ms tap guard (`src/tap-guard.ts`). 投げる and 引く！ share one slot; the guard is armed when 引く！ appears; the bite never comes sooner than 1.5 s after 投げる.
- **Tests.** Logic is test-first with Vitest (`npm test`, environment `node`; views are tested as HTML strings). Tests sit beside the code as `src/**/*.test.ts`, use `memoryStorage()` from `src/test-support/memory-storage.ts`, explicit `day` numbers and explicit seeds (no `Math.random`). Save fixtures live in `src/test-support/fixtures/saves.ts` and are built from `newProgress` and the game's own actions, never hand-written JSON. Record a red run before the green run where practical, and say so when not. Tests must pass `npm run check`.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing <NN> <role>" --timeout <s> -- <command>`. Commands that exist: `npm test` (about 2 s; use `--timeout 300`), `npm run check`, `npm run build` (check + vite build), `npm run sprites` (rebuild PNGs from `art/`), `npm run sprites:check`, `npm run content:check`, `npm run content:release-check` (exits 1 while provisional content is served; expected), `npm run dev` (port 5173), `npm run preview` (port 4173).
- **Browser checks.** Each step with a visible change writes its own Playwright script at `$(git rev-parse --git-common-dir)/orchestrator/river-stepNN-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs` and `minigame-browser-qa.mjs` in the same folder). Run mobile Chromium (Pixel 7) and WebKit (iPhone 13) against `npm run preview` after `npm run build`, at 390 × 844 and 320 × 568, furigana on and off, reduced motion on (and off where the step animates). **WebKit on this Mac misroutes mouse input while the display sleeps:** run the script through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` and keep a blank-page click preflight that aborts WebKit when it misses. Seeded saves are built in Node from `currentSaves` and the game's own actions and injected into storage. Evidence goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`, never the working tree. Stop servers you start. Run `npm run preview -- --port 4174 --strictPort` (or another free port, never 4173, which the user's playtest server uses) and never stop a server you did not start. Older QA scripts there are reference only: do not edit them; their seeded v7 saves are expected to reset from step 03.
- **Branch and commits.** Work on `main` in `/Users/ryan/personal/kanji-yokochou`. One commit per step, message `River fishing NN: <title>`. Engineers do not push.

## Tasks

Model tiers are suggestions for the coordinator (engineer / reviewer).

| Step | File | Outcome | Depends on | Intricate | Tier (eng / rev) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | [01-river-art.md](01-river-art.md) | The 27 river sprites of C1 in `art/` and built to `src/assets/sprites/`; new `fish` canvas; `sprites:check` green; nothing imports them yet | — | no | sonnet / sonnet | done (commit `River fishing 01: River art`; log line after review) |
| 02 | [02-river-tables.md](02-river-tables.md) | `src/river.ts` data half (C2): spots, fish and creature tables, clue copy, `riverKanji`, `Fishing` shape, `emptyFishing`, `validFishing`, `sanitizeFishing`; the AC8 kanji test and the import-boundary test | 01 | no | sonnet / sonnet | done (commit `River fishing 02: River tables and the fishing shape`; log line after review) |
| 03 | [03-catalog-rewards-save-v8.md](03-catalog-rewards-save-v8.md) | Catalog, rewards and save v8 (C3, C4, C5): catalog (rods, worms, two decorations, `shops`, grant specs, `baitCap`), rewards (`buyCheck`, shop-aware `buy`, `takeBait`, `baitCount`), save v8 (`fishing`, `inventory.bait`, `"river"` place, validation, sanitize, `isBehind` casts and seen rules), `canVisit("river")` | 02 | **yes** (save shape, two-tab rules, purchases) | opus / opus | done (commit `River fishing 03: Catalog, rewards and save v8`; log line after review) |
| 04 | [04-river-model.md](04-river-model.md) | `src/river.ts` behaviour (C6): `rodTier`, `chooseSpot`, `cast` with the R5 guarantee, shadow and wait, completion grants, `creaturesToday`, `findCreature`, `boardCells`, `riverQuestState`, `tackleAvailable`; `currentSaves.angler()`; the equal-cast race test | 03 | **yes** (determinism, guarantee, two tabs) | opus / opus | done (commit `River fishing 04: River model`; log line after review) |
| 05 | [05-tackle-shop.md](05-tackle-shop.md) | `shop-view.ts` generalised by `ShopConfig` (C7); `mugiShop` unchanged in behaviour; `tackleShop` with さお and えさ sections, bonus line, requires and いっぱい rows; `<dialog id="tackle">` added to `index.html`; step 06 mounts it in `main.ts` | 03 | no | sonnet / sonnet | done (commit `River fishing 05: Shop generalisation and つり具屋`; log line after review) |
| 06 | [06-river-place.md](06-river-place.md) | 川 pin and map layout, river scene (signs, hut, pup at the spot), controls with status, worm count and the action slot (cast not wired yet), first-arrival narration, つり具屋 opens the tackle sheet, 手帳 quest `river` (C8, C9) | 04, 05 | no | sonnet / sonnet (opus for round 3) | done (commits `72f4530`, `956f47a`, `983257b`; clean at `983257b`) |
| 07 | [07-cast-interaction.md](07-cast-interaction.md) | The cast state machine (`idle → waiting → bite → reeling → card`), `storedAhead` before `cast`, tap guard, skip, live region, reduced motion, catch card and 川に かえす, grant cards after it, sound cues, adopt path (C9) | 06 | **yes** (state machine, two tabs, timing) | opus / opus | done (commits `3572d07`, `River fishing 07: Cast interaction (review fixes)`; log line after review) |
| 08 | [08-creatures.md](08-creatures.md) | Today's creatures drawn as 44 px buttons; tap to find (「{name}を 見つけた！」) or greet; persisted through `findCreature` with `catchUp` first | 07 | no | sonnet / sonnet | done (commit `River fishing 08: Creatures in the river scene`; log line after review) |
| 09 | [09-zukan.md](09-zukan.md) | `src/zukan-view.ts` + `src/zukan.css` (C10): header counts, fish and creature cells with hints and rod needs, the 「川で 見た 字」 row opening えらんだ 字; opened from the river and from 手帳 思い出 | 08 | no | sonnet / sonnet | done (commit `River fishing 09: 川の ずかん and the kanji row`; WebKit QA aborted, display asleep; log line after review) |
| 10 | [10-final-verification.md](10-final-verification.md) | Whole-feature browser QA (design §7, AC12) on Chromium and WebKit, both sizes, reduced motion on and off, furigana off, stale second tab, v7-resets and v7-page-refuses-v8 checks, full command pass | 09 | no | sonnet / opus | in progress (commits `River fishing 10: final verification`, `River fishing 10: overall review fixes`, `River fishing 10: WebKit verification`; Chromium and WebKit pass at 390x844; at 320x568 only the controls-above-the-fold check fails, which needs a decision; log line after review) |

**Execution order.** 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10.

Why this order: art comes first so every later step imports the real sprites and no placeholder is left to swap (the design listed art tenth; see PD1). The `Fishing` shape and its validator (02) come before save v8 (03), which needs them. The model (04) needs the catalog, `takeBait` and v8. The shop generalisation (05) needs only the catalog and rewards. The place (06) needs the model's `chooseSpot`, `riverQuestState` and `tackleAvailable` and the tackle config. Casting (07), creatures (08) and the board (09) each edit `river-view.ts` and `main.ts`, so they run in sequence.

**Safe parallel group.** Step 05 touches only `shop-view.ts`, its test, `index.html` (one new `<dialog>`) and, if needed to compile, `main.ts`'s existing `mountShop` call for the shed (the tackle mount is step 06's); it may run alongside 04 once 03 is done, if the two engineers keep to their files (04 never edits `main.ts`). Everything else is sequential.

**Integration checkpoints.** After 01: `npm run sprites:check` green with 27 new PNGs. After 03: `saveVersion` is 8; a v7 save resets; a fresh game plays exactly as before; Mugi's shed still sells the same items. After 04: AC3 (model half), AC4, AC5 (model half), AC7 (model half), AC9 (model half), AC10 and AC11 (unit half) hold in unit tests. After 05: the shed's browser behaviour is unchanged. After 06: AC1 and AC2 hold in the browser. After 07: a full cast loop works on both engines, including reload mid-wait (AC3). After 09: AC6 and AC8 hold in the browser. After 10: the plan is done.

## Cross-step contracts

Task files copy these unchanged. "Existing" means in the tree at `7ca5f37`. A step may add exports; it may not rename or change one listed here without updating this index and every consuming task file.

### C1. River sprites (step 01) — `art/*.sprite.toml` → `src/assets/sprites/*.png`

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

### C2. River tables and the fishing shape (step 02) — `src/river.ts`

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

### C3. Catalog (step 03) — `src/catalog.ts`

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

### C4. Rewards (step 03) — `src/rewards.ts`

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

### C5. Save v8 (step 03) — `src/progress.ts`, `src/street.ts`

```ts
export const places = ["garden", "park", "paint", "brush", "pond", "studio", "review", "trial", "river"] as const;
interface Progress { version: 8; /* every v7 field */ fishing: Fishing; inventory: Inventory /* now with bait */ }
export const saveVersion = 8;
```

`newProgress` adds `fishing: emptyFishing()` (and `inventory.bait: {}` through `emptyInventory`). `validCurrent` adds `validFishing(value.fishing)` and the bait record. `sanitize` keeps only `knownBait` keys in `inventory.bait` and replaces `fishing` with `sanitizeFishing(fishing)`. `isBehind` adds, beside the memories rule: `stored.fishing.casts > next.fishing.casts` → behind; `stored.fishing.seen` has a creature ID `next` lacks → behind. Rods and the new decorations stay under rule 5a; worm counts, `fishing.spot`, `fishing.last` and `fishing.dry` are not progress. The rule 5a comment is updated: tools (rods included) and decorations never leave; toys and worms leave, with `memories` and `fishing.casts` as their records. `canVisit("river", p, chapter)` returns `shopOpen(p.garden)` (`src/street.ts`).

### C6. River model (step 04) — `src/river.ts`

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

### C7. Tackle shop and shop config (step 05) — `src/shop-view.ts`, `index.html`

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

### C8. Map, quest and place (step 06) — `src/neighborhood.ts`, `src/quests.ts`, `src/main.ts`

- `pins.river = { art: map_river, label: ruby("川", "かわ") }`, shown when `canVisit("river", …)`; the map grid gains a `river` area that keeps every pin ≥ 44 px and the map within 320 × 568.
- `QuestId` adds `"river"`, `QuestIcon` adds `"river"` (art `map_river`), `questPriority` puts `"river"` right after `"shop"`. Title 川(かわ)で つり. From `riverQuestState`: `hidden` → no entry; `buy-rod` → `new`, status つり具屋(ぐや)で つりざおを 買(か)おう; `try` → `new`, status 川(かわ)で つってみよう; `done` → `done`, status はじめての 一(いっ)ぴき. Target `{ place: "river" }`.
- `renderPlace("river")` puts `<div id="river-scene" class="river-scene"></div>` in the stage (no default avatar; the river view draws the pup). Place title 川(かわ).

### C9. River view (step 06 creates; 07 adds casting; 08 adds creatures) — `src/river-view.ts`, `src/river.css`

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

### C10. 川の ずかん (step 09) — `src/zukan-view.ts`, `src/zukan.css`, `index.html`

```ts
export interface ZukanDeps {
  current: () => Progress; day: () => number;
  playable: (kanji: Kanji10) => boolean;   // the same predicate the 字の 壁 uses
  open: (kanji: Kanji10) => void;          // follow({ brush: { focus: kanji } }) and close the sheet
  opener: () => HTMLElement | null;        // focus target on close
}
export function zukanHtml(p: Progress, status: string | null, playable: (k: Kanji10) => boolean): string;
export function mountZukan(dialog: HTMLDialogElement, deps: ZukanDeps): { open(): void; refresh(): void; close(): void; isOpen(): boolean };
```

`<dialog id="zukan" aria-labelledby="zukan-title">`; title `#zukan-title`; back button `[data-zukan-close]` (‹ 川(かわ)へ); header counts `#zukan-counts`; fish cells `button[data-zukan-fish="<id>"]` with `data-state`; creature cells `button[data-zukan-creature="<id>"]`; kanji cells `button[data-zukan-kanji="<kanji>"]` with the wall's state classes; status line `#zukan-status` (`role="status"`). 手帳 思い出 gets a `#open-zukan` button (川(かわ)の ずかん), shown once `riverOpen(p)`.

## Requirement mapping

| Req / AC | Steps |
| --- | --- |
| R1 river place, pin, three signed spots, hut | 01 (art), 03 (`canVisit`), 06 |
| R2 つり具屋, prices, unique rods, worms cap 20 | 03 (catalog, `buyCheck`, `buy`), 05 (sheet), 06 (opened from the river) |
| R3 fishing interaction, one worm per cast, no failure | 04 (`cast`), 07 |
| R4 rods open more fish, shadow hint, board rod needs | 04, 07 (shadow line), 09 (rod needed) |
| R5 deterministic, guarantee within 3 casts, no gacha | 04, 07 (nothing rerolls on reload) |
| R6 catch card, 川に かえす | 07 |
| R7 creatures found, daily presence, カメ every day | 04 (model), 08 (scene), 09 (board) |
| R8 川の ずかん | 04 (`boardCells`), 09 |
| R9 river kanji, 「川で 見た 字」 row | 02 (clue copy and test), 09 (row) |
| R10 completion gifts | 03 (specs, decorations), 04 (grants in `cast`), 07 (grant card), 01 (decoration art) |
| R11 single writers, isolation | 02 (boundary test), 03, 04 |
| R12 save v8, every cast saves, two tabs | 03, 04 (race test), 07 (`catchUp` before `cast`), 10 |
| R13 手帳 quest | 04 (`riverQuestState`), 06 |
| R14 copy | every step with copy; 10 checks |
| AC1 | 03, 06, 10 · **AC2** 03, 05, 06, 10 · **AC3** 04, 07, 10 · **AC4** 04 · **AC5** 04, 07, 09 · **AC6** 07, 09, 10 · **AC7** 04, 08, 10 · **AC8** 02, 09, 10 · **AC9** 04, 07, 10 · **AC10** 02, 04 · **AC11** 03, 04, 07, 10 · **AC12** 10 (and each visible step's own browser check) |

## Completion criteria (whole plan)

- `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` and `npm run content:check` pass. `npm run content:release-check` exits 1 listing provisional items, as before.
- Step 10's browser QA passes on mobile Chromium and WebKit at 390 × 844 and 320 × 568, reduced motion on and off, furigana on and off.
- Every step row is `done` with its commit hash, and the planner defaults below are accepted or overridden.
- Outside this plan (coordinator's QA phase and the user): the `qa` and `simulated-user` passes of design §7 (a 7-year-old persona finding a missing fish from the board's hint alone, predictions reported apart from observations), and the bite and reel on the user's phone.

## Planner defaults and open questions

None blocks. Each step proceeds on the stated default unless the coordinator decides otherwise.

| PD | Issue (design ref) | Default used | Steps |
| --- | --- | --- | --- |
| PD1 | Design §8 lists art tenth. | Art is step 01, so every step imports the real sprites and no placeholder art has to be swapped later. The art is judged in each later step's browser check and in step 10. | 01 |
| PD2 | The keeper's species is an art decision (D5); the shop sheet has no portrait today. | No keeper sprite in M3. The hut stands for the shop; the keeper speaks only in text. | 01, 05 |
| PD3 | Design §8 estimate step 9 "grants, decorations and the quest". | Spread across steps: grant specs and decorations in 03, granting in `cast` (04), the grant card in 07, the quest in 06. No separate step. | 03, 04, 06, 07 |
| PD4 | The bait cap when a pack would cross 20 (§4.3 "holding cap 20", AC2 "at 20 worms the button reads いっぱい"). | Strict cap: a pack is refused when `count + 5 > 20`, so the button reads いっぱい from 16 worms up and the count never exceeds 20. The rod's 3 bonus worms are clamped to the cap. | 03, 05 |
| PD5 | The view and `buy` must agree on why an item cannot be bought (new row states). | `rewards.buyCheck` (C4) returns the reason; `buy` and the shop rows both use it. | 03, 05 |
| PD6 | §4.5 shows a found creature's tap as a shortened 「カメ ・ 石の 上で ひなたぼっこ」, which Appendix A does not list. | The found tap shows `{name} ・ {hint}` with the full approved hint, so no unapproved string is added. | 09 |
| PD7 | What a reload mid-cast shows (`fishing.last` is "for the view after a reload"). | The river reopens idle at the same spot; the catch is already on the board and the worm is spent. `last` is kept in the save as the design specifies but the card is not replayed. | 07 |
| PD8 | "First arrival with no rod" (§4.1) has no save flag. | Every arrival while no rod is owned shows the narration 川(かわ)の 水(みず)が きらきら して いる。 and the hut glows once (no glow under reduced motion). No new save field. | 06 |
| PD9 | 持ち物 (inventory view) is not in design §5.1. | Unchanged: rods appear under 道具 through the existing tools list; worms are not listed (their count shows at the river and in the shop). Decorations appear as other decorations. | 03 |
| PD10 | `tackleAvailable` placement (§5.6 says beside `shopAvailable` in `garden.ts`). | It lives in `river.ts` (C6) beside `riverOpen`, so river rules stay in one module. | 04, 05, 06 |
| PD11 | The design names the place section 手帳 → おもいで; the 手帳 fold is 思い出 (`#notebook-memories`). | The 川の ずかん button goes in that fold, beside 持ち物. | 09 |
| PD12 | The `river` quest's `done` moment: R13 says "first catch", §5.5 "first cast". | The same moment (every cast catches): `fishing.casts > 0`. | 04, 06 |

## Follow-ups (out of this plan)

- Tier 3 (`rod-master` 300, イワナ, ウナギ, 川の ぬし), a second bait, keeping fish, seasons and time of day, a river errand, haptics, and 9級+ river copy (design §6.2). Each new ID needs a save bump.
- Tuning prices and `rates.baitCap` after playtest (D7).

## For implementers

Update your step's **Status** and commit hash in the table above (and nothing else here). Record evidence (runlog IDs), deviations and blockers in your task file's **Execution record**. Put anything that accumulates across steps in [log.md](log.md).
