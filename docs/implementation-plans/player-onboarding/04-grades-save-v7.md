# Step 04: Grades, chapter registry and save v7

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R8, R11, R16–R20), §2.4 (AC4, AC7), §4.2, §5.0, §5.3, §5.4, §6 · [Feature record](../../features/player-onboarding.md)

**Intricate: yes** (save shape, validation, two-tab rules).

## 1. Identity and objective

**Step 04: Grades, chapter registry and save v7.** Add `src/chapters.ts` (the twelve 級 as `GradeId` strings, the chapter registry, `startableGrades`, `gradeLabel`, and a check that every startable entry has content). Raise the save to v7: `chapter` and `studyGrade` become `GradeId` strings, and two new fields, `pup` and `start`, are added for onboarding. Replace the `Chapter` type (`10 | 9`) with `GradeId` at every call site, and compare grades through `gradeIndex` and `atLeast`. After this step a stored v6 save starts a fresh game (R17), and a fresh game still plays exactly as before. No name sheet exists yet, so the move-in keeps its current text (PD3).

## 2. Requirements and context

Restated from the design:

- **R8 Chapter registry.** The registry lists the twelve 級 in order (10, 9, 8, 7, 6, 5, 4, 3, 準2, 2, 準1, 1). Each entry has a status (`startable`, `street-only` or `coming`), an access rule (`free` or a product ID) and its display facts. At this revision 10級 is `startable` and free. 9級 is `street-only` and free: the paint studio exists, but there is no 9級 ledger, trial or practice. Every other 級 is `coming`.
- **R11 `GradeId` strings.** Grades are stored as `GradeId` strings. The save validator accepts all twelve, so a later chapter needs no new grade encoding.
- **R17 Mismatched saves start fresh.** A stored save with an older version, no version, or contents that fail validation is discarded. The page starts a fresh game, replaces the stored save on its first write, and shows the reset line. No backup slot. (Built in step 01; after this step v6 is the older version.)
- **R18 Newer saves are never overwritten.** A stored save with a higher version (now 8 or above) is left untouched; the page refuses to write (`refuseNewerSave`) and shows the existing newer-save message.
- **R19 Two-tab guard unchanged.** `isBehind`, `saveUnlessBehind` and `storedAhead` keep every rule that compares two current-version saves. `sanitize` still drops item IDs the content bank no longer has. `stored.chapter < next.chapter` becomes a `gradeIndex` comparison with the same meaning.
- **R20 Version rule.** Any change to the save's shape raises `saveVersion`, and saves from the old version reset. This step is such a change: 6 → 7.
- **AC4 (v7 part).** With v7 in place, a stored v6 save (any stage, including a passed collar), a save with no `version`, and a v7 save that fails validation each load as a fresh game; the first write replaces the stored save. (The name sheet half of AC4 belongs to step 05.) A stored v8 save is left byte-identical, and the page shows the existing newer-save status.
- **AC7.** Current-version fixtures (every garden stage, a passed collar with chapter `"9"`, an active trial, an open errand) built from `newProgress` and the game's own actions round-trip through write and read unchanged. Every existing `isBehind`, `storedAhead` and two-tab test still passes on these fixtures, including grants, wallet, memories, cards, sown and harvested counts, badges, chapter (now by `gradeIndex`), trial runs and errands. `sanitize` still drops an unknown item ID.
- **§5.3 invariants.** `chapters` has exactly one entry per grade, in `grades` order. Every `startable` entry has content: ledger, items and trial (today 10級 only). A `free` entry's `startable` status never depends on `owned`. `owned` is supplied by the caller, is always empty today, and is never saved in `Progress`. The registry does not import chapter content.
- **§6 Rollback.** Slices 2 and 3 share v7, so v7 carries `GradeId` together with `pup` and `start`. That is why this step introduces all four fields at once.

Shared constraints that apply here (from the index): pure modules (`progress.ts`, `chapters.ts`, `street.ts`, `trial.ts`, `quests.ts`) import no DOM and no `main.ts`; `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden` (it may import `chapters.ts`); one `saveUnlessBehind` write per action; naming and choosing a start are not progress, so `isBehind` gets no new rule; ruby only through `ruby()`; tests test-first with Vitest in `node`, using `memoryStorage()` and explicit days; fixtures are built from `newProgress` and real actions, never hand-written old-version JSON.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD2 | The whole of C5 (grades, registry, `startableGrades`, `gradeLabel`, the startable-content check) lands here with v7. Slice 3 (step 07) adds only the picker view, its wiring and the playtest preview (`previewChapters`). |
| PD3 | v7 lands one step before the name sheet. Between 04 and 05 a fresh game plays with the fallback 「こいぬ」 in the move-in. Saves reset twice during this plan (v1–v5 at step 01, v6 here), as R20 allows. |
| PD6 | `validCurrent` requires every field the `Progress` type declares as required; only fields optional in the type (`daily`, `notes.backPayIds`, optional brush draft flags) may be absent. Unknown top-level keys are tolerated and kept. This now includes `pup` and `start` (required, nullable). |
| PD13 | `gradeLabel("準2")` is `${ruby("準", "じゅん")}2${ruby("級", "きゅう")}`. Not shown anywhere yet. |
| PD14 | Display facts of `coming` entries (school year, new-kanji count) are taken from the official grade overview by this step's engineer, are not rendered anywhere at this revision, and are listed in this file's execution record for the user's review. |
| PD17 | `noneOwned` (an empty set) everywhere; entitlements are the release plan's. |

## 3. Dependencies and prerequisites

- **Step 01 (save reader reset)** must be done. It provides, in `src/progress.ts`, the C1 contract: `validCurrent`, `readSave` returning `{ progress, trialReset, reset }`, the reset table, `saveUnlessBehind` treating unreadable/older stored values as absent, and `saveVersion = 6`. In `main.ts` it provides the reset line in `#save-status` and the fresh-game seed rule. It also provides the C2 fixtures (`currentSaves`) in `src/test-support/fixtures/saves.ts`, with `collared()` at chapter `9` (number).
- **Step 02 (compat removal)** must be done: no legacy readers remain, `validBrush(value)` and `validLearning(value)` have no `legacy` argument, and a source-scan test guards against old-version readers.
- **Step 03 (pup name)** must be done: `src/pup-name.ts` exports `PupName` and `validateName` (C4).
- **Existing code at `1fcab01`** (inspected): `Chapter = 10 | 9` in `src/street.ts`; `studyGrade: 10` literal in `Progress`; `rankLabel(number: Chapter)` in `src/neighborhood.ts`. If step 01 or 02 changed a line number below, find the site by symbol.

### Contracts consumed (copied from the index, unchanged)

**C1. Save reader (step 01; this step raises the version)** — `src/progress.ts`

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

**C2. Current-version save fixtures (step 01; this step updates)** — `src/test-support/fixtures/saves.ts`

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

Step 04 adds `pup` and `start` to what `newProgress` returns, so the builders change only where they set `chapter`.

**C4. Pup name (step 03), the parts consumed here** — `src/pup-name.ts`

```ts
export interface PupName { name: string; reading: string | null }   // reading: hiragana, only when name has kanji
export type NameError = "empty" | "long" | "chars" | "space" | "reading-needed" | "reading-chars" | "reading-long";
export type NameResult = { ok: true; value: PupName } | { ok: false; error: NameError };
export function validateName(rawName: string, rawReading: string): NameResult;
```

## 4. Scope and implementation guidance

### Contracts produced (copied from the index, unchanged)

**C5. Grades and chapter registry (step 04; step 07 adds `previewChapters`)** — `src/chapters.ts` (new)

```ts
export const grades = ["10", "9", "8", "7", "6", "5", "4", "3", "準2", "2", "準1", "1"] as const;
export type GradeId = (typeof grades)[number];
export const isGradeId = (value: unknown): value is GradeId => grades.some((g) => g === value);
export const gradeIndex = (g: GradeId): number => grades.indexOf(g);         // 0 = 10級 … 11 = 1級
export const atLeast = (have: GradeId, need: GradeId): boolean => gradeIndex(have) >= gradeIndex(need);
export interface ChapterEntry {
  grade: GradeId;
  status: "startable" | "street-only" | "coming";
  access: { kind: "free" } | { kind: "product"; productId: string };
  schoolYear: string;   // ruby HTML, e.g. 小学1年生
  newKanji: number;
}
export const chapters: readonly ChapterEntry[];   // 10 startable free 小学1年生 80; 9 street-only free 小学2年生 160; the rest coming
export const noneOwned: ReadonlySet<string>;      // new Set(): today nothing is owned; never saved in Progress
export function startableGrades(list: readonly ChapterEntry[], owned: ReadonlySet<string>): GradeId[];
//   entries with status "startable" whose access is free or whose productId is in `owned`, in list order
export function gradeLabel(g: GradeId): string;   // `${g}${ruby("級", "きゅう")}`, with 準 as ruby("準", "じゅん"); replaces rankLabel
// step 07: export const previewChapters: readonly ChapterEntry[];   // playtest-only fixture: chapters with 9 startable
```

Invariants (tested in `src/chapters.test.ts`): one entry per grade in `grades` order; every `startable` entry has content (ledger, items, trial; today only `"10"`); a `free` entry's startability never depends on `owned`.

**C6. Save v7 (step 04)** — `src/progress.ts`, `src/street.ts`, `src/trial.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts`

```ts
interface Progress {
  version: 7;
  // … every v6 field, except:
  chapter: GradeId;            // was 10 | 9
  studyGrade: GradeId;         // was the literal 10
  pup: PupName | null;         // new; null = not named yet
  start: GradeId | null;       // new; null = onboarding not finished
}
export const saveVersion = 7;
```

`newProgress` returns `pup: null`, `start: null`, `chapter: "10"`, `studyGrade: "10"`. `validCurrent` adds: `chapter` and `studyGrade` pass `isGradeId`; `pup` is null or `validateName(pup.name, pup.reading ?? "")` is ok with an equal value; `start` is null or a `GradeId`. `Chapter` is removed from `street.ts`; every use becomes `GradeId`. `canVisit(place, progress, chapter: GradeId)`: the studio needs `atLeast(chapter, "9")`. `grantCollar` sets `chapter = "9"`. `quests.ts` uses `!atLeast(p.chapter, "9")` for its 10級-only rule. `isBehind` uses `gradeIndex(stored.chapter) > gradeIndex(next.chapter)`. `rankLabel` (`neighborhood.ts`) is replaced by `gradeLabel`. In `main.ts`, `chapter()` returns `GradeId` and the playtest preview uses `"9"`.

### Registry data

| 級 | status | access | schoolYear (ruby HTML) | newKanji |
| --- | --- | --- | --- | --- |
| 10 | startable | free | 小学1年生 | 80 |
| 9 | street-only | free | 小学2年生 | 160 |
| 8, 7, 6, 5, 4, 3, 準2, 2, 準1, 1 | coming | free (placeholder; access for later chapters is the release plan's) | per the official grade overview (4級 and above say 中学生 and so on) | per the official grade overview |

Record the values chosen for the `coming` rows in the execution record (PD14). Write `schoolYear` with `ruby()` on every kanji. `chapters.ts` imports only `ruby` from `src/scenes.ts`; it does not import curriculum content.

**Startable-content check.** In `src/chapters.test.ts`, keep a test-local table of the content each grade has today (10級: the `kanji10` ledger in `src/curriculum.ts`, its practice/trial items in `src/curriculum-items.ts`, and `trialId` in `src/trial.ts`) and assert that every `startable` entry appears in it. Marking another grade `startable` without content then fails this test.

### Call sites to change (inspected at `1fcab01`)

Source:

- `src/street.ts:8` `export type Chapter = 10 | 9;` → removed. `src/street.ts:20` `canVisit(place, progress, chapter: Chapter)` → `chapter: GradeId`; line 28 `return chapter <= 9;` → `atLeast(chapter, "9")`.
- `src/trial.ts:144` `canVisit("trial", p, p.chapter)` (type flows through; check it still compiles). `src/trial.ts:303–307` `grantCollar` sets `p.chapter = 9` → `"9"`. Comment at line 110 ("Nothing here reads `previewRank`, `chapter()` or `studyGrade`") stays true.
- `src/quests.ts:208` `if (p.chapter > 9 || !p.badges[collarBadge]) return null;` → `!atLeast(p.chapter, "9")`.
- `src/neighborhood.ts:44` imports `Chapter`; line 46 `export const rankLabel = (number: Chapter) => …` → removed in favour of `gradeLabel`; line 84 the `chapter: () => Chapter` dependency → `() => GradeId`; line 132 `rankLabel(chapter())` and line 320 `rankLabel(state.chapter)` → `gradeLabel(…)`; line 136 `canVisit(place, state, chapter())` unchanged in shape.
- `src/main.ts:18` imports `rankLabel` → `gradeLabel` from `chapters.ts`; line 113 `const chapter = () => previewRank ? 9 : progress.chapter;` → `"9"`; line 377 `if (chapter() <= 9)` → `atLeast(chapter(), "9")`; line 442 `progress.chapter === 9` → `=== "9"`; line 443 `rankLabel(previewRank ? 10 : 9)` → `gradeLabel(previewRank ? "10" : "9")`; lines 419, 495, 523, 684 pass `chapter()` to `canVisit` (type only).
- `src/progress.ts`: `Progress.version`, `chapter`, `studyGrade`, new `pup` and `start`; `newProgress`; `validCurrent` (the old checks `chapter === 10 || chapter === 9` and `studyGrade === 10`); `isBehind` line 589 `stored.chapter < next.chapter` → `gradeIndex(stored.chapter) > gradeIndex(next.chapter)` (same meaning: stored is further along); `saveVersion = 7`.

Tests that set or assert numeric chapter or studyGrade (update to strings; keep each test's meaning):

- `src/progress.test.ts` (lines 114–192, 279–280, 314, 362, 471–540, 819, 903–904 at `1fcab01`; step 01 rewrote much of this file, so find them by content).
- `src/trial.test.ts:557–603` (grants chapter 9; "ignores studyGrade and the existing chapter value"), `645`, `704–706`.
- `src/street.test.ts:23, 34–36` (chapter 9 with no badge).
- `src/quests.test.ts:43, 227–229, 383–386, 407`.
- `src/trial-errand.test.ts:309–316`, `src/play.test.ts:628–630`, `src/rewards.test.ts:304–306` (snapshot `chapter` unchanged; likely no edit needed).
- `src/test-support/fixtures/saves.ts` `currentSaves.collared()` → chapter `"9"`.

### Invariants to preserve

- `isBehind` gains no rule for `pup` or `start` (they are not progress). Every other rule is unchanged.
- `start` grants nothing; nothing in this step writes `pup` or `start` except `newProgress` (null). Step 05 adds the writers.
- `trial.ts` reads neither `studyGrade` nor `start`.
- The move-in, nameplate and 手帳 heading keep their current text in this step (the name slots are steps 05 and 06).

### Exclusions

No onboarding UI, no `onboarding.ts`, no picker, no `previewChapters`, no copy changes. Do not touch the release plan.

## 5. Verification

Test-first: write the failing tests below, record a red run, then implement.

**Unit tests (Vitest).**

- `src/chapters.test.ts`: `grades` order and length 12; `isGradeId` accepts all twelve and rejects `10`, `"準3"`, `""`, `null`; `gradeIndex("10") === 0`, `gradeIndex("1") === 11`; `atLeast("9", "9")`, `atLeast("準2", "3")` true, `atLeast("10", "9")` false; `chapters` has one entry per grade in order; 10 is startable free 小学1年生 80, 9 is street-only free 小学2年生 160, the rest coming; `startableGrades(chapters, noneOwned)` is `["10"]`; with a fixture list where 9 is startable it is `["10", "9"]`; a fixture product-gated startable entry appears only when its productId is in `owned`; a free startable entry appears whatever `owned` holds; `gradeLabel("10")` equals `` `10${ruby("級", "きゅう")}` `` and `gradeLabel("準2")` per PD13, with every `<rt>` `aria-hidden`; the startable-content check.
- `src/progress.test.ts` (v7):
  - `newProgress` has `version: 7`, `pup: null`, `start: null`, `chapter: "10"`, `studyGrade: "10"`; `saveVersion === 7`.
  - Each `currentSaves` fixture round-trips through `writeProgress` and `readSave` unchanged (`reset: false`), including `collared()` with chapter `"9"` (AC7).
  - A v7 save with `pup: { name: "ハナ", reading: null }` and with `{ name: "花子", reading: "はなこ" }` round-trips; `start: "10"` round-trips.
  - Fresh game with `reset: true` for each: a v6 save built by taking a current fixture and setting `version: 6` and numeric `chapter`/`studyGrade` (and dropping `pup`/`start`); a save with no `version`; v7 with `chapter: 9` (number), `studyGrade: "準3"`, `pup: { name: "花子", reading: null }`, `pup: { name: "ポチ2", reading: null }`, `pup: { name: "ハナ", reading: "はな" }` (reading on a kana name), `start: 10`, missing `pup`, missing `start`.
  - A stored `{"version":8,…}` save: `readSave` throws `NewerSaveError`; `saveUnlessBehind` throws and leaves the stored string byte-identical; `storedAhead` returns null.
  - First write after a v6 reset replaces the stored value with a v7 save (`saveUnlessBehind` writes, returns null).
  - `isBehind`: a stored save with chapter `"9"` is ahead of a next save with `"10"`; equal chapters are not; next `"9"` vs stored `"10"` is not behind. The rest of the rebuilt two-tab suite still passes (AC7). A stored save that differs only in `pup` or `start` is not ahead.
  - `sanitize` still drops an unknown item ID on a v7 save.
- `src/street.test.ts`, `src/trial.test.ts`, `src/quests.test.ts`: the studio opens at `"9"` and not at `"10"`; `grantCollar` sets `"9"`; the 10級-only quest rule uses `atLeast`.
- `src/ruby-aria.test.ts` passes (it scans every source file, including `chapters.ts`).

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 04 engineer" --timeout <s> -- <command>`):

- `npm test` (`--timeout 600`), red run first, then green.
- `npm run check` (`--timeout 300`).
- `npm run build` (`--timeout 600`).
- `npm run content:check` (`--timeout 300`).

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step04-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs` in the same folder). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Run it as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`, and keep a blank-page click preflight that aborts WebKit when it misses (the display-sleep problem). Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop the server afterwards. Cases:

1. Seeded v6 save (take a v6 save from the step 01 QA evidence or build one in the page with the old shape, e.g. a collared save with numeric `chapter: 9`): the page opens on the move-in as a fresh game with the reset line in `#save-status`; after the first action the stored save has `version: 7`, `chapter: "10"`, `pup: null`.
2. Seeded `{"version":8,"x":1}`: the stored string is byte-identical after load and after an action; the newer-save message shows.
3. Fresh game plays: move-in (still the current fallback text), むぎの畑へ, the garden opening; reload resumes; stored `chapter` and `studyGrade` are `"10"`.
4. Collar pass opens the studio: seed a v7 save that has just passed the trial (build it with the game's actions in a Node helper and inject it, or play the trial), and check that the map shows ペンキ工房, the 手帳 rank reads 9級, and the stored `chapter` is `"9"`. `?playtest&rank=9` still previews the 9級 map.

The older QA scripts in that folder are reference only; their seeded v6 cases are expected to break from this step.

## 6. Completion criteria

- [ ] `src/chapters.ts` and `src/chapters.test.ts` exist and match C5 exactly; the registry data matches the table above; coming-entry values recorded in the execution record (PD14).
- [ ] `Progress` is v7 per C6; `saveVersion = 7`; `newProgress` returns the v7 defaults; `validCurrent` enforces the C6 rules and PD6.
- [ ] `Chapter` and `rankLabel` are gone; every call site listed above uses `GradeId`, `atLeast`, `gradeIndex` or `gradeLabel`.
- [ ] `currentSaves.collared()` stores chapter `"9"`; every fixture round-trips; the two-tab suite passes (AC7).
- [ ] v6, versionless and invalid v7 saves reset; v8 is refused and left byte-identical (AC4, v7 part).
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` green, with runlog IDs (and the red run) recorded below.
- [ ] `onboarding-step04-qa.mjs` passes on Chromium and WebKit (or WebKit's abort is recorded with the reason).
- [ ] One commit `Step 04: Grades, chapter registry and save v7` on `main`; not pushed.
- [ ] Index row 04 updated to `done` with the commit hash; deviations and the coming-entry values recorded below; a log line added to [log.md](log.md).

## 7. Execution record

**Engineer, 2026-12-04, on `main` from `1e024f7`.** Commit `7c25c26` (Step 04: Grades, chapter registry and save v7).

Commands (runlog):

| Run | Command | Result |
| --- | --- | --- |
| #1449 | `npm test` (baseline at `1e024f7`) | 1172 passed |
| #1450 | `npm test` (red: tests written, code unchanged) | 10 failed, plus `chapters.test.ts` (no module) and `progress.test.ts` (fixture `passTrial` asserts `chapter === "9"`) failing to load |
| #1451 | `npm test` (green) | 1219 passed, 53 files |
| #1452 | `npm run check` | exit 0 |
| #1453 | `npm run build` | exit 0 |
| #1454 | `npm run content:check` | exit 0 |
| #1455 | `awake.sh node onboarding-step04-qa.mjs` against `npm run preview` | 168/168 passed (Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, furigana on/off, reduced motion); WebKit preflight passed |

Browser evidence: `.git/orchestrator/reports/player-onboarding/step04-qa.json`, `step04-*.png`; fixtures `step04-fixtures.json` (built in Node from `currentSaves` and `passTrial`; the v6 save is `collared()` with `version: 6`, numeric `chapter`/`studyGrade`, no `pup`/`start`). Preview server stopped.

What changed: `src/chapters.ts` per C5; `Progress` v7 per C6 (`validPup` requires `validateName` to return exactly the stored value, so a stored name with stray spaces or a katakana reading resets the save); `isBehind` compares `gradeIndex`; `Chapter` and `rankLabel` removed; call sites in `street.ts`, `trial.ts`, `quests.ts`, `neighborhood.ts`, `main.ts` use `GradeId`, `atLeast`, `gradeLabel`. Tests: new `chapters.test.ts`; `progress.test.ts` v7 rows (v6 resets built from current fixtures, invalid `pup`/`start`/grade rows, v8 refused, pup/start round-trips, every `GradeId` accepted, pup/start not progress); studio at `"9"` and later (street, quests); `toys.test.ts` version pins moved to 7/8.

Startable-content check: the test-local table for 10級 checks `ledger` covers `kanji10` and equals `newKanji` (80), `p10-`/`t10-`/`m10-` items exist, and `trialId` and `trialSlots` exist.

**PD14, `coming` entries for the user's review** (from the official 漢検 grade overview; not rendered anywhere; all `access: free` as a placeholder):

| 級 | schoolYear | newKanji |
| --- | --- | --- |
| 8 | 小学3年生 | 200 |
| 7 | 小学4年生 | 202 |
| 6 | 小学5年生 | 193 |
| 5 | 小学6年生 | 191 |
| 4 | 中学生 | 313 |
| 3 | 中学生 | 284 |
| 準2 | 高校生 | 328 |
| 2 | 高校生 | 185 |
| 準1 | 大人 | 864 (about 3000 total minus 2136) |
| 1 | 大人 | 3000 (about 6000 total minus 3000) |

Deviations: none from C5/C6. The trial test "ignores studyGrade and the existing chapter value" now sets `studyGrade = "9"` and `chapter = "9"` (same meaning). The step 02 N2 leftovers were not touched (none of those lines changed).

For later steps: `newProgress` returns `pup: null, start: null`; nothing writes them yet (step 05). `noneOwned` and `chapters` are ready for `onboardingStep`/`commitName`.

**Review round 1 (opus), 2026-12-04: clean.** Report `.git/orchestrator/reports/04-reviewer-1.md`; reviewer reruns #1456–1460 (1219 tests; browser 256/256). Found: N1 (non-blocking), `main.ts:440` hides the playtest 9級 map button only when `chapter === "9"`. Fixed: none. Disputed: none. Coordinator decision: N1 deferred to the index follow-up `grade-9-chapter` (use `atLeast(progress.chapter, "9")` then). Carried to step 05 (index, "Notes carried between steps"): the name sheet must save exactly the value `validateName` returns.
