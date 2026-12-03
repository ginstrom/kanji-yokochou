# Step 20: Direct grants and back pay

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.5 (direct grants), §5.7, §5.8, §5.11, §8 (A6, A7), §A.4 · [Architecture](../../architecture/minigame-progression.md) §5.5 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 20.** Give quest and badge rewards directly, once per stable grant ID (design D5, R21): seeds for delivering the seedling and for the painter's order, the こて (trowel) on the first harvest, and the unique はなまるの ちょうちん decoration for passing the trial. Add `backPay(p, day)`, which grants once whatever an existing save already earned (rank tiers, finished quests, the badge), and Mugi's one-time letter note at the garden listing what arrived. After this step a save with 雨 at B loads, receives the D, C and B rank grants once, and shows the note once. Nothing in the 級 gate changes.

## 2. Requirements and context

- **R21.** Quest and rank rewards are granted directly, once per stable grant ID (D5). This includes back pay: a save that already holds a rank or a finished quest receives its grant once, with a short note.
- **AC9 (this step's part).** Loading a save with 雨 at B pays the D, C and B rank grants once and shows the back-pay note once. Reloading, a second load in another tab, or a later day pays nothing more and does not show the note again.
- **Design §4.5 direct grants** (each fires once, by stable ID; copy from §A.4, all `provisional`):

| Grant ID | When | Gives | Line |
| --- | --- | --- | --- |
| `story:first-packets` (slice 3, step 16/17, exists) | first packet chosen | the chosen seed ×1 and the other ×1 | 「もう 一つの 袋は ポケットに 入れたよ。」 |
| `quest:sprout` | seedling delivered | 花(はな) ×1, こまつな ×1 | むぎ「お礼(れい)に、種(たね)を どうぞ。」 |
| `quest:paint` | painter's order done | 赤い花 ×1 (`red-flower`) | ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」 |
| `quest:first-harvest` | first harvest | こて (`trowel`) | むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」 |
| `badge:collar-10` | trial passed (recorded only; the badge logic is unchanged) | ちょうちん「花丸」 (`lantern-hanamaru`, unique decoration) | 先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」 |
| `quest:park` | raincoat earned (recorded only) | — | — |
| `rank:shuji:{字}:{R}` (step 19, exists) | a 習字 tier cleared | どんぐり D 3, C 5, B 8, A 12, S 20 | 「{字} {R} クリア！ +{n}」 |

- **Grant cards.** Grants appear as a small card in the place where they happen (garden for `quest:sprout` and `quest:first-harvest`, the paint stall for `quest:paint`). A grant that arrives while the player is elsewhere (back pay, including the collar lantern) waits as a note at the garden: 「むぎからの お手紙：これまで がんばった 分、とって おいたよ。」, listing what arrived, shown once.
- **Design §5.7 `backPay`.** On load (slice 4): for each held rank tier, story beat and badge, call `grant`; if anything was new, queue the one-time note. Per PD6 the note flag is the saved field `notes.backPay: number | null` (added in v5 by step 16): set to the back-pay day when `backPay` granted anything, cleared to `null` once the note has been shown.
- **A6.** Rank grants pay どんぐり only; the trial pass gives one unique decoration and remains the only 級 gate.
- **A7.** Back pay applies to rank tiers and to `quest:sprout` / `quest:paint` for existing saves, once, with one note. (The v4 migration seeded `quest:park` and `badge:collar-10` when held; the v5 migration seeded `story:first-packets`; rank grants, `quest:sprout` and `quest:paint` were deliberately not seeded so this step back-pays them.)
- **Planner defaults** (index "Planner defaults"):
  - **PD2.** Ranks already saved are kept as they are, including B/A/S earned by tracing before the なぞり cap (user decision Q1). Back pay pays every saved tier; rank records do not store the mode.
  - **PD6.** `notes: { backPay: number | null }` lives in v5 (step 16); this step only reads and writes it.
  - **PD12.** `trial.ts` must not import `rewards.ts`. The `badge:collar-10` grant fires through `backPay`, which runs on load, on day change and when leaving the trial view. A new pass is therefore granted when the player leaves the trial, and the teacher's line 「お祝いの ちょうちんだよ。」 is shown on the next map or garden render (as a grant card, or inside Mugi's letter note when other back pay arrives at the same time).
- **Trial isolation (shared constraint).** `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`. `startRun`, `answerItem`, `finishRun`, `passes` and `grantCollar` read none of `srs`, `ranks`, `wallet`, `grants`, `inventory`, `placements`. Granting the lantern never affects `badges`, `chapter` or the trial records.
- **Two tabs.** `isBehind` (step 02) already adopts the stored save when it holds a grant ID this tab lacks or a higher `wallet.earned`. Every grant here goes through `grant()`, so a second tab can never duplicate a grant, its どんぐり or its item.

## 3. Dependencies and prerequisites

- **Step 19 (done before this).** `earn`, `balance` in `rewards.ts`; rank clears in `play.ts` `attempt` call `grant(p, \`rank:shuji:${k}:${R}\`, day)`, which pays `rates.rank[R]` どんぐり; the balance displays and the 「+n」 pop exist in 習字, the garden and (later) the shop.
- **Step 18.** `harvest(p, cell, day)` in `garden.ts` and the harvest UI in `garden-view.ts`; `garden.harvested` counts harvests.
- **Step 16.** Garden v5 and save v5 with `placements` and `notes: { backPay: number | null }`.
- **Step 15.** `grant`, `grantSpec`, `owns`, `seedCount`, `addSeeds`, `takeSeed`; `story:first-packets` already specified.
- **Step 14.** `garden-view.ts` (`mountGarden`, contract C12).
- **Step 02.** `grants: Partial<Record<GrantId, number>>`, `GrantId`, `validGrantId`, `isBehind` grant rule; v4 migration seeds `quest:park` and `badge:collar-10`.

Contracts consumed (copied from the index unchanged):

**C13 (catalog and rewards), `src/catalog.ts`, `src/rewards.ts`:**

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
```

`rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`.

**C3 (IDs), `src/catalog.ts`:**

```ts
export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export function validGrantId(id: string): id is GrantId;
```

**C14 (save v5 part), `src/progress.ts`:**

```ts
// Progress v5 = v4 with version: 5, garden: Garden (v5), plus
placements: { garden: Partial<Record<number, DecorationId>>; front: Partial<Record<FrontSpot, DecorationId>> };
notes: { backPay: number | null };
```

**C2 (ranks), `src/ranks.ts`:** `practiceRanks = ["D", "C", "B", "A", "S"]`, `RankProgress { cleared; best }`, `Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }`, `rankOf(ranks, game, kanji)`. A kanji with `cleared = n` holds tiers `practiceRanks[0 .. n−1]`.

**Existing code (inspect before editing):** `src/main.ts` `complete(id, message)` finishes scenes (`sprout` delivery and `paint` completion pass through `handleSceneAction`), `resumeVisit()` runs on load and in `refreshDay()` and in the `storage` listener; the trial view's `leave` callback (in the `mountTrial` deps) returns to the map. `trial.ts` `grantCollar` sets `badges["collar-10"]`. `src/quests.ts` derives `sprout` and `paint` done-states from `evidence.sprout` / `evidence.paint` (use the same facts in `backPay`).

## 4. Scope and implementation guidance

### Grant specs (`catalog.ts`)

Extend `grantSpec` (step 15 already handles `story:first-packets`; step 19 handles `rank:` grants) with:

| Grant ID | `items` | `acorns` | `line` (§A.4, ruby via `ruby()`) |
| --- | --- | --- | --- |
| `quest:sprout` | `flower` ×1, `komatsuna` ×1 | 0 | むぎ「お礼(れい)に、種(たね)を どうぞ。」 |
| `quest:paint` | `red-flower` ×1 | 0 | ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」 |
| `quest:first-harvest` | `trowel` ×1 | 0 | むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」 |
| `badge:collar-10` | `lantern-hanamaru` ×1 | 0 | 先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」 |
| `quest:park` | — | 0 | `null` (recorded only) |

Unique items (tools, decorations) are added once; `grant` already refuses a granted ID, so a unique item can never be duplicated. The `lantern-hanamaru` catalog entry (unique decoration, `price: null`, name 「花丸の ちょうちん」) must have its art.

### Fire points

| Grant | Where | Notes |
| --- | --- | --- |
| `quest:sprout` | after `complete("sprout")` delivers the seedling (garden view / `main.ts`) | grant card in the garden action area, below the delivered line |
| `quest:paint` | after `complete("paint")` succeeds on the painter's order | grant card at the paint stall under 「ぴったり！ ペンキを わけて もらったよ。」 |
| `quest:first-harvest` | in the harvest handler when `garden.harvested` becomes 1 (call `grant` after `harvest`) | grant card in the garden; the trowel is then in もちもの |
| `badge:collar-10` | `backPay` only (PD12) | never from `trial.ts` |
| everything already earned | `backPay` | see below |

Each fire point calls `grant(p, id, day)` and persists once with the action that caused it (the same `persist()`), so grant and action land in one write.

### `backPay(p, day): GrantId[]` (`rewards.ts`)

- Collect candidate IDs: every held rank tier `rank:shuji:{字}:{R}` for each kanji in `ranks.shuji` and each `R` in `practiceRanks.slice(0, cleared)` (PD2: saved tiers pay, whatever mode earned them); `quest:sprout` when `evidence.sprout` exists; `quest:paint` when `evidence.paint` exists; `quest:park` when `raincoat.earned`; `badge:collar-10` when `badges["collar-10"]` is held; `quest:first-harvest` when `garden.harvested > 0`.
- Call `grant` for each in a fixed order (ranks in ledger then tier order, then quests, then badge); return the IDs that were newly granted. If the list is non-empty, set `notes.backPay = day`.
- Pure and idempotent: a second call on the same progress returns `[]` and leaves it byte-identical.
- `backPay` imports no runtime code from `garden.ts`, `trial.ts` or `quests.ts`; it reads `Progress` fields directly (move a small shared predicate if needed, but do not import `quests.ts` into `rewards.ts`).

### Wiring (`main.ts`, `garden-view.ts`)

- Call `backPay(progress, day)` in `resumeVisit()` (so load, day change and the `storage` adoption path all run it) and in the trial view's `leave` callback before `showMap()`. Persist when it returned anything (one write; `resumeVisit` already persists when it reports a change — make it report back pay too).
- **Mugi's letter note.** While `notes.backPay !== null`, the garden shows a card at the top of the action area: 「むぎからの お手紙：これまで がんばった 分、とって おいたよ。」 followed by the list of what arrived (item names with counts; どんぐり total for rank tiers, e.g. 「どんぐり 16」; the teacher's lantern line when `badge:collar-10` is among them). To list the arrivals, use the `grants` entries whose day equals `notes.backPay`. The card is shown once: rendering it clears `notes.backPay` to `null` and persists. No close button is needed; the note simply does not render next time. Role `status`, ruby on kanji, reduced-motion instant.
- **Collar lantern outside the garden.** If `backPay` granted `badge:collar-10` on leaving the trial, show the teacher line once on the map's status area as well as listing it in the garden note (PD12). Keep it simple: the garden note is the required surface; the map line is the immediate acknowledgement.
- Grant cards for in-place grants use the same small card style (one line, item sprite 24 px, the speaker line). The どんぐり pop from step 19 is reused when a grant pays どんぐり.

### Art

- `art/lantern_hanamaru.sprite.toml` → `src/assets/sprites/lantern_hanamaru.png` (decoration, 24 × 32, palette from `art/palette.toml`, nearest-neighbour), if step 15 or 19 did not already add it; trowel art (`art/trowel.sprite.toml`) likewise if missing. `npm run sprites` then `npm run sprites:check`. If an item has no final art yet, use a labelled placeholder sprite (PD15) and note it in the execution record.

### Invariants and exclusions

- Every reward path goes through `grant`; no code adds a seed, tool or decoration for these events by any other route.
- `trial.ts`, `grantCollar`, `passes` and the badge logic are unchanged; no new imports in `trial.ts`.
- No new save fields (uses `grants` and `notes.backPay` from steps 02 and 16).
- Out of scope: the shop (step 21), using the trowel (step 22), placing the lantern (step 23).

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day`, fixtures in `src/test-support/fixtures/saves.ts`).

**Unit tests (`src/rewards.test.ts`, `src/catalog.test.ts`, garden/main wiring tests where pure):**

- `grantSpec` returns the table above for each new ID; `quest:park` has no items and a `null` line.
- `grant(p, "quest:sprout", d)` adds one はな and one こまつな and records `grants["quest:sprout"] = d`; a second call returns `null` and changes nothing.
- `quest:first-harvest` adds `trowel` once; `badge:collar-10` adds `lantern-hanamaru` once; `owns` is true afterwards.
- **AC9 back pay.** A v3 fixture with 雨 at B (cleared 3), loaded through `readSave` to v5 and then `backPay(p, day)`: returns `rank:shuji:雨:D`, `rank:shuji:雨:C`, `rank:shuji:雨:B` (plus any quests the fixture finished); `wallet.earned` rises by 3 + 5 + 8 = 16; `notes.backPay === day`. A second `backPay` returns `[]` and the save is byte-identical.
- A save with B/A/S earned before the なぞり cap pays every saved tier (PD2).
- Back pay for `quest:sprout` and `quest:paint` on a delivered, painted fixture; `badge:collar-10` back pay on a passed-badge fixture gives the lantern once (and the v4-seeded `badge:collar-10` grant: if a migrated save already has the ID recorded, the lantern was never given; handle this by checking `owns` — **decide and record**: the plan default is that a seeded `badge:collar-10` without the lantern in `inventory` is completed by `backPay` adding the lantern once, keyed by `owns(p, "lantern-hanamaru")`, so no badge holder misses it).
- Note shown once: rendering logic (or a pure `takeBackPayNote(p): GrantId[]` helper) returns the list once and clears `notes.backPay`.
- Two tabs: tab A back-pays and saves; tab B (stale, without the grants) calls `saveUnlessBehind` → adopts the stored save; grant count and `wallet.earned` are unchanged.
- Trial isolation: `trial.ts` source has no import from `rewards`, `catalog`, `garden`, `scheduler`, `ranks` or `play` (static test), and a run through `startRun`/`answerItem`/`finishRun` with and without grants and inventory leaves `trial`, `trials`, `badges`, `chapter`, `errand` byte-identical.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "20 engineer" -- npm test
$R run --label "20 engineer" -- npm run check
$R run --label "20 engineer" -- npm run build
$R run --label "20 engineer" -- npm run sprites:check
$R run --label "20 engineer" -- npm run content:check
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script under `$(git rev-parse --git-common-dir)/orchestrator/step20-qa.mjs`, mobile Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, against `npm run preview` after `npm run build`; stop the server afterwards):

1. Seed a v3 save with 雨 at B, sprout delivered and the paint order done into `localStorage["kanji-no-sanpo:save"]`; load; go to the garden: Mugi's letter shows once with the seeds and 「どんぐり 16」; balance shows 16 more; reload: no letter, same balance.
2. Fresh play: deliver the seedling → grant card with むぎ「お礼に、種を どうぞ。」, seeds in もちもの.
3. Harvest a ripe plot for the first time (seed a save with a growth-4 plot) → こて grant card; trowel in もちもの; a second harvest gives no card.
4. Seed a save with an active trial one answer from passing (or a passed badge without the lantern), leave the trial → teacher line, lantern in もちもの; leaving again grants nothing.
5. Two tabs on the same save: load both, both back-pay; the stored save holds each grant once.
6. Reduced motion on: cards appear without animation. No horizontal scroll at 320 px.

## 6. Completion criteria

- [ ] `grantSpec` covers `quest:sprout`, `quest:paint`, `quest:first-harvest`, `badge:collar-10`, `quest:park` exactly as in §4.5; `backPay` exported per C13.
- [ ] Fire points for sprout, paint and first harvest grant once with their cards; the collar lantern arrives through `backPay` only (PD12); `trial.ts` unchanged in imports and behaviour.
- [ ] AC9 back-pay part passes in unit tests and the browser: 雨 at B pays D, C, B once; the note shows once.
- [ ] Two-tab and idempotence tests pass; lantern (and trowel) sprites pass `sprites:check`.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` pass (runlog IDs recorded); browser check passes on Chromium and WebKit at both sizes.
- [ ] Index row 20 set to `done` with the commit hash; commit `Step 20: Direct grants and back pay`.

## 7. Execution record

Engineer: sonnet. All commands through runlog (label "20 engineer").

**Built.** `backPay` and `takeBackPayNote` in `src/rewards.ts`; `src/grant-view.ts` (grant card, Mugi's letter); fire points for `quest:sprout` and `quest:first-harvest` in `src/garden-view.ts`, `quest:paint` in `src/main.ts` `complete`; `backPay` in `resumeVisit()` and in the trial view's `leave`; teacher line on the map via new `neighborhood.speakHtml`; trowel and はなまるの ちょうちん icon sprites (16 x 16 `icon` canvas, not the 24 x 32 of the task text, to match the catalog's other icons); step 19 review items (inner `role="status"` dropped from `balance-view.ts`; `acorns: 0` asserted on the five capped checks in `shuji.test.ts`; the play.test.ts capped path already had it).

**Runs.** Tests 981 passed (#1064); check #1065; build #1066; sprites:check #1062; content:check #1063. Browser `.git/orchestrator/step20-qa.mjs` (fixtures `step20-fixtures.json`): Chromium #1060 201/201, WebKit via awake.sh #1061 201/201, each at 390 x 844 and 320 x 568, reduced motion on and off. Screenshots in the scratchpad `step20/`. Covered: back pay on a v4 save and a step-19-era v5 save (letter once, 36 どんぐり, seeds, lantern, trowel; reload and second load write nothing), sprout, paint, first harvest (double tap, second harvest no card), trial pass then leave (lantern, map line, garden letter, reload), two tabs (both back-pay from the old save; stale tab holding an unshown note adopts instead of re-showing it).

**Decisions and deviations.**
1. `saveVersion` stays 5: no new fields; `grants`, `inventory` and `notes.backPay` are already valid in v5, and an older v5 build reads a step-20 save unchanged.
2. A migrated `badge:collar-10` grant without the lantern is completed by `backPay` (lantern added once, keyed by `owns`) and restamped to the back-pay day so the letter lists it.
3. `quest:park` is recorded only and never raises the letter (note is queued only when a granted item or どんぐり exists). Spec said any new grant.
4. A pending unseen `notes.backPay` keeps its earlier day when more back pay arrives; the letter lists grants since that day, leaving out `story:` grants.
5. `isBehind` gained two rules: stored inventory holds a tool or decoration this tab lacks, and a tab holding a note whose grants (same days) the stored save already has while the stored note is cleared (shown in another tab).
6. The letter is drawn in the garden once, clears the flag and persists after the draw; it disappears when the player leaves the garden.
7. Letter lists only the teacher's line (the quest lines show on in-place cards); rank grants appear as one total, so no 習字 kanji can reach the letter (unit-tested).
8. No new buttons, so no new tap guard; double taps on deliver, submit, harvest and leave are safe through `grant` idempotence (browser-checked).

**Review round 1 (found 2 blocking, 3 non-blocking; all fixed, label "20 engineer r2").**
- B1: `isBehind` no longer has the shown-elsewhere rule. `saveUnlessBehind` now clears this tab's note when the stored save has no note and already holds every grant it lists (lantern included), then saves normally; a stale tab's grading and sowing are kept (test in `rewards.test.ts`). N2 (midnight) is gone with it: the check uses grant presence, not days (test).
- B2: the teacher line goes to a new visible `#map-say` status line in `#map-view` (`neighborhood.speakHtml`), kept until the child moves on (`speak`, called by `goTo`). The QA check asserts it is visible, a status region and inside the viewport.
- N1: `notes.backPayIds` (optional, still v5, validated) records exactly what back pay granted; the letter lists those and nothing earned in play, each item once (tests, incl. the trowel case). No kanji reaches the letter.
- N3: comment and test pin that rule 5a assumes the inventory only grows; index C14 note added.
- Runs: tests 984 (#1085), check #1086, build #1089, sprites:check #1087, content:check #1088; step20-qa Chromium #1083 and WebKit #1084 (awake.sh), both ALL PASSED at both sizes.

