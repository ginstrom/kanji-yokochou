# Step 03: Tool rules

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R1, R2, R4, R5, R6, R7, R9), §2.4 (AC1, AC3, AC4, AC5, AC6), §4.2, §4.4, §4.5, §4.10, §5.2, Appendix A.1 · [Feature record](../../features/natural-play.md)

**Intricate: yes** (the full rule matrix, the opening's special cases, the fresh-hole rule and a property test tying three functions together). Suggested tier: engineer opus, reviewer opus.

## 1. Identity and objective

**Step 03: Tool rules.** Add the DOM-free rules of the 畑 tools to `src/plot-board.ts`: what こて, 種 and じょうろ (or no tool) do to each cell (`useTool`), which cells a held tool can act on (`toolTargets`), the accessible-name suffix for those cells (`toolSuffix`), the board's next step (`suggestion`), the copy for all of it (`toolCopy`) and the hint lines (`hintLine`). Move the save fixtures from `act` to `useTool`.

After this step the rules are complete and unit-tested, but nothing on screen changes: the view still uses `act` and `cellActions`, which stay exported and working until step 04 removes them.

## 2. Requirements and context

Restated from the design:

- **R1 Tool bar.** こて, 種 and じょうろ (plus the スプリンクラー, an action, not a held tool). One tool held at a time. (This step: the rules only.)
- **R2 Tool use.** With a tool held, tapping a cell applies it: こて digs empty soil, fills an old hole and lifts a growing plant to move it; 種 sows the held kind into a hole; じょうろ waters. A cell the tool cannot act on changes nothing and gets a short hint.
- **R4 Harvest by tapping.** A ripe plant is picked by tapping it with any tool or none. The opening plant cannot be picked before it is delivered.
- **R5 Held tool visible.** The board marks every cell the held tool can act on; the cells' accessible names end with what the tool would do there (AC4).
- **R6 What next.** With no tool held, the status line gives the board's next step and the matching tool glows (AC5).
- **R7 Opening.** Planting the opening plant uses the same tools; the `plant` scene's evidence and the sprout scene's puddle retry keep working (AC6).
- **R9** Decorations keep working; a decorated cell answers any tool with a hint.
- **AC1** こて on an empty cell makes a hole; on an older hole fills it. 種 on a hole sows (the cell is `covered`, with a water badge). じょうろ on it makes it growing, watered today.
- **AC3** A ripe plant tapped with no tool, こて, 種 or じょうろ is harvested: +1 seed and +3 どんぐり, as today.
- **D1** harvest by tapping (no basket). **D3** こて moves plants from the start (step 02 removed the trowel check). **D4** こて on an old hole fills it; a freshly dug hole needs a second tap.

### Shared constraints (from the index)

- **Pure rules.** `plot-board.ts` stays DOM-free: it imports no DOM, no `main.ts` and no `garden-view.ts` (which imports it). `rewards.ts` stays the only writer of `inventory`, `wallet` and `grants`; `useTool` reaches them only through `sow` and `harvest` in `garden.ts`.
- **Copy.** Every string is copied exactly from design Appendix A.1. Player-facing kanji carry ruby through `ruby()` from `src/scenes.ts`; never write `<rt>` by hand. Aria text (`group`, `suffix`) is bare kanji. No run of 6+ hiragana unless allow-listed; `src/plot-board.ts` is already in `copyFiles`. The two PD1 suffixes are **provisional** (awaiting the user; listed in [log.md](log.md)).
- **Saves.** `saveVersion` stays 8. Nothing in this step changes the save's shape.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`), beside the code in `src/plot-board.test.ts`. Explicit `day` numbers and explicit seeds; no `Math.random` (the property test uses its own seeded generator). Fixtures are built from `newProgress` and the game's own actions. Record a red run before the green run.
- **Verbose commands through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 03 <role>" --timeout <s> -- <command>`.
- **Branch and commit.** Worktree `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`, branch `natural-play`. One commit, message `Natural play 03: Tool rules`, no attribution trailers. Do not push.

## 3. Dependencies and prerequisites

- **Step 02 (C2) must be done.** State this step starts from:
  - `Plot.stage` is `"hole" | "covered" | "growing"`; `sow(p, cell, seed)` moves a hole to `covered` and raises `sown`; `cover()` is gone; `water(g, cell, day)` returns `{ garden, result: "planted" | "watered" | "none" }` (no `float`).
  - `move(p, from, to)` and `moveState(p, cell)` have no `owns(p, "trowel")` check.
  - Interim `plot-board.ts`: `BoardAction = "dig" | "fill" | "sow" | "water" | "harvest"`; `Outcome` without `"covered"`/`"float"`; `cellActions` gives a hole `[sow, fill]` and a covered plot `[water]`. `act` is still the view's entry point.
- **Step 01 (C1)** is done (`guide?`, `normalizePlots`); nothing here uses it.
- Existing (at `8a90822`) and used here: `dig`, `fill`, `sow`, `water`, `harvest`, `plotAt`, `shopOpen`, `needsWater`, `gardenRain`, `moveTargets`, `gridCells` (`garden.ts`); `cellLocked`, `moveState`, `moveCopy` (with `moveCopy.full`), `pickerSeeds`, `act`, `cellActions` (`plot-board.ts`); `markAttempt` (`progress.ts`); `seedCount`, `owns` (`rewards.ts`); `catalog`, `seedIds` (`catalog.ts`); `ruby` (`scenes.ts`). `boardCopy.lock` (`まずは 一つ 植えてみよう`) lives in `garden-view.ts`, which `plot-board.ts` must not import: see §4.
- No blockers.

## 4. Scope and implementation guidance

### Files

- `src/plot-board.ts` (inspected): add the C3 exports below. Keep `act`, `cellActions`, `cellButtons`, `BoardAction`, `Outcome` and the rest unchanged (step 04 removes them).
- `src/plot-board.test.ts` (inspected): the tests in §5.
- `src/test-support/fixtures/saves.ts` (inspected): replace every `act(...)` call with the equivalent `useTool(...)` call (e.g. `act(p, cell, "dig", d)` → `useTool(p, { tool: "trowel" }, cell, d, null)`; `"sow"` → `{ tool: "seed", seed }`; `"water"` → `{ tool: "can" }`; `"harvest"` → `useTool(p, null, cell, d, null) === "harvested"`). Expected outcomes change names where needed (`"dug"`, `"sown"`, `"plantedOpening"`, `"harvested"`); the fixtures' resulting saves must be identical to before (assert with the existing fixture tests). `src/test-support/fixtures/gardens.ts` builds plots directly and needs no change unless it calls `act`.
- `src/garden-view.ts`: only if needed to move the lock line, change `boardCopy.lock` to reference `toolCopy.locked` (so the text lives in one place). No other view change.

### Contract C3 (copy unchanged from the index)

```ts
export type Tool = "trowel" | "seed" | "can";
export type Held = { tool: "trowel" } | { tool: "seed"; seed: SeedId } | { tool: "can" } | null;
export type Hint = "needHole" | "needSeed" | "freshHole" | "alreadyWatered" | "planted" | "decorated" | "locked"
  | "openingLocked" | "full" | "noTool";
export type ToolOutcome =
  | "dug" | "filled" | "sown" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "lifted"
  | { hint: Hint };   // nothing changed
export type IdleKey = "openingDig" | "openingSow" | "openingNote" | "opening" | "ripe" | "water" | "sow" | "dig" | "shop" | "rest";

/** Applies `held` to `cell`. Mutates `p` only for non-hint outcomes other than "lifted". `fresh` is the cell dug by the view's last action. */
export function useTool(p: Progress, held: Held, cell: number, day: number, fresh: number | null): ToolOutcome;
/** The cells `held` would change (non-hint outcomes, "lifted" included), ascending. `fresh` as in useTool (PD2). */
export function toolTargets(p: Progress, held: Exclude<Held, null>, day: number, fresh?: number | null): number[];
/** The accessible-name suffix (bare kanji) for `cell` under `held`, or "" (null held, or not a target). */
export function toolSuffix(p: Progress, held: Held, cell: number, day: number, fresh?: number | null): string;
/** The board's next step (design §4.4 table, first match wins). */
export function suggestion(p: Progress, day: number): { glow: Tool | "shop" | "ripe" | null; line: IdleKey };
export const toolCopy: { /* below */ };
export function hintLine(h: Hint): string | null;
```

### Rules: `useTool` (design §4.2), first match wins

1. `cellLocked(g, cell)` (planting, opening hole dug, another cell) → `{ hint: "locked" }` for every `held`, `null` included.
2. **Ripe** (`growing`, growth 4): `harvest(p, cell, day)`; non-null → `"harvested"` for every `held`, `null` included; null (the opening plant before `delivered`) → `{ hint: "openingLocked" }`.
3. `held === null` → `{ hint: "noTool" }` (the view turns it into a selection).
4. A decoration in the cell (`p.placements.garden[cell] !== undefined`) → `{ hint: "decorated" }`.
5. By `held.tool` and cell state:
   - **trowel**: empty → `dig` (sets `openingCell` when planting and `openingCell === null`) → `"dug"` (`{ hint: "full" }` is not possible here: 12 cells); hole with `cell === fresh` → `{ hint: "freshHole" }`; other hole → `fill` (clears `openingCell` when it was the opening hole while planting) → `"filled"`; covered → `{ hint: "planted" }`; growing < 4 → `moveState`: `ok` → `"lifted"`, `locked` → `{ hint: "openingLocked" }`, `full` → `{ hint: "full" }`.
   - **seed** (kind *k*): empty → `{ hint: "needHole" }`; hole → `sow(p, cell, planting && cell === openingCell ? openingSeed : k)` → `"sown"`, or `{ hint: "needSeed" }` when `sow` refused (no seed of that kind left; unreachable from the view, which puts 種 down at 0); covered or growing → `{ hint: "planted" }`.
   - **can**: empty → `{ hint: "needHole" }`; hole → `{ hint: "needSeed" }`; `opening === "sprout"` and `cell === openingCell` → `markAttempt(p, "sprout", "retried")` → `"puddle"`; covered → `water` → `"plantedOpening"` when planting and it is the opening cell (also sets `opening: "planted"`, `plantedOn: day`), else `"planted"`; growing < 4 not watered today → `"watered"`; growing watered today → `{ hint: "alreadyWatered" }`.

The same table as the design draws it (rows = cell, columns = held):

| Cell | こて | 種 (kind *k*) | じょうろ | no tool |
| --- | --- | --- | --- | --- |
| empty soil | **dig** → hole | hint needHole (H18) | hint needHole (H17) | noTool (select) |
| hole, `fresh` | hint freshHole (H11) | **sow** → covered | hint needSeed (H17b) | noTool |
| hole, not fresh | **fill** → empty | **sow** → covered | hint needSeed (H17b) | noTool |
| covered (sown) | hint planted (H19) | hint planted (H19) | **water** → growing, watered today (`planted` / `plantedOpening`) | noTool |
| growing < 4, not watered today | **lift** (`lifted`) | hint planted (H19) | **water** (`watered`) | noTool |
| growing < 4, watered today | **lift** | hint planted (H19) | hint alreadyWatered (H16) | noTool |
| ripe (growth 4) | **harvest** | **harvest** | **harvest** | **harvest** |
| decoration | hint decorated (H21) | hint decorated | hint decorated | noTool |
| locked (opening, another cell) | hint locked | hint locked | hint locked | hint locked |

**Invariants.**

- `useTool` goes only through `dig`, `fill`, `sow`, `water`, `harvest`, `markAttempt` and `moveState`. It never touches `inventory`, `wallet` or `grants` directly. The first-harvest grant stays the view's job (step 04), as today.
- A hint outcome leaves `p` deep-equal to before. `"lifted"` leaves `p` deep-equal to before (the view enters move mode; `move` saves on put-down, as today).
- Ripe means harvest for every `held`, `null` included. On a locked cell every `held` gives `{ hint: "locked" }`.
- **Opening** (as `act` does today): while planting, the first dig sets `openingCell`; filling the opening hole clears it; sowing the opening hole uses `openingSeed` whatever kind is held; watering the covered opening plot gives `"plantedOpening"` and sets `opening: "planted"`, `plantedOn: day`. In `sprout`, じょうろ on the opening cell marks `sprout` `retried` and returns `"puddle"`. Before `delivered` the opening plant cannot be lifted (`moveState` `locked` → `openingLocked`) or harvested.
- **Fresh hole (D4).** `fresh` is view state: the cell of the view's last action when it was a dig, else null. こて on that hole gives `freshHole` (the view then clears `fresh`); a third tap fills. This stops a slow double tap from digging and filling.
- **Rain days.** Watering a growing plot on a rain day is allowed, as today; only badges and the suggestion follow `needsWater` (which skips rain).

### `toolTargets` and `toolSuffix`

- `toolTargets(p, held, day, fresh = null)`: every cell 0…11 for which `useTool` on a deep clone would return a non-hint outcome (`"lifted"` included), ascending. Implement it directly from the rules (not by cloning), and prove agreement in the property test.
- `toolSuffix(p, held, cell, day, fresh = null)`: `""` for `held === null` or a non-target; else by the outcome `useTool` would give: `dug` → `、穴を 掘れる`; `sown` → `、種を まける`; `planted`, `plantedOpening`, `watered`, `puddle` → `、水を やれる`; `harvested` → `、収穫 できる`; `filled` → `、埋められる` (provisional, PD1); `lifted` → `、植え替えられる` (provisional, PD1).

### `suggestion(p, day)` (design §4.4), first match wins

| # | Board state | `glow` | `line` (IdleKey) | Idle status line |
| --- | --- | --- | --- | --- |
| 1 | opening `planting`, no opening hole | `"trowel"` | `openingDig` | H25a |
| 2 | opening `planting`, opening hole | `"seed"` | `openingSow` | H24c |
| 3 | opening `planting`, opening plot covered | `"can"` | `openingNote` | H25c |
| 4 | opening `sprout` | `null` | `opening` | "" (the view shows its existing opening line) |
| 5 | a ripe plant that can be harvested (`harvest` would succeed: not the opening plant before `delivered`) | `"ripe"` | `ripe` | H24a |
| 6 | a plot that `needsWater(g, plot, day, gardenRain(p, day))` | `"can"` | `water` | H24b |
| 7 | a hole and a seed owned (`pickerSeeds(p).length > 0`) | `"seed"` | `sow` | H24c |
| 8 | an empty undecorated cell and a seed owned | `"trowel"` | `dig` | H24d |
| 9 | no seed owned and `shopOpen(p.garden)` | `"shop"` | `shop` | H24e |
| 10 | otherwise | `null` | `rest` | H24f |

The opening plot still hides its water badge while planting (`needsWater` unchanged); row 3 glows the can and the line sends the player to Mugi's note (D2).

### `toolCopy` (exact Appendix A.1 copy; `字(よみ)` means `ruby("字", "よみ")`)

| Key | Appendix | Copy |
| --- | --- | --- |
| `group` | H1 (aria, bare) | どうぐ |
| `names.trowel` | H2 | こて |
| `names.seed` | H3 | 種(たね) |
| `names.can` | H4 | じょうろ |
| `seedHeld(name, n)` | H5 | {name}×{n} |
| `pick.trowel` | H6 | こてで、畑(はたけ)に 穴(あな)を 掘(ほ)ろう。 |
| `pick.seed(name)` | H7 | {name}の 種(たね)。穴(あな)に まこう。 |
| `pick.can` | H8 | じょうろで、畑(はたけ)に 水(みず)を やろう。 |
| `sheet` | H9 | どの 種(たね)を まく？ |
| `dug` | H10 | 穴(あな)を 掘(ほ)ったよ。 |
| `freshHole` | H11 | 穴(あな)が できたよ。種(たね)を まこう！ |
| `filled` | H12 | 穴(あな)を 埋(う)めたよ。 |
| `sown` | H13 | 種(たね)を まいたよ。 |
| `watered` | H14 | 水(みず)を やったよ。 |
| `wateredAll` | H15 | 今日(きょう)の 水(みず)やりは 終(お)わり。明日(あした)が 楽(たの)しみ！ |
| `alreadyWatered` | H16 | 今日(きょう)は もう 水(みず)を あげたよ |
| `needHole` | H17 = H18 | まず こてで 穴(あな)を 掘(ほ)ろう。 |
| `needSeed` | H17b | 先(さき)に 種(たね)を まこう。 |
| `planted` | H19 | もう 植(う)えて あるよ。 |
| `openingLocked` | H20b | むぎに 届(とど)ける 苗(なえ)だよ。 |
| `decorated` | H21 | ここは 飾(かざ)りの 場所(ばしょ)だよ。 |
| `ranOut(name)` | H22 | {name}の 種(たね)を 全部(ぜんぶ) まいたよ。 |
| `idle.ripe` | H24a | とれごろの 畑(はたけ)を タップして、収穫(しゅうかく)しよう！ |
| `idle.water` | H24b | じょうろで 水(みず)を やろう。 |
| `idle.sow`, `idle.openingSow` | H24c | 種(たね)を 持(も)って、穴(あな)に まこう。 |
| `idle.dig` | H24d | こてで 穴(あな)を 掘(ほ)って、種(たね)を まこう。 |
| `idle.shop` | H24e | 種(たね)は むぎの 納屋(なや)で 買(か)えるよ。 |
| `idle.rest` | H24f | 明日(あした) また 見(み)に 来(こ)よう。 |
| `idle.openingDig` | H25a | こてで、植(う)える 場所(ばしょ)に 穴(あな)を 掘(ほ)ろう。 |
| `idle.openingNote` | H25c | むぎの メモを 読(よ)んでみよう。 |
| `idle.opening` | — | "" (the view uses its opening line) |
| `suffix.dig` / `.sow` / `.water` / `.harvest` | H28 (aria, bare) | 、穴を 掘れる ・ 、種を まける ・ 、水を やれる ・ 、収穫 できる |
| `suffix.fill` / `.lift` | PD1 (aria, bare, **provisional**) | 、埋められる ・ 、植え替えられる |
| `locked` | existing `boardCopy.lock` text | まずは 一(ひと)つ 植(う)えてみよう |

H13 and H16 are existing strings (`boardCopy.sown`, `labels.watered`); reuse or move them so each text is defined once. Move the lock line into `toolCopy.locked` and have `garden-view.ts`'s `boardCopy.lock` refer to it, because `plot-board.ts` cannot import `garden-view.ts`.

**Hint → line** (`hintLine`): `needHole` H17, `needSeed` H17b, `freshHole` H11, `alreadyWatered` H16, `planted` H19, `decorated` H21, `locked` `toolCopy.locked`, `openingLocked` H20b, `full` existing `moveCopy.full`, `noTool` `null` (selection).

### Exclusions

- No view, CSS or `index.html` change (step 04). Do not remove `act`, `cellActions`, `moveButton`, `harvestLabels` or the `labels` entries yet.
- No change to `garden.ts` rules (step 02 owns them), to the scene notes or to Mugi's lines.
- The スプリンクラー stays `waterAll` in the view; it is not a `Tool`.

## 5. Verification

Tests in `src/plot-board.test.ts` (write them first; record the red run):

1. **The full matrix.** For each cell state (empty, empty decorated, hole fresh, hole not fresh, covered, growing < 4 not watered today, growing < 4 watered today, ripe, locked) × each `Held` (`null`, こて, 種 with an owned kind, じょうろ): the outcome per the table above; for hints, `p` deep-equals its clone from before; for changes, the resulting plot (stage, seed, dates) and counters (`sown`, `harvested`, seed counts, どんぐり +3 on harvest via `balance`) are as the design says (AC1, AC3). Build states with `newProgress`, the opening at `delivered` (via fixtures or `gardens.ts`) and the game's own actions.
2. **Fresh hole.** こて on an empty cell → `"dug"`; with `fresh = cell` → `freshHole`, nothing changed; with `fresh = null` → `"filled"`.
3. **Opening.** In `planting`: the first こて dig sets `openingCell`; other cells then give `locked` for every held; filling the opening hole clears `openingCell`; 種 holding a different kind sows `openingSeed`; じょうろ on the covered opening plot → `"plantedOpening"`, `opening === "planted"`, `plantedOn === day`. In `sprout`: じょうろ on the opening cell → `"puddle"` and `attempts.sprout.retried` is true. Before `delivered`: こて on the opening plant → `openingLocked`; a ripe opening plant (forced in a fixture) is not harvested by any held. After `delivered`: it can be lifted and harvested.
4. **Lift.** こて on a growing plant with free cells → `"lifted"`, `p` unchanged; with no free cell → `full`; without owning `trowel` still `"lifted"` (D3).
5. **Property test.** A small seeded PRNG (e.g. mulberry32 with fixed seeds, at least 200 gardens) builds random valid gardens (random stages, growth, `wateredOn`, decorations, opening stage among `planting`/`sprout`/`delivered`, `fresh` among null or a hole). For every `held` (3 tools) and every cell: `toolTargets(p, held, day, fresh).includes(cell)` ⇔ `useTool(clone, held, cell, day, fresh)` is not a hint; and `toolSuffix` is non-empty exactly on targets and matches the outcome's suffix. `toolSuffix(p, null, …)` is always `""`.
6. **Every suggestion row** (1–10), each with a minimal save, including row 5 skipped for the undelivered opening plant and row 6 skipped on a rain day.
7. **Copy.** Each `toolCopy` string's plain text (rt and tags removed) equals the Appendix A text above; bare-kanji strings contain no ruby; `hintLine` maps each `Hint` as listed. `src/copy-check.test.ts` passes (no 6+ hiragana run; allow-list only if a run genuinely needs it, with its reason).
8. **Fixtures.** The fixture tests (`src/test-support/memory-storage.test.ts` and any test that builds `currentSaves`) still pass with `useTool`, producing the same saves.

Commands (each through runlog, label `natural-play 03 engineer`):

- `npm test` (`--timeout 300`): all green; record red then green run IDs.
- `npm run check` (`--timeout 300`).
- `npm run content:check` (`--timeout 300`).

No browser check: nothing visible changes in this step.

## 6. Completion criteria

- [x] C3 exports (`Tool`, `Held`, `Hint`, `ToolOutcome`, `IdleKey`, `useTool`, `toolTargets`, `toolSuffix`, `suggestion`, `toolCopy`, `hintLine`) exist in `src/plot-board.ts` exactly as in the index.
- [x] Tests 1–8 pass; a red run was recorded before the green one.
- [x] Fixtures use `useTool`; `act` and `cellActions` remain exported and the game still plays on the old buttons.
- [x] `npm test`, `npm run check`, `npm run content:check` green (runlog IDs recorded below).
- [x] Commit `Natural play 03: Tool rules` on `natural-play`, no trailers; index status row updated with the hash; a log.md line added.
- [x] The PD1 provisional suffixes are noted as awaiting approval (already listed in log.md; confirm the text matches).

## 7. Execution record


**Outcome.** C3 as written, in `src/plot-board.ts`: `Tool`, `Held`, `Hint`, `ToolOutcome`, `IdleKey`, `useTool`, `toolTargets`, `toolSuffix`, `suggestion`, `toolCopy`, `hintLine`. One private `judge` holds the §4.2 rules without changing anything; `toolTargets` and `toolSuffix` read it directly (no cloning), and `useTool` applies its outcome through `dig`, `fill`, `sow`, `water`, `harvest` and `markAttempt` (`moveState` inside `judge`). `act`, `cellActions`, `cellButtons`, `moveButton`, `harvestLabels`, `labels` are unchanged and the view still plays on them. `toolCopy.alreadyWatered` is `labels.watered`; `garden-view.ts`'s `boardCopy.lock` and `boardCopy.sown` now refer to `toolCopy.locked` and `toolCopy.sown` (one definition each). PD1 suffixes `、埋められる` and `、植え替えられる` match log.md's awaiting-approval entry.

**Tests (`src/plot-board.test.ts`, 33 new).** The §4.2 matrix (8 cell states × null, こて, 種, じょうろ, plus the locked cell for every held), with hints leaving `p` deep-equal and each change checked (plot, `sown`, `harvested`, seed counts, どんぐり +3 via `balance`); `needSeed` when the held kind is gone; watering on a rain day; the fresh hole (dug, freshHole, filled); the opening (dig sets / fill clears `openingCell`, 種 of another kind sows `openingSeed`, `plantedOpening`, sprout `puddle` with `retried`, openingLocked before delivery for こて and a forced ripe plant under every held, lift and harvest after); lift (`lifted` with `p` unchanged, `full`, no trowel needed); a property test over 250 mulberry32 gardens × 7 helds (こて, じょうろ, each of the 5 seed kinds) × 12 cells (targets ⇔ non-hint, suffix ⇔ outcome, hints and `lifted` change nothing, null held gives ""); all ten suggestion rows (row 5 skipped for the undelivered opening plant, row 6 skipped on a rain day); copy plain text against Appendix A.1, ruby on every kanji, bare aria strings, `hintLine` for every hint. Mutation checks: dropping the seed-count check or the opening-plant harvest guard from `judge` fails the property test (and row 5).

**Fixtures.** `saves.ts` uses `useTool` for every former `act` call (`fresh` passed as the view would). Every `currentSaves` builder (and `garden` at each opening) was serialised before and after the change: byte-identical JSON.

**Commands (runlog, label `natural-play-03-engineer`).** Baseline `npm test` #2222 (1697 passed). Red #2223 (`plot-board.test.ts` fails to load: `toolCopy` undefined; the other failure was a temporary fixture-snapshot test run without its env var, since removed). Green `npm test` #2224 (1730 passed), `npm run check` #2225, `npm run content:check` #2226. Final runs at the committed head are in the engineer's report. Copy check passes with no new allow-list entry. No browser check (nothing visible changes).

**Deviations.** None. An out-of-range `cell` is the caller's error (the view passes 0–11) and is not guarded.

**For step 04.** `useTool` returns `{ hint: "needSeed" }` if `sow` ever refuses after `judge` said "sown" and `{ hint: "openingLocked" }` if `harvest` refuses; both are unreachable for valid saves (property test). `toolCopy.locked` replaces `boardCopy.lock`'s text (the key stays, referring to it). When `act` goes, `harvestLabels`, `labels.dig/fill/sow/water` and `button` go with it, but `labels.watered` is `toolCopy.alreadyWatered`'s source: move the string into `toolCopy` then.

**Review.** Reviewer (opus): clean after 1 round at `9432e0a` (runlog #2230 `npm test` 1730, #2231 `check`, #2232 `content:check`). Nit 1 (one private `judge` shared by `useTool`, `toolTargets` and `toolSuffix`, so the property test checks `judge` against the `garden.ts` functions rather than two independent rule sets) accepted as is: `toolTargets` reads the rules directly, as the task asks, and the mutation checks show the property test still catches rule errors. Nit 2 fixed: the `(held as { seed: SeedId })` cast in `useTool` is now narrowing on `held?.tool === "seed"`.
