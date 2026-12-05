# Step 07: Cast interaction

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R3, R4, R5, R6, R10, R12), §2.2, §2.4 (AC3, AC5, AC6, AC9, AC11), §4.4, §4.8, §5.3, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: yes** (state machine, timing, two tabs). Suggested tier: engineer opus, reviewer opus.

## 1. Identity and objective

**Step 07: Cast interaction.** Wire the river's action slot so a player can fish. 投げる catches up with storage, then calls `river.cast`, saves, and only then plays the presentation: a wait of `result.wait` ms, a bite with 引く！ that waits for as long as the child likes, a reel of about 1 s, and a catch card whose only button is 川に かえす. After release the slot returns to 投げる at the same spot. When the cast earned a completion gift, its grant card follows the catch card. Sound cues `cast`, `bite` and `splash` are added to `dialogue-sound.ts`. After this step a full fishing loop works on both engines, a reload mid-wait keeps the catch and does not return the worm (AC3), and a stale second tab cannot spend the same worm twice (AC11).

## 2. Requirements and context

Restated from the design:

- **R3 Fishing interaction.** Pick a spot, then tap 投げる. One worm per cast. After a short wait something bites; 引く！ appears and waits forever. Tap it to reel in. Every cast catches something. No failure, no timing window, no hold-to-reel. One thumb, accessible, short.
- **R4 Rods open more fish.** When `result.shadow` is true, the status line first says 大(おお)きな かげが 見(み)えた…… during the wait (the hint that a bigger rod would land something here).
- **R5 Fair, not gacha.** The catch is decided and saved at 投げる. A reload, a double tap or a second tab never rerolls. No rarity labels, no near-miss effects.
- **R6 Catch and release.** The card shows the picture, the name, the size and the spot. The only action is 川に かえす. Nothing is kept as an item; the board records it (already done by `cast`).
- **R10 Completion gifts.** A gift granted by the cast shows its grant card after the catch card.
- **R12 Saves and tabs.** Every cast saves. The view calls `storedAhead` (through `catchUp`) before `cast`. A cast and a stored write landing within milliseconds are accepted as for the shop (minigame-progression step 21 N1): the later write wins, the other cast is undone, its worm returns and its catch is not kept.
- **§4.4 flow.**
  1. **投げる.** `deps.catchUp()`; if it adopted, cast nothing (the child taps again). Else `cast(p, day)`; on `null` redraw (no rod, worm or spot). Else `deps.persist()`; if `current()` is now a different object (adopted) or the save failed, show nothing won and redraw idle from `current()`. Else start the presentation. `deps.sound("cast")`.
  2. **Wait** (`result.wait`, 1.5–3 s). The bobber floats and ripples. Status 「……」; live region 「まって いるよ」. With `shadow`, the status first shows 大(おお)きな かげが 見(み)えた…… (then 「……」 or kept for the wait; engineer's choice, but it must appear before the bite).
  3. **Bite.** The bobber dips twice (`river_bobber__dip`); `deps.sound("bite")`; status 「ピクピク！」; live region 「ピクピク！ 何(なに)か かかったよ。」 (live text bare kanji: 「ピクピク！ 何か かかったよ。」). `#river-action` becomes 引く！ in the same slot and the tap guard is armed at that moment. No time limit.
  4. **Reel** (about 1 s): the line arcs and the fish comes up. Under reduced motion this phase is skipped and the card shows at once.
  5. **Catch card** (over the controls, not a new screen): the fish sprite, 「{name}が つれた！」 (pup line), the size word with its stamp (大(おお)きい！ / 中(ちゅう)くらい / 小(ちい)さい with 大(だい) / 中(ちゅう) / 小(しょう)), the spot name, and 「はじめて つれた！ 川(かわ)の ずかんに のったよ。」 when `fresh`. One button 川(かわ)に かえす: the fish swims off, `deps.sound("splash")`, the pup says 「またね。」, then the slot returns to 投げる at the same spot.
  6. **Gift.** For each ID in `result.grants`, after release, show `grantCardHtml(grantSpec(id, p))` in `#river-grant` with a close button `#river-grant-done` (label: reuse an existing approved close/OK label from the grant or letter UI; if none fits, use 「とじる」 and mark it provisional in the execution record). Then 投げる.
  7. **No worms / no rod.** After the last worm, 投げる is disabled and the status reads みみずが ないよ。つり具屋(ぐや)で 買(か)えるよ。 (step 06 already draws these idle states; keep them).
- **Skippable.** A tap anywhere on the scene during the wait jumps to the bite (with 引く！ guarded); during the reel, to the card. A whole cast can be done in about 1.5 s; nobody waits more than about 4 s.
- **§2.2 quality.** Nothing depends on reaction time; nothing is lost by tapping late or not at all. 投げる and 引く！ use the 400 ms tap guard; the bite comes at least 1.5 s after 投げる, so a double tap on 投げる cannot reel. Reduced motion: still frames plus text. Every sound cue has a text equivalent (the status and live lines). The live region announces the bite and the catch (「{name}が つれた！」, bare). Furigana never read aloud (`ruby()`). Size by kanji stamp, never colour alone. Action button ≥ 56 px tall, full width, above 川の ずかん and つり具屋 (design §4.2).

### Planner default that applies

| PD | Default |
| --- | --- |
| PD7 | A reload mid-cast reopens the river idle at the same spot; the catch is already on the board and the worm is spent. `fishing.last` stays in the save as the design specifies but the card is not replayed. |

### Shared constraints (from the index)

- Japanese UI copied exactly from Appendix A; ruby only through `ruby()`; bare kanji in `aria-label`/`title`/`alt`; tap targets ≥ 44 px, action button ≥ 56 px; 320 × 568 and 390 × 844 portrait, no horizontal scroll; reduced motion = still frame or instant; sound cues only when sound is on, each with a text equivalent; pup lines with no first-person pronoun or gendered ending, added to `src/pup-voice.test.ts`; `src/river-view.ts` in `copyFiles` of `src/copy-check.test.ts` (step 06 added it; keep it passing).
- No gacha feel: no rarity labels, countdowns or near-miss effects; 引く！ waits forever.
- Single writers: `river.ts` is the only writer of `fishing`, `rewards.ts` of inventory, wallet and grants. The view writes nothing directly; it calls `cast` and `persist`. Fishing never touches evidence, SRS, ranks, the trial or `wallet.earned`.
- One `saveUnlessBehind` write per action (`persist()`); `catchUp` before every progress-changing action.
- Tests test-first with Vitest (`node` environment, views as HTML strings), `memoryStorage()`, explicit days and seeds, fixtures from `currentSaves` (including `angler()` from step 04); red run before green.
- Commit on `main`, message `River fishing 07: Cast interaction`; do not push.

## 3. Dependencies and prerequisites

- **Step 03** (done before this): catalog, rewards (`baitCount`, `takeBait`), save v8 with `fishing`, `canVisit("river")`.
- **Step 04**: `cast`, `rodTier`, `chooseSpot`, `CastResult`, `riverHash`, `currentSaves.angler()` in `src/test-support/fixtures/saves.ts`.
- **Step 06**: `src/river-view.ts` with `mountRiver`, `riverCopy`, the scene (signs, hut, `.river-pup`), the controls (`#river-status`, `#river-worms`, `#river-action` drawn in its idle states, `#river-shop`, `#river-board`), and `main.ts` wiring of `RiverDeps` (`catchUp`, `persist`, `changed`, `day`, `reducedMotion`, `speak`, `openShop`, `openBoard`). Step 06 left 投げる unwired. If step 06 did not yet pass `sound`, add it in `main.ts` here.
- **Existing code at `7ca5f37`** (inspected): `src/tap-guard.ts` (`createTapGuard(now, 400)`, `allow()`, `arm()`); `src/grant-view.ts` `grantCardHtml(spec)`; `src/catalog.ts` `grantSpec(id, p)`; `src/dialogue-sound.ts` (`notes: Record<NoteCue, …>`, `cueNotes`, `Cue = Speaker | "seed" | MinigameCue | ToyId`, toy cues added in step 23b as the model for new cues); `src/toy-view.ts` (`sceneMs`, `reducedMotion` dep, skip-by-tap and still-frame pattern); `src/shop-view.ts` (`confirm`: disable button synchronously, `catchUp` first, adopted → `fresh()` state); `main.ts` `adopt()` and the `storage` listener.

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

### Contract produced and extended (copied from the index, unchanged)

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

### Files

- `src/river-view.ts` (step 06's file): the cast state machine, the presentation, the catch and grant cards, new `riverCopy` keys for the cast strings (Appendix A rows: cast button 投(な)げる, waiting ……/まって いるよ, shadow hint, bite ピクピク！/ピクピク！ 何(なに)か かかったよ。, reel button 引(ひ)く！, catch {name}が つれた！, size words and stamps (from C2's `sizeWords`/`sizeStamps`, not duplicated), first catch はじめて つれた！ 川(かわ)の ずかんに のったよ。, release button 川(かわ)に かえす, after release またね。).
- `src/river.css`: bobber float/dip, line arc, reel and swim-off motion; all instant or still under `prefers-reduced-motion: reduce`; catch card layout over the controls within 320 × 568.
- `src/dialogue-sound.ts`: add note cues `cast` (plop), `bite`, `splash` to `notes` and the `Cue` type, following the step 23b toy cues. `cueNotes` exposes them for tests.
- `src/main.ts`: `sound` dependency playing the cue only when the sound setting is on (as `cueIfSound`); on `adopt()` call `riverView.refresh()`; on leaving the river (`goTo` another place, map open) call `riverView.stop()`.
- `src/pup-voice.test.ts`: add the catch line (for a sample name) and 「またね。」 to `pupLines` from source data (`riverCopy`).
- Tests: `src/river-view.test.ts` (new or extended from step 06).

### State machine

Keep the phase state in memory only (never in `Progress`): `idle → waiting → bite → reeling → card → (grant)* → idle`. Suggested shape: a pure transition helper plus a mounted controller; timers go through an injectable scheduler (for example `deps`-free module options `{ now, setTimeout, clearTimeout }` with real defaults, or a `clock` argument to `mountRiver` that defaults to the real one), so tests drive it with a fake clock. Keep `mountRiver`'s C9 signature; an optional trailing options argument is allowed.

- **idle:** `#river-action` reads 投げる, `data-phase="idle"`, disabled when `rodTier === 0`, no spot, or no worms (step 06's lines).
- **投げる tap:** guard `allow()`; disable the button synchronously (as shop `confirm`). `catchUp()` → adopted: redraw idle from `current()`, cast nothing. `cast(current(), day())` → null: redraw idle. `persist()` → adopted (`current()` is a new object) or false: redraw idle from `current()` with nothing shown won. Else enter `waiting` with the `CastResult` held in memory, play `cast`, set status and live text, schedule the bite at `result.wait`.
- **waiting:** status 「……」 (shadow line first when `result.shadow`), live 「まって いるよ」. A tap on the scene (`#river-scene`) jumps to `bite`. The action button shows 投げる disabled (or is hidden) so a second tap cannot recast.
- **bite:** dip frame, `bite` cue, status 「ピクピク！」, live 「ピクピク！ 何か かかったよ。」, action 引く！ enabled, `data-phase="bite"`, `guard.arm()` when it appears. No timeout of any kind.
- **reeling:** about 1000 ms; scene tap jumps to `card`; under `reducedMotion()` skip straight to `card`.
- **card:** `#river-card` shows the sprite (`fish[id].art`), the catch line, `sizeWords[size]` with `sizeStamps[size]`, `spotNames[spot]`, the first-catch line when `fresh`; live region announces 「{name}が つれた！」. `#river-release` 川に かえす (guarded): `splash` cue, pup 「またね。」, then each grant card in turn, then idle at the same spot. The controls behind the card are `inert`.
- **refresh() / stop():** clear every timer, drop the in-memory result, return to idle drawn from `current()`. Leaving mid-cast loses nothing because the catch was saved at 投げる. After a reload the river opens idle (PD7); do not replay `fishing.last`.
- The worm count updates right after the cast is saved (one fewer).

### Invariants to preserve

- The catch is decided and saved before any presentation; nothing after 投げる writes the save (release and grant cards are presentation only).
- The bite is never sooner than 1.5 s after 投げる unless the player taps the scene, and the tap guard is armed when 引く！ appears, so a double tap on 投げる never reels.
- No phase has a timeout that loses or changes anything. Tapping late or never is fine.
- `river-view.ts` never imports `trial`, `scheduler`, `ranks` or `learning`, and never writes `Progress` fields itself.

### Exclusions

No creatures (step 08), no board sheet (step 09), no changes to `cast`, the save shape or prices. No haptics.

## 5. Verification

Test-first: write the failing tests, record a red run, then implement.

**Unit tests (Vitest, HTML strings, fake clock).**

- State machine: idle → waiting → bite after exactly `result.wait` ms → reeling → card after ~1000 ms; reduced motion goes bite → card directly; a scene tap in `waiting` jumps to `bite` and in `reeling` to `card`.
- Before `cast`, `catchUp` is called; when it returns true, `cast` is not called and `fishing.casts` is unchanged. When `persist` adopts, nothing is shown won and the view is idle with the adopted save's worm count.
- Double taps: two taps on 投げる within 400 ms cast once (one worm, `casts + 1`); a tap on 投げる followed by a tap in the same slot within 1.5 s does not reel; two taps on 引く！ reel once; two taps on 川に かえす release once and do not skip a grant card.
- Status and live text per phase match Appendix A exactly (the shadow line appears only when `result.shadow`); `#river-live` has `aria-live="polite"`; live text has no `<rt>`.
- Catch card: name, size word and stamp, spot, first-catch line only when `fresh`; `#river-release` is the only button.
- Grant card: with a save one tier-1 fish short of complete (built from `angler()` and casts), the completing cast shows `#river-grant` with `grantCardHtml` for `quest:river-tier1` after release; a second cast shows none (AC9 view half).
- Reload mid-wait semantics: cast, persist, then build a new view from a fresh `readSave` of the same storage before the bite: it is idle, the catch is in `fishing.catches`, `baitCount` is one fewer (AC3).
- `stop()`/`refresh()` clear pending timers (no state change fires after).
- `dialogue-sound.test.ts`: `cast`, `bite` and `splash` have notes.
- `pup-voice.test.ts` covers the new pup lines; `copy-check` and `ruby-aria` pass.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 07 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step07-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (patterns: `onboarding-step04-qa.mjs`, `minigame-browser-qa.mjs`). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, reduced motion on and off, furigana on and off. Run through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Seed saves built in Node from `currentSaves.angler()` (or the game's actions) and injected into storage. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`. Stop the server afterwards. Cases:

1. Full loop at each of the three spots: choose spot, 投げる, wait, 引く！, card, 川に かえす, back to 投げる; worm count drops by one per cast; the whole cast takes ≤ ~4 s untouched and ~1.5 s with scene taps.
2. Reload during the wait: after reload the river is idle, the stored save has the catch and `casts + 1`, and the worm count is one fewer (AC3).
3. Double taps (two clicks within 100 ms) on 投げる, 引く！ and 川に かえす: one cast, one reel, one release.
4. Stale second tab (AC11): two pages on the same save with 1 worm; tab A casts; tab B taps 投げる: B adopts the stored save, casts nothing, and shows 0 worms with the no-worms line. Neither tab ends with the worm.
5. Reduced motion on: no reel phase, still bobber, card appears at once after 引く！; text lines present.
6. Live region text after bite and after the catch; status lines; size stamp visible as kanji.
7. Completion gift: a seeded save one tier-1 fish short; fish until it is caught; the こいのぼり grant card follows the catch card once; reload shows no second card.
8. Layout: card and action button fit 320 × 568 without horizontal scroll; action button ≥ 56 px tall; furigana off hides readings.

## 6. Completion criteria

- [ ] Cast state machine, catch card, grant cards and cues implemented per §4; C9 casting hooks present exactly as listed.
- [ ] `catchUp` before every `cast`; adopted or failed saves show nothing won.
- [ ] Unit tests above written red-first and green; `pup-voice`, `copy-check`, `ruby-aria` green.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `river-step07-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `River fishing 07: Cast interaction` on `main`; not pushed.
- [ ] Index row 07 updated to `done` with the commit hash; deviations (including any provisional close label) recorded below; a log line added to [log.md](log.md).

## 7. Execution record

Engineer (opus), 2026-12-04, against `7bf7f63`.

**What now works.** 投げる casts. `src/river-view.ts` gains `createCaster` (the in-memory state machine `idle → waiting → bite → reeling → card (catch, then each grant) → idle`, one 400 ms tap guard shared with the signs, hut and buttons, timers through an injectable `RiverClock`), `riverPanelHtml`, `catchCardHtml`, `riverGrantHtml`, `bobberAt`, `reelMs` and the cast keys of `riverCopy`. `mountRiver` keeps its C9 signature plus an optional trailing `clock`. 投げる disables its button synchronously, calls `catchUp` (adopted: casts nothing), `cast`, then `persist` (adopted or failed: nothing shown won, idle from `current()`), then `changed`, the `cast` cue and the wait. The bite comes at `result.wait` (1.5–3 s), arms the guard, plays `bite` and waits forever. 引く！ reels for `reelMs` = 1000 (no reel under reduced motion). A scene tap skips the wait or the reel (guarded); signs and the hut ignore taps during a cast and 川の ずかん / つり具屋 are disabled, so nothing can reset the cast mid-way. The catch card (`#river-card`, `data-fish`) and grant card (`#river-grant`, `grantCardHtml`, close `#river-grant-done` 「とじる」) sit over the panel with `.river-controls` inert and take focus. 川に かえす plays `splash`, the status and live region say 「またね。」 (the no-rod and no-worm lines win), and the fish swims off (motion only). The live region `#river-live` sits outside the redrawn panel so it is the same element across phases. `refresh()`, `stop()` and `render()` clear every timer and drop the presentation (PD7: a reload opens idle). `dialogue-sound.ts` has `RiverCue` with notes `cast`, `bite`, `splash`; `main.ts` plays them only when sound is on. `main.ts` needs no other change: `adopt` paths already end in `render()`, which calls `riverView.refresh()` at the river, and leaving calls `stop()`.

**Tests** (`src/river-view.test.ts`, fake timers and an injected clock, explicit seeds, saves through `memoryStorage` with main's catch-up and adopt wiring). State machine and exact timings, reduced motion, scene skips, guard at the bite, double taps on each button (grant card not skipped), copy per phase (shadow only when `result.shadow`), catch card contents, grant card for `quest:river-tier1` once (save one tier-1 fish short, built from `angler()` and casts), stale tab adopts at 投げる and casts nothing, `persist` adopting another tab's save mid-cast, a failing save, reload mid-wait (AC3), `reset` clears timers, scene bobber, line and swim. `dialogue-sound.test.ts` (the three cues), `pup-voice.test.ts` (catch line, またね。), `copy-check.test.ts` (four allow-list entries for Appendix A runs). Red: #2010 (`npm test`, 29 failing, `createCaster` missing) and #2011 (cues and pup lines missing). Green: #2014 (1630 passed), then #2018 after the geometry change; `npm run check` #2015; `npm run build` #2016, #2019.

**Browser QA.** Script `.git/orchestrator/river-step07-qa.mjs`; fixtures `reports/river-fishing/step07-fixtures.json` built by `step07-fixtures.mjs` from `currentSaves`, `buy`, `chooseSpot`, `takeBait` and `cast`; a fake AudioContext counts oscillators. Preview on port 4174. Chromium (Pixel 7) #2020: 768/768; WebKit (iPhone 13, preflight passed) #2022: 768/768; results `reports/river-fishing/step07-qa-{chromium,webkit}.json`. 390 × 844 and 320 × 568, furigana on and off, reduced motion on and off. Cases: full loop at each spot (first untouched with timing, others skipped by scene taps), worm count and save at 投げる, status and live lines, bobber position and clearance, still bobber under reduced motion, guard after a skip, card contents and focus, release, double taps, the same slot within 1.5 s, reload mid-wait (AC3), stale tab by catch-up and by the storage event (AC11), the こいのぼり card once and never after a reload (AC9), sound off plays nothing, no horizontal scroll, rt hidden. The first run (#2017, 700/768) failed only on script checks: production inlines the small PNGs as data URLs (hence the `data-frame` and `data-fish` hooks) and the pup's transparent top rows. WebKit #2021 (767/768) failed once on the two-open-tabs check, which also required tab A to be still waiting; A's wait for that save is 1512 ms, so a slow step can already see the bite. The check now accepts waiting or bite and prints its values (eight isolated WebKit repeats passed); #2022 is the rerun. Screenshots `reports/river-fishing/step07-{chromium,webkit}-{390,320}-f{on,off}-{still,motion}-{waiting,bite,card,grant}.png`, checked by eye.

**Deviations.**
1. Bobber positions. At step 01's squares (12, 52), (38, 50), (62, 52) the bobber sat on the pup's ears (the pup stands at y 66 since step 06 and is 13 scene px tall). It now lands at (11, 46), (47, 40) and (66, 45) (`bobberAt`), on open water clear of the rock (x 17–42, y 38–49), the pup and the step 01 creature boxes; the QA asserts that at both sizes. Step 08 should keep creatures clear of these squares.
2. The line is an SVG over the scene in scene px, from the reel frame's rod tip to the bobber, not a CSS border.
3. The shadow line stays for the whole wait (the step allowed either).
4. 「はじめて つれた！ 川の ずかんに のったよ。」 breaks after 「！ 」 on the card (text unchanged), and the cards use `word-break: keep-all` so lines break at the 分かち書き spaces.
5. (Superseded by review round 1, B2: the shadow hint is now announced.)
6. `refresh()` resets a cast in progress. main.ts calls it on any redraw at the river: an adopted save (another tab's storage event or a catch-up) and a day rollover. Nothing is lost, because the catch, the spent worm and any grant were saved at 投げる; only the presentation ends, and the river shows 投げる again.

**Provisional strings.** None. 「とじる」 for `#river-grant-done` was approved by the user (final). The grant card and Mugi's letter have no close button of their own; 閉(と)じる exists on the toy scene, 持ち物 and the credits, none of them the grant or letter UI, so とじる stands.

**For later steps.** Step 08: during a cast the scene click is the skip; a creature tap must be handled before `caster.skip()` or deliberately ignored mid-cast. `riverSceneHtml(p, glow, state, still)` now takes the cast state.

### Review round 1 (found 2 blocking, fixed 2; 2 nits fixed)
- **B1, the river panel drawn over another place's page.** When `catchUp()` or `persist()` adopted a save standing elsewhere (the garden, a write card, the map), main.ts redrew that place and stopped the river, but the cast then redrew idle and `drawControls` fell back to replacing `#actions` with the river's controls. Fixed in `src/river-view.ts`: `mountRiver` keeps `shown`, set by `render()`/`refresh()` and cleared by `stop()`. A cast's redraw does nothing unless the river is shown and `#river-scene` exists, and only `render()`/`refresh()` may write the whole of `#actions`. The click handlers ignore taps while not shown, and choosing a spot no longer refreshes after an adopt (main.ts already redrew). Tests: `mountRiver` driven through a fake `#actions` and `#river-scene` and a miniature of main's `render()` (stop and draw the other place when the save is elsewhere, else refresh), with catch-up and persist that adopt and render. Cases: catch-up before the cast adopts a garden save; the save adopts a garden save written between catch-up and save; a garden save adopted mid-wait. In each, `#actions` keeps the other page's content, then and after 10 s of timers. Browser: a stale tab whose stored save is one cast ahead and in the garden taps 投げる; the page is the garden, with no `.river-panel`, `#river-scene` or `#river-live`, then and 3.2 s later.
- **B2, the shadow hint announced.** With `result.shadow` the live region says the bare 「大きな かげが 見えた……」 once, in place of 「まって いるよ」 (unit test and the browser check per cast).
- Nits: the index row has `3572d07`; deviation 6 records that `refresh()` ends a cast's presentation with nothing lost.
- Runs: red #2030 (`npm test`: 3 failing, B1 catch-up and persist paths and B2); green #2033 (1634 passed); `npm run check` #2032.
- Browser, final script: Chromium #2039 784/784, WebKit #2038 784/784 (the blank-page preflight now runs before every WebKit combo); port 4174. Script-only fixes on the way: the early tap on とじる now comes right after 川に かえす, before the slow checks and screenshot (#2034: the screenshot took over 400 ms, so the tap closed the card, as it should); focus on とじる is read before that tap (in WebKit a mouse click on a button blurs the focused element: #2036); the sound-off case waits for 投げる to be enabled after its reload. #2037 (717/726) lost scene taps in two WebKit combos and none in the others, a pattern that matches the display-sleep input misrouting; with the per-combo preflight, #2038 passed. New screenshots `step07-{engine}-{390,320}-f{on,off}-{still,motion}-adopt-garden.png` (the garden page, no river panel).

### Review round 2 (opus): clean at `7389399`
Reviewer runs #2044 (`npm test` 1634 passed), #2045 (`npm run check`), #2046 (`npm run content:check`). One nit, the same class as B1, fixed in the close-out commit: when the tackle sheet changed something, `main.ts` called `riverView.refresh()` whenever `atRiver()` was true, which ignores a conversation replay and `canVisit`, and `refresh()` set the view shown and redrew the whole panel. Now `main.ts` refreshes only while `riverShown`, and the view's `refresh()` draws nothing unless `render()` has shown it and `stop()` has not since run (only `render()` sets it shown). `atRiver` is removed from `main.ts`. Test: after a catch-up adopts a garden save (the page is the garden), `view.refresh()` leaves `#actions` alone. Red #2047, green #2048 (1635 passed), `npm run check` #2049.
