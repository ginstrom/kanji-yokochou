# Step 08: Creatures in the river scene

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R7, R11, R14), §2.2, §2.4 (AC7), §4.1, §4.2, §4.7, §5.3 "Creatures", Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet.

## 1. Identity and objective

**Step 08: Creatures in the river scene.** Draw today's creatures in the river scene as 44 px buttons at their places. Tapping a creature not yet found records it (through `findCreature`, after catching up with storage) and the pup says 「{name}を 見つけた！」. Tapping one already found says 「{name}が いるね。」 and writes nothing. A child with no rod and no worms still has something to do: find the turtle (design §4.1). The board section that lists found creatures is step 09.

## 2. Requirements and context

Restated from the design:

- **R7 Creatures to find.** Five creatures are found, not caught: tap one in the scene when it is there. Which ones appear varies by day; カメ is there every day. Found creatures fill their own section of the board (step 09).
- **§4.2 Creatures.** Today's creatures are drawn at their places: カメ on a rock in midstream, カワセミ on a branch over the water, シラサギ standing in the shallows, アメンボ on the still water by the reeds, トンボ over the grass. Each is a 44 px button. Unfound: the tap adds it to the board and shows 「{name}を 見つけた！」. Found: the tap says 「{name}が いるね。」. Found creatures still appear on later days, so the scene stays lively.
- **§4.7.** Turtles and birds are never caught or hooked. The カメ is drawn as a native イシガメ or クサガメ (art from step 01). Days are a pure function of the day and `grabSeed`, so the same day looks the same in every tab; each non-daily creature appears on at least one day of any 3 consecutive days.
- **AC7.** On a given day and seed the same creatures appear. Tapping one adds it to the board once. カメ appears on every day.
- **R11.** `river.ts` is the only writer of `fishing` (`findCreature` writes `fishing.seen`). Finding a creature never feeds evidence, SRS, ranks, the trial, or どんぐり.
- **R12 / two tabs.** `fishing.seen` gaining an ID is progress (`isBehind` rule from step 03): a stale tab that tries to find a creature must first catch up (`catchUp`), and an adopted save means nothing was found in this tab.
- **Copy (Appendix A, approved; copy exactly).** creature found 「{name}を 見(み)つけた！」 (pup) · creature again 「{name}が いるね。」 (pup) · creature names カメ ・ カワセミ ・ シラサギ ・ アメンボ ・ トンボ (from `creatures[id].name`).

### Shared constraints that apply here (from the index)

- **Language and a11y.** UI and `aria-label`s are Japanese, copied from Appendix A; ruby only through `ruby()` (never a hand-written `<rt>`); `aria-label` uses bare text (`creatures[id].name`, katakana). Tap targets ≥ 44 × 44 px. Layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. Animation (a creature's idle bob, a find sparkle) is a still frame under `prefers-reduced-motion: reduce`. The live region announces a find. The pup's lines use no first-person pronoun and no gendered ending and are added to `src/pup-voice.test.ts`. `src/river-view.ts` is already in `copyFiles` in `src/copy-check.test.ts` (step 06); keep it passing.
- **No gacha feel.** No rarity labels, no "rare" sparkle for less frequent creatures, no countdown to tomorrow's creatures.
- **Single writers and isolation.** Only `findCreature` (in `river.ts`) writes `fishing.seen`. The view imports no `trial`, `scheduler`, `ranks` or `learning`. Fishing never writes `wallet.earned`.
- **Saves and two tabs.** One `persist()` per find. `catchUp()` (`storedAhead` + adopt) before `findCreature`. A view whose `persist()` adopted another tab's save shows nothing found and redraws from the adopted save.
- **Taps.** Every creature button uses the 400 ms tap guard (`src/tap-guard.ts`), the same guard instance the river controls use.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`; views tested as HTML strings); `memoryStorage()`, explicit days and seeds; fixtures from `newProgress` and the game's own actions. Record a red run before green.
- **Commits.** Work on `main`; one commit `River fishing 08: Creatures in the river scene`; do not push.

## 3. Dependencies and prerequisites

- **Step 01** (art): `creature_kame.png`, `creature_kawasemi.png`, `creature_shirasagi.png`, `creature_amenbo.png`, `creature_tonbo.png` exist in `src/assets/sprites/` (C1; `resident` canvas 24 × 24, display scale 2).
- **Step 02** (tables): `creatures`, `creatureIds`, `CreatureId`, `CreatureSpec` in `src/river.ts` (C2).
- **Step 03** (save v8): `fishing.seen` in `Progress`; `isBehind` treats a stored `seen` ID this tab lacks as behind.
- **Step 04** (model): `creaturesToday` and `findCreature` (C6).
- **Steps 06 and 07** (river view): `mountRiver`, `RiverDeps`, the `#river-scene` host, the status line `#river-status`, the live region `#river-live`, the cast phases and the shared tap guard (C9). This step only adds creatures to that view; it does not change the cast state machine.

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

### Contract produced

C9's creature hook: `button[data-creature="<id>"]` inside `#river-scene`, one per creature in `creaturesToday(current(), day())`, in `creatureIds` order, with `aria-label` = `creatures[id].name` and `data-found="true|false"`. Add `riverCopy.found(name)` and `riverCopy.again(name)` to `riverCopy` (exact Appendix A strings). Step 09 reads `fishing.seen` through `boardCells`, not through the view.

## 4. Scope and implementation guidance

Files (proposed; inspect step 06/07's versions first): `src/river-view.ts`, `src/river.css`, `src/river-view.test.ts`, `src/pup-voice.test.ts`. `main.ts` should need no change (the deps already exist); if it does, keep it to the river mount.

- **Drawing.** In the scene renderer, after the signs and hut, draw one `<button type="button" class="river-creature" data-creature="<id>" data-found="…" aria-label="<name>">` per creature in `creaturesToday(p, day)`, with the creature's sprite (`alt=""`). Positions in `river.css` per creature (`[data-creature="kame"]` on the midstream rock, `kawasemi` on the branch over the water, `shirasagi` in the shallows, `amenbo` on the still water by the reeds, `tonbo` over the grass), placed so no creature overlaps a sign, the hut, the pup or the bobber at either size. Each button's hit area is ≥ 44 × 44 px even though the sprite is 48 × 48 drawn (24 × 2). A gentle idle motion is allowed; under reduced motion it is a still frame. Found and unfound creatures look the same in the scene (no "new" marker that would read as a rarity cue).
- **Unfound tap.** Guard (`allow()`), then `deps.catchUp()`: if it adopted, redraw and stop (nothing found in this tab). Else `findCreature(p, id, day)`; if it returned false (not present today, already seen), redraw and stop. Else `deps.persist()`; if `current()` is no longer the same object (adopted) or the save failed, redraw from the adopted save and show nothing. Otherwise set `#river-status` to `riverCopy.found(name)`, announce the same text in `#river-live`, redraw (the button becomes `data-found="true"`) and call `deps.changed()`.
- **Found tap.** Guard, then status `riverCopy.again(name)` and the live region; no write, no `catchUp`.
- **During a cast (decision for this step).** While the cast phase is `waiting`, `bite` or `reeling`, a creature tap is ignored entirely (no status change, no write, no phase change), and the tap must not bubble to the scene's tap-to-skip handler (stop propagation, or have the skip handler ignore `[data-creature]` targets). During `card`, also ignored. Creatures act only in `idle`. This keeps the status line free for 「……」 / 「ピクピク！」 and makes sure a creature tap can never skip, reel or release.
- **No rod, no worms.** Creatures are drawn and tappable whatever the rod and worm state, including on the first arrival with no rod (PD8's narration still shows).
- **Refresh after an adopt** (`refresh()`): creatures are redrawn from the adopted save; a creature another tab found shows `data-found="true"`.
- **Day change.** If the page stays open across a day change, the next `render()` uses `deps.day()`; no timer is needed.

### Invariants to preserve

- `findCreature` is the only writer of `fishing.seen`; the view never sets it. `fishing.casts`, worms and `wallet` are untouched by a find.
- The cast state machine of step 07 is unchanged; the action button, status during a cast and the tap guard behave as before.
- Creatures are never shown hooked, on the line, or on the catch card.

### Exclusions

No board cells for creatures (step 09), no hint text in the scene (the hints are the board's), no new save field, no change to `creaturesToday` or `findCreature` (if a model bug is found, record it as a blocker rather than changing C6 here).

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (Vitest, `src/river-view.test.ts` as HTML strings, plus model checks through the view).**

- For a fixture save (`currentSaves.angler()` or a fresh save with the garden at `sprout`) and a fixed seed, the scene HTML on day D has exactly the creatures `creaturesToday(p, D)` returns, in `creatureIds` order, each a `button[data-creature]` with the bare katakana `aria-label`; カメ is present on each of 10 consecutive days; two saves with the same seed produce identical creature markup on the same day.
- An unfound tap (through the mounted view with a stub `deps`, or through the view's exported action helper if one exists) calls `catchUp` before `findCreature`, writes `seen[id] = day` once, persists once, and the status is `riverCopy.found(name)`; a second tap on the same creature writes nothing and shows `riverCopy.again(name)`.
- When `catchUp` returns true (adopted), nothing is found in this tab and `persist` is not called; when `persist` adopts, the status shows nothing found.
- A creature tap during `waiting`, `bite`, `reeling` and `card` changes neither the phase, the status nor `fishing`.
- A tap within 400 ms of the previous accepted tap does nothing.
- `wallet.earned`, `fishing.casts` and the worm count are unchanged by a find.
- `src/pup-voice.test.ts`: add `riverCopy.found("カメ")` and `riverCopy.again("カメ")` to `pupLines`; they pass.
- `src/copy-check.test.ts` and `src/ruby-aria.test.ts` pass.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 08 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step08-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs`, `minigame-browser-qa.mjs`). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on and off. Run it as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seed saves built in Node from `currentSaves` and the game's actions (river open, no rod, so creatures are tested without fishing). Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards. Cases:

1. **Same creatures in two tabs (AC7).** Open the river in two pages of one context on the same day: the set of `data-creature` IDs is identical.
2. **Find once.** Tap カメ: the status reads カメを 見つけた！ (furigana on: with ruby; off: bare); the stored save has `fishing.seen.kame` equal to the day; tap again: status カメが いるね。 and the stored save string is unchanged. Double tap an unfound creature: one find, one write.
3. **Stale tab.** Tab A finds a creature; tab B (not reloaded) taps the same creature: B adopts A's save and does not write a second time; the stored `seen` is unchanged.
4. **カメ every day.** Using the playtest clock (`?playtest`, the `kanji-no-sanpo:playtest-days` offset advanced through the playtest footer control, see `src/clock.ts` and `main.ts`), visit the river on at least 4 consecutive days: カメ is present every day, and no non-daily creature is absent 3 days running.
5. **No interference with a cast** (seed a save with the bamboo rod and worms): cast, tap a creature during the wait and at the bite: the phase and status do not change, and the bite still waits for 引く！.
6. **Layout.** At both sizes every creature button is ≥ 44 × 44 px, inside the scene, not overlapping a sign, the hut or the pup; no horizontal scroll; reduced motion shows still creatures. Screenshots of each size.

## 6. Completion criteria

- [ ] Today's creatures are drawn as `button[data-creature]` per C9 at their design places, ≥ 44 px, with bare-name `aria-label`s and still frames under reduced motion.
- [ ] An unfound tap catches up, finds through `findCreature`, persists once and shows カメを 見つけた！-style copy; a found tap only speaks; adopted saves show nothing found.
- [ ] Creature taps are ignored during a cast and never skip, reel or release.
- [ ] `riverCopy.found` and `riverCopy.again` match Appendix A and are in `pup-voice.test.ts`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step08-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 08: Creatures in the river scene` on `main`; not pushed.
- [ ] Index row 08 updated to `done` with the commit hash; deviations recorded below; a log line added to [log.md](log.md).

Note from step 01 review: at 320 px the tree-spot pup box (63, 67) and the amenbo box (53, 56) share about 8 x 4 px of transparent margin; nudge the amenbo up 1 scene unit if its 44 px button meets the pup there.

## 7. Execution record

**Built.** `src/river-view.ts`: `creaturesHtml(p, day)` (one `button.river-creature[data-creature][data-found][aria-label=bare name]` per `creaturesToday`, `riverSceneHtml` gains a last `day` argument), `riverCopy.found` / `riverCopy.again` (Appendix A), and `meet(id)` in `mountRiver`. The scene click handler checks `[data-creature]` before the cast skip: during a cast a creature tap is ignored (no skip, no guard use, no write). Idle and unfound: shared guard, `catchUp` (adopted: `refresh()`, nothing found), `findCreature` (false: redraw), one `persist()` (adopted or failed: `refresh()`, nothing shown), then the pup's line and `changed()`. Found: the guard, then 「いるね」, no `catchUp`, no write. The line lives in a `note` inside the mount (status and live region, taking precedence over the no-rod and no-worms lines; dropped by any cast, spot choice, `refresh`, `render` or `stop`), so the cast state machine is unchanged. After the redraw focus returns to the tapped creature. `src/river.css`: 44 px buttons, 48 px sprite, idle bob only under `no-preference`. `pup-voice.test.ts` lists both lines. `main.ts` unchanged.

**Evidence.** Red: runlog #2053 (12 failed, the new creature tests; including a creature tap that skipped the wait). Green: #2054 `npm test` 1650, #2055, #2056 `npm run build`. Browser: `.git/orchestrator/river-step08-qa.mjs` (fixtures from `reports/river-fishing/step08-build.mjs`), Chromium (Pixel 7) 264/264 and WebKit (iPhone 13, preflight every combo) 264/264, 390 and 320, furigana on and off, reduced motion on and off. Screenshots `reports/river-fishing/step08-{chromium,webkit}-{390,320}-f{on,off}-{still,motion}-{river,found,cast}.png`, checked by eye. Day change used the playtest `#advance-day` button over 5 days.

**Deviation.** The amenbo moved from step 01's (53, 56) to (25, 55). At 320 its 44 px box touched the 48 px tree-spot pup (64 px at 390) and the reeds bobber square, and no place between the two bobbers and the two pups fits 44 px, so it sits on the water left of the reeds, between the kame and the pups. The step 06 QA creature boxes still use (53, 56): that check only guards the other four.

**Provisional strings.** None.

**For later steps.** Step 09 reads `fishing.seen` through `boardCells`. The first creature QA run found a script bug (release tapped inside the 400 ms guard), not a view bug.

### Review round 1 (clean at `9f77226`)
Nit 1 (tests only, fixed): a creature tap after `stop()`, and after `catchUp` adopted a save at another place, writes nothing and leaves `#actions` alone; two tests in `river-view.test.ts` ("creature taps while the river is not shown"). The code was already right. Run #2068 failed on my first fixture (a place change alone is not "behind"), #2069 green, 1652 tests. Nit 2 (creature buttons stay focusable during a cast) is accepted: a tap on one is ignored.

