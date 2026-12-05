# Natural play (畑 tools, the 習字 introduction, the 手帳 that calls for attention): implementation plan

**Purpose.** Make the game explain itself to a first-time player with fewer buttons. The 畑 is played by picking up a tool (こて, 種, じょうろ, plus the スプリンクラー when owned) and tapping the soil; ripe plants are picked by tapping them; planting is dig, sow, water (no cover step). 習字 gets a six-page 先生 scene on the first desk visit (replayable from 手帳) and a 先生 note with a D–S ladder on the first rank-up of the game. The 手帳 wiggles once when an entry the player has not seen appears, its dot means "unseen", and it explains itself on the first open. Save stays v8 (additive `guide?`, `seeded` read as `covered`).

**Source design.** [natural-play.md](../../designs/natural-play.md), approved by the user 2026-12-05 ("Approve all"): D1–D8 as recommended (§8), Appendix A copy as written, including the R20 save-version exception (D5). Design commit `b28a791`, approval recorded at `8a90822`. [Feature record](../../features/natural-play.md). Requirement IDs R1–R19 and AC1–AC14 are the design's. Appendix A is the source for every new line of Japanese and must be copied exactly; strings this plan adds (PD1) are `provisional`. Plan written on branch `natural-play` at `8a90822`, where `npm test` passes 1671 tests in 67 files.

**Decisions in force (do not reopen).** D1 harvest by tapping a ripe plant with any tool or none. D2 the `plant` note keeps its text and ID; the sow animation shows the cover. D3 こて is always in the bar and moves plants from the start; `quest:first-harvest` gives a 大根 packet; `trowel` stays a known (unsold, ungranted) tool. D4 こて on an old hole fills it; a freshly dug hole needs a second tap. D5 stay v8: additive `guide?`, `seeded` → `covered` on read; no reset. D6 the dot shows unseen keys only, cleared by opening. D7 no wiggle before `isStreetOpen`. D8 先生 replay from 手帳 思い出.

**Progress log.** [log.md](log.md) holds run histories, measurements and review summaries.

## Shared constraints (every step)

- **Language and a11y.** All UI, `aria-label`s and errors are Japanese, copied from design Appendix A. Player-facing kanji carry ruby through `ruby()` from `src/scenes.ts` (or the catalog's `rb()` notation), which emits `<rt aria-hidden="true">`; never write `<rt>` by hand (`src/ruby-aria.test.ts`). `aria-label`, `title` and `alt` use bare kanji. Tap targets ≥ 44 × 44 px; tool buttons ≥ 56 × 56 px. Layout fits 320 × 568, 375 × 667 and 390 × 844 portrait with no horizontal scroll; at 375 × 667 the board and the tool bar are both visible without scrolling past the board. Every new animation is skipped under `prefers-reduced-motion: reduce` (TS: `reducedMotion()`; CSS: a `@media (prefers-reduced-motion: reduce)` override), and no state is shown by motion alone. No copy run of 6+ hiragana unless allow-listed; every module that gains copy is in `copyFiles` in `src/copy-check.test.ts`. No pup lines are added.
- **Pure rules.** Tool rules live in DOM-free modules (`garden.ts`, `plot-board.ts`, `quests.ts`, `progress.ts`, `dialogue.ts`, `clear-celebration.ts`'s pure functions). Pure modules import no DOM and no `main.ts`. `rewards.ts` stays the only writer of `inventory`, `wallet` and `grants`.
- **Saves (D5).** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only. `saveVersion` stays **8**; this plan adds no required field and never resets a save. `guide?` is optional and not progress (`isBehind` ignores it). One `saveUnlessBehind` write per player action that changes something (`persist()` in `main.ts`); hints and selections persist nothing. The two-tab rules (`isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave`) are unchanged. The day is the integer from `src/clock.ts` (playtest offset included).
- **Taps.** Every tool-bar tap and every cell tap that can act (a held tool, or no tool on a ripe plant) goes through the view's 400 ms tap guard (`src/tap-guard.ts`). Cell taps with no tool on a non-ripe cell (selection) stay unguarded.
- **Tests.** Logic is test-first with Vitest (`npm test`, environment `node`). Views are tested as HTML strings or over stub containers as in `src/garden-view-adopt.test.ts` (the project has no jsdom; PD7). Tests sit beside the code as `src/**/*.test.ts`, use `memoryStorage()` from `src/test-support/memory-storage.ts`, explicit `day` numbers and explicit seeds (no `Math.random`). Save fixtures live in `src/test-support/fixtures/saves.ts` and `gardens.ts` and are built from `newProgress` and the game's own actions, never hand-written JSON (the one exception is PD10). Record a red run before the green run where practical, and say so when not. Every step ends with `npm test`, `npm run check` and `npm run content:check` green.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play <NN> <role>" --timeout <s> -- <command>`. Commands that exist: `npm test` (about 7 s; use `--timeout 300`), `npm run check`, `npm run build` (check + vite build), `npm run sprites:check`, `npm run content:check`, `npm run content:release-check` (exits 1 while provisional content is served; expected), `npm run dev` (port 5173), `npm run preview`.
- **Browser checks.** Each step with a visible change writes its own Playwright script at `$(git rev-parse --git-common-dir)/orchestrator/natural-stepNN-qa.mjs` (that is `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/`), importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`. Pattern: `river-step09-qa.mjs` in the same folder (device matrix, blank-page preflight, `writes()` save counter, seeded saves injected into `localStorage`). Saves are built in Node from `currentSaves` and the game's own actions through a vite lib bundle, as `reports/river-fishing/step09-build.mjs` does, but with `root` set to **this worktree** (`/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`). Run mobile Chromium (Pixel 7) and WebKit (iPhone 13) against `npm run preview -- --port 4174 --strictPort` (or another free port; **never 4173**, the user's playtest server) after `npm run build`, at 390 × 844, 375 × 667 and 320 × 568, furigana on and off, reduced motion on (and off where the step animates). **Headless WebKit on this Mac misroutes mouse input while the display sleeps:** run every script as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node <script>`, keep a blank-page click preflight that aborts WebKit (exit 3) when it misses, and treat a first-click miss as environment, not app. Multi-day flows use the playtest mode (`?playtest`, the テスト：つぎの ひへ button) or saves built for the day. Evidence goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/natural-play/`, never the working tree. Stop servers you start; never stop one you did not start. Older QA scripts there are reference only: do not edit them.
- **Branch and commits.** Work in the worktree `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play` on branch `natural-play`. One commit per step (review fixes may add commits), message `Natural play NN: <title>`, **no attribution trailers**. Engineers do not push.

## Tasks

Model tiers are suggestions for the coordinator (engineer / reviewer).

| Step | File | Outcome | Depends on | Intricate | Tier (eng / rev) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | [01-save-guide-and-plots.md](01-save-guide-and-plots.md) | `guide?` on `Progress`, `sanitizeGuide`, guide setters, `normalizePlots` (`seeded` → `covered`) called from `sanitize`; `isBehind` ignores `guide`; AC7 tests (C1) | — | **yes** (save shape without a version bump, two tabs) | opus / opus | done (`d84127b`; review clean after 1 round) |
| 02 | [02-garden-model-and-trowel.md](02-garden-model-and-trowel.md) | `sow` → `covered`; `cover` and `float` gone; `move` without the trowel; `quest:first-harvest` → 大根 packet; shop trowel row gone; こて always in もちもの; old button UI keeps working without the cover step (C2) | 01 | no (mechanical, but touches grants and the opening) | sonnet / opus | done (`84005ef`; review clean after 1 round) |
| 03 | [03-tool-rules.md](03-tool-rules.md) | DOM-free tool rules in `plot-board.ts`: `useTool`, `toolTargets`, `toolSuffix`, `suggestion`, `toolCopy`; full §4.2 matrix, opening rules, property test; fixtures move from `act` to `useTool` (C3) | 02 | **yes** (rule matrix, opening, fresh hole) | opus / opus | done (`834cd47`; review clean after 1 round) |
| 04 | [04-tool-bar-view.md](04-tool-bar-view.md) | Garden view on tools: tool bar, held and fresh state, guarded cell taps through `useTool`, targets, suggestion and idle line, seed sheet as kind picker, Escape order, lift into move mode; plot action row, `act`, `cellActions` removed (C4) | 03 | **yes** (view state, guard, opening, adopt) | opus / opus | done (`30a306e`; review clean after 1 round) |
| 05 | [05-tool-feedback.md](05-tool-feedback.md) | Held-tool and action feedback: sow, fill, harvest, can-tilt and trowel-dip animations, wrong-tool shake and 2 s glow, suggestion pulse, ripe sparkle, mouse cursor; all reduced-motion gated (C5) | 04 | no | sonnet / sonnet | done (`888b2a8`; review clean after 1 round) |
| 06 | [06-dialogue-card.md](06-dialogue-card.md) | `dialogueCard` with speakers `mugi`, `pup`, `teacher`; `greetingCard` output byte-identical; `teacherIntro` S1–S6 and `teacherCopy`; teacher cue silent (C6) | 01 | no | sonnet / sonnet | done (`57e27fe`; review clean after 1 round) |
| 07 | [07-shuji-intro.md](07-shuji-intro.md) | 先生's first-visit scene in the desk (`#shuji-intro`), `guide.shujiIntro` set with the first card in one save, existing players flagged silently, replay from 手帳 思い出 (`#replay-teacher`) that writes nothing (C7) | 06 | **yes** (desk open/persist path, replay routing) | opus / sonnet | done (`fed5cef`; review clean after 1 round) |
| 08 | [08-first-rank-up.md](08-first-rank-up.md) | `firstClear` from the shuji check; the celebration's `.clear-teacher` block with R1–R3 and the D–S ladder strip (C8) | — (sequenced after 07) | no | sonnet / sonnet | done (`6bc5e99`; review clean after 1 round) |
| 09 | [09-attention-keys.md](09-attention-keys.md) | `attentionKeys`, `unseenKeys` and the 手帳 intro copy in `quests.ts` (C9) | 01 | no | sonnet / sonnet | done (96e0ed1; review clean after 1 round) |
| 10 | [10-notebook-attention.md](10-notebook-attention.md) | 手帳 dot from unseen keys, one wiggle per new key set with the R15 quiet gate, seen-marking on open (one save), first-open intro with わかった (C10) | 07, 09 | **yes** (gating, persists on open, two tabs) | opus / opus | done (ec15d8c; review clean after 2 rounds) |
| 11 | [11-final-verification.md](11-final-verification.md) | README rewritten for tools, 先生 and 手帳; whole-feature browser QA on Chromium and WebKit at three sizes, reduced motion and furigana on/off, stale tab, stored `seeded` save; emulator and screen-reader checks; full command pass | 10 (and 05, 08) | no | sonnet / opus | done (README `c3a4f8b`, record commit follows; no verification fixes; review pending) |
| 12 | [12-verification-fixes.md](12-verification-fixes.md) | Overall-review fixes (README, storage-event tool put-down, nits), simulated-player investigation, user decisions D9–D11 | 11 | no | opus / — | done (`ae16f45`, `b95a110`, `d900a94`, `09c5c8d`; review pending) |

**Execution order.** 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10 → 11.

Why this order: the save (01) comes first so every later step can rely on `guide` and on stored `seeded` plots being repaired. The model change (02) must precede the tool rules (03), which assume no `seeded` stage and no trowel check. The view (04) needs the rules; feedback (05) needs the view's DOM hooks. Part 2 needs the dialogue card (06) before the scene (07); the first rank-up (08) depends on nothing new but shares `copy-check.test.ts` with 07, so it follows. The 手帳 view (10) needs the keys (09) and the 先生 scene's "showing" signal and replay button (07).

**Safe parallel groups.** 06 (`dialogue.ts`, `dialogue-sound.ts`, their tests) and 09 (`quests.ts`, `quests.test.ts`) touch only pure modules and may run alongside 02–05 once 01 is done, provided each engineer keeps to those files (09 must not edit `neighborhood.ts`; 06 must not edit `garden-view.ts`). 08 may run alongside 07 if the two coordinate their one-line additions to `copyFiles` (commit order decides the merge). Everything else is sequential: 02, 03, 04, 05 all edit `plot-board.ts` or `garden-view.ts`; 07 and 10 both edit `main.ts`, `index.html` and `neighborhood.ts`.

**Integration checkpoints.** After 01: a stored v8 save with `seeded` plots loads `reset: false` with them `covered`; `guide` absent, valid and invalid all load. After 02: a fresh game plants with dig, sow, water on the old buttons; no `seeded` is ever produced; first harvest gives 大根. After 03: AC1–AC5 hold for the rules in unit tests. After 04: AC1–AC6, AC13 (keyboard half) and AC14 hold in the browser on both engines. After 07 and 08: AC8 and AC9 hold in the browser. After 10: AC10 and AC11 hold in the browser. After 11: the plan is done.

## Cross-step contracts

Task files copy these unchanged. "Existing" means in the tree at `8a90822`. A step may add exports; it may not rename or change one listed here without updating this index and every consuming task file.

### C1. Guide flags and plot repair (step 01) — `src/progress.ts`, `src/garden.ts`

```ts
// progress.ts
/** One-time guidance (natural-play). Not progress: `isBehind` ignores it. Absent on older saves. */
export interface Guide { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }
interface Progress { /* every existing field */ guide?: Guide }   // optional; validCurrent does not check it; newProgress leaves it absent
export const guideSeenCap = 64;
/** Keeps `shujiIntro`/`notebookIntro` only when `=== true`, `notebookSeen` only when an array of strings with length ≤ guideSeenCap (else the field is dropped, PD3). Unknown keys dropped. Returns undefined when nothing is kept or `value` is not a record. Never throws. */
export function sanitizeGuide(value: unknown): Guide | undefined;
/** Sets a one-time flag. True when it changed (the caller persists once). */
export function setGuideFlag(p: Progress, flag: "shujiIntro" | "notebookIntro"): boolean;
/** Replaces `guide.notebookSeen` with `keys` (deduplicated, order kept, capped to the last guideSeenCap). True when it changed. */
export function markNotebookSeen(p: Progress, keys: readonly string[]): boolean;

// garden.ts
/** Rewrites every stored `seeded` plot to `covered`, every other field kept; the same object when there is none. */
export function normalizePlots(g: Garden): Garden;
```

`sanitize` (in `readSave`) calls `progress.garden = normalizePlots(progress.garden)` and replaces `guide` with `sanitizeGuide(guide)` (deleting the key when undefined; leaving it absent when absent). `validPlot` keeps accepting `stage: "seeded"`. `isBehind` is unchanged and has a test proving it ignores `guide`.

### C2. Garden model after the cover step (step 02) — `src/garden.ts`, `src/plot-board.ts`, `src/catalog.ts`

```ts
export interface Plot { cell: number; stage: "hole" | "covered" | "growing"; /* other fields unchanged */ }
export function sow(p: Progress, cell: number, seed: Seed): boolean;   // hole → covered, sown + 1 (was → seeded)
// cover(): removed.
export function water(g: Garden, cell: number, day: number): { garden: Garden; result: "planted" | "watered" | "none" };  // "float" removed
export function move(p: Progress, from: number, to: number): boolean;   // no owns(p, "trowel") check
export function moveState(p: Progress, cell: number): MoveState;         // plot-board.ts; no owns(p, "trowel") check
```

`validPlot` still accepts a stored `"seeded"` string (C1). `stageLabel` drops its `seeded` case. In `plot-board.ts` (interim, removed in step 04): `BoardAction = "dig" | "fill" | "sow" | "water" | "harvest"`; `Outcome` drops `"covered"` and `"float"`; `cellActions` gives a hole `[sow, fill]` and a covered plot `[water]`. `catalog.grants["quest:first-harvest"] = { items: one("daikon"), acorns: 0, line: rb("むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」") }` (H27). `trowel` stays in `toolIds` and the catalog (`price: null`). Mugi's shop config loses the trowel info row (`shopCopy.trowelHint` removed). もちもの lists こて always, beside じょうろ, and never twice.

### C3. Tool rules (step 03) — `src/plot-board.ts`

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
```

Rules (design §4.2), first match wins for a given `held`:

1. `cellLocked(g, cell)` → `{ hint: "locked" }` for every `held`, `null` included.
2. Ripe (`growing`, growth 4): `harvest(p, cell, day)`; non-null → `"harvested"` for every `held`, `null` included; null (the opening plant before `delivered`) → `{ hint: "openingLocked" }`.
3. `held === null` → `{ hint: "noTool" }` (the view turns it into a selection).
4. Decoration in the cell → `{ hint: "decorated" }`.
5. By `held.tool` and cell state:
   - **trowel**: empty → `dig` (blocked by nothing else; sets `openingCell` when planting and `openingCell === null`) → `"dug"` (`{ hint: "full" }` is not possible here: 12 cells); hole with `cell === fresh` → `{ hint: "freshHole" }`; other hole → `fill` (clears `openingCell` when it was the opening hole while planting) → `"filled"`; covered → `{ hint: "planted" }`; growing < 4 → `moveState`: `ok` → `"lifted"`, `locked` → `{ hint: "openingLocked" }`, `full` → `{ hint: "full" }`.
   - **seed** (kind *k*): empty → `{ hint: "needHole" }`; hole → `sow(p, cell, planting && cell === openingCell ? openingSeed : k)` → `"sown"`, or `{ hint: "needSeed" }` when `sow` refused (no seed of that kind left; unreachable from the view, which puts 種 down at 0); covered or growing → `{ hint: "planted" }`.
   - **can**: empty → `{ hint: "needHole" }`; hole → `{ hint: "needSeed" }`; `opening === "sprout"` and `cell === openingCell` → `markAttempt(p, "sprout", "retried")` → `"puddle"`; covered → `water` → `"plantedOpening"` when planting and it is the opening cell (also sets `opening: "planted"`, `plantedOn: day`), else `"planted"`; growing < 4 not watered today → `"watered"`; growing watered today → `{ hint: "alreadyWatered" }`.

`useTool` goes only through `dig`, `fill`, `sow`, `water`, `harvest`, `markAttempt` and `moveState`. `"lifted"` changes nothing in `p`. `toolTargets` / `toolSuffix` agree with `useTool` (property test). Suffixes (bare kanji, H28 plus PD1): dig `、穴を 掘れる`, sow `、種を まける`, water/planted/plantedOpening/puddle `、水を やれる`, harvested `、収穫 できる`, filled `、埋められる` (PD1, approved 2026-12-05, design D11), lifted `、植え替えられる` (PD1, approved 2026-12-05, design D11).

`suggestion` rows (design §4.4): 1 planting, no opening hole → `{ glow: "trowel", line: "openingDig" }`; 2 planting, opening hole → `{ "seed", "openingSow" }`; 3 planting, opening plot covered → `{ "can", "openingNote" }`; 4 `opening === "sprout"` → `{ null, "opening" }`; 5 a ripe plant that can be harvested → `{ "ripe", "ripe" }`; 6 a plot that `needsWater` (with `gardenRain`) → `{ "can", "water" }`; 7 a hole and a seed owned → `{ "seed", "sow" }`; 8 an empty undecorated cell and a seed owned → `{ "trowel", "dig" }`; 9 no seed owned and `shopOpen` → `{ "shop", "shop" }`; 10 else `{ null, "rest" }`.

`toolCopy` (ruby HTML unless marked bare; Appendix A keys in brackets):

```ts
export const toolCopy = {
  group: "どうぐ",                                                   // [H1] bare, aria
  names: { trowel: "こて", seed: ruby("種","たね"), can: "じょうろ" },   // [H2–H4]
  seedHeld: (name: string, n: number) => `${name}×${n}`,             // [H5]
  pick: { trowel: H6, seed: (name: string) => H7, can: H8 },
  sheet: H9,                                                         // seed sheet label
  dug: H10, freshHole: H11, filled: H12, sown: H13, watered: H14, wateredAll: H15, alreadyWatered: H16,
  needHole: H17 /* = H18 */, needSeed: H17b, planted: H19, openingLocked: H20b, decorated: H21,
  ranOut: (name: string) => H22,
  locked: "まずは 一つ 植えてみよう" (ruby, moved from garden-view's boardCopy.lock, which then refers to it),
  idle: Record<IdleKey, string>,   // openingDig H25a, openingSow H24c, openingNote H25c, opening "" (view uses its opening line), ripe H24a, water H24b, sow H24c, dig H24d, shop H24e, rest H24f
  suffix: { dig, sow, water, harvest, fill, lift },                  // bare, as above
};
```

Hint → line: `needHole` H17, `needSeed` H17b, `freshHole` H11, `alreadyWatered` H16, `planted` H19, `decorated` H21, `locked` `toolCopy.locked`, `openingLocked` H20b, `full` existing `moveCopy.full`, `noTool` none (selection). `export function hintLine(h: Hint): string | null` returns these.

### C4. Garden view on tools (step 04) — `src/garden-view.ts`, `src/style.css`

View state (in memory only): `held: Held`, `fresh: number | null`, existing `selected`, `picking`, `moving`, decoration modes. `held` and `fresh` reset on a new day, on leaving the garden (`leave()`), and when `persist()` adopted another tab's save.

DOM hooks (QA scripts rely on them):

- Tool bar `<div class="tool-bar" role="group" aria-label="どうぐ">` directly after the board and before `#board-status`; shown from `planting` on, absent during `choose`; present but every button `disabled` in move or placement mode.
- Tool buttons `button.tool[data-tool="trowel|seed|can"]` with `aria-pressed="true|false"`, `data-held` on the held one, `data-suggested` on the glowing one; each ≥ 56 × 56 px with a 32 px sprite (`trowel.png`, the seed art, `watering_can.png`) above a one-word label (`toolCopy.names`, or `seedHeld` while a seed is held).
- スプリンクラー: the existing `button[data-sprinkler]`, moved into the bar, no `aria-pressed`; shown only when owned and something is waterable; a tap puts any held tool down first.
- Board `.board` gets `data-tool="trowel|seed|can"` while a tool is held. Cells `button.cell[data-cell]` get `data-tool-target` when in `toolTargets`, and their `aria-label` ends with `toolSuffix`. Ripe cells get `data-ripe` when `suggestion.glow === "ripe"`. The 納屋 button `[data-shop]` gets `data-suggested` when `glow === "shop"`.
- Status line `#board-status` (live region, kept across refreshes) shows, in priority: a pending result or hint line; else the held tool's pick line; else (nothing held, nothing selected) `toolCopy.idle[suggestion.line]` (the opening's own line for `"opening"`); else the selected cell's status.
- Seed sheet: the existing picker (`button[data-pick]`, `[data-board-close]`), labelled `toolCopy.sheet`. It opens when 種 is tapped while not held and more than one kind is owned, or none is owned (no-seeds line and shop pointer). One kind: held at once. While `planting`, 種 picks up `openingSeed` at once (PD16).
- `animate(cell, kind)` keeps `"dig" | "water" | "bounce"` in this step; step 05 extends it.

Flow (design §5.3): tool tap (guarded) → toggle/swap `held`; cell tap with `held === null` and not ripe → `select(cell)` (unguarded); any other cell tap → `guard.allow()` → `useTool`. Hint → line + no persist. `"lifted"` → `moving = cell`, focus やめる, no persist. Change → `persist()` once → if adopted, stop (held put down) → line, refresh, animate, focus the cell; `fresh = outcome === "dug" ? cell : null` (also cleared on a hint); seed count 0 → `held = null`, line `toolCopy.ranOut`; `"plantedOpening"` → `deps.complete("plant", "")` as today; `"puddle"` → the existing puddle path; `"harvested"` → `harvestLine` + gain + first-harvest grant card, focus stays on the cell, `held` stays. Escape order: move, placement, decoration sheet, seed sheet, then put the held tool down. Removed: `act`, `cellActions`, `BoardAction`, `Outcome`, `harvestLabels`, `labels.sow`/`cover`/`dig`/`fill`, `moveButton` (lift is こて), the plot action row; `cellButtons` returns decoration buttons only (飾る, 動かす, しまう).

### C5. Tool feedback (step 05) — `src/garden-view.ts`, `src/style.css`

`animate(cell, kind: "dig" | "fill" | "sow" | "water" | "harvest" | "bounce" | "shake")`, each 200–520 ms, nothing under reduced motion, final state drawn either way (design §4.3 table). Wrong-tool hint: `shake` on the cell and the right tool gets `data-hinted` for 2 s. `data-suggested` pulses twice (1.2 s) when it first appears for a state, then a static ring. `data-ripe` cells bounce once per new ripe set plus a static sparkle. Cursor: `@media (hover: hover) and (pointer: fine) { .board[data-tool="…"] .cell { cursor: url(<sprite>) 8 24, pointer } }`. No new sprites (PD9).

### C6. Dialogue card (step 06) — `src/dialogue.ts`, `src/dialogue-sound.ts`

```ts
export type Speaker = "mugi" | "pup" | "teacher";
export interface Line { speaker: Speaker; line: string }
export const mugiGreeting: readonly Line[];             // unchanged content
export const teacherIntro: readonly Line[];             // S1–S6, all speaker "teacher", ruby HTML
export const teacherCopy: { name: string; start: string; back: string };  // S0 先生(せんせい), S7 はじめる, 戻(もど)る
export interface DialogueOpts {
  last: string;                                  // the last page's next label
  pupLabel: string;                              // the pup's nameplate
  illustration?: string;                         // HTML inserted (aria-hidden) above the line
  actions?: { next: string; skip: string };      // data-action values; default "dialogue-next" / "dialogue-skip"
}
export function dialogueCard(script: readonly Line[], index: number, opts: DialogueOpts): string;
export function greetingCard(index: number, replaying: boolean, pupLabel: string): string;  // byte-identical output to today
```

Nameplates: mugi むぎ, pup `pupLabel`, teacher `teacherCopy.name`. Non-last pages say `次(つぎ)へ`. `data-speaker` carries the speaker. The skip button keeps `aria-label="会話を スキップ"` and `>>`. `dialogue-sound.ts`: the `teacher` cue plays nothing (PD5).

### C7. 習字 first-visit scene (step 07) — `src/brush-desk.ts`, `src/minigames/shuji.ts`, `src/main.ts`, `index.html`

```ts
// minigames/shuji.ts (pure)
/** The scene is due: no flag, no 習字 work (srs.done === 0 and no ranks.shuji entry). */
export function shujiIntroDue(p: Progress): boolean;
```

- Desk markup gains `<section id="shuji-intro" class="shuji-intro" hidden>` in place of the おけいこ card (card and wall hidden while it shows; heading visible; tabs visible and `disabled`, PD6). It renders `dialogueCard(teacherIntro, page, { last, pupLabel, illustration, actions: { next: "shuji-intro-next", skip: "shuji-intro-skip" } })`; page 3 (index 2) has the ladder illustration: five `<span class="rank-medal">` D C B A S in a row, `aria-hidden="true"` (PD4). `last` is `teacherCopy.start`, or `teacherCopy.back` in a replay. Each page tap shows the next page and focuses its button.
- **Arrival.** `goTo("brush")` (and quest `follow`) with `shujiIntroDue(p)`: `place = "brush"` is persisted once and the scene shows from page 1; no card is opened. Without `shujiIntroDue` and no flag: `setGuideFlag(p, "shujiIntro")` and `shujiView.open(target)` in the **same** single persist. With the flag: unchanged.
- **Ending.** Last page or >> (not a replay): `setGuideFlag(p, "shujiIntro")` and the desk opens the next card through the same path as `shujiView.open("study")`, one persist in total; focus `#card-heading`. A reload mid-scene restarts at page 1.
- **Replay.** `#replay-teacher` (index.html, in 思い出 beside `#replay-mugi`, text S8 `先生(せんせい)の お話(はなし)を 聞(き)く`), shown once `guide.shujiIntro` is set. It closes 手帳 and shows the desk with the scene in replay mode (main.ts view state `teacherReplay: number | null`, like `greetingReplay`); `progress.place` is not changed and nothing is written. The last page (戻る) or >> ends it and returns as `returnFromReplay` does (focus the visible 手帳 button, restore scroll).
- **Showing signal.** `main.ts` exposes, for step 10, `const teacherSceneShowing = (): boolean` true while the scene (first visit or replay) is on screen.

### C8. First rank-up note (step 08) — `src/clear-celebration.ts`, `src/minigames/shuji.ts`

```ts
export interface ClearCelebration { /* existing fields */ firstClear: boolean }
export function celebration(result: AttemptResult, visit: Visit, shown: { kanji: boolean }, firstClear?: boolean): ClearCelebration | null;  // default false
export interface PanelContent { /* existing fields */ teacher: string }   // "" unless c.firstClear
export const celebrationCopy: { /* existing */ teacher: { lines: readonly [R1, R2, R3]; ladderLabel: (rank: PracticeRank) => string /* R4, bare */ } };
```

`firstClear` is computed in the okeiko `check()` before the attempt: every value of `deps.current().ranks.shuji` has `cleared === 0` (an empty record counts). The panel inserts `<div class="clear-teacher">` between `.clear-head` and `.clear-choices`: a 32 px `brush_teacher` sprite (`alt=""`), R1–R3 as paragraphs, and `<div class="clear-ladder" role="img" aria-label="ランク D、C、B、A、S。今は {R}">` with five `.rank-medal` spans, the cleared one `data-lit`. Nothing is saved; the panel's accessible name and choices are unchanged.

### C9. Attention keys (step 09) — `src/quests.ts`

```ts
/** One stable key per open `new` entry of quests(p, day), in list order (design §4.9). */
export function attentionKeys(p: Progress, day: number): string[];
/** attentionKeys minus p.guide?.notebookSeen. */
export function unseenKeys(p: Progress, day: number): string[];
export const questCopy: { /* existing */ intro: { lines: readonly [N1, N2, N3]; ok: string /* N4 わかった */ } };
```

Keys: mugi/plant/paint/studio/shop → the id; sprout → `sprout`; park → `park:1` before `evidence.parkClosed`, `park:2` after; brush → `brush@{day}`; garden → `garden@{day}:water` when a plot needs water, else `garden@{day}:ripe`; memo → `memo@{day}`; trial → `trial:{trials[trialId]?.runs ?? 0}`; homework → `homework@{errand.createdOn}`; river → `river:buy-rod` / `river:try`. `hasNewQuest` stays exported and unchanged.

### C10. 手帳 attention and first open (step 10) — `src/neighborhood.ts`, `src/neighborhood.css`, `src/main.ts`, `index.html`

- `mountNeighborhood(…, placeFront = () => {}, quiet: () => boolean = () => false)`: `quiet` is main's R15 gate (onboarding step shown, `!introSeen` or move-in replay, Mugi's greeting or its replay, `!isStreetOpen(p.garden)`, `teacherSceneShowing()`, any `dialog[open]`, reduced motion).
- Dot: `[data-open-notebook]` gets `.has-new` and the existing aria label when `unseenKeys(p, day).length > 0` (not `hasNewQuest`).
- Wiggle: in `refreshNotebook`, when an unseen key is not in the in-memory `wiggled` set and `!quiet()`, schedule (600 ms, one pending timer) adding `.attention` to the visible 手帳 button (re-checking `quiet()` then); add those keys to `wiggled`; remove `.attention` on `animationend`. CSS keyframe 900 ms (flash to the dot colour twice, rotate ±8° three cycles); none under reduced motion.
- Open: `markNotebookSeen(p, attentionKeys(p, day))` and one `persist()` when it changed; the dot clears.
- First open: `<div id="notebook-intro" class="notebook-intro" hidden>` above 「今 やる こと」 in `index.html` with N1–N3 (first line `tabindex="-1"`, focused when shown) and `<button type="button" data-notebook-intro-ok>` N4. Shown while `!guide.notebookIntro`. わかった hides it, `setGuideFlag(p, "notebookIntro")`, one persist, focus the first quest row or the heading. Closing the dialog while it shows does the same flag and persist.
- `#replay-teacher` visibility (`guide.shujiIntro`) is set in `renderNotebook` (step 07 adds the line).

## Requirement mapping

| Req / AC | Steps |
| --- | --- |
| R1 tool bar | 03 (rules), 04 |
| R2 tool use and hints | 03, 04, 05 (shake) |
| R3 no cover step | 02, 04 |
| R4 harvest by tapping | 03, 04 |
| R5 held tool visible | 03 (targets, suffix), 04 (pressed, targets), 05 (animations, cursor) |
| R6 what next | 03 (`suggestion`), 04 (idle line, glow), 05 (pulse) |
| R7 opening with tools | 02, 03, 04, 11 |
| R8 saves keep working | 01, 02 |
| R9 decorations and sprinkler | 02 (`move`), 03, 04 |
| R10 first-visit scene | 06, 07 |
| R11 first rank-up note | 08 |
| R12 replay | 07 |
| R13 attention | 09, 10 |
| R14 seen | 01 (`markNotebookSeen`), 09, 10 |
| R15 quiet times | 07 (showing signal), 10 |
| R16 first open | 01 (`setGuideFlag`), 09 (copy), 10 |
| R17 copy | every step with copy; 11 checks |
| R18 accessibility | 04, 05, 07, 08, 10, 11 |
| R19 two tabs and taps | 01, 04, 10, 11 |
| AC1 | 03, 04, 11 · **AC2** 02, 04 · **AC3** 03, 04 · **AC4** 03, 04 · **AC5** 03, 04 · **AC6** 02, 03, 04, 11 · **AC7** 01, 02 · **AC8** 07, 11 · **AC9** 08, 11 · **AC10** 09, 10, 11 · **AC11** 10, 11 · **AC12** every step, 11 · **AC13** 04, 05, 11 · **AC14** 04, 11 |

## Completion criteria (whole plan)

- `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` and `npm run content:check` pass. `npm run content:release-check` exits 1 listing provisional items, as before.
- Step 11's browser QA passes on mobile Chromium and WebKit at 390 × 844, 375 × 667 and 320 × 568, reduced motion on and off, furigana on and off.
- `saveVersion` is still 8, and the AC7 save loads `reset: false`.
- Every step row is `done` with its commit hash, and the planner defaults below are accepted or overridden.
- Outside this plan (coordinator's QA phase and the user): the `qa` and `simulated-user` passes (a first-time child persona planting with tools alone), and the user's own phone.

## Planner defaults and open questions

None blocks. Each step proceeds on the stated default unless the coordinator decides otherwise.

| PD | Issue (design ref) | Default used | Steps |
| --- | --- | --- | --- |
| PD1 | AC4 wants every target cell's name to end with what the tool does there, but H28 has no suffix for fill (こて on an old hole) or lift (こて on a growing plant). | Add two suffixes, `、埋められる` and `、植え替えられる` (bare kanji, aria only). Approved by the user 2026-12-05 (design D11, H28). | 03, 04 |
| PD2 | `toolTargets`/`toolSuffix` (§5.2) have no `fresh`, but a fresh hole answers こて with a hint. | Both take an optional `fresh` (default null), so a just-dug hole is not marked as a こて target. | 03, 04 |
| PD3 | §5.6 "a string array of at most 64 entries. Anything else is dropped." | A `notebookSeen` that is not an array of strings, or is longer than 64, is dropped (field only; other flags kept). `markNotebookSeen` itself caps at 64. | 01 |
| PD4 | §4.7 says "the ladder pages"; Appendix A marks only S3 "(ladder shown)". | The ladder illustration is on page 3 only. | 07 |
| PD5 | §5.4 "maps teacher to the existing voice blip, or to none if it has no teacher voice". There is no teacher voice. | `teacher` plays nothing; no new notes. | 06 |
| PD6 | §4.7 "The desk heading and tabs stay visible" during the scene; what a tab tap does is not said. | Tabs stay visible and are `disabled` while the scene shows. | 07 |
| PD7 | §7 says view tests in jsdom; the project has none (`vitest` environment `node`). | View tests use stub containers (`garden-view-adopt.test.ts` pattern) or HTML strings. No new dependency. | 04, 07, 08, 10 |
| PD8 | §5.1 lists README. | README is rewritten once, in step 11, after behaviour is final. | 11 |
| PD9 | §5.8 optional art. | No new sprites. | 05 |
| PD10 | AC7 needs a stored v8 save with a `seeded` plot, which the game cannot produce after step 02. | The fixture is a save built by the game's own actions with one plot's `stage` then set to `"seeded"` (the only hand edit), documented in the fixture. | 01 |
| PD11 | Each step must be committable with the suite green, but the tool view comes in step 04. | Step 02 keeps the old button row working without the cover step (dig, sow, water), so the game is playable between 02 and 04. | 02 |
| PD12 | §4.9: seen-marking on open is "one save"; the intro flag is set later by わかった or close. | Two separate actions, one persist each. | 10 |
| PD13 | §4.4 row 5 "the plant itself glows". | Ripe cells get `data-ripe` (static sparkle; bounce once per new ripe set in step 05). | 03, 04, 05 |
| PD14 | Where S8 lives. | Static ruby text in `index.html` (`#replay-teacher`), as `#replay-mugi` is. | 07 |
| PD15 | R15's gate needs main's state inside `neighborhood.ts`. | A `quiet` callback parameter (C10). | 10 |
| PD16 | §4.1 sheet "With one kind it is picked up at once", but during `planting` both packets are owned and the opening sows `openingSeed` anyway. | While `planting`, tapping 種 picks up `openingSeed` at once (no sheet). | 04 |
| PD17 | Old saves with `harvested > 0` but no `quest:first-harvest` grant. | They are owed the new contents (大根) through `owedGrants`, as the design says; saves that hold the grant keep their `trowel`. | 02 |

## Follow-ups (out of this plan)

- Design §6.3 hooks (`kentei-drills`, `seasons-and-events`) and §6.4 suggestions (map pin wiggle, first visits elsewhere, a single お話を 見る list).
- Optional art (§5.8): `plot_sow`, `watering_can_pour`, a 64 px `brush_teacher`.

## For implementers

Update your step's **Status** and commit hash in the table above (and nothing else here). Record evidence (runlog IDs), deviations and blockers in your task file's **Execution record**. Put anything that accumulates across steps in [log.md](log.md).
