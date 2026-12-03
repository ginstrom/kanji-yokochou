# Step 21: むぎの なや (shop)

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.5, §5.7, §5.8, §5.11, §A.4 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 21.** Add Mugi's shed shop, **むぎの なや**, opened from the garden. The player spends どんぐり on seeds (any number of times), the スプリンクラー and decorations (once each). Every purchase needs confirmation and can be applied only once, even after a double tap or from two tabs. Add the `shop` quest to 手帳 and the shop line in the seed picker's empty state. When the step is done, a player with enough どんぐり can buy a かかし, see it in もちもの, and the balance falls by exactly its price. Placing decorations is step 23 and using the sprinkler is step 22. This step only makes them owned.

## 2. Requirements and context

- **R20.** **むぎの なや** is opened from the garden and sells seeds, the sprinkler and decorations at fixed prices. Buying asks for confirmation. A purchase can never be applied twice.
- **R19 (display part).** The balance shows in the shop header as 「どんぐり {n}」 with the acorn icon. Step 19 adds the icon and the balance display to 習字 and the garden.
- **D5.** The shop is for points only. Quest and rank rewards are granted directly (step 20), not sold. The こて is never sold.
- **A5.** The shop lives in the garden. There is no new map pin.
- **§2.2 quality.** Use Japanese copy from §A.4 exactly (`provisional`). Ruby on player-facing kanji. Tap targets ≥ 44 px. 320 × 568 and 390 × 844 with no horizontal scroll. Reduced motion makes the sheet open and the 「+n」/「−n」 feedback instant. A second tab can never duplicate a purchase.
- **§4.5 shop layout.** 「むぎの 納屋」 is a button under the garden board, beside 「持ち物」 and the balance. It opens a full-screen sheet over the lane. Back is 「‹ 畑へ」.

```
┌──────────────────────────────────────┐
│ ‹はたけへ     むぎの なや   どんぐり 45│
│ むぎ「なにか いる？ ゆっくり 見てね。」│
│ たね                                  │
│ [img] はな           10   [かう]      │
│ [img] こまつな       10   [かう]      │
│ [img] 赤い花         15   [かう]      │
│ [img] 青い花         15   [かう]      │
│ [img] だいこん       20   [かう]      │
│ どうぐ                                │
│ [img] スプリンクラー 120  あと 75     │  disabled, shows the shortfall
│ かざり                                │
│ [img] かかし          60   [かう]      │
│ [img] ちょうちん      40   [かう]      │
│ [img] たぬきの おきもの 100 [かう]     │
│ [img] こて   はじめて しゅうかく すると もらえるよ │
└──────────────────────────────────────┘
```

- **Rows.** Each row is at least 56 px tall, with the price and a 44 px button. At 320 px the name wraps to two lines and the price and button keep their column. Sections are たね, どうぐ and かざり, in `shopOffers` order. The こて row is informational. It has no button. It shows 「初めて 収穫 すると もらえるよ」 until the trowel is owned, then 「持っている」. はなまるの ちょうちん (`lantern-hanamaru`) is a grant-only unique and is not listed.
- **Unique and repeatable items.** Seeds can be bought repeatedly. Tools and decorations are unique: once owned, the button reads 「持っている」 and is disabled.
- **Not enough どんぐり.** The button is disabled and reads 「あと {n}」, where n = price − balance.
- **Confirm card.** 「買う」 opens a confirm card: 「{item}を どんぐり {n}で 買う？」 with [かう] and [やめる]. On confirm, the balance falls, the item goes into もちもの, and Mugi says 「まいど！ 畑に 飾ってみてね。」 for decorations or 「大事に 使ってね。」 for seeds and tools. [やめる] closes the card with no change.
- **Prices (§5.8):** `flower` 10, `komatsuna` 10, `red-flower` 15, `blue-flower` 15, `daikon` 20, `sprinkler` 120, `scarecrow` 60, `lantern` 40, `tanuki` 100. `trowel` and `lantern-hanamaru` have no price. `watering-can` is owned from the start and is not a catalog purchase.
- **Seed picker (§4.4).** The empty state 「種が ないよ。収穫 すると 種が とれるよ。」 gains 「むぎの 納屋でも 買えるよ。」.
- **Shop quest (§4.5, §5.12).** The `shop` entry 「むぎの 納屋」 is `new` once the balance reaches the price of the cheapest unowned offer and `wallet.spent === 0`. Its status is 「むぎの 納屋で 買い物 できるよ」 and its target is `{ place: "garden" }`. The entry is `done` with 「初めての 買い物」 after the first purchase (`spent > 0`). Otherwise it is hidden. It comes last in priority: `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`. Seeds are always unowned, so "cheapest unowned" is in practice 10.
- **Two tabs (§5.11).** Purchases are not grants. `wallet.spent` is the record. `isBehind(next, stored)` already returns true when `stored.wallet.spent > next.wallet.spent` (step 02), so a stale tab adopts the stored save instead of writing over it.
- **AC9 (purchase parts).** Buying a かかし with exactly 60 leaves a balance of 0 and puts the item in もちもの. A double tap buys once. The same purchase in two tabs leaves one かかし and `spent` 60.
- **§A.4 copy (verbatim, provisional):**

| Key | Copy |
| --- | --- |
| currency | どんぐり {n} |
| shop | むぎの 納屋(なや) ・ ‹ 畑(はたけ)へ ・ むぎ「何(なに)か いる？ ゆっくり 見(み)てね。」 ・ 種(たね) ・ 道具(どうぐ) ・ 飾(かざ)り |
| item names | 花(はな) ・ 小松菜(こまつな) ・ 赤(あか)い 花(はな) ・ 青(あお)い 花(はな) ・ 大根(だいこん) ・ じょうろ ・ スプリンクラー ・ こて ・ かかし ・ ちょうちん ・ たぬきの 置物(おきもの) ・ 花丸(はなまる)の ちょうちん |
| buy | 買(か)う ・ {item}を どんぐり {n}で 買(か)う？ ・ やめる ・ 持(も)っている ・ あと {n} |
| bought | まいど！ 畑(はたけ)に 飾(かざ)ってみてね。 ・ 大事(だいじ)に 使(つか)ってね。 |
| trowel hint | 初(はじ)めて 収穫(しゅうかく) すると もらえるよ |
| quest shop | むぎの 納屋(なや) ・ むぎの 納屋(なや)で 買(か)い物(もの) できるよ ・ 初(はじ)めての 買(か)い物(もの) |

- **Seed picker addition (§A.3/§4.4):** 「むぎの 納屋でも 買えるよ。」

## 3. Dependencies and prerequisites

- **Step 20** is done. Steps 15–20 are done before it: the catalog, rewards, garden v5, the board, growth and harvest, どんぐり, and direct grants with back pay.
- **Contract C13, produced by steps 15, 19, 20 and 21 (copied from the index).** This step produces the `shopOffers` and `buy` part.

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
// rewards.ts (step 19)
export type EarnReason = { visit: KanjiSkill } | { bonus: true } | { harvest: true };
export function earn(p: Progress, reason: EarnReason, day: number): number;   // applies caps via wallet.today; returns どんぐり added
export function balance(p: Progress): number;                                   // earned − spent
// rewards.ts (step 20)
export function backPay(p: Progress, day: number): GrantId[];                   // sets notes.backPay = day when non-empty
// rewards.ts (step 21)
export const shopOffers: readonly CatalogId[];   // §4.5 order: seeds, sprinkler, decorations
export function buy(p: Progress, id: CatalogId): boolean;   // balance and uniqueness checked; spent += price
// rewards.ts (step 23)
export type FrontSpot = "door" | "post" | "fence";
export type Spot = { cell: number } | { front: FrontSpot };
export function place(p: Progress, id: DecorationId, spot: Spot): boolean;   // owned, free spot, no plot in cell; moves if already placed
export function unplace(p: Progress, id: DecorationId): boolean;
```

`rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`.

- **Contract C3, from step 02 (relevant parts):** `seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"]`, `toolIds = ["sprinkler", "trowel"]`, `decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"]`. `Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }`, `Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }`. The `isBehind` rule `stored.wallet.spent > next.wallet.spent` already exists.
- **Contract C8, from step 08 (relevant parts):** `QuestTarget = { place: Place } | { brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } } | { trial: "run" } | { trial: "errand" }`. Steps 18 and 21 add `garden` and `shop` (`QuestId` grows; priority `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`). Step 18 added `garden`. This step adds `shop`.
- **Contract C12, from step 14 and extended by 17–20:** `mountGarden(actions, deps): GardenView` with `GardenView { render(): string; handle(action, button): boolean; refresh(): void }`. Deps may be added additively. The garden action area already has 「持ち物」 (step 18) and the balance (step 19). The seed picker is from step 17.
- **Existing (inspect before editing):** `src/quests.ts` (`quests`, `questPriority`, `questCopy`, derived rules), `src/neighborhood.ts` (手帳 rendering of entries and icons), `src/garden-view.ts`, `src/rewards.ts`, `src/catalog.ts`, the `persist()` flow in `src/main.ts` (`saveUnlessBehind`, then `adopt` and `render` when the stored save is newer).

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/rewards.ts` | `shopOffers` and `buy(p, id)` exactly as in C13. |
| `src/rewards.test.ts` | Tests for `buy` (§5). |
| `src/garden-view.ts` (or a new `src/shop-view.ts` used by it) | The 「むぎの 納屋」 button, the full-screen sheet, rows, the confirm card, the Mugi lines, and the seed-picker line. |
| `src/quests.ts`, `src/quests.test.ts` | The `shop` QuestId, rule, copy and priority. Icon: reuse `"garden"` unless a shop icon exists. |
| `src/neighborhood.ts` | Only if the quest list needs the new id wired (icon map, labels). |
| CSS (`src/neighborhood.css` or the garden stylesheet) | Sheet, rows and confirm card at 320 and 390 px. |
| `art/seed_red_flower.sprite.toml`, `art/seed_blue_flower.sprite.toml`, `art/seed_daikon.sprite.toml` (if not already made in steps 17–18) | Packet art for the new seeds (PD15). The sprinkler, scarecrow, lantern and tanuki icons come from steps 22–23. Until then, shop rows use a labelled placeholder sprite that passes `sprites:check`. Any placeholder is recorded in the execution record. |

### `buy` rules

- Unknown IDs, offers that are not in `shopOffers`, `price === null` (こて, はなまるの ちょうちん), or a unique item already owned (`owns`) → return `false` with no change.
- `balance(p) < price` → `false`, no change.
- Otherwise `wallet.spent += price`. A seed goes through `addSeeds(p, seed, 1)`. A tool or decoration is appended once to `inventory.tools` or `inventory.decorations`. Return `true`.
- `buy` is pure over `Progress` (no DOM) and is the only path that raises `spent`. It never writes `grants` (purchases are not grants) and never touches `earned`.

### UI guidance

- One `persist()` per confirmed purchase. Disable the confirm button synchronously on the first activation, before calling `buy`, so a double tap or Enter repeat cannot buy twice. Re-render the sheet from `Progress` after `persist()`.
- **Two tabs.** If `persist()` adopts a stored save (`saveUnlessBehind` returned newer progress), re-render the sheet from the adopted state and do not show the 「まいど！」 line. The purchase did not land in this tab. The stored save already holds the other tab's purchase.
- After a unique item is bought, its row shows 「持っている」 at once. The balance in the header updates on the same render. With reduced motion off, a short 「−{n}」 pop near the balance is allowed. With reduced motion on, it is instant or absent.
- Use a focus trap for the sheet and the confirm card: move focus to the sheet heading on open and to [やめる] on the confirm card. Escape or 「‹ 畑へ」 closes the sheet and returns focus to the 「むぎの 納屋」 button. The sheet uses `role="dialog"` with an `aria-labelledby` for the heading, or a `<dialog>` like もちもの.
- The board stays unchanged underneath. Closing the sheet keeps the board's selection reset rule (selection is not saved).
- **Exclusions:** no selling, no quantities larger than 1 per purchase, no placement (step 23), no sprinkler button (step 22), and no changes to grant amounts or back pay.

## 5. Verification

Write the tests first. Use Vitest, explicit `day` values and `memoryStorage()`, with fixtures in `src/test-support/fixtures/saves.ts`.

**Unit tests (`rewards.test.ts`):**
- Buying a かかし with exactly 60 (`earned: 60, spent: 0`) returns true. `balance` is 0, `inventory.decorations` holds `["scarecrow"]` once, and `spent` is 60.
- A second `buy("scarecrow")` returns false and leaves the progress unchanged (deep-equal).
- 59 どんぐり → false, unchanged.
- Seeds: two `buy("flower")` with 20 どんぐり → `seedCount` +2, `spent` +20.
- `buy("trowel")`, `buy("lantern-hanamaru")` and an unknown id all return false and change nothing.
- `buy` writes no `grants` and leaves `earned` unchanged.
- `shopOffers` order is the seeds, then the sprinkler, then the decorations, and it excludes `trowel` and `lantern-hanamaru`.

**Two-tab (`progress.test.ts` or `rewards.test.ts`):**
- Tab A and tab B load the same save with 60. A buys and saves. B buys from its stale copy, and `saveUnlessBehind` returns A's stored progress (B's `spent` 60 equals A's 60, so check the order carefully). The test must show that the final storage holds one かかし and `spent` 60.
- If equal `spent` values let B's write through, B's write is still a single かかし and `spent` 60 because both bought the same item. Assert the stored result rather than which tab won.
- Add a case where the tabs bought different items with equal `spent` (lantern 40 vs a 40-point mix of seeds). Record the result in the execution record. If one purchase is lost, record it as a known limit for the reviewer. Do not change `isBehind` without the coordinator.

**Quest tests (`quests.test.ts`):**
- `spent 0`, balance 9 → no `shop` entry.
- `spent 0`, balance 10 → `new` with 「むぎの 納屋で 買い物 できるよ」, target `{ place: "garden" }`.
- `spent > 0` → `done` with 「初めての 買い物」.
- Priority puts `shop` after `garden`.
- The existing first-route quest fixtures (design AC8 of the first route) are unchanged.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "21 engineer" -- npm test
$R run --label "21 engineer" -- npm run check
$R run --label "21 engineer" -- npm run build
$R run --label "21 engineer" -- npm run sprites:check
$R run --label "21 engineer" -- npm run content:check
```

**Browser check.** Write a scratch Playwright script at `$(git rev-parse --git-common-dir)/orchestrator/step21-qa.mjs`, using Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`. Run it against `npm run preview` after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, with reduced motion on and off. Seed the save through `localStorage` (a v5 save past the opening with `wallet.earned` 60).
- The shop opens from the garden. The header shows 「どんぐり 60」. The rows, sections and こて hint are present. No horizontal scroll at either width. Buttons are ≥ 44 px and rows are ≥ 56 px.
- The スプリンクラー row is disabled with 「あと 60」.
- かう on かかし shows the confirm card. やめる changes nothing. かう again, then confirm, leaves the balance at 0, the row shows 「持っている」, the line 「まいど！ 畑に 飾ってみてね。」 appears, and もちもの lists かかし.
- **Double tap:** from a fresh seeded save, dispatch two rapid activations of the confirm button. The saved `wallet.spent` is 60 and the かかし appears once.
- **Two tabs:** open two pages on the same origin and save. Buy the かかし in tab 1, then in tab 2 (stale), and confirm. Then the stored save has one かかし and `spent` 60, and tab 2 shows the adopted state with no 「まいど！」.
- Seed purchases: buying はな twice adds 2 to its もちもの count, and the seed picker on an empty hole lists it. With 0 seeds and no どんぐり, the picker shows both empty-state lines.
- Keyboard: Escape closes the sheet, and focus returns to 「むぎの 納屋」.
- Stop the preview server.

## 6. Completion criteria

- [x] `shopOffers` and `buy` exported exactly as in C13. `buy` is the only writer of `spent`.
- [x] Shop sheet, rows, confirm card, unique and repeatable behaviour, 「あと {n}」 and the こて hint match §4.5 and the §A.4 copy.
- [x] The seed picker shows 「むぎの 納屋でも 買えるよ。」. The `shop` quest is derived as specified.
- [x] The new seed packet sprites are in the pipeline, or placeholders are recorded. `sprites:check` passes.
- [x] Unit, two-tab and quest tests pass. `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` and `npm run content:check` pass, with their runlog IDs recorded.
- [x] Browser check passes on Chromium and WebKit at both sizes, with reduced motion on and off, including the double tap and two tabs.
- [x] Index row 21 set to `done` with the commit hash. Commit `Step 21: むぎの なや shop`.

## 7. Execution record

**Engineer (opus), 2026-12-03/04.** Built on `f4c34a7`, rebased in place onto `c2e7df8` (coordinator's 23b plan commit; index.md was restored by the coordinator and row 21 reapplied).

Built:
- `rewards.ts`: `shopOffers` and `buy` as in C13 (the only writer of `spent`; no `grants` and no `earned` writes; items are only added, so rule 5a and C14 are unchanged).
- `progress.ts`: `storedAhead` (additive, see deviations).
- `garden.ts`: `shopOpen`.
- `src/shop-view.ts` (new): the sheet in `<dialog id="shop">`, rows, the confirm card, Mugi's lines, the 「−n」 pop and the tap guard.
- `garden-view.ts`: the 「むぎの 納屋」 button next to 持ち物 and the picker's 「むぎの 納屋でも 買えるよ。」.
- `main.ts`: wiring, the chrome-mask root, and a refresh or close when the `storage` event adopts.
- `quests.ts`: `shop`.
- `balance-view.ts`: 「−n」.
- CSS.
- Packet sprites `seed_red_flower`, `seed_blue_flower` and `seed_daikon`. The catalog uses them, so seeds use no placeholders. The sprinkler, scarecrow, lantern and tanuki still use `item_placeholder` (steps 22–23).

Commands (runlog):
- Baseline #1091: 984 tests.
- Red runs: #1092 (`buy`, 16 failing), quest tests (6 failing), shop-view (module missing).
- Final:
  - #1117 `npm test`: 1016 passed.
  - #1118 check: 0.
  - #1119 build: 0.
  - #1120 sprites:check: 0.
  - #1121 content:check: 0.
- Browser, `.git/orchestrator/step21-qa.mjs` against my own preview on port 4821 (stopped afterwards):
  - Chromium #1110: ALL PASSED.
  - WebKit via awake.sh #1111: ALL PASSED. The blank-page sanity click passed.
  - Earlier failing runs #1108 and #1109 were script bugs: an invalid seeded evidence variant, text joins, and an off-screen tap at 320 px.
- Screenshots: `/private/tmp/claude-501/s/214708789849/scratchpad/step21/`.

Two-tab findings (unit tests in `rewards.test.ts` and browser section 7):
- **Same item, equal `spent`.** `isBehind` lets the stale write through, and the stored result is still one かかし and spent 60. Without more checks, though, the stale tab would show 「まいど！」 for a purchase it never made.
- **Different items, equal price (赤い 花 vs 青い 花).** With `isBehind` alone, the stale write replaces the other tab's purchase, so one purchase is silently lost (a test pins this). Lantern 40 against seeds is not affected: the stale tab's first seed has a lower `spent`, so it adopts.
- **Fix, without changing `isBehind`.** The shop calls `storedAhead` when the sheet opens and again on confirm, before `buy`. A tab that is behind adopts the stored save, shows it, buys nothing and shows no thanks; the child taps again. This catches every case, because any stored purchase raises `spent` above this tab's pre-buy value. It never adopts when this tab is not behind, so it cannot drop real progress (the step 20 bug). Both orders and the equal-price seeds pass in both engines.
- **Remaining race.** Two tabs that confirm within the same few milliseconds, between the check and the write. The equal-price outcome is then the same as above. Accepted as negligible.

Deviations and decisions:
- `storedAhead` is a new additive export, not in C13. It is recorded in the index.
- The shop button, the picker's shop line and the `shop` quest all appear only when `shopOpen` (opening `sprout` or `delivered`) is true, the same rule as もちもの. That way the quest never points to a missing button.
- After a purchase Mugi's line replaces her greeting, wrapped as むぎ「…」.
- The confirm card is pinned to the bottom of the sheet. Its 買う is on the left and やめる on the right, and focus goes to やめる. The list is `inert` while the card is open. Escape closes the card first, then the sheet. All 買う, 買う-in-card and やめる taps share one 400 ms guard, and confirm disables itself synchronously.
- The sheet is emptied on close, so no item names stay in the DOM. It is also a chrome-mask root, and all kanji in it are in ruby.
- Disabled rows say 「あと {n}」 with `aria-label` 「{item} どんぐり あと {n}」. No other copy was added.
- `saveVersion` stays 5: no field was added to the save, so an older v5 build reads it unchanged.
- Step 18's quest test `slice(-2)` now checks `slice(-3)`, with `shop` appended. The targets and titles tables gained `shop`.

For later steps:
- Step 22 and 23 replace the placeholder icons through `catalog` art.
- Step 23b can add 「おたのしみ ぶくろ」 as a fourth `<section>` in `shopHtml`.
- Step 23b removes items, so it must revisit rule 5a (already noted in the 23b row).

**Review round 1 (engineer opus, 2026-12-04).** Report: `.git/orchestrator/reports/21-step21-reviewer-1.md`.

- **B1 (fixed).** A stale tab that adopted another tab's save on a write card, or in the park, left the shop drawn over that page.
  - New `garden.ts` `shopAvailable(p)` (garden, map closed, `shopOpen`).
  - `mountShop` takes `available` and closes itself (and empties) when:
    - `open()`'s catch-up lands elsewhere (it never opens, and focus goes to the page);
    - confirm's catch-up lands elsewhere;
    - the purchase's `persist()` adopts a save elsewhere;
    - `refresh()` runs after a `storage` event.
  - When the sheet stays, it redraws and then calls `changed()` (re-mask).
  - `main.ts` focus fallback: the first visible of the 「むぎの 納屋」 button, `#card-heading`, `#brush-title`, `#trial-title`, `#errand-title` or `#map-title`, in that priority order. The hidden garden button no longer wins, so focus is never left on `<body>`.
  - Tests: five fake-dialog `mountShop` tests in `shop-view.test.ts`. All five fail against the round-0 `shop-view.ts` (run with the old file swapped in) and pass now. `shopAvailable` has tests in `garden.test.ts`.
  - QA section 8 on both engines: confirm → 花 write card, and open → park. The sheet is closed and empty, nothing is bought, no 花 is visible, and focus is on `#card-heading` or `#errand-title`, including after Escape.
- **N2 (fixed).** `storedAhead` now returns `readSave`'s `{ progress, trialReset }`. `main.ts` `adoptStored` is shared by the `storage` handler and `catchUp`: resume, save the sanitized run with its message, then render. Unit test in `rewards.test.ts`.
- **N3 (fixed).** `.shop-name` uses `word-break: keep-all` with a `minmax(min-content, 1fr)` name column. At ≤ 360 px the row padding and gaps are tighter and the name is 0.92rem. QA checks that スプリンクラー is on one line and that no name overlaps its price, at 320 and 390. There is no horizontal scroll.
- **N1 (no change).** Two confirms dispatched truly at once in two tabs can drop one of the two purchases. The dropped purchase is never charged, so nothing is overspent or duplicated (reviewer #1131 P4).

Runs (label `21 engineer r2`):
- #1149 `npm test`: 1023 passed.
- #1150 check: 0.
- #1151 build: 0.
- #1152 sprites:check: 0.
- #1153 content:check: 0.
- step21-qa at 320 and 390, reduced motion on and off, on my own preview at port 4822 (stopped afterwards):
  - Chromium #1147: ALL PASSED.
  - WebKit via awake.sh #1148: ALL PASSED.
- #1145 and #1143 failed on the focus fallback while I fixed it (document order, then the hidden garden button).
