# Step 09: 川の ずかん and the kanji row

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R4, R7, R8, R9), §2.4 (AC5, AC6, AC7, AC8), §4.5, §4.6, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet.

## 1. Identity and objective

**Step 09: 川の ずかん and the kanji row.** Add `src/zukan-view.ts` and `src/zukan.css`: a full-screen sheet, laid out like the 字の 壁, with one space for every catchable fish (11) and every creature (5), and a 「川で 見た 字」 row of the ten river kanji. Caught or found spaces show the picture and name (fish also the best size stamp). Empty spaces show a silhouette (fish) or ？ (creatures), and a tap says where to look, in 10級 kanji, and which rod is needed. A tap on a playable kanji in the row opens it on the 習字 desk as えらんだ 字. The sheet opens from the river's 川の ずかん button (`#river-board`) and from 手帳 思い出 (`#open-zukan`). The sheet never writes the save.

## 2. Requirements and context

Restated from the design:

- **R8 川の ずかん.** One space per catchable species (11 in M3) and per creature (5). Caught or found spaces show the picture, the name and, for fish, the best size stamp. Empty spaces show a silhouette (fish) or ？ (creatures). Tapping one shows where to look, written with 10級 kanji, and the rod needed. Layout follows the 字の 壁.
- **R4 (board part).** The board says which rod is needed for a fish the current rod cannot land.
- **R7 (board part).** Found creatures fill their own section of the board.
- **R9.** Hints and size stamps use 10級 kanji only (their text comes from `river.ts`, step 02, where AC8's test lives). The 「川で 見た 字」 row shows each river kanji with its 習字 state, and a tap opens it on the desk as えらんだ 字.
- **AC5 (board part).** Empty tier-2 spaces say 「リールの つりざおが いるよ。」 until the reel rod is owned.
- **AC6.** After a catch the board shows the species with its best size stamp and count. An empty space shows its spot hint.
- **AC7 (board part).** Tapping a creature in the scene adds it to the board once (the model is step 04, the scene step 08; this step shows it).
- **AC8 (row part).** The 「川で 見た 字」 row opens えらんだ 字 for a playable kanji.

### Layout (design §4.5)

```
┌──────────────────────────────────────┐
│ ‹ 川へ     川の ずかん                 │
│ つれた 魚 5/11 ・ 見つけた 生きもの 2/5│
│ つれた 魚                              │
│ ┌──────┬──────┬──────┬──────┐         │  auto-fill minmax(80px, 1fr):
│ │[メダカ]│[ザリガ]│(silh.)│(silh.)│    │  4 columns at 390, 3 at 320
│ │メダカ 中│ザリガニ小│ ？    │ ？    │  │
│ ├──────┼──────┼──────┼──────┤         │
│ …                                      │
│ 見つけた 生きもの                      │
│ │[カメ]│ ？ │ ？ │[トンボ]│ ？ │       │
│ 川で 見た 字                           │
│ [川][石][草][木][上][中][下][大][小][水]│  wall cells, 44 px
│ status: 「草の 中に いるよ。」          │
└──────────────────────────────────────┘
```

- **Order.** Fish by spot, then tier (石の 下, then 草の 中, then 大きな 木の 下: `boardCells` already returns `fishIds` order). Then the creatures (`creatureIds` order), then the kanji row (`riverKanji` order).
- **Fish cell states.**

| State | Look | Tap → status line | Accessible name |
| --- | --- | --- | --- |
| `caught` | sprite, name, best size stamp (小/中/大) in the corner | 「{name} ・ {spot} ・ {n}ひき つったよ」 | 「メダカ、中」 (`{name}、{size stamp, bare}`) |
| `empty` (rod can land it, or no rod yet) | dark silhouette (CSS on the same sprite), ？ | 「{spot}に いるよ。」 (`fishHint(spot)`) | 「まだ、草の 中」 (`まだ、{spot name, bare}`) |
| `needs-rod` | silhouette with a faint rod icon (`rod_reel` art) | 「{spot}に いるよ。リールの つりざおが いるよ。」 (`fishHint(spot)` + `rodNeeded`) | 「まだ、リールの つりざお」 |

- **Creature cells.** Found: sprite and name; the tap shows `{name} ・ {hint}` (PD6). Empty: ？; the tap shows the hint (for example 「石の 上で ひなたぼっこ して いるよ。」); accessible name 「まだ」. Hints that contrast 石の 上 with 石の 下 are deliberate reading practice.
- **Kanji row 「川で 見た 字」.** The ten river kanji drawn with `wallCells` states and the wall's frames (untried grey, tried, ranked), 44 px cells. A tap opens a playable kanji as えらんだ 字 (`{ brush: { focus } }`) and closes the sheet. A locked one shows the wall's 準備中 line (`wallCopy.lockedTap`) in the status line.
- **Header counts:** つれた 魚 {n}/{m} ・ 見つけた 生きもの {k}/{l}. No percentage, no "complete" banner (the completion gifts show their own grant card in step 07).
- **Silhouettes** are CSS on the same sprite (`filter: brightness(0)` at low opacity); no extra art. Size is shown by the kanji stamp, never by colour alone.

### Copy (Appendix A, approved; copy exactly)

| Key | Copy |
| --- | --- |
| board button / title | 川(かわ)の ずかん |
| board back | ‹ 川(かわ)へ |
| board header | つれた 魚(さかな) {n}/{m} ・ 見(み)つけた 生(い)きもの {k}/{l} |
| board sections | つれた 魚(さかな) ・ 見(み)つけた 生(い)きもの ・ 川(かわ)で 見(み)た 字(じ) |
| fish hint (empty) | {spot}に いるよ。 (`fishHint`) |
| rod needed | リールの つりざおが いるよ。 (`rodNeeded`) |
| caught detail | {name} ・ {spot} ・ {n}ひき つったよ |
| creature hints | from `creatures[id].hint` |
| accessible names | {name}、{size} ・ まだ、{spot} ・ まだ、リールの つりざお ・ まだ |
| kanji row locked tap | (the wall's) この 字(じ)の お手本(てほん)は まだ 準備中(じゅんびちゅう)だよ。 |
| 手帳 思い出 link | 川(かわ)の ずかん |

Ruby is written 字(よみ) above; build it with `ruby()` from `src/scenes.ts`. `{spot}` is `spotNames[spot]`, `{size}` the bare `sizeStamps[best]`, `{name}` the katakana name.

### Shared constraints that apply here (from the index)

- **Language and a11y.** All UI and `aria-label`s are Japanese, copied from Appendix A. Ruby only through `ruby()` (never a hand-written `<rt>`; `src/ruby-aria.test.ts`). `aria-label`, `title` and `alt` use bare kanji. Tap targets ≥ 44 × 44 px. Layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. Animation is instant under `prefers-reduced-motion: reduce`. Size is a kanji stamp, never colour alone. `src/zukan-view.ts` is added to `copyFiles` in `src/copy-check.test.ts`.
- **Kanji rule (R9, AC8).** Hint, spot, size and rod text comes from `river.ts` / `catalog.ts` (already tested against `kanji10` in step 02); do not write new clue text here.
- **No gacha feel.** No rarity labels, no percentages, no completion banner.
- **Single writers.** The sheet reads `Progress` only. It never writes `fishing`, `inventory`, `wallet` or `grants`, and never calls `persist()`.
- **Taps.** Every button in the sheet uses the 400 ms tap guard (`createTapGuard` from `src/tap-guard.ts`).
- **Tests.** Test-first with Vitest (`npm test`, environment `node`; the view is tested as HTML strings). Tests sit beside the code, use explicit days and seeds, and fixtures from `src/test-support/fixtures/saves.ts` built from `newProgress` and the game's own actions. Record a red run before green. Tests must pass `npm run check`.
- **Branch and commits.** `main` in `/Users/ryan/personal/kanji-yokochou`; one commit `River fishing 09: 川の ずかん and the kanji row`; do not push.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD6 | A found creature's tap shows `{name} ・ {hint}` with the full approved hint (§4.5's shortened 「カメ ・ 石の 上で ひなたぼっこ」 is not in Appendix A, so no unapproved string is added). |
| PD11 | The design says 手帳 → おもいで; the 手帳 fold is 思い出 (`#notebook-memories` in `index.html`). The 川の ずかん button `#open-zukan` goes in that fold's button row, beside 持ち物 (`#open-inventory`). |

## 3. Dependencies and prerequisites

- **Step 02** (river tables): C2 in `src/river.ts`.
- **Step 04** (river model): `boardCells`, `rodTier`, `riverOpen` (C6), and the fixture `currentSaves.angler()` in `src/test-support/fixtures/saves.ts` (a shop-open save with `rod-bamboo` bought, a chosen spot, several casts and a found creature, built from the game's own actions).
- **Steps 06–08** (river view): `#river-board` exists in the controls and calls `deps.openBoard()` (C9), a no-op until this step wires it in `main.ts`. Step 08 lets creatures be found in the scene.
- **Step 01** (art): `fish_<id>.png`, `creature_<id>.png`, `rod_reel.png` in `src/assets/sprites/` (C1). `river.ts` already carries `art` for fish and creatures; import `rod_reel.png` directly for the needs-rod overlay (or read `catalog["rod-reel"].art`).
- **Existing code at `7ca5f37`** (inspected): `src/kanji-wall.ts` exports `wallCells(p, game, playable)`, `wallCellName(cell, shown?)`, `wallCopy.lockedTap`, and the cell classes in `src/kanji-wall.css` (grid `repeat(auto-fill, minmax(44px, 1fr))`, 4 px gap). `src/brush-desk.ts` mounts the wall with a `playable` predicate (find where `main.ts` builds it and pass the same one). `main.ts` `follow(target: QuestTarget)` handles `{ brush: { focus } }` by `goTo("brush", target.brush)`. `index.html` has the `<dialog>` list (`#notebook`, `#inventory`, `#shop`, …) and the 思い出 fold with `#open-inventory`. `main.ts` `adopt(next)` refreshes open sheets after another tab's save is adopted.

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

## 4. Scope and implementation guidance

### Contract produced (copied from the index, unchanged)

**C10. 川の ずかん (step 09)** — `src/zukan-view.ts`, `src/zukan.css`, `index.html`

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

### Changes (proposed paths)

- **`src/zukan-view.ts` (new).** `zukanCopy` (Appendix A strings above); `zukanHtml` builds the sheet from `boardCells(p)` and `wallCells(p, "shuji", playable)` filtered to `riverKanji` (in `riverKanji` order); the status line shows `status` or nothing. Export small pure helpers if they help tests (for example `fishTapLine(p, id)`, `creatureTapLine(p, id)`, `fishCellName(cell)`), but keep C10's exports exact. `mountZukan`: a modal sheet in the pattern of `mountShop` (`showModal`, title focus on open, `innerHTML` emptied on close, focus to `deps.opener()` on close, Escape closes). One click handler with a tap guard: a fish or creature cell sets the status line and redraws (focus returns to the same cell); a playable kanji cell calls `deps.open(kanji)` (main closes the sheet and follows the quest target); a locked kanji cell shows `wallCopy.lockedTap`. `refresh()` redraws an open sheet from `current()` (keeping focus as the shop does); if `riverOpen(current())` is false after an adopt, it closes.
- **`src/zukan.css` (new).** Fish and creature grids `repeat(auto-fill, minmax(80px, 1fr))` (4 columns at 390, 3 at 320 after padding: check it), cells ≥ 44 px; size stamp in a corner; silhouette `filter: brightness(0)` at low opacity; faint rod icon on `needs-rod`; the kanji row reuses the wall's cell classes from `kanji-wall.css` at 44 px. Nearest-neighbour image rendering, as elsewhere. Scroll inside the sheet; no horizontal scroll at 320.
- **`index.html`.** `<dialog id="zukan" aria-labelledby="zukan-title"></dialog>` beside the other dialogs; `<button type="button" id="open-zukan" hidden>` with 川(かわ)の ずかん (hand-written ruby markup as the neighbouring buttons use, `<rt aria-hidden="true">`) in the 思い出 fold's button row.
- **`src/main.ts`.** Mount the sheet with the wall's `playable` predicate; `open: (k) => { zukan.close(); follow({ brush: { focus: k } }); }`; `opener` returns `#river-board` when it is on the page, else `#open-zukan`, else the page heading. Wire `deps.openBoard` of the river view to `zukan.open()`. Wire `#open-zukan` to open the sheet (closing the 手帳 dialog first if two modals cannot stack cleanly; the engineer checks focus return). `adopt()` calls `zukan.refresh()`.
- **`src/neighborhood.ts`** (`refreshNotebook`): `#open-zukan` hidden unless `riverOpen(state)`.
- **`src/copy-check.test.ts`:** add `src/zukan-view.ts` to `copyFiles`.

### Invariants to preserve

- The sheet writes nothing and calls no `persist()`.
- The 字の 壁 and its tests are unchanged; `wallCells` is reused, not copied.
- Hints, spot names, size stamps and `rodNeeded` come from `river.ts`; no new clue text.
- The kanji row's tap uses the same えらんだ 字 path as the wall and the 手帳 quest target.

### Exclusions

No changes to `river.ts`, the cast or creature logic, the shop or the save. No percentage, completion banner or rarity marks.

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (`src/zukan-view.test.ts`, Vitest, HTML strings).**

- Fresh save (`currentSaves.fresh()` moved to a shop-open stage, no rod): 11 fish cells in `fishIds` order, tier-1 `data-state="empty"`, tier-2 `needs-rod`; 5 creature cells showing ？ with `aria-label` 「まだ」; header 「つれた 魚 0/11 ・ 見つけた 生きもの 0/5」 (compare with ruby stripped).
- `currentSaves.angler()`: each caught fish shows its name and best size stamp and `aria-label` `{name}、{stamp}`; caught count and found count match `boardCells`; a found creature shows its name.
- An all-caught save (built through `cast` with both rods, or by the step 04 helper): 11/11, no `needs-rod`, no silhouette.
- Tap lines: caught → 「{name} ・ {spot} ・ {n}ひき つったよ」; empty → 「{spot}に いるよ。」; needs-rod → 「{spot}に いるよ。リールの つりざおが いるよ。」; empty creature → its hint; found creature → 「{name} ・ {hint}」.
- Accessible names: 「メダカ、中」, 「まだ、草の 中」, 「まだ、リールの つりざお」, 「まだ」; no `<rt>` text in any `aria-label`.
- Kanji row: ten cells in `riverKanji` order with the states `wallCells` gives (a fixture with one kanji tried and one ranked); a cell for which `playable` is false is locked; the locked tap line equals `wallCopy.lockedTap`.
- No `%` and no completion banner text in the HTML.
- `src/copy-check.test.ts`, `src/ruby-aria.test.ts` pass with `zukan-view.ts` included.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 09 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step09-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs`, `minigame-browser-qa.mjs`). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Run as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seed saves built in Node from `currentSaves.angler()` and the game's actions. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards. Cases:

1. **AC6.** At the river, cast once, release, open `#river-board`: the caught species shows its best size stamp; tapping it shows the count line; tapping an empty fish shows its spot hint. 4 fish columns at 390, 3 at 320; no horizontal scroll; every cell ≥ 44 px.
2. **AC5 (board).** With only the bamboo rod, a tier-2 cell's tap shows 「リールの つりざおが いるよ。」.
3. **AC8 (row).** Tap a playable kanji (for example 川 or 水): the sheet closes and the 習字 desk opens it as えらんだ 字. A locked kanji (if any; else note that all ten are playable) shows the 準備中 line.
4. **手帳.** `#open-zukan` is hidden before the shed opens and shown after; it opens the same sheet; closing returns focus to it.
5. **Furigana off.** Hints and header still read correctly (kanji visible, readings hidden), with screenshots.
6. **Double tap** on a cell and on the back button does nothing extra.
7. **Stale tab.** Another tab catches a new fish; this tab's open sheet refreshes after the storage event and shows it.

## 6. Completion criteria

- [ ] `src/zukan-view.ts` and `src/zukan.css` exist and match C10 exactly; DOM hooks as listed.
- [ ] Fish, creature and kanji cells, tap lines, accessible names and header match §4.5 and Appendix A exactly; PD6 applied.
- [ ] The sheet opens from `#river-board` and from `#open-zukan` (shown once `riverOpen`, PD11); a playable kanji opens えらんだ 字.
- [ ] `zukan-view.ts` in `copyFiles`; copy-check and ruby-aria green.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step09-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 09: 川の ずかん and the kanji row` on `main`; not pushed.
- [ ] Index row 09 updated to `done` with the commit hash; deviations recorded below; a line added to [log.md](log.md).

## 7. Execution record

Engineer: sonnet. Source revision `1cc2986`.

**Test-first.** Red: runlog #2073 (`src/zukan-view.test.ts`, module missing). Green: #2074 (16 tests). Second red: #2075 (`npm test`, copy-check flagged the run 「ひき つったよ」 once `zukan-view.ts` joined `copyFiles`); green #2076 after adding an allow-list entry (approved Appendix A copy, same reason as 「ひき おまけつき」). `npm run check` #2077, `npm run build` #2078 and #2079 (after the opener fix below).

**Built.** `src/zukan-view.ts` (`zukanCopy`, `zukanHtml`, `mountZukan`, pure helpers `fishTapLine`, `creatureTapLine`, `fishCellName`), `src/zukan.css`, `<dialog id="zukan">` and `#open-zukan` in `index.html`, wiring in `main.ts` (`openBoard`, `#open-zukan`, `adopt()` calls `zukan.refresh()`, `#zukan` in the chrome mask list), `neighborhood.ts` (`#open-zukan` hidden unless `riverOpen`), `copyFiles` and the allow-list entry in `copy-check.test.ts`.

**Browser QA** (`.git/orchestrator/river-step09-qa.mjs`, port 4174, evidence in `.git/orchestrator/reports/river-fishing/step09-*`): Chromium (Pixel 7), 390 and 320, furigana on/off, reduced motion on/off: 352/352 checks passed (`step09-qa.json`). Covers AC6, AC5 (board), AC8 row opening 習字 from both entry points, empty / partly filled / full boards, 手帳 hidden-then-shown and focus return, double taps, no writes by the sheet, stale tab refresh, 4 columns at 390 and 3 at 320, no horizontal scroll, every button >= 44 px. **WebKit was aborted three times by the blank-page click preflight (display asleep or locked, `awake.sh` did not help); no WebKit app results exist.** Screenshots viewed: 320 furigana-on board, board end and the 390 full board looked right.

**Deviations / notes.**
- All ten river kanji are playable (`playable` is `() => true`, as the wall's default), so the locked 準備中 tap was unit-tested only, not in the browser.
- The kanji row wraps (7+3 at 390, 6+4 at 320) because ten 44 px cells do not fit one line; same as the wall.
- The opener is kept as a selector (`#river-board` or `#open-zukan`) because the river controls redraw; focus returns to whichever opened the sheet. A kanji tap closes the sheet and the 手帳 and skips focus return so the desk keeps focus.
- The second tap of a double tap on the back button lands on the page beneath (same as every sheet); it did nothing.
- The status line is pinned below the scrolling body so a tap's line stays on screen.
- Provisional strings: none; every string is Appendix A or from `river.ts` / `wallCopy`.

**Review round 1** (reviewer runs #2091 test 1668, #2092 check, #2093 content:check; clean at `b5742b9`).
- Nit 1 (size stamp overlapped the top right of the sprite at 320): fixed. The cell now has a 30 px top strip that holds the stamp, clear of the 48 px art (`min-height` 108 px). Chromium QA rerun 352/352 (build #2095); 320 and 390 full-board screenshots checked by eye.
- Nit 2 (empty status strip at 320): accepted. The pinned status line shows a blank strip until a cell is tapped.
- Nit 3 (unused `event` parameter on the `#open-zukan` click handler): fixed.
- Nit 4 (the locked-kanji tap is unit-tested only, because all ten river kanji are playable): accepted.
- WebKit is deferred to step 10 (display asleep).
