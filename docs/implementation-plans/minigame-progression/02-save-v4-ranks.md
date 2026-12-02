# Step 02: Save v4, ranks with the なぞり cap

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §5.4, §5.7, §5.11, §6, §8 · [Architecture](../../architecture/minigame-progression.md) §5.4, §5.5, §7 · [Feature record](../../features/minigame-progression.md) (Q1)

## 1. Identity and objective

**Step 02.** Move the save to version 4 under both existing keys. Add the `srs`, `ranks`, `grants`, `wallet` and `inventory` fields and `brush.study`. Create `src/ranks.ts` (the per-minigame rank ladder, moved out of `brush.ts`, with the user's なぞり cap), `src/visit.ts` (the saved visit shape) and `src/catalog.ts` (IDs only). Extend `isBehind` with the grant, wallet and card-count rules. Rewire the existing 習字 desk so it reads and writes `ranks.shuji` instead of `brush.practice`.

After this step every v1, v2 and v3 save loads as v4 and round-trips. The old three-tab desk still plays, and its ranks now live in `ranks.shuji`. A traced attempt can no longer clear B, A or S. Nothing uses `srs`, `wallet`, `grants` or `inventory` in the UI yet.

## 2. Requirements and context

- **R7 (save part).** Ranks are kept per minigame per kanji (D1). 習字 keeps its ladder: one qualifying sheet clears one tier, with goals 50/62/73/84/92 for D..S. Existing 雨・土・水 ranks, drafts and sheets carry over unchanged.
- **User decision Q1 (overrides the design's §6 and §8 Q1).** Ranks earned by tracing (なぞり) are capped at **C**, on the wall and in rank records. B, A and S need writing without tracing. In this step that means `recordRankScore` refuses to clear B+ or raise `best` past C for a traced attempt (contract C2 cap rule). The old desk shows the hint 「B からは、なぞらずに かいてみよう。」 when the cap blocks (C15, `provisional`).
- **PD2.** Rank records do not store the mode a tier was earned in, so ranks above C that are already saved are kept as they are. The cap applies to every attempt from this step on.
- **PD3.** "Without tracing" means おてほん mode and `write` cards. Until step 05 removes it, the legacy じぶんで (`recall`) mode also counts as untraced. Only the attempt's own mode matters: `traced = brush.mode === "trace"` at the moment of the check.
- **PD7.** This step defines all catalog IDs (C3), so v4 inventories validate before the slice 3 catalog exists. Step 15 adds the entries, and step 16 makes `garden.ts`'s `Seed` equal `SeedId`.
- **PD13.** v4 keeps the v3 `garden` union unchanged. Only v5 (step 16) maps it.
- **AC4 (save part).** A v3 save with 雨 at B and two sheets loads with `ranks.shuji.雨` at B (`cleared: 3`), the same sheets and the same hanging sheet.
- **AC11 (partial).** v1, v2 and v3 fixtures load into v4 without losing any listed field. Step 16 finishes this for v5.
- **Design §5.11, v4 migration.**
  - Cards come from each non-null `learning.skills[skill].review`, through `cardFromReview`. The `review` field is left in place (step 03 stops writing it; v5 drops it).
  - Brush-practised kanji get a review card, so they come up as reviews and the wall shows them as tried.
  - Rank grants are **not** seeded, so slice 4 back-pays them once (A7).
- **Design §5.11, two tabs.** `isBehind(next, stored)` also returns true when `stored` holds a grant ID that `next` lacks, a higher `wallet.earned`, a higher `wallet.spent` or a higher `srs.done`. These checks run before the existing ones.
- **Design §5.11, validation.**
  - Card numbers are safe integers, and ease is within 1.3–2.8.
  - Counts are ≥ 0, and seeds, tools and decorations are known IDs.
  - Unknown catalog IDs and unknown grant IDs are dropped by `sanitize`, as unknown item IDs are today. They do not reject the save.
  - The `:unreadable` backup path stays on every failure path.
- **Design §6.** v4 is one-way. An older build that opens a v4 save fails validation, and the existing `${key}:unreadable` backup protects it. `brush.practice` is kept read-only for one version: it is read for migration and never written after it.
- **Shared constraints that bind this step.**
  - Keys are `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only. Furigana, sound and playtest-clock keys are untouched.
  - Every action is one `saveUnlessBehind` write.
  - The day is the integer from `src/clock.ts`.
  - Pure modules (`ranks.ts`, `visit.ts`, `catalog.ts`, `scheduler.ts`) import no DOM and no `main.ts`.
  - **Trial isolation.** `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`, and the trial functions read none of the new fields.

## 3. Dependencies and prerequisites

**Step 01 (contract C1, `src/scheduler.ts`), copied unchanged:**

```ts
export type Grade = "again" | "hard" | "good" | "easy";
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export const newPerDay = 5; export const relearnAfter = 3; export const maxInterval = 180;
export const startEase = 2.5; export const minEase = 1.3; export const maxEase = 2.8;
export function emptySrs(day: number): SrsState;
export function gradeCard(card: Card | undefined, grade: Grade, day: number, opts: { inSession: boolean }): Card;
export function practiceGrade(result: { outcome: Outcome; hinted: boolean; retried: boolean }): Grade | null;
//   correct & !hinted & !retried → good; correct otherwise → hard; incorrect → again; unclear → null
export function cardFromReview(review: Review): Card;   // v4 migration: interval by streak 0→1,1→1,2→3,3→7; reps = streak
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
export interface QueueSession { shown: KanjiSkill[]; relearn: { skill: KanjiSkill; after: number }[]; count: number }
export function emptySession(): QueueSession;
export function noteShown(session: QueueSession, skill: KanjiSkill, grade: Grade | null): void;
//   count++ and shown.push for any visit; decrements every relearn `after`; pushes { skill, after: relearnAfter } on "again"
export type CardSource = "queue" | "new" | "focus";
export function nextCard(state: { srs: SrsState; learning: LearningState }, day: number, filter: QueueFilter,
  session: QueueSession): { skill: KanjiSkill; source: "queue" | "new" } | null;
export function introduce(srs: SrsState, kanji: Kanji10, day: number): void;   // resets intro when intro.day !== day; idempotent per kanji
export function newAllowance(srs: SrsState, day: number): number;              // newPerDay − kanji introduced today, ≥ 0
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
export function validSrs(value: unknown): boolean;
```

This step uses `emptySrs`, `cardFromReview`, `validSrs`, `Card`, `SrsState` and `CardSource`.

**Existing code (inspected at `e01fb12`).**

- **`src/progress.ts`** has v3 `Progress` (`version: 3`), the exported `ProgressV2` and `upgradeToV3(p: ProgressV2)`, plus:
  - `newProgress()` returns `upgradeToV3(newV2())`.
  - The private `validProgress`, `normalize`, `validV3` and `sanitize`.
  - `readSave(storage, key, day): { progress, trialReset }`, which reads v1 → v2 builder, v2 → `upgradeToV3`, and v3 → `validV3` + `normalize` + `sanitize`, and throws otherwise.
  - `readProgress`, `writeProgress` and `isBehind` (badges, chapter, trial runs, then `errandBehind`).
  - `saveUnlessBehind`, `unreadableSuffix` and `backupUnreadableSave`.
- **`src/brush.ts`** defines the following, all to move or change:
  - `practiceRanks`, `PracticeRank`, the private `rankGoals = [50, 62, 73, 84, 92]` and the private `interface RankProgress { cleared; best }`.
  - `BrushProgress.practice: Partial<Record<BrushCharacter, RankProgress>>`.
  - `rankProgress(brush, character = brush.character)`, `practicePercent(progress)` and `recordBrushAttempt(brush)`, which mutates `brush.practice`.
  - `validBrush`, which validates `practice` with `validCharacters`.
  - `brushCharacters = ["雨", "土", "水"]`, `BrushMode = "recall" | "model" | "trace"`, `brushScore(character, ink)`.
- **`src/brush-desk.ts`** has `mountBrush(desk, current, persist, leave, onScored)` and renders the ladder and meter from `rankProgress` and `practicePercent`.
- **`src/quests.ts`** reads `p.brush.practice[c]?.cleared` (functions `cleared`, `brushChips`, `lowestBrush`, `brush`).
- **`src/learning.ts`** `migrateLearning` reads `p.brush.practice` (v1–v3 migration only; keep it reading the pre-v4 shape).
- **`src/main.ts`** mounts the desk at line ~108: `mountBrush(desk, () => progress.brush, persist, showMap, (character) => { recordBrushScored(...); persist(); })`.
- **`src/test-support/fixtures/saves.ts`** holds the v1/v2/v3 fixtures from the first route. Extend it.
- **`src/curriculum.ts`** provides `Kanji10`, `kanji10`, `KanjiSkill`, `Task`.

## 4. Scope and implementation guidance

### Contract C2 — `src/ranks.ts` (produce exactly this)

```ts
export const practiceRanks = ["D", "C", "B", "A", "S"] as const;      // moved from brush.ts; brush.ts re-exports
export type PracticeRank = (typeof practiceRanks)[number];
export interface RankProgress { cleared: number; best: number }       // moved from brush.ts
export const minigames = ["shuji"] as const; export type MinigameId = (typeof minigames)[number];
export interface Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }
export const rankGoals: Record<MinigameId, readonly number[]>;        // shuji: [50, 62, 73, 84, 92]
export const traceCap = 2;                                             // tiers clearable while tracing: D and C
export function emptyRanks(): Ranks;
export function rankOf(ranks: Ranks, game: MinigameId, kanji: Kanji10): RankProgress;   // { cleared: 0, best: 0 } when absent
export function bestRank(progress: RankProgress): PracticeRank | null;                   // highest cleared tier
export function practicePercent(progress: RankProgress, game?: MinigameId): number;      // moved from brush.ts
export function traceCapped(progress: RankProgress, traced: boolean): boolean;           // traced && cleared >= traceCap
export function recordRankScore(ranks: Ranks, game: MinigameId, kanji: Kanji10, score: number,
  opts: { traced: boolean }): PracticeRank | null;   // returns the tier cleared now, else null
export function validRanks(value: unknown): boolean;
```

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card). Ranks above C already in a save are kept (planner default PD2).

**Ladder semantics.** These keep today's `recordBrushAttempt` behaviour:

- With `goal = rankGoals[game][cleared]`, a score ≥ goal clears that tier: `cleared + 1`, `best` reset to 0, and the tier is returned.
- A lower score raises `best` when it is higher than the current best.
- At `cleared === 5` nothing changes.
- `practicePercent` returns `min(100, floor(100 * best / goal))`, and 100 when every tier is cleared.

### Contract C3 — save v4 (produce exactly this)

```ts
// src/catalog.ts (IDs only in step 02; entries added in step 15)
export const seedIds = ["flower", "komatsuna", "red-flower", "blue-flower", "daikon"] as const; export type SeedId = (typeof seedIds)[number];
export const toolIds = ["sprinkler", "trowel"] as const; export type ToolId = (typeof toolIds)[number];
export const decorationIds = ["scarecrow", "lantern", "tanuki", "lantern-hanamaru"] as const; export type DecorationId = (typeof decorationIds)[number];
export type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:shuji:${Kanji10}:${PracticeRank}`;
export function validGrantId(id: string): id is GrantId;
export interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
export interface Inventory { seeds: Partial<Record<SeedId, number>>; tools: ToolId[]; decorations: DecorationId[] }

// src/visit.ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}
export function validVisit(value: unknown): boolean;   // Visit | null

// src/progress.ts — Progress v4 = v3 fields with version: 4, plus
srs: SrsState; ranks: Ranks; grants: Partial<Record<GrantId, number>>;   // grant id → day granted
wallet: Wallet; inventory: Inventory;
// brush: BrushProgress gains study: Visit | null; `practice` is read only for migration and no longer written
export function upgradeToV4(p: ProgressV3, day: number): Progress;
```

`upgradeToV4` (design §5.11):

- `srs.cards[skill] = cardFromReview(learning.skills[skill].review)` for each non-null review.
- For 雨・土・水 with `brush.practice[c]` and no `${c}:order` card, add a card `{ reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day − 1 }`.
- `ranks.shuji = brush.practice`.
- `grants`: `quest:park` if `raincoat.earned`, and `badge:collar-10` if the badge is held. Rank grants are not seeded.
- `srs.done = 0` and `srs.intro = { day, kanji: [] }`.
- `wallet = { earned: 0, spent: 0, today: { day, cards: [], bonus: false } }`.
- `inventory = { seeds: {}, tools: [], decorations: [] }`.
- `brush.study = null`.

`readSave` reads v1/v2/v3 → v4 and validates v4. Unknown grant IDs and catalog IDs are dropped by `sanitize`.

**`isBehind` additions (run before the existing rules), step 02:** `stored` has a grant ID `next` lacks; `stored.wallet.earned > next.wallet.earned`; `stored.wallet.spent > next.wallet.spent`; `stored.srs.done > next.srs.done`. Step 16 adds `garden.sown` and `garden.harvested`.

**Desk ranks (step 02, replaced in step 05).** `recordBrushAttempt(brush: BrushProgress, ranks: Ranks): void` writes `ranks.shuji` through `recordRankScore(…, { traced: brush.mode === "trace" })`; `rankProgress(ranks: Ranks, character: BrushCharacter): RankProgress`. `mountBrush(desk, current: () => BrushProgress, ranks: () => Ranks, persist, leave, onScored)`. When the cap blocks, the desk shows 「B からは、なぞらずに かいてみよう。」 (plan copy, `provisional`).

### Files

| File | Change |
| --- | --- |
| `src/ranks.ts` (new) | Contract C2. Pure; imports only `curriculum.ts` types. |
| `src/visit.ts` (new) | `Visit` and `validVisit` (C3). `validVisit(null)` is true. The card key must be a valid `KanjiSkill` for a known kanji, `source` must be a `CardSource`, `checks` an integer ≥ 0, `best` null or an integer 0–100, and every flag a boolean. `checks === 0` implies `best === null` and `correct === false`. |
| `src/catalog.ts` (new) | ID lists, `GrantId`, `validGrantId`, `Wallet` and `Inventory` (C3). `validGrantId` accepts `story:`, `quest:` or `badge:` followed by a non-empty `[a-z0-9-]+`, and `rank:shuji:{Kanji10}:{D|C|B|A|S}`. Also export validators used by `progress.ts` (for example `validWallet`, `validInventory`; names are the engineer's choice, not cross-step contracts). |
| `src/progress.ts` (existing) | <ul><li>v4 `Progress`, with an exported `ProgressV3` type (the v3 shape) for `upgradeToV4`.</li><li>`newProgress()` returns v4 for the current day. It currently takes no day: add an optional `day = 0` parameter and pass `day` from `main.ts` on restart. Keep the existing callers compiling.</li><li>`upgradeToV4`, the reader chain v1 → v2 → v3 → v4, and `validV4` (the v3 checks plus `validSrs`, `validRanks`, grants, wallet, inventory and `validVisit(brush.study)`).</li><li>`sanitize` additions, and the `isBehind` additions placed before the existing rules.</li></ul> `writeProgress` is unchanged. |
| `src/brush.ts` (existing) | <ul><li>Remove the local rank ladder: re-export `practiceRanks`, `PracticeRank`, `RankProgress` and `practicePercent` from `ranks.ts`.</li><li>Change `rankProgress` and `recordBrushAttempt` to the C3 desk signatures.</li><li>Make `BrushProgress.practice` optional (read for migration only).</li><li>Add `study: Visit \| null` to `BrushProgress`; `emptyBrush()` sets `study: null`.</li><li>`validBrush` accepts a `practice` (legacy) and a `study` (via `validVisit`). `readBrush` defaults `study` to null.</li></ul> |
| `src/brush-desk.ts` (existing) | <ul><li>New `mountBrush` signature with `ranks: () => Ranks`.</li><li>Ladder and meter read `rankProgress(ranks(), character)`.</li><li>「せんせいに みせる」 calls `recordBrushAttempt(brush, ranks())`.</li><li>When `traceCapped(rankProgress(...), brush.mode === "trace")` and the score would have reached the next goal, show 「B からは、なぞらずに かいてみよう。」 in the coaching or status line, and also on entering なぞり at cleared ≥ 2.</li></ul> |
| `src/quests.ts` (existing) | Read ranks from `p.ranks.shuji` instead of `p.brush.practice` (behaviour otherwise unchanged; step 08 rewrites the entry). |
| `src/main.ts` (existing) | Pass `() => progress.ranks` to `mountBrush`, and pass `day` to `newProgress` on restart. No other change. |
| `src/learning.ts` (existing) | No behaviour change. `migrateLearning` keeps reading the legacy `brush.practice` from the v1–v3 source, so type it against the pre-v4 brush shape if needed. |
| `src/test-support/fixtures/saves.ts` (existing) | Add the fixtures below. |
| `src/ranks.test.ts`, `src/visit.test.ts`, `src/catalog.test.ts` (new), `src/progress.test.ts`, `src/brush.test.ts`, `src/quests.test.ts` (existing) | Tests below. Update existing assertions that expect `version: 3` or `brush.practice` writes. |

### Guidance and invariants

- **Validators reject, sanitize drops.** A malformed v4 field throws, so `main.ts` backs the save up and shows the S4 message (「きろくを よめなかったよ。まえの きろくは のこして あるよ。」). Malformed fields include:
  - a non-integer card number, ease outside 1.3–2.8, or a negative count;
  - a `ranks.shuji` key that is not a `Kanji10`;
  - `cleared` outside 0–5, or `best` outside 0–100;
  - a non-number grant day;
  - wallet `earned` or `spent` < 0, or `spent > earned`.

  A well-formed but unknown grant ID, seed, tool or decoration is **dropped**, not rejected.
- **No mutation of the source.** `upgradeToV4` must not mutate its input. It writes no storage; only `main.ts` persists.
- **Card numbers.** Use `cardFromReview` from step 01. Do not re-derive the streak mapping here.
- **Rank migration is a straight copy.** `ranks.shuji` is a deep copy of `brush.practice` (keys already `"雨" | "土" | "水"`). After migration, nothing writes `brush.practice`. The field may stay in the save object until v5 drops it, or be deleted on upgrade (engineer's choice; the tests must not depend on it).
- **Two tabs.** The four new `isBehind` rules come first, in the order listed. A stale tab missing a grant, or with a lower `earned`, `spent` or `srs.done`, adopts the stored save. The existing badge, chapter, trial and errand rules are unchanged after them.
- **Cap UX on the old desk is minimal.** Show the hint only. Do not hide なぞり, and do not change scoring. The full おけいこ UI comes in step 05.
- **Trial untouched.** `trial.ts`, `trial-view.ts` and the trial fields are unchanged. `recordAnswer` still writes `review` (step 03 changes that).
- **Exclusions.** No scheduler queue, no つぎへ, no wall, no `play.ts`, no grants being fired, no wallet earning, no garden change.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, no wall clock).

**Fixtures** (add to `src/test-support/fixtures/saves.ts`):
- **v3 brushed:** v3 save with `brush.practice = { 雨: { cleared: 3, best: 40 }, 土: { cleared: 1, best: 0 } }`, two sheets, `hanging: 2`, a draft for 水, `learning.skills["雨:read"].review = { due: 12, lastDay: 9, streak: 2 }`, and `raincoat.earned: true`.
- **v3 badged:** v3 save with `badges["collar-10"]`, a finished `trials` record and an errand.
- **v4 full:** cards, ranks with a C and an S, grants, a wallet with `earned: 30, spent: 10`, inventory with seeds, a tool and a decoration, and `brush.study` set to a mid-visit `Visit`.
- The existing v1, v2 and v3 fixtures are reused.

**Tests:**
- **`ranks.ts` ladder.**
  - A score ≥ each goal clears D → S in turn and returns the tier.
  - A lower score raises `best` only when it is higher.
  - At S nothing changes.
  - `bestRank` gives null at 0 and S at 5.
  - `practicePercent` matches today's values: fixed cases from the old brush tests, e.g. `{ cleared: 0, best: 25 }` → 50.
- **なぞり cap (Q1).**
  - Traced 95 at `cleared 0` clears D, and at `cleared 1` clears C.
  - Traced 95 at `cleared 2` returns null and leaves `{ cleared: 2, best }` byte-identical; `best` does not rise either.
  - An untraced 80 at `cleared 2` clears B.
  - `traceCapped` truth table.
  - A saved `{ cleared: 4 }` (A) stays A after load (PD2).
- **Desk path.**
  - `recordBrushAttempt` in `trace` mode on 雨 at C with a high-scoring draft leaves `ranks.shuji.雨` unchanged.
  - The same in `model` mode clears B.
  - `brush.practice` is never written by `recordBrushAttempt`.
- **Migration.**
  - Each v1 (loadable stages), v2 and v3 fixture loads to `version: 4`.
  - Every v3 field is deep-equal to the source, apart from the documented `brush` additions.
  - New fields have their defaults.
  - **AC4 save part.** The brushed fixture gives `ranks.shuji.雨` = `{ cleared: 3, best: 40 }` and `ranks.shuji.土` = `{ cleared: 1, best: 0 }`, with the same sheets and `hanging: 2`.
  - The brushed fixture gives `srs.cards["雨:read"]` = `cardFromReview({ due: 12, lastDay: 9, streak: 2 })` (interval 3, reps 2).
  - `雨:order` and `土:order` get the load-day review card (`reps 1, interval 1, due = day, lastDay = day − 1`), and `水:order` gets none.
  - `grants` contains `quest:park` and no `rank:` entries.
  - The badged fixture gets `badge:collar-10`.
- **Round-trip.** v4 full: `writeProgress` then `readSave` is deep-equal, and `trialReset` is false.
- **Sanitize.** An unknown grant ID (`quest:nope` stays, being well-formed; `bogus` is dropped), an unknown seed key, an unknown tool and an unknown decoration are each dropped, and the save loads.
- **Validation rejects (throws):**
  - ease 1.0 or 3.0, a negative interval, or a fractional `due`;
  - `ranks.shuji` keyed by a non-10級 character, or `cleared` 6;
  - `wallet.spent > earned`;
  - a negative seed count;
  - an invalid `brush.study` (`checks: -1`).
- **`isBehind`.** Each new rule alone makes a stale `next` behind:
  - a stored grant missing here;
  - a higher stored `earned`;
  - a higher stored `spent`;
  - a higher stored `srs.done`.

  Equal values fall through to the existing rules. `saveUnlessBehind` returns the stored save for a stale tab missing a grant.
- **Unreadable.** A corrupt v4 string is backed up under `:unreadable` once.
- **Keys.** Furigana and sound keys are byte-identical after load and write.
- **Quests.** Existing quest fixtures still give the same states with ranks read from `ranks.shuji`. Update the fixtures through the migration, not by hand-writing `brush.practice` into v4.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "02 engineer" -- npm test
$R run --label "02 engineer" -- npm run check
$R run --label "02 engineer" -- npm run build
$R run --label "02 engineer" -- npm run content:check
```

`$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs` and `kanken10-browser-qa.mjs` are reference only. Do not edit them. They may fail where they assert `version: 3` or `brush.practice`; record which checks fail and why in the execution record.

**Manual browser check** (scratch script under `$(git rev-parse --git-common-dir)/orchestrator/step02-qa.mjs`, Playwright mobile Chromium and WebKit, against `npm run preview` after `npm run build`; stop the server afterwards):

1. Paste the v3 brushed fixture into `localStorage["kanji-no-sanpo:save"]` and reload. Open 習字: the ladder shows 雨 at B with the same sheets.
2. Take one action, then confirm the stored save has `version: 4` and `ranks.shuji.雨.cleared === 3`.
3. Select なぞり on 雨 (B) and write the guide (a synthetic stroke replay of the guide points). After 「せんせいに みせる」, the hint 「B からは、なぞらずに かいてみよう。」 shows and the rank stays B.
4. Repeat steps 1–2 with `?playtest` on the playtest key.
5. Paste a corrupt string and confirm the `:unreadable` copy and the S4 message.

## 6. Completion criteria

- [x] Contracts C2 and C3 exported exactly as written: `ranks.ts`, `visit.ts`, the `catalog.ts` IDs and types, and v4 `Progress` with `upgradeToV4`. `brush.ts` re-exports the moved names, and the desk uses the C3 desk signatures.
- [x] The なぞり cap holds in `recordRankScore` and on the old desk (tests + manual check). Saved ranks above C are kept (PD2).
- [x] Every v1/v2/v3 fixture loads to v4 without losing a field. The v4 round-trip, sanitize and reject tests pass.
- [x] The four `isBehind` rules run before the existing ones and are tested.
- [x] `npm test`, `npm run check`, `npm run build` and `npm run content:check` pass (runlog IDs recorded).
- [x] The manual v3 → v4 check passes for both save keys on Chromium and WebKit.
- [x] Index row 02 is set to `done` with the commit hash, and the commit is `Step 02: Save v4, ranks with the なぞり cap`.

## 7. Execution record

**Engineer, 2026-12-03 (branch `feature/minigame-progression`, base `83735c2`).**

- **Baseline.** `npm test` before changes: 363 passed (runlog #285).
- **Red.** runlog #286: `npm test` 46 failed / 335 passed: `./ranks`, `./catalog`, `./visit` missing, saves still v3, no v4 fields, quests reading `brush.practice`.
- **Green.** runlog #288 `npm test` 438 passed (20 files); #289 `npm run check` exit 0; #290 `npm run build` exit 0; #291 `npm run content:check` exit 0. (#287 was one deliberate expectation change: an absent save now returns `newProgress(day)`.)
- **Manual browser check.** `$(git rev-parse --git-common-dir)/orchestrator/minigame-step02-qa.mjs` (fixture `minigame-step02-v3-brushed.json`, exported from `v3BrushedSave()` with `place: "brush"`), mobile Chromium (Pixel 7, CDP touch) and WebKit (iPhone 13), both save keys, against `npm run preview`: runlog #292, 72/72 passed. It covers v3 → v4 on the first action (`version 4`, `ranks.shuji.雨.cleared 3`, sheets and hanging kept, `brush.practice` untouched), the hint on entering なぞり at B, the hint after a passing traced 雨 with the rank kept at B, and the same draft in おてほん clearing A (control). It also covers the corrupt-v4 `:unreadable` backup with the S4 message. Screenshots are in `.git/orchestrator/reports/minigame-step02/`. Server stopped.
- **Reference scripts (not edited).** runlog #293 `kanken10-browser-qa.mjs`: cases 1–4 pass, then it fails at "save keys are v3" (the v4 keys `srs`, `ranks`, `grants`, `wallet`, `inventory` are new; expected). runlog #294 `model-regressions.mjs`: the scorer regressions pass, then it throws in its ladder check because it calls the old `rankProgress(brush)` / `recordBrushAttempt(brush)` signatures (expected; C3 changed them).
- **Choices.**
  - `brush.practice` stays in v4 saves (read only, never written) so no v1–v3 field is lost. v5 drops it.
  - `catalog.ts` also exports `emptyWallet`, `emptyInventory`, `validGrants`, `validWallet`, `validInventory`, `knownSeed`, `knownTool` and `knownDecoration`. `ranks.ts` also exports `validRankProgress`, which `validBrush` reuses for legacy `practice`. These are not cross-step contracts.
  - `validInventory` accepts any string IDs and `validGrants` any keys; `sanitize` then drops unknown seeds, tools, decorations and malformed grant IDs. Malformed values (negative counts, non-integer grant days, `spent > earned`, unknown kanji in `wallet.today.cards`) reject.
  - The desk shows the cap hint in `#brush-status`. A stroke clears it (existing behaviour), and switching out of なぞり clears it.
- **Deviations.**
  - `main.ts` also passes `day` to the initial `let progress = newProgress(day)` (line 75), not only on restart. That progress is used when the stored save is unreadable, so its `srs.intro` and `wallet.today` would otherwise be dated day 0.
  - The scratch QA script is `minigame-step02-qa.mjs`, not `step02-qa.mjs`: a `step02-qa.mjs` from an earlier plan already exists there and was left alone.
  - Quest tests set `p.ranks.shuji` on v4 progress directly, and one new quest test loads `v3BrushedSave()` through `readSave` (the migration path). No test writes `brush.practice` into v4.
- **For later steps.**
  - `newProgress(day = 0)` and `readSave` date the v4 fields with the load day.
  - `ProgressV3` is exported.
  - The v3 path runs `upgradeToV4` before `sanitize`.
  - `rankProgress(ranks, character)` and `recordBrushAttempt(brush, ranks)` are the step-02 desk shims that step 05 replaces.
  - `kanken10-browser-qa.mjs` and `model-regressions.mjs` now fail as described above.

**Review round 1 (2026-12-03): clean.** Opus reviewer. Report: `.git/orchestrator/reports/02-reviewer-1.md`. Reviewer runs: #295 `npm test` 438 passed, #296 check, #297 build, #298 content:check, and #300 a scratch migration probe (22/22). No blocking findings. Non-blocking notes:

1. On the old desk, a trace-then-switch to おてほん lifts the cap, because `traced` is read from `brush.mode` at check time. Coordinator decision: an attempt is traced if any stroke on the sheet being checked was drawn with the なぞり guide showing, whatever the mode at check time. The desk code is not changed, since step 05 replaces it. The plan now carries the rule in these places:
   - index PD3, the C2 cap rule and the C5 `attempt` text;
   - step 05 PD3, its C2/C3/C5 copies, and a new unit test and browser check: draw in なぞり, switch to おてほん, check → capped at C;
   - the C5 copies in 04 and 06;
   - the 07b cap test line, which had expected the switch to clear B.
2. The hint does not show after switching kanji while in なぞり. Minor; step 05 replaces the desk.
3. An old-build tab can overwrite a v4 save. This comes with the one-way v4 change (design §6) and is recorded for awareness only.
4. Trial isolation and pure-module imports hold.
5. Index row 02 named the commit by subject only. It now has `3937e3e`.

Follow-up commit `Step 02: review follow-ups`: plan text only; no code changed.
