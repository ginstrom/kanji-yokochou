# Step 01: Save reader reset

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R16–R19), §2.4 (AC4, AC7), §3 "Save" and "Compatibility code", §5.0 · [Feature record](../../features/player-onboarding.md) (user decision: no backward compatibility)

**Intricate: yes** (save logic, two-tab rules). Assign a strong tier.

## 1. Identity and objective

**Step 01: Save reader reset** (slice 1, part 1 of 2). `readSave` reads only the current save version (still **6** in this step). Older, versionless, unparsable or invalid saves start a fresh game with a short status line. A save from newer code is never overwritten. The migration chain, the legacy save types, the `:unreadable` backup slots and the v1–v5 fixtures are removed from `progress.ts` and its tests. The two-tab tests are rebuilt on current-version fixtures made with `newProgress` and the game's own actions.

Nothing visible changes for a player with a current v6 save. A player with an older or broken save sees a fresh game and the reset line.

Step 02 removes the remaining compatibility code outside `progress.ts` (`brush.ts`, `learning.ts`, `scheduler.ts`, `rewards.ts`, `garden.ts`, `minigames/shuji.ts`). This step may leave those exports in place, unused, so long as `npm run check` passes.

## 2. Requirements and context

From the design (restated):

- **R16 One save format.** `readSave` reads only the current `saveVersion`. Every reader for an older version is removed, and so is every field kept only for old saves.
- **R17 Mismatched saves start fresh.** A stored save with an older version, no version, or contents that fail validation is discarded: the page starts a fresh game and replaces the stored save on its first write. A short status line says so. There is no backup slot.
- **R18 Newer saves are never overwritten.** A stored save with a higher version than the page writes is left untouched. The page refuses to write (`refuseNewerSave`, as today) and shows the existing status message.
- **R19 Two-tab guard unchanged.** `isBehind`, `saveUnlessBehind` and `storedAhead` keep every rule that compares two current-version saves. `sanitize` keeps dropping item IDs the content bank no longer has.
- **Design §5.0 "Kept":** `saveVersion`, `NewerSaveError`, `refuseNewerSave`, `isBehind`, `storedAhead`, `saveUnlessBehind`, `sanitize`, `sanitizeDaily`, every validator for current fields, and the separate playtest save key.
- **Design §5.0 "Fresh-game write":** `main.ts` writes nothing until the first action, as today. That first write replaces the old stored value through `saveUnlessBehind`, which treats an unreadable or older stored value as "no stored save" and never as "ahead".

Acceptance criteria this step serves (v6 is the current version here; step 04 re-checks with v7):

- **AC4 (part).** A stored older save (v5 here), a save with no `version`, and a current-version save that fails validation each load as a fresh game, show the reset status line, and the first write replaces the stored save. A stored save one version newer (v7 here) is left byte-identical and the page shows the existing newer-save status. `src/progress.ts` contains no reader for an older version (no `upgradeTo*`, `Legacy*`, `readGarden`, `normalize`). The source scan across the other files is step 02's.
- **AC7 (part).** Current-version fixtures (every garden stage, a passed collar, an active trial, an open errand) built from `newProgress` and the game's own actions round-trip through write and read unchanged. Every existing `isBehind`, `storedAhead` and two-tab test still passes once rebuilt on these fixtures, including grants, wallet, memories, cards, sown and harvested counts, badges, chapter, trial runs and errands. `sanitize` still drops an unknown item ID.

Shared constraints that apply (from the index):

- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only; furigana, sound and playtest-clock keys untouched. Each player action is one `saveUnlessBehind` write (`persist()` in `main.ts`). Version rule (R20): any shape change raises `saveVersion`; older saves start fresh; no migrations and no backup slots. The day is the integer from `src/clock.ts`.
- **Pure logic stays pure.** `progress.ts` imports no DOM and no `main.ts`.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`), beside the code, using `memoryStorage()` from `src/test-support/memory-storage.ts` and explicit `day` numbers. Fixtures live in `src/test-support/fixtures/saves.ts` and are built from `newProgress` and real actions, never hand-written JSON of an old version. Record a red run before green where practical. Tests must pass `npm run check`.
- **Language and a11y.** New copy uses `ruby()` from `src/scenes.ts` (never a hand-written `<rt>`); the reset line below is copied exactly from design §A.6 and is `provisional`.
- **Branch and commits.** Work on `main`. One commit, message `Step 01: Save reader reset`. Do not push.

## 3. Dependencies and prerequisites

- No prior step. Baseline: `main` at `1fcab01`, 1139 tests passing (runlog #1413).
- `npm install` already done (`node_modules` present).
- Existing code this step consumes, unchanged: `sanitize`, `sanitizeDaily`, `isBehind` (its rules), `shownElsewhere`, `refuseNewerSave`, `NewerSaveError`, `seedFrom`, `randomSeed`, `writeProgress`, and the current-field validators imported into `progress.ts` (`validGarden`, `validBrush`, `validLearning`, `validTrialState`, `validTrialRecords`, `validBadges`, `validErrand`, `validSrs`, `validRanks`, `validGrants`, `validWallet`, `validInventory`, `validVisit`, `validToys`, `validMemories`).
- Produces for later steps: contracts C1 and C2 below. Step 02 relies on nothing in `progress.ts` still calling `migrateLearning`, `cardFromReview`, `readBrush` or the `legacy` validator arguments. Step 04 raises `saveVersion` to 7 and updates C2's `collared()` chapter to `"9"`.

## 4. Scope and implementation guidance

### Contracts produced (copied from the index; do not change)

#### C1. Save reader (step 01; step 04 raises the version) — `src/progress.ts`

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

`readSave` table (design §5.0):

| Stored value | Result |
| --- | --- |
| absent | `{ progress: newProgress(day), trialReset: false, reset: false }` |
| not JSON, not an object, no numeric `version`, or `version < saveVersion` | `{ progress: newProgress(day), trialReset: false, reset: true }` |
| `version > saveVersion` | throws `NewerSaveError`; nothing is written |
| `version === saveVersion` and `validCurrent` passes | the save after `sanitize` (unknown item IDs dropped; an unknown active trial run cleared and reported as `trialReset`), `reset: false` |
| `version === saveVersion` and `validCurrent` fails | `{ progress: newProgress(day), trialReset: false, reset: true }` |

`readSave` never throws for an unreadable save. `saveUnlessBehind` calls `refuseNewerSave` first, then treats an absent, unreadable, older or invalid stored value as "no stored save" (write; never "ahead"). Removed: `backupUnreadableSave`, `unreadableSuffix`, `unreadableSlots`, `upgradeToV3`…`upgradeToV6`, `newV2`, `gardenFromLegacy`, `readGarden`, `normalize`, `stripLegacyKeys`, `ProgressV2`…`ProgressV5`, `LegacyGarden`, `validV3`…`validV6` (folded into `validCurrent`) and the validators' `legacy` arguments in `progress.ts`.

`main.ts` (step 01): a fresh game from `readSave` (absent or `reset`) is replaced by `newProgress(day, randomSeed())` (PD4). On `reset`, `#save-status` shows the reset line (PD8):

```ts
const resetMessage = `${ruby("前", "まえ")}の ${ruby("記録", "きろく")}は ${ruby("使", "つか")}えないので、はじめから に したよ。`;
```

A `NewerSaveError` on load or in `persist()` shows the existing newer-save message (`unreadableMessage`, unchanged text). The `storage` event ignores a `reset` result (PD5). The copy of the first phone preview's save and sessionStorage clock into the playtest key is removed.

#### C2. Current-version save fixtures (step 01; step 04 updates) — `src/test-support/fixtures/saves.ts`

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

The v1–v5 fixtures (`v1Saves`, `v2Saves`, `olderV2Save`, `keptFields`, `v3Save`, `v3BrushedSave`, `v3BadgedSave`, `v4FullSave`, `v4Gardens`, `v4StageSave`, `v5Saves`) are deleted. Step 04 adds `pup` and `start` to what `newProgress` returns, so the builders change only where they set `chapter`.

### Planner defaults that apply (from the index)

- **PD4** `readSave` returns `newProgress(day)` (deterministic, for tests). `main.ts` replaces it with `newProgress(day, randomSeed())` whenever the result came from an absent or reset save.
- **PD5** The `storage` event ignores a `reset` result: this tab keeps its progress, and its next write replaces the stored value. `NewerSaveError` shows the existing newer-save message.
- **PD6** `validCurrent`: every field the `Progress` type declares as required must be present and valid; only fields optional in the type (`daily`, `notes.backPayIds`, optional brush draft flags) may be absent. Unknown top-level keys are tolerated and kept, as today.
- **PD7** `:unreadable` backup keys already in players' storage are left alone; no cleanup code.
- **PD8** The reset line goes in `#save-status`, set with `innerHTML` from the static `resetMessage` (no user data). It stays until the next save status replaces it.

### Inspected (at `1fcab01`)

- `src/progress.ts` (714 lines): `Progress` with `version: 6`; `newProgress` builds through `upgradeToV6(upgradeToV5(upgradeToV4(upgradeToV3(newV2()))))`; `readSave` has a v1…v6 ladder and throws `"Unrecognized walk save"`; `validProgress(value, legacy)` treats `mapOpen`, `introSeen`, `chapter`, `homeDoor`, `painterPreview`, `street` as optional because `normalize` filled defaults for v2–v4; `validV3`…`validV6` chain; `stripLegacyKeys` deletes `brush.practice` and `SkillRecord.review` from v5/v6 saves; `storedAhead` swallows any throw; `saveUnlessBehind` backs up an unreadable save via `backupUnreadableSave` (5 slots, `:unreadable` suffix) and throws when it cannot.
- `src/main.ts` lines 70–105: load path (`readSave`, `newProgress(day, randomSeed())` when the key is absent, the first-phone-preview copy using `readClockOffset(sessionStorage)` and `readProgress(localStorage, saveKey, …)`, catch → `backupUnreadableSave` + `unreadableMessage`); `showSaveStatus()` (line 247) sets `textContent`; `persist()` (line 263) shows `unreadableMessage` on `NewerSaveError`; the `storage` listener (line ~825) calls `adoptStored(readSave(...))` and on throw backs up and shows `unreadableMessage`; `restart` uses `persist(true)` with `refuseNewerSave`. Imports at lines 21–22 include `backupUnreadableSave`, `readProgress`, `writeProgress`.
- `index.html` line 114: `<small id="save-status" role="status" aria-atomic="true">` in the footer, visible on every view including the move-in.
- `src/progress.test.ts` (1300 lines, 127 `it`s): migration suites (v1…v6, `migrateLearning`, `upgradeTo*`), unreadable backup suites (`unreadableSuffix`), the "newer version" suite (version 7 / 99), and the `isBehind` / `storedAhead` / two-tab suites built on the v1–v5 fixtures.
- `src/test-support/fixtures/saves.ts` (297 lines) and its importers: `kanji-wall.test.ts`, `minigames/shuji.test.ts`, `plot-board.test.ts`, `progress.test.ts`, `quests.test.ts`, `rewards.test.ts`, `toys.test.ts`, `trial-errand.test.ts`, `trial.test.ts`.

### Changes (proposed)

1. **`progress.ts` reader.**
   - Make `newProgress` build the v6 shape directly as one object literal (the fields `newV2` set, plus the v3–v6 defaults the upgrades added: `studyGrade: 10`, `learning` empty, `trial: null`, `trials: {}`, `badges: {}`, `errand: null`, `srs: emptySrs(day)`, `ranks: emptyRanks()`, `grants: {}`, `wallet: emptyWallet(day)`, `inventory: { seeds: {}, tools: [], decorations: [], toys: {} }`, `placements: { garden: {}, front: {} }`, `notes: { backPay: null }`, `memories: []`, `grabSeed: seed >>> 0`, `garden: newGarden()`, `brush: emptyBrush()` with `study: null`). Before deleting the chain, pin the current output: add a test that `newProgress(fixtureDay, 7)` deep-equals the value the old chain produced (capture it once while the chain still exists, as a red-then-green safety net), then remove the chain.
   - Write `validCurrent(value)`: `record(value) && value.version === saveVersion` plus every check `validV6` made today, with the formerly optional v2 fields now required (PD6) and no `legacy` arguments (call `validBrush(brush)` and `validLearning(learning)` with their default `false`; step 02 removes the parameters).
   - Rewrite `readSave` to the C1 table. Parse inside `try`; any parse failure or non-record → reset. Read `version`: non-number → reset; `> saveVersion` → `throw new NewerSaveError(version)`; `< saveVersion` → reset; equal → `validCurrent` then `sanitize`. Return `reset` on every path.
   - `storedAhead`: return null when the key is absent, the read reports `reset`, or the read throws (newer). Otherwise as today.
   - `saveUnlessBehind`: keep `refuseNewerSave` first; read with `readSave`; when `reset` is true treat it as no stored save; drop the backup branch. Keep `shownElsewhere` and `isBehind` as they are.
   - Delete everything listed under "Removed" in C1. Keep `seedFrom` and `randomSeed`. `saveVersion` stays 6.
   - Remove the imports that only the removed code used (`migrateLearning`, `cardFromReview`, `readBrush`, `LegacyBrush`, `LegacyLearningState`, `handCharacters` if unused, `Plot`/`Seed` if unused). Leave those exports in their own modules for step 02.
2. **`main.ts`.**
   - Load: `const loaded = readSave(...)`; if the key was absent or `loaded.reset`, use `newProgress(day, randomSeed())`; if `loaded.reset`, set `saveStatus.innerHTML = resetMessage` after `showSaveStatus()` would have run (so it is not overwritten on load). Catch only `NewerSaveError` (show `unreadableMessage`, keep the in-memory fresh game; `persist` will keep refusing). Any other throw is a bug: let a non-`NewerSaveError` surface as today's 「きろく できなかったよ。」 path rather than silently swallowing it (choose the simplest; record the choice).
   - Delete the first-phone-preview copy block (the `testEnabled && … readClockOffset(sessionStorage)` branch). Remove now-unused imports (`backupUnreadableSave`, `readProgress`, `writeProgress` if unused, `readClockOffset` if unused).
   - `storage` listener: `const loaded = readSave(...)`; if `loaded.reset`, return without adopting (PD5); on `NewerSaveError`, show `unreadableMessage`; no backup.
   - `persist()` and `restart` keep their behaviour; `restart` still `refuseNewerSave`s.
   - `resetMessage` constant exactly as in C1. It is `provisional` copy (design §A.6).
3. **Fixtures (C2).** Replace `src/test-support/fixtures/saves.ts` content with `currentSaves` built only through exported game actions (for example `garden.ts` `dig`/`sow`/`cover`/`water`, `promoteGarden`/`growOnVisit` from `progress.ts`, `trial.ts` `startRun`/`answerItem`/`finishRun`, the errand helpers, `rewards.ts` `grant`/`earn`/`buy`/`useToy`, `play.ts` `openVisit`/`attempt`/`commit`). Keep `fixtureDay`, `smallInk`, `maxInk`. Delete the v1–v5 fixtures.
4. **Tests.**
   - In `progress.test.ts`, delete the migration and backup suites. Add the reader suite and rebuild the two-tab suites (section 5).
   - In the other eight importers, replace uses of deleted fixtures with `currentSaves` builders. Where a test only exercised a migration path, delete it and note it in the execution record. Do not weaken a test that checks current behaviour.

### Exclusions

- No change to `saveVersion` (stays 6), to the `Progress` shape, or to `isBehind`'s rules.
- No edits to `brush.ts`, `learning.ts`, `scheduler.ts`, `rewards.ts`, `garden.ts`, `minigames/shuji.ts` beyond what `npm run check` forces (step 02 owns them).
- No copy changes other than `resetMessage`; `unreadableMessage` keeps its text (step 08's copy pass may rewrite it).
- Do not edit older QA scripts in `.git/orchestrator/`; their seeded v3–v5 cases are expected to break here.

## 5. Verification

### Unit tests (write first; record the red run)

`src/progress.test.ts`, using `memoryStorage()` and `fixtureDay`:

1. `readSave` table, one case per row: absent → fresh, `reset: false`, storage unchanged; `'{"version":3,'` (not JSON) → reset; `'[]'`, `'"x"'`, `'null'` → reset; `{}` and `{"version":"6"}` (no numeric version) → reset; a hand-written `{ version: 5, … }` → reset; a `currentSaves.fresh()` with one required field deleted (for example `introSeen`, `street`, `grabSeed`) → reset; valid `currentSaves.*()` → equal to the written value after `sanitize`, `reset: false`; `{"version":7}` and `{"version":99,"x":1}` → throws `NewerSaveError`. For every reset row, `storage.getItem(key)` is byte-identical afterwards (reading never writes) and no `:unreadable` key exists.
2. `saveUnlessBehind` over each reset row: writes `progress`, returns null, the stored value is now the v6 save. Over a stored v7 save: throws `NewerSaveError` and the stored string is byte-identical. Over the playtest key: same.
3. `storedAhead` returns null for absent, each reset row and a newer save; returns the stored save when it is ahead.
4. Round trip (AC7): for every `currentSaves` builder and every garden opening stage, `writeProgress` then `readSave` returns a deep-equal progress with `reset: false`, `trialReset: false`.
5. `sanitize`: a current save holding an unknown item ID in `learning.items`, an errand and an active trial run loses it; the active run is cleared and `trialReset` is true.
6. Two-tab suite rebuilt on `currentSaves` (AC7): every `isBehind` rule today has (grants, tools, decorations, memories, wallet earned and spent, `srs.done`, sown, harvested, badges, chapter, finished trial runs, active trial run, answered count, errand stages, `shownElsewhere`) keeps a positive and a negative case, with the second tab's state produced by a real action on a copy of the first.
7. `newProgress` pin: deep-equal to the old chain's output for a fixed day and seed (see change 1).
8. A source-text check that `src/progress.ts` contains none of `upgradeTo`, `Legacy`, `readGarden`, `normalize(`, `stripLegacyKeys`, `backupUnreadableSave`, `unreadable` (read the file with `import.meta.glob` `?raw`, as `src/ruby-aria.test.ts` does).

### Commands

```sh
RL=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$RL run --label "player-onboarding 01 engineer" --timeout 300 -- npm test
$RL run --label "player-onboarding 01 engineer" --timeout 240 -- npm run check
$RL run --label "player-onboarding 01 engineer" --timeout 300 -- npm run build
$RL run --label "player-onboarding 01 engineer" --timeout 240 -- npm run content:check
```

Expected: all pass. The test count drops (migration tests removed) and gains the new cases; record both counts.

### Browser QA

Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step01-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs` in the same folder). Run `npm run build`, then `npm run preview` (port 4173), then `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`. Mobile Chromium (Pixel 7) and WebKit (iPhone 13), 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Keep a blank-page click preflight that aborts WebKit when the click misses (display asleep). Evidence (screenshots, JSON) under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop the preview server afterwards.

Cases (seed `localStorage` before the page script runs, via `addInitScript` or a first navigation then reload):

- **Older save** (a v5-shaped object with `version: 5`): the move-in shows (fresh game); `#save-status` text contains 「はじめから に したよ」 and its `rt` elements are `aria-hidden`; storage is unchanged until the first action; after 「むぎの畑へ」 the stored save has `version: 6`.
- **No version** (`{"garden":{}}`) and **invalid v6** (a fresh v6 save with `street` removed): same as above.
- **Not JSON** (`{"version":6,`): same as above; no `kanji-no-sanpo:save:unreadable` key appears.
- **Newer save** (`{"version":7,"x":1}`): the page shows 「きろくを よめなかったよ。まえの きろくは のこして あるよ。」; after tapping 「むぎの畑へ」 the stored string is byte-identical.
- **Current v6 save** (made in the browser by playing to the garden, then reloading): resumes where it was, no reset line, 「つづきから あそべるよ。」 as today.
- **Playtest key** (`?playtest` with an older save under `kanji-no-sanpo:playtest-save`): resets the same way; the real save key is untouched.
- **Two tabs** with a current save: tab A plants, tab B (stale) taps an action; B adopts A's save rather than overwriting it (as the existing two-tab behaviour).
- Layout at 320 px: the reset line wraps without horizontal scroll.

## 6. Completion criteria

- [x] C1 and C2 implemented exactly as written; `saveVersion` is still 6.
- [x] Every removed symbol in C1 is gone from `src/progress.ts`; the first-phone-preview copy is gone from `main.ts`.
- [x] Red run recorded, then `npm test`, `npm run check`, `npm run build`, `npm run content:check` green (runlog IDs recorded).
- [x] Browser QA passes on Chromium and WebKit (or WebKit aborted by the preflight, recorded and rerun with the display awake).
- [x] Commit `Step 01: Save reader reset` on `main` (not pushed).
- [x] Index row 01 set to `done` with the commit hash; a line added to [log.md](log.md).
- [x] Execution record lists: removed tests (by suite) and why, any test rewritten from an old fixture, how non-`NewerSaveError` throws on load are handled, and any compatibility export left for step 02.

## 7. Execution record

**Engineer, 2026-12-04.** Code commit `d7780a1` (`Step 01: Save reader reset`) on `main`, not pushed.

Commands (runlog IDs):

| Run | Command | Result |
| --- | --- | --- |
| #1414 | `npm test` (baseline at `9f2766e`) | 1139 passed |
| #1415 | `npx vitest run src/progress.test.ts` (red, new suite before the reader) | 92 failed, 71 passed: `validCurrent` missing, no `reset` field, unparsable and older saves threw |
| #1416 | `npm test` | 1122 passed (50 files) |
| #1417 | `npm run check` | pass |
| #1418 | `npm run build` | pass |
| #1419 | `npm run content:check` | ok |
| #1420 | `awake.sh node .git/orchestrator/onboarding-step01-qa.mjs` against `npm run preview` | 232/232 passed: Chromium (Pixel 7) and WebKit (iPhone 13), 390×844 and 320×568, furigana on and off, reduced motion; WebKit preflight passed |

Browser evidence: `.git/orchestrator/reports/player-onboarding/step01-qa.json` and `step01-*.png` (the reset line on the move-in at each size and engine). Cases: v5, versionless, invalid v6 (no `street`) and non-JSON saves each show the move-in and the reset line (3 `rt`, all `aria-hidden`), leave storage untouched until 「むぎの畑へ」, then hold a v6 save, with no `:unreadable` key; `{"version":7,"x":1}` shows the newer-save message and stays byte-identical after the tap; a save played to the garden in the browser resumes with no reset line; the planted fixture resumes with 「つづきから あそべるよ。」; `?playtest` resets the playtest key and leaves the real key byte-identical; two tabs: B adopts A's move-in through the storage event, and B ignores an older value another page writes (PD5) and replaces it on its next write; no horizontal scroll at 320 px.

Tests: 1139 → 1122. `progress.test.ts` went from 127 to 163 cases.

- Removed (migration or backup only): `progress.test.ts` suites `backupUnreadableSave`, `save v3` v1 and v2 loaders, `upgradeToV3`, the v3 → v4 and v4 → v5 suites (`upgradeToV4`, `upgradeToV5`, the §5.11 garden table, cards from reviews, ranks from `practice`), "migrated plants grow, but never at once", "a stored, unmigrated v4 save does not hold back a v5 tab", the stray `practice` / `review` strip test, every `:unreadable` backup test and "a second unreadable save"; `toys.test.ts` "migrates every v5 fixture to v6", "the migrated seed is stable", "v1 to v4 saves still load".
- Kept and rebuilt on `currentSaves`: the readSave rejection lists (now reset cases, plus PD6's newly required fields), sanitizing, daily counts, save size, `saveUnlessBehind`, newer-save refusal, `isBehind` (every rule, a positive and a negative case, the stale tab made by a real action on a copy), the errand two-tab suite, `promoteGarden`; `plot-board.test.ts` "migrated v4 saves on the board" became "a saved opening on the board" (`garden("planting")`, `garden("sprout")`); `kanji-wall.test.ts` fixture uses `rich()`; `trial.test.ts` uses `activeTrial().trial`, `collared().trials`, `openErrand().errand` and `rich()`; `rewards.test.ts` back-pay tests use a built `owedSave()` (komatsuna count 1, not the migration's 2) and `badgedWithoutLantern()`, and "v5 save before grants existed" became "a played save with no grants recorded" (`rich()` with grants cleared); `toys.test.ts` malformed-toy cases now expect a reset instead of a throw.
- Added: the `readSave` table (every row, both keys, storage byte-identical), `storedAhead` (absent, reset, newer, ahead), round trips for every builder and opening, fixture checks, the `newProgress` pin (captured from the old chain before deletion), `validCurrent`, and the source scan of `progress.ts`.

Decisions and deviations:

- Non-`NewerSaveError` throws on load and in the `storage` listener: shown as 「きろく できなかったよ。」 (the existing save-error line) rather than swallowed; `readSave` itself no longer throws for any unreadable save, so only a storage failure can reach it.
- `validStreet` now requires `greetingLine` (null or a line index), per PD6.
- A v6 save with a stray `brush.practice` or `SkillRecord.review` now loads with the key kept (it is ignored by the validators); `stripLegacyKeys` is gone as listed.
- `readSave` returns the exported `LoadedSave` type (`{ progress, trialReset, reset }`); `storedAhead` returns `LoadedSave | null`.
- Fixtures set `introSeen`, `mapOpen` and `street.metMugi` directly, as `main.ts` does (no exported action). `currentSaves` also exports `openings` (every `Opening` in story order).
- Left for step 02, unused by `progress.ts`: `migrateLearning`, `LegacyLearningState`, `cardFromReview`, `readBrush`, `LegacyBrush`, the `legacy` parameters of `validBrush` / `validLearning`, and `backPay`'s migration branches. `main.ts` no longer imports `readClockOffset`, but it is still live through `makeClock` (`src/clock.ts:21`, the playtest clock), so step 02 must not remove it. Comments in `brush.ts` and `learning.ts` still mention `readSave` stripping legacy keys.

**Review round 1 (opus reviewer, 2026-12-04): clean.** Report `.git/orchestrator/reports/01-reviewer-1.md`; reviewer reruns #1421–1425 at `5d93266`. Found 0 blocking. N1 (the browser two-tab case does not exercise a stale tab's tap through `saveUnlessBehind`; the unit two-tab suites cover it): accepted, no change. N2 (the record said `readClockOffset` was unused; it is still used by `makeClock`): fixed in this record. Disputed: none.
