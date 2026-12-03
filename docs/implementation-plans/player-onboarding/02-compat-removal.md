# Step 02: Remove the remaining compatibility code

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R16–R19), §2.4 (AC4, AC7), §3 "Compatibility code", §5.0 · [Feature record](../../features/player-onboarding.md)

**Intricate: yes** (save and data logic; each deletion needs a reachability check).

## 1. Identity and objective

**Step 02: Remove the remaining compatibility code.** Step 01 made `readSave` read only the current save version and removed the migration chain from `src/progress.ts`. This step removes what is left outside `progress.ts` that only old saves needed: legacy types, the migration helpers, the validators' `legacy` arguments, and the migration-only branches in back pay, the garden's planting day and the 習字 adapter. It ends with a source-scan test that proves no old-version reader remains. After this step slice 1 (`save-reset`) is complete. Nothing changes for the player.

## 2. Requirements and context

- **R16 One save format.** `readSave` reads only the current `saveVersion`. Every reader for an older version is removed (v1–v6 builders, `upgradeToV3`…`upgradeToV6`, legacy types and validators), and so is every field kept only for old saves.
- **R19 Two-tab guard unchanged.** `isBehind`, `saveUnlessBehind` and `storedAhead` keep every rule that compares two current-version saves. `sanitize` keeps dropping item IDs the content bank no longer has.
- **Design §5.0 "Removed".** "Before deleting each migration-only branch, the plan checks whether a fresh save can reach it. Back pay, for example, also pays the lantern after a trial pass in the same tab, so that path stays. Only branches that serve old saves are removed."
- **AC4 (part).** `src/progress.ts` and the files listed in §5.0 contain no reader for an older version (no `upgradeTo*`, `Legacy*`, `migrateLearning`, `cardFromReview`, `readGarden` or `normalize`).
- **AC7 (part).** Current-version fixtures round-trip unchanged, and every existing `isBehind`, `storedAhead` and two-tab test still passes on them. `sanitize` still drops an unknown item ID.

Contract C3 (from the index, unchanged):

> Gone after step 02: `LegacyBrush`, `readBrush` (`brush.ts`); `LegacySkillRecord`, `LegacyLearningState`, `migrateLearning` (`learning.ts`); `cardFromReview` (`scheduler.ts`); the migration-only branches of `backPay` (`rewards.ts`), of `plantingDay` (`garden.ts`) and the legacy じぶんで mode reading in `minigames/shuji.ts`, each only after checking that a fresh save cannot reach it. `validBrush(value: unknown): boolean` and `validLearning(value: unknown): boolean` lose their `legacy` argument. A source-scan test asserts that `src/` (excluding tests) contains none of `upgradeTo`, `Legacy`, `migrateLearning`, `cardFromReview`, `readGarden`, `normalize(`, `backupUnreadableSave`.

Shared constraints that apply here (from the index):

- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only. Each player action is one `saveUnlessBehind` write. Version rule (R20): any change to the save's shape raises `saveVersion`, and older saves start fresh; there are no migrations and no backup slots. **This step must not change the save's shape** (`saveVersion` stays 6). Narrowing what a validator accepts is allowed only for values that current code can never write; a stored save holding such a value then resets (R17), which is the intended behaviour.
- **Pure logic stays pure.** `progress.ts`, `rewards.ts`, `garden.ts`, `learning.ts` and `scheduler.ts` import no DOM and no `main.ts`. `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`), beside the code as `src/**/*.test.ts`, using `memoryStorage()` and explicit `day` numbers. Save fixtures come from `src/test-support/fixtures/saves.ts` (contract C2), built from `newProgress` and the game's own actions, never hand-written JSON of an old version. Record a red run before the green run where practical. Tests must pass `npm run check`.
- **Commits.** Work on `main`. One commit, message `Step 02: Remove the remaining compatibility code`. Do not push.

## 3. Dependencies and prerequisites

**Requires step 01** (done before this starts). Step 01 produces, in `src/progress.ts` (contract C1, unchanged):

```ts
export const saveVersion = 6;            // 7 from step 04
export function newProgress(day = 0, seed = seedFrom(`new:${day}`)): Progress;   // builds the current shape directly, no upgrade chain
export function validCurrent(value: unknown): boolean;   // the current version's full validation (was validV6 and its chain)
export function readSave(storage: Storage, key: string, day: number): { progress: Progress; trialReset: boolean; reset: boolean };
export function readProgress(storage: Storage, key: string, day: number): Progress;    // existing: readSave(...).progress
export function writeProgress(storage: Storage, key: string, progress: Progress): void; // existing, unchanged
export class NewerSaveError extends Error {}                                            // existing, unchanged
export function refuseNewerSave(storage: Storage, key: string): void;                   // existing, unchanged
export function isBehind(next: Progress, stored: Progress): boolean;                    // existing rules unchanged (step 04: chapter by gradeIndex)
export function storedAhead(storage: Storage, key: string, progress: Progress, day: number):
  { progress: Progress; trialReset: boolean; reset: boolean } | null;                   // null when absent, reset or newer
export function saveUnlessBehind(storage: Storage, key: string, progress: Progress, day: number): Progress | null;
export function seedFrom(text: string): number; export function randomSeed(): number;  // existing, unchanged
```

Step 01 already removed from `progress.ts`: `backupUnreadableSave`, `unreadableSuffix`, `unreadableSlots`, `upgradeToV3`…`upgradeToV6`, `newV2`, `gardenFromLegacy`, `readGarden`, `normalize`, `stripLegacyKeys`, `ProgressV2`…`ProgressV5`, `LegacyGarden`, `validV3`…`validV6` and the `legacy` arguments in `progress.ts`. After step 01, `migrateLearning`, `cardFromReview`, `readBrush` and `LegacyBrush` may have no caller left in `progress.ts`; if step 01 left any of them in use there (for example `validBrush(…, false)`), this step removes that use.

Step 01 also produces the fixtures in `src/test-support/fixtures/saves.ts` (contract C2, unchanged):

```ts
export const fixtureDay = 200;                                   // existing
export const smallInk: (strokes?: number) => Ink;                // existing
export const maxInk: () => Ink;                                  // existing
export const currentSaves: {
  fresh(): Progress;                     // newProgress(fixtureDay)
  garden(opening: Opening): Progress;    // each opening stage reached through the game's own actions
  collared(): Progress;                  // a passed trial: badges["collar-10"], chapter 9 (the string "9" from step 04)
  activeTrial(): Progress;               // a trial-kind run with at least one answer
  openErrand(): Progress;                // an open errand with its practice run started
  rich(): Progress;                      // grants, wallet earned and spent, memories, srs cards, sown and harvested, tools, decorations
};
```

The v1–v5 fixtures are gone after step 01. If step 01's execution record lists leftover compatibility code it did not reach, include it here.

No environment setup beyond `npm install` (already done). No blockers.

## 4. Scope and implementation guidance

### Inspected at `1fcab01` (existing code)

| Path | Compatibility code | Callers at `1fcab01` |
| --- | --- | --- |
| `src/brush.ts` | `LegacyBrush` (line ~51: `BrushProgress & { practice?: … }`), `readBrush` (~79: fills defaults and `sheet.character ?? "雨"`), `validBrush(value, legacy = false)` (~419; `legacy` checks `practice`) | `progress.ts` (removed by 01), `learning.ts` (`migrateLearning`'s type), `brush.test.ts` (~167–179), `minigames/shuji.test.ts` (~5, ~613–620) |
| `src/learning.ts` | `LegacySkillRecord`, `LegacyLearningState` (~22–24), `migrateLearning` (~93), `validReview` and `validLearning(value, legacy = false)` (~117–129) | `progress.ts` (removed by 01), `learning.test.ts` (~2–3, ~221, ~247–310) |
| `src/scheduler.ts` | `cardFromReview` and `streakIntervals` (~74–85) | `scheduler.test.ts` (~6, ~187), `progress.test.ts` (removed by 01) |
| `src/rewards.ts` | `backPay` (~67): its doc says "The v4 migration records `badge:collar-10` without the lantern, so a held badge whose lantern is missing is completed here" (the `else if (id === "badge:collar-10" && !owns(p, "lantern-hanamaru"))` branch) | `main.ts` on load, day change and leaving the trial |
| `src/garden.ts` | `plantingDay` (~136): `plantedOn ?? p.evidence.plant?.day ?? null`, documented as "for migrated saves (which have no `plantedOn`)" | `gardenRain`, `lastRainBefore` |
| `src/minigames/shuji.ts` | `orderMode` (~175): "the legacy じぶんで mode reads as おてほん" (`brush().mode === "recall"` → `"model"`) | the adapter's card opening |
| `src/brush.ts` | `BrushMode = "recall" \| "model" \| "trace"`; `validBrush` accepts `"recall"` | the desk offers only `model` and `trace` (`brush-desk.ts` ~39); write cards pass `mode: "recall"` to `attempt` (a `play.ts` input, not the saved brush mode) |
| `src/catalog.ts` | comment ~92: "`toys` is optional here (v4 and v5 saves have none); `validToys` requires it in a v6 save" | `validInventory` |

### Reachability check before each deletion (required)

For each branch, decide from the current code whether a save made by `newProgress` and the game's own actions can reach it. Write the answer and the evidence (the writer you found, or the absence of one) in the execution record, one line per branch. Then:

- **Unreachable from a fresh save:** delete it, and delete or rewrite the tests that only pinned old-save behaviour.
- **Reachable:** keep the behaviour, rewrite its comment so it no longer mentions migration, and add or keep a test that reaches it from a `currentSaves` fixture through real actions.

Specific guidance:

1. **`backPay` lantern branch (`rewards.ts`). Keep it** (design §5.0): a trial pass in the same tab grants `collar-10` through `trial.ts`, which must not import `rewards`, so back pay pays `badge:collar-10` and the lantern afterwards. Confirm which part of `backPay` serves that path (likely the normal `grant(p, "badge:collar-10", day)` call) and whether the `else if … !owns(p, "lantern-hanamaru")` completion branch can still be reached by a current save (a grant recorded without the lantern). If no current writer records `badge:collar-10` without giving the lantern, remove only that completion branch and its migration wording; keep the main back-pay loop and its tests. If unsure, keep the branch and reword its comment. Add or keep a test: `currentSaves.collared()` (or a fresh save that passes the trial through `finishRun`), then `backPay` grants `badge:collar-10` and the lantern exactly once.
2. **Other `backPay` owed items** (rank tiers, `quest:sprout`, `quest:paint`, `quest:park`, `quest:first-harvest`). These are paid in normal play as well; leave them unless you find one that only an old save can owe. Do not change grant IDs or amounts.
3. **`plantingDay` (`garden.ts`).** Check whether the opening flow always sets `garden.plantedOn` when the opening reaches `planted`. If it does, the `p.evidence.plant?.day` fallback only served migrated saves: remove it and its comment, and make sure `gardenRain` and `lastRainBefore` tests use fixtures from `currentSaves.garden(…)`. If a current path can leave `plantedOn` null at `planted`, `sprout` or `delivered`, keep the fallback and reword the comment.
4. **じぶんで mode (`shuji.ts`, `brush.ts`).** Check whether any current code writes `brush.mode = "recall"`. If none does, remove the `orderMode` conversion and narrow `BrushMode` and `validBrush` to `"model" | "trace"` for the saved brush (a stored save with `"recall"` then fails `validCurrent` and starts fresh, per R17). Keep `"recall"` wherever it is a `play.ts` attempt input for write cards; if the two uses share the `BrushMode` type, split the type rather than change the attempt input. If something still writes `"recall"`, keep it and reword the comment.
5. **`readBrush` (`brush.ts`).** Delete it. Before deleting, confirm that every current writer sets `sheet.character`; if one does not, keep `validBrush` accepting an absent `character` (as today) and record it, but do not keep `readBrush` (nothing reads old saves any more).
6. **`LegacyBrush`, `validBrush`'s `legacy` argument and the `practice` check.** Delete. `validBrush(value: unknown): boolean` neither checks nor requires `practice`. Decide whether a stray `practice` key is tolerated (as today for v5+) or rejected; the default is **tolerated**, matching PD6 (unknown keys are tolerated and kept).
7. **`learning.ts`.** Delete `LegacySkillRecord`, `LegacyLearningState`, `migrateLearning`, `validReview` and the `legacy` argument: `validLearning(value: unknown): boolean`. Drop the `LegacyBrush` import. A stray `review` key on a skill record stays tolerated (as today without `legacy`). Keep `Review` imports only if something else still needs them.
8. **`scheduler.ts`.** Delete `cardFromReview` and `streakIntervals`, and the `cardFromReview` describe block in `scheduler.test.ts`. Leave the rest of C1-era scheduler exports alone.
9. **`catalog.ts` and other comments.** Reword comments that mention v4/v5 saves or migrations where the code they describe stays (for example `validInventory`'s optional `toys`: decide whether `toys` can be required now that every current save has it; requiring it is fine because `newProgress` always writes `toys: {}`). Do not change behaviour for current saves.
10. **Tests.** Delete tests that only exercise removed code (`brush.test.ts` legacy cases and `readBrush defaults study to null`; `learning.test.ts` `migrateLearning` and `legacy` cases; `shuji.test.ts` ~613–620 legacy `practice` case; `scheduler.test.ts` `cardFromReview`). Keep every test of current behaviour; where one used a removed helper only to build its input, rebuild the input from `currentSaves` or `emptyLearning()`/`emptyBrush()`.
11. **Leave alone.** `isBehind`, `storedAhead`, `saveUnlessBehind`, `sanitize`, `sanitizeDaily`, `refuseNewerSave`, the save keys and `saveVersion` (6). No UI or copy changes. No new `Progress` fields.

### Proposed new file

- `src/no-legacy.test.ts` (name is the engineer's choice): uses `import.meta.glob(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true })` (the pattern in `src/ruby-aria.test.ts`) and asserts no source file contains `upgradeTo`, `Legacy`, `migrateLearning`, `cardFromReview`, `readGarden`, `normalize(`, `backupUnreadableSave`. Exclude `src/test-support/` only if a fixture name would match; prefer renaming the fixture. Note that `String.prototype.normalize("NFKC")` (step 03's `pup-name.ts`) must not trip the check: match `normalize(` only where it is not preceded by `.` (for example `/(?<![.\w])normalize\(/`), and document that in the test.

## 5. Verification

Test-first order:

1. Add the source-scan test; run it red (it fails while `LegacyBrush`, `migrateLearning`, `cardFromReview` exist).
2. Add or adjust the reachability tests (back pay for a collared current save; `gardenRain`/`lastRainBefore` on `currentSaves.garden(...)`; `validBrush` rejecting `mode: "recall"` if you narrow it, and `validCurrent` resetting such a save through `readSave` with `reset: true`).
3. Delete the code; run green.

Required checks (each through runlog; label `player-onboarding 02 engineer`):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 02 engineer" --timeout 600 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 02 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 02 engineer" --timeout 600 -- npm run build
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 02 engineer" --timeout 300 -- npm run content:check
```

Expected: all pass. The test count drops by the deleted legacy tests; record before and after counts. The two-tab suite (`isBehind`, `storedAhead`, `saveUnlessBehind` tests rebuilt in step 01 on `currentSaves`) passes unchanged (AC7). `sanitize` still drops an unknown item ID.

**Browser smoke (short; no visible change).** After `npm run build` and `npm run preview`, a small script at `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step02-qa.mjs` (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, mobile Chromium Pixel 7 and WebKit iPhone 13, run through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight for WebKit): a fresh save plays the move-in, plants the opening seed and opens 習字 on 雨 with no console errors, and a reload resumes. Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop the preview server afterwards.

## 6. Completion criteria

- [ ] Every C3 symbol is gone; `validBrush` and `validLearning` take one argument.
- [ ] Each migration-only branch has a recorded reachability decision (deleted, or kept with reworded comment and a test from a current fixture); the back-pay lantern path after a same-tab trial pass still works and is tested.
- [ ] The source-scan test exists and passes.
- [ ] `saveVersion` is still 6; no `Progress` shape change; two-tab tests pass unchanged.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded); browser smoke passes on both engines.
- [ ] One commit `Step 02: Remove the remaining compatibility code` on `main`, not pushed.
- [ ] Index row 02 set to `done` with the commit hash; slice 1 completion noted in [log.md](log.md).

## 7. Execution record

**Engineer, 2026-12-04.** Code commit `0af8c35` (`Step 02: Remove the remaining compatibility code`) on `main`, not pushed.

Commands (runlog IDs):

| Run | Command | Result |
| --- | --- | --- |
| #1426 | `npm test` (baseline at `5a73ad3`) | 1122 passed (50 files) |
| #1427 | `npx vitest run src/no-legacy.test.ts` (red) | 5 failed: `upgradeTo` (learning.ts comment), `Legacy`, `migrateLearning`, `cardFromReview`, `normalize(` (brush.ts's private ink helper) |
| #1429 | `npm test` (mid-step) | 2 failed: hand-built test gardens at `sprout`/`delivered` with `plantedOn: null` (now invalid); inputs fixed |
| #1431 | `npm test` | 1143 passed (51 files) |
| #1432 | `npm run check` | pass |
| #1433 | `npm run build` | pass |
| #1434 | `npm run content:check` | ok |
| #1435 | `awake.sh node .git/orchestrator/onboarding-step02-qa.mjs` against `npm run preview` | 25/25: Chromium (Pixel 7) and WebKit (iPhone 13, preflight passed), 390×844 and 320×568, reduced motion; fresh save → move-in → opening planted on the board → 習字 on 雨 → reload resumes; no console or page errors |

Evidence: `.git/orchestrator/reports/player-onboarding/step02-qa.json`, `step02-*-shuji.png`. Tests 1122 → 1143 (removed: `cardFromReview`, `migrateLearning` ×3, `readBrush defaults study to null`, the legacy-mode 習字 test, the back-pay lantern-completion test; added: source scan, validator narrowing and reset cases, PD6 stray-key cases, played-opening rain, same-tab trial back pay). The red runs for the narrowing tests were not recorded separately: the code edits were made in the same pass.

Reachability decisions (one per branch):

- `backPay` lantern completion branch (`else if … !owns(p, "lantern-hanamaru")`): **deleted**. `grant()` is the only writer of `p.grants` and gives the lantern in the same call; decorations never leave the inventory (sanitize keeps the known lantern). The same-tab trial-pass path (badge held, grant not yet recorded) is the normal `grant(p, "badge:collar-10")` call: kept, tested from `passTrial(currentSaves.garden("planted"))` (pays once, listed in the note, two-tab test rebuilt on it). New fixture export `passTrial(p, day)` in `saves.ts`; `collared()` uses it.
- Other `backPay` owed items: unchanged.
- `plantingDay` fallback to `evidence.plant.day`: **deleted**. `plot-board.ts` sets `plantedOn` on reaching `planted`; `promoteGarden` and `deliver` spread the garden and keep it. `validGarden` now requires a day for `planted`/`sprout`/`delivered` and `null` before.
- じぶんで saved mode: **deleted**. Writers of `brush.mode` are the desk buttons (`model`, `trace`) and trial-view's `"trace"` target; nothing writes `"recall"`. `BrushMode` is now `"model" | "trace"`; the write-card attempt input became `AttemptMode = BrushMode | "recall"` in `play.ts`. `orderMode` removed from `shuji.ts`. A stored `mode: "recall"` resets.
- `readBrush`: **deleted**. `saveSheet` always sets `sheet.character`; `emptyBrush` sets `character`, `study`, `drafts`. `validBrush` now requires `character`, `study`, `drafts` and each sheet's `character` (PD6: required in the type).
- `LegacyBrush`, `LegacySkillRecord`, `LegacyLearningState`, `migrateLearning`, `validReview`, `cardFromReview`, `streakIntervals`, the `legacy` arguments: **deleted**.
- `validInventory`: `toys` now required (`newProgress` always writes `toys: {}`).
- Stray `brush.practice` / skill `review` keys: **tolerated and kept, unread** (PD6, as for unknown top-level keys). Pinned in `progress.test.ts`, `brush.test.ts`, `learning.test.ts`, `shuji.test.ts`.

Other: brush.ts's private `normalize()` renamed `normalizeInk()` so the scan's `normalize(` pattern (`/(?<![.\w])normalize\(/`, which ignores `.normalize("NFKC")`) holds. Stale comments reworded in `garden.ts`, `catalog.ts`, `rewards.ts`, `fixtures/gardens.ts`; a `street.test.ts` title lost "(migrated v2)". `readClockOffset` untouched. `saveVersion` still 6; no `Progress` shape change; two-tab suites pass unchanged.

For later steps: `progress.ts`'s `shownElsewhere` still checks the lantern alongside the grant, now redundant but harmless (left, per "leave isBehind alone"); `validCurrent` still calls `validToys` after `validInventory`, also redundant. `gardenRain`'s `planted === null` arm at `sprout` is now unreachable. `plot-board.test.ts:16` builds a delivered garden with `plantedOn: null` that is never validated.

**Review round 1 (opus reviewer, 2026-12-04): clean.** Report `.git/orchestrator/reports/02-reviewer-1.md`; reviewer reruns #1440–1442, #1445, #1446 at `a709ead`. Found 0 blocking. N1 (the narrowing resets v6 saves that earlier builds wrote for pre-v5 players: `plantedOn` null at sprout/delivered, `brush.mode` "recall"): accepted by the coordinator under the user's no-backward-compatibility decision, no change. N2 (leftovers listed above: `shownElsewhere` lantern check, repeated `validToys`, unreachable `gardenRain` arm, `plot-board.test.ts:16` garden): accepted as harmless, left for the copy and cleanup steps. N3 (no separate red runs for the narrowing tests): noted, no change. Disputed: none.
