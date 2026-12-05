# Step 05: Shop generalisation and つり具屋

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R2), §2.4 (AC2), §4.3, §5.1, §5.6, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet.

## 1. Identity and objective

**Step 05: Shop generalisation and つり具屋.** `src/shop-view.ts` today hard-codes むぎの 納屋: its title, back label, greeting, three sections, the trowel row, the おたのしみ ぶくろ section and Mugi's thanks. Generalise it with a `ShopConfig` (contract C7) so that つり具屋 is a second config, not a copy. `mugiShop` must produce exactly the HTML the shed produces today. `tackleShop` sells 竹の つりざお, リールの つりざお and みみず（5ひき）, with three new row states (requires, いっぱい, bonus line). Add `<dialog id="tackle">` to `index.html`.

**Mount choice (stated for the coordinator).** This step depends on step 03 only and does **not** mount the tackle sheet in `main.ts`. Step 06 mounts it with `mountShop(#tackle, deps, tackleShop)` and `available: () => tackleAvailable(progress)` (C6, step 04), and opens it from the river's hut. So step 05 may run beside step 04 without touching `main.ts` or `river.ts`. (The index's task table says "mounted but opened only by step 06"; read it as "the dialog element exists; step 06 mounts and opens it".) After this step the player sees no change.

## 2. Requirements and context

Restated from the design:

- **R2 Tackle shop.** A sheet like むぎの 納屋 sells 竹の つりざお (which comes with 3 worms), worms in packs of 5, and リールの つりざお once the bamboo rod is owned. Rods are unique tools. Worms stack, up to a cap of 20. Prices: rod-bamboo 40, rod-reel 150, worms 5 for a pack of 5 (D7).
- **AC2.** With 40 どんぐり, buying 竹の つりざお leaves 0 and gives the rod plus 3 worms. Worms cost 5 for 5. At 20 worms the worm button reads いっぱい. リールの つりざお is shown as 「竹の つりざおが 先だよ」 until the bamboo rod is owned. (This step proves AC2 in unit tests; step 06 proves it in the browser.)
- **§4.3 layout.** Header 「‹ 川へ　つり具屋　どんぐり n」; the keeper's greeting; section さお (竹の つりざお 40 with the line みみず 3ひき おまけつき; リールの つりざお 150, shown disabled with 竹の つりざおが 先だよ until the bamboo rod is owned); section えさ (みみず（5ひき） 5). Every purchase still has the confirm card.
- **§5.6.** `ShopConfig` with the id, title, back label, greeting, sections `{ heading, offers }[]`, a bought line, and the grab bag for Mugi only. `mountShop` takes the config. The confirm card, the `storedAhead` check (`catchUp`), the 「あと {n}」 shortfall, the tap guard and the adopt-close behaviour are shared unchanged.
- **Why the cap.** A young child could pour every どんぐり into worms with repeated taps; the cap keeps the sink proportionate.
- **Copy (Appendix A, approved; copy exactly):** shop title つり具屋(ぐや); back ‹ 川(かわ)へ; greeting つり具屋(ぐや)さん「いらっしゃい。ゆっくり 見(み)て いってね。」; sections さお ・ えさ; item names come from the catalog (竹(たけ)の つりざお ・ リールの つりざお ・ みみず（5ひき）); bonus line みみず 3ひき おまけつき; requires 竹(たけ)の つりざおが 先(さき)だよ; bait cap いっぱい; bought rod つり具屋(ぐや)さん「まいど！ 川(かわ)で ためして ごらん。」; bought worms つり具屋(ぐや)さん「たくさん つれると いいね。」; shared existing strings 買(か)う ・ {item}を どんぐり {n}で 買(か)う？ ・ やめる ・ 持(も)っている ・ あと {n}.

Shared constraints that apply (from the index):

- All UI and `aria-label`s are Japanese from Appendix A; kanji carry ruby through `ruby()` (never a hand-written `<rt>`); `aria-label`s use bare kanji (the existing `bare()` helper); tap targets ≥ 44 × 44 px; fits 320 × 568 and 390 × 844 with no horizontal scroll.
- No gacha feel: no rarity labels or countdowns.
- `rewards.ts` stays the only writer of `inventory` and `wallet`: the view only calls `buy(p, id, shop)`.
- Two tabs: every purchase calls `catchUp` (`storedAhead` + adopt) before `buy`, unchanged from today.
- Taps: every shop button keeps the 400 ms tap guard.
- Tests test-first with Vitest (`node` environment; views as HTML strings and the existing fake-DOM harness in `shop-view.test.ts`); fixtures from `newProgress` and real actions; red run before green where practical.
- Verbose commands through runlog with label `river-fishing 05 engineer`.
- One commit `River fishing 05: Shop generalisation and つり具屋` on `main`; not pushed.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD2 | No keeper sprite in M3: the sheet has no portrait; the keeper speaks only in text. |
| PD4 | Strict cap: a pack is refused when `count + 5 > 20`, so the worm row reads いっぱい from 16 worms up and the count never exceeds 20. The rod's 3 bonus worms are clamped to the cap (in `buy`, step 03). |
| PD5 | `rewards.buyCheck` (C4) returns why an item cannot be bought; `buy` and the shop rows both use it, so the view and `buy` never disagree. |

## 3. Dependencies and prerequisites

- **Step 03 (catalog, rewards, save v8)** must be done. It provides C3 and C4 below. After step 03, `shopOffers` no longer exists; `shop-view.ts` already reads `shops.mugi` (step 03 changed that consumer), and `canBuy` may already call `buyCheck`.
- **Step 04 is not required.** `tackleAvailable` (C6) is consumed only by step 06's mount.
- **Existing code at `7ca5f37`** (inspected): `src/shop-view.ts` exports `shopCopy` (title, back, greeting, seeds, tools, decorations, buy, ask, cancel, owned, short, boughtDecoration, boughtOther, trowelHint, pickerLine), `ShopState`, `boughtLine(id)`, `canBuy(p, id)`, `shopHtml(p, state, day)`, `ShopDeps` (`current`, `catchUp`, `persist`, `changed`, `opener`, `available`, `day`), `ShopView` (`open`, `refresh`, `close`, `isOpen`) and `mountShop(dialog, deps)`. Private helpers: `bare`, `held`, `offerRow`, `trowelRow`, `section`. `shopHtml` draws the header (`#shop-title`, `.shop-back[data-shop-close]`, `balanceHtml`), `.shop-line` (`role="status"`), then sections `shop-grab` (bag row), `shop-seeds`, `shop-tools` (tool offers then `trowelRow`), `shop-decorations`, and the confirm or bag card. `src/main.ts:220` mounts the shed on `#shop`; `index.html:116` has `<dialog id="shop" aria-labelledby="shop-title">`. `shopCopy.pickerLine` is used by the garden's seed picker; keep the export.
- Line numbers may have moved in step 03; find sites by symbol.

### Contracts consumed (copied from the index, unchanged)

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

## 4. Scope and implementation guidance

### Contract produced (copied from the index, unchanged)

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

### Changes

1. **Characterization first.** Before editing `shop-view.ts`, add a test that renders `shopHtml` for a handful of fixed states (fresh save with some どんぐり; a save that owns the sprinkler and the trowel; a confirm card open; the bag ask card; the bag result card; a bought line with a pop; today's pick taken) and stores the exact strings as inline expectations or a Vitest snapshot file beside the test. Record the run. After the refactor, `shopHtml(p, state, day)` and `shopHtml(p, state, day, mugiShop)` must reproduce them byte for byte.
2. **`mugiShop`.** Title, back, greeting from today's `shopCopy`; sections `shop-seeds` (種, seeds in `shops.mugi` order), `shop-tools` (道具, tools in `shops.mugi`) and `shop-decorations` (飾り); `grabBag: true` (the `shop-grab` section first, as today); `extraRows` returns `trowelRow(p)` for `shop-tools`; `boughtLine` is today's Mugi thanks. Section offers are taken from `shops.mugi` filtered by kind, so the shed lists exactly what it lists today. Keep `shopCopy`, `boughtLine` and `shopCopy.pickerLine` exported (the garden uses `pickerLine`; `boughtLine` may become `mugiShop.boughtLine` with the old export kept as an alias if tests import it).
3. **`tackleShop`.** Per C7, with a `tackleCopy` object holding the Appendix A strings above (ruby through `ruby()`); `grabBag: false`; no `extraRows`. A rod's bought line is the rod line; worms get the worm line.
4. **Rows.** `offerRow(p, id, config)` switches on `buyCheck(p, id, config.id)`. `held`, `short` keep today's markup and labels. New: `requires` → a disabled `.shop-buy` button whose text is `${catalog[req].name}が ${ruby("先", "さき")}だよ`, `aria-label` bare; `full` → a disabled button reading いっぱい with `aria-label` `${bare(name)} いっぱい`. `unavailable` is never drawn for an item in the config's sections. A `bonus` entry adds `<span class="shop-note">みみず 3ひき おまけつき</span>` under the name (build it from the bonus: `みみず ${count}ひき おまけつき` for worms). Long labels (竹の つりざおが 先だよ) must wrap or fit at 320 px without horizontal scroll (CSS in the existing shop styles; `.shop-buy` stays ≥ 44 px).
5. **`canBuy(p, id, shop = "mugi")`** becomes `buyCheck(p, id, shop) === "ok"`. The confirm card's guard uses `canBuy(p, confirm, config.id)`; `confirm()` calls `buy(progress, id, config.id)` and the bought line from `config.boughtLine`.
6. **`mountShop(dialog, deps, config = mugiShop)`.** Same deps and behaviour. Bag handlers run only when `config.grabBag`. The opener, catch-up, adopt-close and refresh logic are unchanged.
7. **`index.html`.** Add `<dialog id="tackle" aria-labelledby="shop-title"></dialog>` next to `#shop`. Nothing mounts it yet (step 06 does). Check that the `chrome-mask` or any code that iterates dialogs is unaffected by an empty dialog.

### Invariants to preserve

- The shed's HTML, focus behaviour, tap guard, confirm flow, bag, adopt-close and two-tab behaviour are unchanged (characterization test plus the existing 271-line `shop-view.test.ts`).
- The view never writes `Progress` except through `buy` and `pickGrab`.
- A confirm card is never drawn for an item that `buyCheck` no longer accepts (balance fell, cap reached, or another tab bought the rod).

### Exclusions

No changes to `main.ts`, `river.ts`, the river scene, the map, quests or `rewards.ts`/`catalog.ts` (step 03 owns them; if a C3/C4 detail is missing, stop and report it rather than editing them). No keeper portrait (PD2). No debug or playtest entry that opens the tackle sheet in the shipped build.

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (Vitest), `src/shop-view.test.ts`:**

- Characterization (change 1): every fixed mugi state renders byte-identical with and without the explicit `mugiShop` argument.
- Tackle header: title つり具屋 (`#shop-title`), back ‹ 川へ, greeting, balance; sections `tackle-rods` (さお) then `tackle-bait` (えさ); no `shop-grab`, no trowel row; ruby on every kanji, every `<rt>` `aria-hidden`.
- Rows for each `buyCheck` state on a save built from `newProgress` and real actions (どんぐり via `rewards.earn` or a rank grant; purchases via `buy`):
  - 40 どんぐり, nothing owned: 竹の つりざお buyable, with the bonus line みみず 3ひき おまけつき; リールの つりざお disabled with 竹の つりざおが 先だよ; worms buyable.
  - 39 どんぐり: 竹の つりざお shows あと 1.
  - After buying the bamboo rod with exactly 40: balance 0, rod owned (持っている), worms 3 (AC2); リールの つりざお now shows あと 150.
  - Worms at 15 → buyable; at 16, 18 and 20 → いっぱい, disabled (PD4); never above 20 after any sequence of buys.
- Confirm through tackle: 買う opens 「みみず（5ひき）を どんぐり 5で 買う？」; confirming calls `catchUp` first, then `buy(…, "tackle")`; balance −5, worms +5; the keeper's worm line replaces the greeting; after the rod, the rod line.
- Two tabs (as the shed's tests do): when `catchUp` adopts a save that already holds the rod, confirming buys nothing and shows the adopted save; when `persist` adopts, no thanks line.
- Double tap: two clicks on the same 買う or confirm within 400 ms act once.
- A confirm card for worms is dropped when another tab's save brings the count to 16+.
- `canBuy(p, "worms")` (default shop `mugi`) is false; `canBuy(p, "worms", "tackle")` follows `buyCheck`.
- `src/copy-check.test.ts`: `src/shop-view.ts` is already in `copyFiles`; if the new tackle strings trip the hiragana-run check (for example いらっしゃい。ゆっくり or たくさん つれると いいね), add a file-scoped `allowList` entry with a reason ("approved Appendix A copy; kana as in children's books").
- `src/ruby-aria.test.ts` passes.

**Commands** (runlog `--label "river-fishing 05 engineer"`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).

**Browser check.** The tackle sheet is not reachable in the shipped build until step 06, so this step's browser check covers the shed only. Write `$(git rev-parse --git-common-dir)/orchestrator/river-step05-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs`, `minigame-browser-qa.mjs`). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on, through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seed a v8 save with the shed open and どんぐり (built in Node from `currentSaves` and real actions). Cases: the shed opens with the same sections and rows as before; buy a seed (confirm, thanks line, −n); a double tap on 買う buys once; the bag still works; `#tackle` exists and is empty and closed. Optionally render `shopHtml(…, tackleShop)` in Node and load it into a blank page with the built CSS to screenshot the tackle layout at 320 px (a throwaway harness under the reports folder, never in the working tree). Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards.

## 6. Completion criteria

- [ ] `ShopConfig`, `ShopSection`, `mugiShop`, `tackleShop`, `canBuy(p, id, shop?)`, `shopHtml(…, config?)` and `mountShop(…, config?)` exist exactly as C7.
- [ ] The characterization test proves the shed's HTML unchanged; all existing `shop-view.test.ts` tests pass unedited (apart from imports renamed by step 03).
- [ ] Tackle rows cover `ok`, `held`, `requires`, `full` (from 16 worms), `short`, and the bonus line; AC2 holds in unit tests.
- [ ] `<dialog id="tackle" aria-labelledby="shop-title">` is in `index.html`; nothing mounts it yet; `main.ts` untouched.
- [ ] `npm test`, `npm run check`, `npm run build` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step05-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 05: Shop generalisation and つり具屋` on `main`; not pushed.
- [ ] Index row 05 updated to `done` with the commit hash; deviations recorded below; a log line added to [log.md](log.md).
- [ ] Handoff for step 06 recorded below: how to mount (`mountShop(document.querySelector("#tackle"), { …same deps as the shed…, available: () => tackleAvailable(progress), opener: () => the river's hut or #river-shop }, tackleShop)`) and that `catchUp`/adopt must also close the tackle sheet.

## 7. Execution record

Engineer (sonnet), 2026-12-04, against `4d25dc1`.

**What now works.** `src/shop-view.ts` exports C7: `ShopSection`, `ShopConfig`, `mugiShop`, `tackleShop`, `canBuy(p, id, shop = "mugi")`, `shopHtml(p, state, day, config = mugiShop)` and `mountShop(dialog, deps, config = mugiShop)`; also `tackleCopy` (Appendix A strings through `ruby()`). `boughtLine` stays exported as Mugi's line. Rows switch on `buyCheck`: `held`, `requires` (`.shop-locked` row, disabled `.shop-needs` button built from `catalog[requires].name`), `full` (いっぱい), `short`, `ok`; a rod with a worm bonus gets `<span class="shop-note">みみず 3ひき おまけつき</span>` inside `.shop-name`. The bag's section, card and handlers exist only when `config.grabBag`. `<dialog id="tackle" aria-labelledby="shop-title">` is in `index.html`; `main.ts` is untouched and nothing mounts it.

**Tests.** `src/shop-view.test.ts`: characterization (7 fixed shed states as Vitest snapshots in `src/__snapshots__/shop-view.test.ts.snap`, each also compared with `shopHtml(..., mugiShop)`), 8 tackle HTML tests (header, sections, rows for every `buyCheck`, AC2, PD4 at 0/15/16/18/20, bought lines, dropped confirm, `canBuy`), and 7 `mountShop(tackleShop)` tests (catchUp then persist order, worm and rod lines, adopt buys nothing, persist-adopt no thanks, double tap, refresh drops a stale confirm, no bag). `copy-check.test.ts`: four file-scoped allow-list entries for the new kana runs.

**Runs (runlog).** Characterization baseline (before any `shop-view.ts` edit, 7 snapshots written): #1929. Red: #1930 (`npm test`, 13 failed: tackle exports missing). Next #1931 (1 failed: copy-check kana runs), green #1932 (1570 passed); `npm run check` #1933; `npm run build` #1934. Browser: #1935 (`river-step05-qa.mjs`, 208/208, Chromium Pixel 7 and WebKit iPhone 13, 390x844 and 320x568, furigana on/off, reduced motion; WebKit preflight passed). Evidence: `.git/orchestrator/reports/river-fishing/step05-qa.json` and `step05-*.png` (shed, shed-bought, bag-result, tackle-fresh40/full/bought). Final post-commit runs are in the report to the coordinator.

**Deviations.** (1) CSS: the shed's styles were keyed on `#shop` ids, so `#shop, #tackle` selectors were added to `src/style.css` (dialog, `[open]`, backdrop, `h3`), plus `.shop-name .shop-note` and `.shop-locked .shop-needs` (the long 「竹の つりざおが 先だよ」 takes the full row width under the name and price so it never overflows at 320 px). (2) The tackle layout check renders `shopHtml(..., tackleShop)` in Node (`step05-render-tackle.mjs`, a throwaway vite-API bundle under the reports folder) and shows it in the live `#tackle` dialog over the built CSS. (3) The browser fixture is step 03's `step03-fixtures.json` (`sproutFunded`, a v8 save built from `currentSaves` and real actions). (4) The index row says `done` with the commit subject, not a hash, as step 04 did; the `log.md` line waits for the clean review.

**Handoff for step 06.** Mount with `mountShop(document.querySelector<HTMLDialogElement>("#tackle")!, { current, catchUp, persist, changed, day, available: () => tackleAvailable(progress), opener: () => the river's hut button }, tackleShop)`, with the same `catchUp`/`persist`/`changed` as the shed. `catchUp` adopting a save for which `tackleAvailable` is false closes the sheet through `available` (`stillHere`), but main's adopt path must also call `tackle.refresh()` (as it does `shop.refresh()`) and `tackle.close()` where the shed is closed. Add `#tackle` to the `createChromeMask` element list in `main.ts` (the shed's `#shop` is there; the tackle sheet names no write-card kanji today, so this is hygiene). Section ids are `tackle-rods` and `tackle-bait`; the sheet's inner ids (`shop-title`, `.shop-back[data-shop-close]`) match the shed's.

**Review round 1.** Reviewer (sonnet) found the step clean at `b09c57b` (runs #1944 `npm test` 1570, #1945 `npm run check`, #1946 `npm run content:check`); the 7 shed snapshots pass against the pre-edit `shop-view.ts`. One nit, accepted without change: `export const boughtLine = mugiBoughtLine` stays because `shop-view.test.ts` still imports it.
