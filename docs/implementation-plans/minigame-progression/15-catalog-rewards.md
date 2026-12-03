# Step 15: Catalog and rewards core

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.5, §5.7, §5.8, §5.9, §A.4 · [Architecture](../../architecture/minigame-progression.md) §5.5

## 1. Identity and objective

**Step 15.** Fill `src/catalog.ts` with every catalog entry (seeds, tools, decorations), the どんぐり rate table and the grant specs, and create `src/rewards.ts` with the core that every later reward step builds on: idempotent `grant`, ownership checks and seed counts. After this step the functions exist and are fully tested, but **nothing in the game fires a grant yet**. Firing comes in step 16 (`story:first-packets`), step 19 (rank grants, どんぐり) and step 20 (quest and badge grants, back pay). The app plays exactly as before.

## 2. Requirements and context

- **R18 (data part).** もちもの holds seeds (with counts), tools and decorations. Seeds are spent by sowing and gained from quests, harvests and the shop. This step provides the counts and the add/take functions; the dialog is step 18.
- **R21 (data part).** Quest and rank rewards are granted directly, **once per stable grant ID** (D5). Back pay (step 20) reuses `grant`, so `grant` must be safe to call any number of times.
- **Ownership (design §5.7, architecture §5.5).** `rewards.ts` is the **only writer** of `wallet`, `inventory`, `grants` and `placements`. Quests, ranks, the garden and minigames ask it to grant; they never write those fields. Rewards never feed evidence or the trial: `trial.ts` must not import `rewards.ts` or `catalog.ts`.
- **Grant semantics (§5.7).** `grant(p, id, day)` does nothing if `grants[id]` exists; otherwise it applies the catalog spec (items into inventory, どんぐり into `wallet.earned`) and sets `grants[id] = day`. Purchases are not grants (`spent` is their record, step 21).
- **Two tabs (§5.11, already implemented in step 02).** `isBehind(next, stored)` returns true when `stored` has a grant ID `next` lacks, or a higher `wallet.earned` or `wallet.spent`. A second tab therefore adopts the stored save instead of granting twice. This step adds no `isBehind` rule but must keep those tests green and add one grant-specific test (§5).
- **Catalog (§5.8).** Names from §A.4; prices are どんぐり.

| ID | Kind | Name (§A.4) | Source | Price | Stackable / unique |
| --- | --- | --- | --- | --- | --- |
| `flower` | seed | 花(はな) | story, quest, harvest, shop | 10 | stackable |
| `komatsuna` | seed | 小松菜(こまつな) | story, quest, harvest, shop | 10 | stackable |
| `red-flower` | seed | 赤(あか)い 花(はな) | quest (`quest:paint`), shop | 15 | stackable |
| `blue-flower` | seed | 青(あお)い 花(はな) | shop | 15 | stackable |
| `daikon` | seed | 大根(だいこん) | shop | 20 | stackable |
| `sprinkler` | tool | スプリンクラー | shop | 120 | unique |
| `trowel` | tool | こて | `quest:first-harvest` | — (`null`) | unique, never sold |
| `scarecrow` | decoration | かかし | shop | 60 | unique |
| `lantern` | decoration | ちょうちん | shop | 40 | unique |
| `tanuki` | decoration | たぬきの 置物(おきもの) | shop | 100 | unique |
| `lantern-hanamaru` | decoration | 花丸(はなまる)の ちょうちん | `badge:collar-10` | — (`null`) | unique, never sold |

  The じょうろ (`watering-can`) is owned from the start and is **not** a catalog ID or inventory entry (it is not in C3's `toolIds`); the もちもの dialog (step 18) always shows it.
- **Rates (§5.9; one table, tune in playtest).**

| Event | どんぐり | Cap (enforced in step 19) |
| --- | --- | --- |
| A committed 習字 visit (any grade, not a skip) | 1 | once per card per day |
| Today's 習字 queue emptied | 5 | once per day |
| 習字 tier cleared | D 3, C 5, B 8, A 12, S 20 | once per kanji per tier (grant) |
| Harvest | 3 | none |

- **Direct grants (§4.5).** Specs only in this step; the "fired by" column says which step wires them.

| Grant ID | Gives | Line (§A.4, exact) | Fired by |
| --- | --- | --- | --- |
| `story:first-packets` | `flower` ×1 and `komatsuna` ×1 (the chosen packet and the other one) | 「もう 一つの 袋は ポケットに 入れたよ。」 | 16 |
| `quest:sprout` | `flower` ×1, `komatsuna` ×1 | むぎ「お礼(れい)に、種(たね)を どうぞ。」 | 20 |
| `quest:paint` | `red-flower` ×1 | ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」 | 20 |
| `quest:first-harvest` | `trowel` | むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」 | 20 |
| `badge:collar-10` | `lantern-hanamaru` | 先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」 | 20 |
| `quest:park` | nothing (recorded only) | none (`null`) | 20 (seeded by v4 migration) |
| `rank:shuji:{字}:{R}` | どんぐり `rates.rank[R]` | 「{字} {R} クリア！ +{n}」 | 19 |

  `story:first-packets` always gives one of each starting packet, because the player chooses one and pockets the other; the chosen one is sown at once in the opening (step 17). Its spec may read `garden.openingSeed` (v5) only to order the items or fill the line; the item set is the same either way, so it works on the v4 garden in this step.
- **Unknown grant IDs.** `grantSpec` returns `null` for a well-formed ID with no spec (for example `quest:unknown`); `grant` then records nothing and returns `null`. `sanitize` (step 02) already drops malformed IDs on load.
- **Placeholders (PD15).** Packet art exists only for `flower` and `komatsuna` (`src/seed-packet.ts` → `seed_flower.png`, `seed_komatsuna.png`). `art/daikon.sprite.toml` exists (street discovery art) and may serve as the daikon icon. Every other entry uses one labelled placeholder sprite (for example `art/item_placeholder.sprite.toml`, 24 × 24) until steps 18 and 21–23 draw real art. `npm run sprites:check` must pass.

## 3. Dependencies and prerequisites

- **Step 02 (contract C2, `src/ranks.ts`):** `practiceRanks`, `PracticeRank` (`"D" | "C" | "B" | "A" | "S"`).
- **Step 02 (contract C3, copied unchanged):**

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
```

  `isBehind` (step 02) already returns true when `stored` has a grant ID `next` lacks, or a higher `wallet.earned` or `wallet.spent`.
- **Existing (inspected at `e01fb12`):** `ruby(base, reading)` in `src/scenes.ts`; `packets` in `src/seed-packet.ts` (flower and komatsuna art and labels); sprite pipeline `art/*.sprite.toml` → `npm run sprites` → `src/assets/sprites/*.png`.
- This step can run in parallel with steps 03–14 once step 02 is done (it touches only `catalog.ts`, `rewards.ts`, their tests and new art). It does not depend on the v5 garden.

## 4. Scope and implementation guidance

### Contract C13, step-15 part (produce exactly this)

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

**Not in this step** (later parts of C13, do not implement): `EarnReason`, `earn`, `balance` (step 19); `backPay` (step 20); `shopOffers`, `buy` (step 21); `FrontSpot`, `Spot`, `place`, `unplace` (step 23). Do not wire any grant into `main.ts`, quests, the desk or the garden.

### Files

| File | Change |
| --- | --- |
| `src/catalog.ts` (exists from step 02) | Add `CatalogId`, `CatalogEntry`, `catalog`, `rates`, `GrantSpec`, `grantSpec`. Keep the step 02 IDs and validators unchanged. |
| `src/rewards.ts` (new) | `grant`, `owns`, `seedCount`, `addSeeds`, `takeSeed`. |
| `src/catalog.test.ts`, `src/rewards.test.ts` (new) | Tests below. |
| `art/item_placeholder.sprite.toml` (new, name is the engineer's choice) + generated PNG | Placeholder icon for entries without art. |

### Guidance and invariants

- `grant` applies the spec: each seed item `addSeeds(p, id, count)`; each tool or decoration is appended to `inventory.tools` / `inventory.decorations` **only if not already owned** (unique items never duplicate, even if a shop purchase got there first); `acorns > 0` adds to `wallet.earned` (no cap: rank grants are already once per tier by ID). Then `grants[id] = day`. Return the spec (callers show `line`, filled with `{字}`, `{R}`, `{n}` where relevant; for rank grants `grantSpec` may return the line already filled).
- `grantSpec` for `rank:shuji:{字}:{R}`: `{ items: [], acorns: rates.rank[R], line: "{字} {R} クリア！ +{n}" filled }`. Kanji names in lines stay as given in §A.4 (ruby where §A.4 shows it).
- `takeSeed` returns false and changes nothing when the count is 0; a count reaching 0 may be deleted or kept at 0 (validators from step 02 accept counts ≥ 0). `addSeeds` rejects non-positive or non-integer counts (no change).
- `owns` checks `inventory.tools` / `inventory.decorations`; it is false for seeds by type.
- `wallet.spent` is never touched here. `wallet.today` is untouched (step 19).
- All functions mutate the passed `Progress` in place, like `trial.ts` and `learning.ts`; none persist. The caller persists once.
- No DOM, no `main.ts` import, no imports from `trial.ts`. `catalog.ts` may import art URLs (Vite asset imports), as `seed-packet.ts` does; tests run under Vitest's Node environment, which already handles these imports for `seed-packet.ts`.

## 5. Verification

Write the tests first (Vitest, explicit `day`, fixtures from `src/test-support/fixtures/saves.ts` or `newProgress()`).

- Catalog: every ID in `seedIds`, `toolIds`, `decorationIds` has an entry with matching `id` and `kind`; prices match the §5.8 table (`trowel` and `lantern-hanamaru` `null`); seeds stackable and not unique; tools and decorations unique; every `name` is non-empty and matches §A.4 after stripping ruby; every `art` is a non-empty string.
- Rates equal §5.9 exactly.
- `grantSpec` for each row of the direct-grant table returns the listed items, どんぐり and exact line; `rank:shuji:雨:B` gives 8 どんぐり and 「雨 B クリア！ +8」; `quest:unknown` → `null`.
- Idempotence: `grant(p, "quest:sprout", 5)` adds one `flower` and one `komatsuna` and sets `grants["quest:sprout"] = 5`; a second call (same or later day) returns `null` and leaves `p` deep-equal to after the first. Same for `badge:collar-10` (one `lantern-hanamaru`) and `rank:shuji:土:C` (`wallet.earned` +5 once).
- A unique item already owned (pushed by hand into `inventory.decorations`) is not duplicated by its grant; the grant ID is still recorded.
- `quest:park` records the ID and changes nothing else.
- Unknown spec → `grant` returns `null` and records nothing.
- `seedCount` / `addSeeds` / `takeSeed`: add 2, take 2 → true, true; third take → false, count 0; `addSeeds(p, "daikon", 0)` and `-1` change nothing.
- Two tabs: tab A and tab B both load the same v4 save (`memoryStorage`); A grants `quest:sprout` and saves via `saveUnlessBehind`; B (stale) grants `quest:sprout` too and calls `saveUnlessBehind`, which must return the stored save (`isBehind` via the stored grant or equal grant with higher `earned`) or, if B's save equals A's grant set, the stored inventory still holds exactly one extra `flower` and one extra `komatsuna`. Assert the final stored save has exactly one of each from the grant.
- Import boundary: a test (or a grep in the test) asserting `src/trial.ts` imports neither `./rewards` nor `./catalog`.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "15 engineer" -- npm test
$R run --label "15 engineer" -- npm run check
$R run --label "15 engineer" -- npm run build
$R run --label "15 engineer" -- npm run sprites:check
```

No browser check is needed: nothing player-visible changes. Optionally confirm with `npm run dev` that the game loads and plays to the garden as before.

## 6. Completion criteria

- [ ] Contract C13 step-15 part exported exactly as written; C3 IDs unchanged.
- [ ] Catalog, rates and grant specs match design §5.8, §5.9, §4.5 and §A.4 copy exactly.
- [ ] `grant` is idempotent per ID, never duplicates unique items, and is the only new writer of `grants`, `inventory` and `wallet.earned`.
- [ ] No grant is fired anywhere in the game yet; `trial.ts` imports neither module.
- [ ] Placeholder art passes `npm run sprites:check`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` pass (runlog IDs recorded below).
- [ ] Index row 15 set to `done` with the commit hash; commit `Step 15: Catalog and rewards core`.

## 7. Execution record

Engineer, 2026-12-03. Test-first (red: runlog #788, 6 catalog tests failing; rewards tests failed on missing module).

- Added `catalog`, `rates`, `grantSpec` to `src/catalog.ts`; new `src/rewards.ts` (`grant`, `owns`, `seedCount`, `addSeeds`, `takeSeed`); tests appended to the existing `src/catalog.test.ts`, new `src/rewards.test.ts`; placeholder `art/item_placeholder.sprite.toml` (16 x 16 icon) and generated PNG.
- Verification: `npm test` #802 (764 passed), `npm run check` #801, `npm run build` #803, `npm run sprites:check` #804, all exit 0. (#789-792 never started: runlog quoting slip; #794-799 were a transient type error, fixed in the test.)
- Nothing imports `rewards.ts` outside tests; `trial.ts` imports neither module (tested via `?raw`).
- Deviations: `red-flower` and `blue-flower` use the placeholder (no art exists); `daikon` uses `daikon.png`. `grantSpec` ignores `p` for now (`story:first-packets` is the same item set either way). Ruby HTML is built by a small local `rb()` converting the design's `花(はな)` notation. No browser check (task says none needed).
- For later steps: `grant` never touches `wallet.spent`/`today`; counts reaching 0 are kept at 0.
