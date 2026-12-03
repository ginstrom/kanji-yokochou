# Step 19: どんぐり earning and balance

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) R19, R21, §4.1 (つぎへ feedback), §4.4 (harvest), §4.5 (balance), §5.3, §5.7, §5.9, §5.10, §5.11 (two tabs), AC9 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 19.** Make どんぐり (acorns) real. Add `earn` and `balance` to `src/rewards.ts`, pay どんぐり for committed 習字 visits (once per card per day), for emptying today's 習字 queue (once per day), for each 習字 tier cleared (through stable `rank:shuji:{字}:{R}` grants fired from `play.attempt`) and for each harvest. Show the balance in the 習字 queue line and under the garden board, with a 「+n」 pop when it rises. `Session.balance()` and `CommitResult.points` stop returning 0. After this step the wallet grows during normal play and survives a second tab; nothing spends it yet (the shop is step 21).

## 2. Requirements and context

- **R19.** 習字 and the garden earn **どんぐり** at the rates in §5.9. The balance shows in 習字, in the garden and (step 21) in the shop.
- **§5.9 rates** (one table, `rates` in `catalog.ts`; tune in playtest):

| Event | どんぐり | Cap |
| --- | --- | --- |
| A committed 習字 visit (any grade, not a skip) | 1 | once per card (`kanji:task`) per day |
| Today's 習字 queue emptied | 5 | once per day |
| 習字 tier cleared | D 3, C 5, B 8, A 12, S 20 | once per kanji per tier (grant `rank:shuji:{字}:{R}`) |
| Harvest | 3 | none (limited by growth) |

  A typical early day (8 cards, the bonus, two tier clears, no harvest) earns about 20.
- **Caps via `wallet.today`.** `wallet.today = { day, cards, bonus }`. When `today.day !== day`, `earn` first resets it to `{ day, cards: [], bonus: false }`. A visit pays only if its `KanjiSkill` is not in `today.cards` (then it is pushed). The bonus pays only if `today.bonus` is false (then set true). Harvest is uncapped. `earned` only rises.
- **Rank grants (R21, §5.7).** A tier clear in `play.attempt` calls `grant(p, `rank:shuji:${kanji}:${rank}`, day)`; the grant's `GrantSpec.acorns` comes from `rates.rank[rank]` and is added to `wallet.earned` by `grant`. Each grant ID fires once ever, so re-clearing (impossible today) or a second tab cannot pay twice. **なぞり cap (user decision Q1):** tracing can clear only D and C (C2), so tracing pays at most the D and C grants; B, A and S grants come only from untraced attempts. Back pay of tiers already held in older saves is step 20, not this step.
- **Daily bonus trigger.** "Today's 習字 queue emptied": after a `commit` (not a skip), when `session.remaining()` is `{ due: 0, fresh: 0 }` for today, call `earn(p, { bonus: true }, day)`. A focused visit (えらんだ 字) that empties the queue also counts. Opening the empty state without committing anything today pays nothing.
- **Harvest.** `harvest(p, cell, day)` (step 18) also calls `earn(p, { harvest: true }, day)`, +3. The harvest line gains 「+3」 per §4.4.
- **§4.5 balance display.** A small acorn icon and the number, 「どんぐり {n}」 (copy §A.4 `currency`), in the 習字 queue line and under the garden board (the shop header comes in step 21). Earning shows a 「+n」 pop near the balance; with `prefers-reduced-motion: reduce` there is no motion but the number still updates. The balance has an accessible name 「どんぐり {n}」 and updates in a `role="status"` region without stealing focus.
- **§4.1 つぎへ feedback.** In slice 4 a 「+1」 どんぐり pops beside the つぎへ toast once per card per day (only when the commit actually paid). A rank clear toast becomes 「{字} {R} クリア！ +{n}」 (§A.4 `grants`, extending C15's 「{字} {R} クリア！」).
- **AC9 (points parts).** Fixture: 20 graded visits on one day pay visit points once per card; the daily bonus pays once. (Purchase, two-tab purchase and back-pay parts are steps 20–21.)
- **Two tabs (§5.11, C3).** `isBehind(next, stored)` already returns true when `stored.wallet.earned > next.wallet.earned`, `stored.wallet.spent > next.wallet.spent`, or `stored` has a grant ID `next` lacks (step 02). This step must not weaken them, and must test that a stale tab that earned less adopts the stored save, and that a stale tab cannot pay a rank grant twice.
- **Art (§5.10).** Acorn icon 12 × 12, through the sprite pipeline.
- **Shared constraints (index).** Japanese UI copied from §A; ruby via `ruby()`; ≥ 44 px targets; 320 × 568 and 390 × 844 with no horizontal scroll; reduced motion instant; one `saveUnlessBehind` write per action; pure modules import no DOM; `trial.ts` imports nothing from `rewards`, `catalog`, `play` or `scheduler`, and the trial never reads `wallet` or `grants`; Vitest test-first with `memoryStorage()` and explicit days.

## 3. Dependencies and prerequisites

Requires steps 02, 04, 05, 15, 17 and 18 done (direct dependency: 18).

- **Step 02, contract C3 (copied unchanged):**

```ts
// src/catalog.ts (IDs only in step 02; entries added in step 15)
export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export function validGrantId(id: string): id is GrantId;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }
```

  `Progress` v4+ has `grants: Partial<Record<GrantId, number>>` (grant id → day granted) and `wallet: Wallet`. **`isBehind` additions** (step 02): `stored` has a grant ID `next` lacks; `stored.wallet.earned > next.wallet.earned`; `stored.wallet.spent > next.wallet.spent`; `stored.srs.done > next.srs.done`. Step 16 added `garden.sown` and `garden.harvested`.

- **Step 02, contract C2 (consumed parts):** `practiceRanks`, `PracticeRank`, `RankProgress`, `MinigameId`, `traceCap = 2`, `recordRankScore(ranks, game, kanji, score, { traced }): PracticeRank | null` (returns the tier cleared now; with `traced` and `cleared >= traceCap` it changes nothing and returns null).

- **Step 04, contract C5 (copied unchanged):**

```ts
export interface AttemptInput { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean }
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points 0 until step 19
export function visitGrade(visit: Visit): Grade | null;   // design §4.1 grade table; null = skip
export function openVisit(p: Progress, skill: KanjiSkill, source: CardSource, day: number): Visit;   // sets brush.study; introduces nothing (commit introduces a kanji with no 習字 card)
export function attempt(p: Progress, input: AttemptInput, day: number): AttemptResult;
export function commit(p: Progress, day: number, session: QueueSession): CommitResult | null;   // null for a skip (card byte-identical)
export interface Session {
  current(): Visit | null;
  next(): Visit | null;                               // opens the next card (or null = empty state); commits nothing
  focus(kanji: Kanji10, task?: Task): Visit;           // from the wall or a quest; uses a new slot only once a visit is graded
  attempt(input: AttemptInput): AttemptResult;
  commit(): CommitResult | null;
  remaining(): { due: number; fresh: number };
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                                   // 0 until step 19
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };   // in memory, this page load
}
export function createSession(deps: { current: () => Progress; day: () => number; game: MinigameId; filter: QueueFilter }): Session;
```

  The session never persists; the caller persists once after each mutating call.

- **Step 15 (and this step), contract C13 (copied unchanged):**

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
```

  `rewards.ts` imports only types from `garden.ts` (no runtime cycle); `garden.ts` may import `rewards.ts`. Check whether step 15 already returns `acorns` for `rank:` IDs from `grantSpec` and adds them to `wallet.earned` in `grant`; if not, add it here (the spec's `acorns` = `rates.rank[R]`, items `[]`, line `null`).

- **Step 14/16–18, contract C12 (consumed):** `mountGarden(actions, deps: GardenViewDeps): GardenView`; deps may be extended additively (for example a `reducedMotion` or balance renderer). Step 18's `harvest(p, cell, day): Seed | null` (C14) and the harvest line in the garden view.
- **Step 05–07 (consumed):** `src/minigames/shuji.ts` desk with the queue line 「今日は あと {n}枚 ・ 新しい 字 {m}」, the つぎへ toast (「また すぐ 出るよ」 / 「明日 また 出るよ」 / 「{n}日後に また 出るよ」) and the rank clear toast 「{字} {R} クリア！」 (C15).

**Existing code to inspect first:** `src/rewards.ts`, `src/catalog.ts`, `src/play.ts`, `src/minigames/shuji.ts`, `src/brush-desk.ts`, `src/garden-view.ts`, `src/garden.ts` (`harvest`), `src/progress.ts` (`isBehind`, wallet validator), `art/` and `npm run sprites`.

## 4. Scope and implementation guidance

### Contract (produce exactly this)

In `src/rewards.ts`, add `EarnReason`, `earn` and `balance` exactly as in C13 above. `Session.balance()` returns `balance(current())`. `CommitResult.points` is the どんぐり the commit paid (the visit point, plus the daily bonus when this commit emptied the queue). Do not rename or change any other C3/C5/C13 export.

### Files

| File | Change |
| --- | --- |
| `src/rewards.ts` (existing) | `earn`, `balance`; `grant` adds `GrantSpec.acorns` to `wallet.earned` (if step 15 did not already). `earned` only rises; `earn` never writes `spent`. |
| `src/catalog.ts` (existing) | `rates` as C13 (if step 15 left it partial); `grantSpec` for `rank:shuji:{字}:{R}` returns `{ items: [], acorns: rates.rank[R], line: null }`. |
| `src/play.ts` (existing) | `attempt`: when `recordRankScore` returns a tier, call `grant(p, rank:shuji:{字}:{R}, day)`. `commit`: on a non-skip, `earn(p, { visit: skill }, day)`; if `remainingToday(...)` for the session's filter is then `{ due: 0, fresh: 0 }`, `earn(p, { bonus: true }, day)`; return the sum as `points`. A skip earns nothing and leaves the wallet byte-identical. `AttemptResult` may gain an additive field for the acorns paid by a clear (e.g. `acorns: number`), recorded in the index if added. |
| `src/garden.ts` (existing) | `harvest` calls `earn(p, { harvest: true }, day)`. |
| `src/minigames/shuji.ts`, `src/brush-desk.ts` (existing) | Balance 「どんぐり {n}」 with the acorn icon in the queue line; 「+1」 beside the つぎへ toast when `points > 0` (and 「+{points}」 when the bonus landed in the same commit); rank toast 「{字} {R} クリア！ +{n}」. |
| `src/garden-view.ts` (existing) | Balance under the board (in the row with もちもの, as the §4.4 sketch's 「● 45」); harvest line gains 「+3」; 「+n」 pop on change. |
| `art/acorn.sprite.toml` (new) → `src/assets/sprites/acorn.png` | 12 × 12 acorn icon, nearest-neighbour, drawn at 2×, decorative (`alt=""`; the number carries the meaning). |
| CSS (`style.css` / `neighborhood.css`) | Pop animation only under `prefers-reduced-motion: no-preference`. |
| Tests (`src/rewards.test.ts`, `src/play.test.ts`, `src/garden.test.ts`, `src/progress.test.ts`) | Below. |

### Guidance and invariants

- One action, one save: the visit point, the bonus and any rank grant are applied to `Progress` before the caller's single `persist()`.
- `earn` with a different `day` than `wallet.today.day` resets `today` first; a visit committed after midnight in a visit opened yesterday pays on the new day (design §4.1 "day change mid-visit").
- The cap is per `KanjiSkill`, so 雨 `order` and 雨 `write` each pay 1 on the same day.
- Rank grants fire only from `attempt` (never from `commit`), so a clear pays even if the player leaves before つぎへ. With the なぞり cap, a traced attempt at C never reaches a B grant; do not special-case tracing in `rewards.ts` (C2 already blocks the clear).
- The trial path is untouched: `trial.ts`, `startRun`, `answerItem`, `finishRun`, `passes`, `grantCollar` neither read nor write `wallet` or `grants`.
- Validation: `wallet.earned`, `spent` and `today.cards` stay validated as in step 02 (safe non-negative integers, known skills, unique cards); do not relax them.
- Exclusions: no back pay and no quest/badge grants (step 20), no shop or `buy` (step 21), no 手帳 `shop` quest.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit days, no wall clock).

**Unit tests:**
- `earn` visit: same `KanjiSkill` twice on day D pays 1 then 0; on D+1 pays 1 again; `雨:order` and `雨:write` both pay on D.
- **AC9 points:** a fixture with 20 graded visits on one day across 20 distinct cards plus repeats pays exactly one point per distinct card; the bonus pays 5 once even when the queue empties twice (for example after a focused visit).
- `earn` harvest pays 3 every time; `balance = earned − spent`; `earned` never decreases.
- `play.commit` skip: `wallet` and card JSON byte-identical, `points` 0. Non-skip returns `points` equal to the change in `wallet.earned`.
- Daily bonus: committing the last remaining card of today pays 1 + 5 and `points === 6`; a commit that leaves cards remaining pays 1.
- Rank grants: an untraced attempt clearing D on 雨 adds `grants["rank:shuji:雨:D"] = day` and `earned += 3`; a later clear of C adds 5; S adds 20. A second `grant` call with the same ID returns null and pays nothing.
- **なぞり cap:** traced attempts clear D (+3) and C (+5); further traced high scores at C add no grant and no どんぐり; an untraced attempt then clears B (+8).
- `harvest` on a ripe plot adds +1 seed and +3 どんぐり.
- Two tabs: tab A earns (visit) and saves; stale tab B with lower `earned` calls `saveUnlessBehind` → returns the stored save (adopt) and writes nothing. Tab B holding no `rank:shuji:雨:D` grant while stored has it → adopts; after adopting, re-clearing in B cannot pay the grant again.
- `Session.balance()` reflects `earned − spent` after each commit.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "19 engineer" -- npm test
$R run --label "19 engineer" -- npm run check
$R run --label "19 engineer" -- npm run sprites:check
$R run --label "19 engineer" -- npm run build
$R run --label "19 engineer" -- npm run content:check
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script under `$(git rev-parse --git-common-dir)/orchestrator/step19-qa.mjs`, mobile Chromium Pixel 7 and WebKit iPhone 13, against `npm run preview` after `npm run build`, at 390 × 844 and 320 × 568, reduced motion on and off): from a seeded save past planting, open 習字, write and check a card, press つぎへ → 「+1」 next to the toast and 「どんぐり 1」 in the queue line; repeat the same card via the wall → no second 「+1」; empty the queue → bonus shown once; clear a tier → 「{字} D クリア！ +3」; garden shows the same balance under the board; harvest a seeded ripe plot → 「+3」. No horizontal scroll; the balance has its accessible name; with reduced motion no animation runs but numbers update. Stop the server.

## 6. Completion criteria

- [ ] `earn`, `balance` and `EarnReason` exported exactly as C13; `Session.balance()` and `CommitResult.points` real.
- [ ] Visit, bonus, rank-grant and harvest earnings follow §5.9 caps; tracing pays only D and C grants.
- [ ] All tests above pass; `npm test`, `npm run check`, `npm run sprites:check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Browser check passes on both engines and both sizes, reduced motion on and off.
- [ ] Acorn sprite added through the pipeline.
- [ ] Index row 19 set to `done` with the commit hash; any additive export recorded in the index; commit `Step 19: どんぐり earning and balance`.

## 7. Execution record

Commits: `462506a` (earn/balance, play, harvest; tests first), `6157361` (balance view, toast and clear points, acorn sprite), records commit.

Commands (runlog): npm test #1028 (952 passed), check #1033, sprites:check #1034, build #1035, content:check #1036, all exit 0. Browser: `.git/orchestrator/step19-qa.mjs` against my own `vite preview` on :4810 (stopped), Chromium Pixel 7 and WebKit iPhone 13, 390x844 and 320x568, reduced motion on and off, plus a stale-second-tab check: ALL PASSED on both engines (Chromium 100 checks). Screenshots in /private/tmp/claude-501/s/214708789849/scratchpad/step19/.

Decisions and deviations:
- `AttemptResult` gains `acorns: number` (additive). `commit(p, day, session, filter?)` gains an optional fourth argument, the session's `QueueFilter`, so the daily bonus can see an empty queue; without it only the visit pays. `Session.commit` passes it. C5's three-argument form still works.
- `saveVersion` stays 5: no new field or shape; an older build reads the same wallet, grants and today fields.
- Rank grants fire in `play.attempt` through `grant()` (grantSpec already carried the acorns). A stale tab holding fewer earned or lacking the grant adopts the stored save via the existing `isBehind`; tested, plus in-browser.
- The 07b celebration panel is untouched and carries no points. The 「+n」 shows on the clear line (「{字} {R} クリア！ +n」) once the panel is dismissed (もう少し 練習), and the balance pops behind it. No new sound: the points pop is silent, so one cue per check holds.
- New `mini` canvas (12x12) in art/sprite-tool.toml for the acorn.
- Garden balance sits in a `.garden-tools` row with もちもの; it shows once the opening sprouted or anything was earned. The harvest line's +n is the actual change in balance.
- Existing tests: `toEqual({cleared, capped})` became `toMatchObject`, and fixture AttemptResults gained `acorns: 0`.
- Other tabs sync live through the `storage` event, so a stale tab arises only on a missed event; the browser check blocks those events to force it.
