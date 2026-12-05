# Step 02: River tables and the fishing shape

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §2.1 (R7, R8, R9, R11), §2.4 (AC8, AC10), §4.5, §4.6, §4.7, §5.2, §5.4, Appendix A · [Feature record](../../features/river-fishing.md)

**Intricate: no** (pure data, a validator and tests). Suggested tier: sonnet engineer, sonnet reviewer.

## 1. Identity and objective

**Step 02: River tables and the fishing shape.** Create `src/river.ts` with its data half: the three spots, the 11 catchable fish and 5 creatures of design §4.7, the river's clue copy (spot names, hints, size words and stamps, the rod-needed line), the board's kanji row `riverKanji`, the `Fishing` save shape with `emptyFishing`, `validFishing` and `sanitizeFishing`, and `clueTexts()` for the kanji test. After this step the tables and validator exist and are tested, including the AC8 kanji rule and the AC10 import boundary. Nothing is wired into `Progress` yet: save v8 is step 03, and cast logic is step 04.

## 2. Requirements and context

Restated from the design:

- **R7 Creatures to find.** Five creatures are found by tapping, not caught. Which appear varies by day; カメ is there every day. (This step stores only the table, including the `daily` flag; presence by day is step 04.)
- **R8 川の ずかん.** One space per catchable species (11) and per creature (5). Fish are ordered by spot, then tier: 石の 下, 草の 中, 大きな 木の 下. The `fishIds` order in C2 is that board order.
- **R9 Kanji in the river.** Signs, hints, size stamps and the 「川で 見た 字」 row use 10級 kanji only.
- **AC8.** Every kanji in the river's clue copy (signs, spot names, board hints, creature hints, size words and stamps, rod names) is in `kanji10`, and this is tested. The clue kanji are 川 石 草 木 上 中 下 大 小 水 見 立 竹 (all in `kanji10`, checked at `7ca5f37`).
- **R11 / AC10 Isolation.** `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`, and no DOM. It will be the only writer of `progress.fishing` (from step 04).
- **§5.4 Save rules for the shape.** `validFishing`: safe integers ≥ 0 for counts, `best ∈ {0, 1, 2}`, `first` and `seen` days are safe integers, `spot` is null or a known spot. `sanitize` drops unknown fish and creature IDs. Adding a fish or creature ID later needs a save version bump.

Species table (design §4.7; names are katakana as in children's 図鑑):

| ID | Name | Spot | Tier |
| --- | --- | --- | --- |
| `sawagani` | サワガニ | stone (石の 下) | 1 |
| `tenagaebi` | テナガエビ | stone | 1 |
| `ayu` | アユ | stone | 2 |
| `medaka` | メダカ | reeds (草の 中) | 1 |
| `zarigani` | ザリガニ | reeds | 1 |
| `dojo` | ドジョウ | reeds | 1 |
| `namazu` | ナマズ | reeds | 2 |
| `oikawa` | オイカワ | tree (大きな 木の 下) | 1 |
| `funa` | フナ | tree | 1 |
| `koi` | コイ | tree | 2 |
| `yamame` | ヤマメ | tree | 2 |

7 tier-1 fish (2–3 per spot) and 4 tier-2 fish. Creatures: `kame` カメ (daily), `kawasemi` カワセミ, `shirasagi` シラサギ, `amenbo` アメンボ, `tonbo` トンボ (the last four not daily).

Copy (Appendix A, approved 2026-12-04; copy exactly, ruby written 字(よみ)):

| Key | Copy |
| --- | --- |
| spot names | 石(いし)の 下(した) ・ 草(くさ)の 中(なか) ・ 大(おお)きな 木(き)の 下(した) |
| size words | 大(おお)きい！ ・ 中(ちゅう)くらい ・ 小(ちい)さい |
| size stamps | 大(だい) ・ 中(ちゅう) ・ 小(しょう) |
| fish hint (empty) | {spot}に いるよ。 |
| rod needed | リールの つりざおが いるよ。 |
| creature hints | kame 石(いし)の 上(うえ)で ひなたぼっこ して いるよ。 · kawasemi 木(き)の 上(うえ)から 川(かわ)を 見(み)て いるよ。 · shirasagi 川(かわ)の 中(なか)に 立(た)って いるよ。 · amenbo 水(みず)の 上(うえ)を すいすい。 · tonbo 草(くさ)の 上(うえ)を とんで いるよ。 |

Shared constraints that apply here (from the index):

- Player-facing kanji carry ruby through `ruby()` from `src/scenes.ts` (or the catalog's `rb()` notation), which emits `<rt aria-hidden="true">`. Never write `<rt>` by hand (`src/ruby-aria.test.ts` fails on it). Kana where children's books use kana; species in katakana; half-width numerals.
- New files with player copy are added to `copyFiles` in `src/copy-check.test.ts`.
- `river.ts` is pure: no DOM, no `main.ts`, no imports from `trial.ts`, `scheduler.ts`, `ranks.ts`, `learning.ts`.
- Any change to the save's shape raises `saveVersion`; this step changes no save shape (the field is added in step 03).
- Tests are test-first with Vitest (`npm test`, environment `node`), beside the code, explicit inputs, no `Math.random`, and pass `npm run check`. Record a red run before green.
- Verbose commands go through runlog. One commit per step on `main`; engineers do not push.

## 3. Dependencies and prerequisites

- **Step 01 (river art)** must be done. It provides, from C1, the PNGs this step imports: `src/assets/sprites/fish_sawagani.png`, `fish_tenagaebi.png`, `fish_ayu.png`, `fish_medaka.png`, `fish_zarigani.png`, `fish_dojo.png`, `fish_namazu.png`, `fish_oikawa.png`, `fish_funa.png`, `fish_koi.png`, `fish_yamame.png` (canvas `fish`, 32 × 16) and `creature_kame.png`, `creature_kawasemi.png`, `creature_shirasagi.png`, `creature_amenbo.png`, `creature_tonbo.png` (canvas `resident`, 24 × 24). Import them as `src/catalog.ts` imports its sprites (`import art from "./assets/sprites/<name>.png"`).
- **Existing code at `7ca5f37`** (inspected): `ruby` in `src/scenes.ts`; `kanji10` in `src/curriculum.ts`; `copyFiles` in `src/copy-check.test.ts` (a `readonly string[]` of repo-relative paths such as `"src/catalog.ts"`); source-scanning tests read sources with `import.meta.glob(..., { query: "?raw", import: "default", eager: true })` (`src/no-legacy.test.ts`, `src/onboarding.test.ts`). `rewards.ts` already exports a decoration `Spot` type; river's `Spot` is a different type with the same name (alias on import where both are needed).

## 4. Scope and implementation guidance

### Contract produced (copied from the index, unchanged)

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

### Consumed later (for context only; do not implement here)

Step 03 imports `Fishing`, `emptyFishing`, `validFishing`, `sanitizeFishing` and `CreatureId` into `progress.ts` for save v8, and extends the AC8 test with the catalog rod names. Step 04 adds `cast`, `creaturesToday`, `boardCells` and the rest of C6 to this same module. Keep the module's top section easy to extend: the tables and shape first, behaviour below.

### Guidance

- `fish` and `creatures` are keyed records whose `id` field equals their key; build them so `fishIds.map((id) => fish[id])` yields the board order.
- `clueTexts()` returns the ruby HTML strings: the three spot names, `fishHint(spot)` for each spot, the three size words, the three stamps, the five creature hints and `rodNeeded`. The kanji test strips readings (remove `<rt>…</rt>` and tags) and checks every `\p{Script=Han}` character against `kanji10`.
- `validFishing` checks shape only (the comment in C2 is the rule). It never throws. Extra unknown keys at the top of the record may be tolerated, as `validCurrent` tolerates them.
- `sanitizeFishing` returns a new object (or the same object cleaned; either is fine, but do not mutate inputs a test still holds without saying so). It keeps `casts`, `spot` and valid entries unchanged.
- Copy-check: add `"src/river.ts"` to `copyFiles` in `src/copy-check.test.ts`. If a clue string trips the hiragana-run rule, it is approved copy: add an allow-list entry tied to `src/river.ts` with the reason "Appendix A, approved 2026-12-04" rather than changing the text.

### Exclusions

No change to `Progress`, `progress.ts`, `catalog.ts`, `rewards.ts` or any view. No cast, hash, creature-presence or board logic. No view copy (status lines, buttons): those belong to the view steps.

## 5. Verification

Test-first: write the failing tests, record a red run, then implement.

**Unit tests (`src/river.test.ts`).**

- Tables: `fishIds` and `creatureIds` match C2 exactly; each `fish[id]` has the spot, tier and katakana name of the §4.7 table above; 7 tier-1 and 4 tier-2 fish; every spot has at least two tier-1 fish; `fishIds` is ordered by spot (stone, reeds, tree) then tier; only `kame` is `daily`; every `art` is a non-empty string.
- Copy: `spotNames`, `sizeWords`, `sizeStamps`, `fishHint`, `rodNeeded` and the creature hints equal the Appendix A strings rendered through `ruby()`; every `<rt>` is `aria-hidden="true"`.
- **AC8:** every Han character in `clueTexts()` (readings removed) is in `kanji10`; `riverKanji` has 10 distinct entries, each in `kanji10`. Step 03 extends this test with `catalog["rod-bamboo"].name` and `catalog["rod-reel"].name`; leave the test structured so that is a one-line addition (for example a list of extra clue sources).
- `emptyFishing()` equals `{ casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null }` and passes `validFishing`.
- `validFishing` accepts: the empty shape; a shape with catches, seen, dry, a spot and a `last`. Rejects: non-record, `null`, missing `casts`, `casts: -1`, `casts: 1.5`, a catch with `best: 3`, `count: -1` or `first: "1"`, a seen day of `1.5`, a `dry` value of `-1`, `spot: "river"`, `last` with `size: 3`, `fresh: 1` or `wait: -1`.
- `sanitizeFishing` drops an unknown fish key in `catches`, an unknown creature in `seen`, an unknown spot in `dry`, and turns a `last` naming an unknown fish into `null`; it keeps everything else unchanged.
- **AC10 boundary:** read `./river.ts` as text with `import.meta.glob(["./river.ts"], { query: "?raw", import: "default", eager: true })`; its import specifiers include none of `./trial`, `./scheduler`, `./ranks`, `./learning`, `./main`, and the source uses no `document`, `window` or `HTMLElement`.

`src/copy-check.test.ts` and `src/ruby-aria.test.ts` pass with `src/river.ts` included.

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 02 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 300`): red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`): confirms the sprite imports resolve.

**Browser QA.** None: no visible change.

## 6. Completion criteria

- [ ] `src/river.ts` exports exactly the C2 contract (more exports allowed, none renamed).
- [ ] `src/river.test.ts` covers tables, copy, AC8, `validFishing`, `sanitizeFishing` and the AC10 boundary; the AC8 test is ready for step 03's rod names.
- [ ] `src/river.ts` is in `copyFiles`; `copy-check` and `ruby-aria` tests pass.
- [ ] `npm test`, `npm run check`, `npm run build` green, with runlog IDs (and the red run) recorded below.
- [ ] One commit `River fishing 02: River tables and the fishing shape` on `main`; not pushed.
- [ ] Index row 02 updated to `done` with the commit hash; a line added to [log.md](log.md).

## 7. Execution record

- Red: runlog #1877 (`npx vitest run src/river.test.ts`, exit 1: `./river` missing). Targeted file run rather than `npm test`.
- Green: `npm test` #1878 passed 1445 with river.ts in place before the copy-check entries; #1879 failed `copy-check` on three Appendix A hiragana runs; #1881 green (1445) after adding the allow-list entries.
- Added `src/river.ts` (C2 exactly), `src/river.test.ts`, `"src/river.ts"` in `copyFiles`, and three allow-list entries in `src/copy-check.test.ts` ("Appendix A, approved 2026-12-04"): `で ひなたぼっこ して いるよ`, `を とんで いるよ`, `の つりざおが いるよ`.
- `rb()` (Appendix A notation to `ruby()`) is a private helper in `river.ts`, as `catalog.ts` has its own; the test has a copy.
- AC8 test keeps an `extraClueSources` array: step 03 pushes the two rod names there.
- Deviations: none. Final checks after the commit: see the engineer report (runlog IDs).
- Review round 1: clean at `8a47743` (reviewer runlog #1887 test 1445, #1888 check, #1889 content:check). Two non-blocking nits, deferred: the test's `rb` copy mirrors river.ts, so a literal expected-HTML case would be stronger; the rt aria-hidden test only rejects a bare `<rt>`.
