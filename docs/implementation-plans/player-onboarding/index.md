# Player onboarding (slices 1–4): implementation plan

**Purpose.** Simplify the save logic to one format that resets on mismatch (slice 1). Let a new player name the pup, show the name in the move-in, the nameplate and the 手帳 heading, and rename it from 手帳 (slice 2). Add the chapter registry, `GradeId` and a starting-級 picker that appears only when two or more 級 are startable, which today it never is (slice 3). Rewrite the pre-existing hiragana copy under the child-audience rules and list every change for the user's review (slice 4).

**Source design.** [player-onboarding.md](../../designs/player-onboarding.md), approved by the user 2026-12-04, revised at `96ff532`. Decisions in force are in the State section of the [feature record](../../features/player-onboarding.md). The [release plan](../../release-plan.md) depends on this feature only through the registry (R8) and `GradeId` (R11). Plan written against `main` at `1fcab01`. At that commit 1139 tests pass (runlog #1413, design baseline). Requirement IDs R1–R20 and AC1–AC8 are the design's. Its §A.6 is the source for every new line of Japanese and must be copied exactly. All new copy is `provisional`.

**User decisions (2026-12-04) that shape the plan.** Saves need no backward compatibility yet: no v6 → v7 migration, no one-time ask (R5 withdrawn), and an older or invalid save starts a fresh game. Simplifying the save logic comes first. Naming defaults are accepted: kanji names with a reading, the fallback 「こいぬ」, the suggestions ハナ / コロ / タロウ. Coordinator default: the name sheet has no skip button.

**Progress log.** [log.md](log.md) holds run histories, measurements and review summaries.

## Shared constraints (every step)

- **Language and a11y.** All UI, `aria-label`s and errors are Japanese, copied from design §A.6 (new strings) or appendix B (copy pass). Player-facing kanji carry ruby through `ruby()` from `src/scenes.ts`, which emits `<rt aria-hidden="true">`. Never write `<rt>` by hand (`src/ruby-aria.test.ts` fails on a bare `<rt>` in any source file). `aria-label`, `title` and `alt` use bare kanji. Tap targets are at least 44 × 44 px. Layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. New animation is instant under `prefers-reduced-motion: reduce`. The name field's font is 16 px or larger.
- **Copy rules.** The minigame-progression design §A rules plus this design's §A.2: natural kanji with ruby on every kanji, simple at 10級 with 分かち書き, kana where children's books use kana, half-width digits, 「{n}級」 and never 漢検 or 漢字検定 in UI copy (exceptions: the promise line and the このゲームについて notice). The player's name goes into copy only through `pupName` (visible text) or `pupNamePlain` (attributes), never by hand and never with くん or ちゃん. `window.confirm` text stays kana. Learning content (scene notes, practice and trial items, answer choices, write prompts) is out of scope.
- **Name privacy (R7).** The name never leaves the device: no network request, no `console` output, no playtest panel line carries it. It is escaped wherever it is rendered.
- **Saves.** Keys `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save` only; the furigana, sound and playtest-clock keys are untouched. Each player action is one `saveUnlessBehind` write (`persist()` in `main.ts`). Naming, renaming and choosing a start 級 are not progress: `isBehind` gets no new rule. **Version rule (R20):** any change to the save's shape raises `saveVersion`, and saves from an older version start fresh. There are no migrations and no backup slots. The day is the integer from `src/clock.ts`.
- **Pure logic stays pure.** `progress.ts`, `pup-name.ts`, `chapters.ts`, `onboarding.ts`, `street.ts`, `trial.ts`, `quests.ts`, `rewards.ts`, `garden.ts`, `learning.ts` and `scheduler.ts` import no DOM and no `main.ts`. `trial.ts` gains no imports from `scheduler`, `ranks`, `play`, `rewards`, `catalog` or `garden`.
- **Tests.** Logic is test-first with Vitest (`npm test`, environment `node`; views are tested as HTML strings). Tests sit beside the code as `src/**/*.test.ts` and use `memoryStorage()` from `src/test-support/memory-storage.ts` and explicit `day` numbers. Save fixtures live in `src/test-support/fixtures/saves.ts` and, from step 01, are built from `newProgress` and the game's own actions (contract C2), never hand-written JSON of an old version. Record a red run before the green run where practical, and say so when not. Tests must pass `npm run check`.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding <NN> <role>" --timeout <s> -- <command>`. Commands that exist: `npm test`, `npm run check`, `npm run build` (check + vite build), `npm run content:check`, `npm run content:release-check` (exits 1 while provisional content is served; expected), `npm run sprites:check`, `npm run dev` (port 5173), `npm run preview` (port 4173).
- **Browser checks.** Each step with a visible change writes its own Playwright script at `$(git rev-parse --git-common-dir)/orchestrator/onboarding-stepNN-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs` in the same folder). Run mobile Chromium (Pixel 7) and WebKit (iPhone 13) against `npm run preview` after `npm run build`, at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. **WebKit on this Mac misroutes mouse input while the display sleeps:** run the script through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` and keep a blank-page click preflight that aborts WebKit when it misses. Evidence goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`, never the working tree. Stop servers you start. Older QA scripts there (`minigame-browser-qa.mjs`, `kanken10-browser-qa.mjs` and others) are reference only: do not edit them. Their fresh-save and seeded-save cases are expected to break at steps 01, 04 and 05.
- **Trademark.** Onboarding copy says 「{n}級の 漢字」, never 漢検 or 漢字検定 (`docs/vision.md`, "Trademark usage").
- **Branch and commits.** Work on `main` (feature record). One commit per step, message `Step NN: <title>`, plus a commit that records the index row if it is separate. Engineers do not push; pushing is the coordinator's call.

## Tasks

| Step | File | Outcome | Depends on | Intricate | Status |
| --- | --- | --- | --- | --- | --- |
| **Slice 1** | | **save reset** | | | |
| 01 | [01-save-reader-reset.md](01-save-reader-reset.md) | `readSave` reads only the current version and resets older, versionless or invalid saves with a status line; newer saves refused; no backups; migration chain, legacy types and v1–v5 fixtures removed from `progress.ts`; two-tab tests rebuilt on current-version fixtures | — | **yes** (save logic) | done (`d7780a1`) |
| 02 | [02-compat-removal.md](02-compat-removal.md) | Remaining compatibility code removed from `brush.ts`, `learning.ts`, `scheduler.ts`, `rewards.ts`, `garden.ts`, `minigames/shuji.ts`; validators lose `legacy`; a source-scan test proves no old-version reader remains | 01 | **yes** (save and data logic) | done (`0af8c35`) |
| **Slice 2** | | **naming** (with the v7 save it shares with slice 3) | | | |
| 03 | [03-pup-name.md](03-pup-name.md) | Pure `src/pup-name.ts`: `validateName` (the §5.2 table), `pupName`, `pupNamePlain`, escaping, suggestions, fallbacks | — | no | done (`58c8928`) |
| 04 | [04-grades-save-v7.md](04-grades-save-v7.md) | `src/chapters.ts` (grades, `GradeId`, registry, `startableGrades`, `gradeLabel`, startable-content check); save v7 (`pup`, `start`, string `chapter` and `studyGrade`); `Chapter` → `GradeId` in street, trial, quests, neighborhood and main; `isBehind` by `gradeIndex` | 02, 03 | **yes** (save shape, two-tab rules) | done (`7c25c26`) |
| 05 | [05-name-sheet.md](05-name-sheet.md) | Pure `src/onboarding.ts` (`onboardingStep`, `commitName`, `commitStart`); `src/onboarding-view.ts` name sheet (new mode, IME-safe validation, focus); `#onboarding` section; `main.ts` shows it before the move-in; slots N1 and N2 | 04 | **yes** (onboarding state machine, IME input) | done (`7d6e483`) |
| 06 | [06-name-slots-rename.md](06-name-slots-rename.md) | Slots N3 (nameplate) and N4 (手帳 heading); 名前を 変える in 思い出 opens the sheet in rename mode as a `<dialog>` with やめる; renamed status line; masking of a kanji name during a write card | 05 | no | done (`8f4c670`) |
| **Slice 3** | | **starting 級** | | | |
| 07 | [07-start-grade-picker.md](07-start-grade-picker.md) | 級 picker view (`pickerHtml`), wired for the `"grade"` step; `?playtest&picker` layout preview with a fixture registry that saves nothing | 06 | no | done (`1fc5193`) |
| **Slice 4** | | **copy pass** | | | |
| 08 | [08-copy-pass-a.md](08-copy-pass-a.md) | `src/copy-check.test.ts` (hiragana-run check with allow-list); appendix B header (carried review items) and rows for `trial-view.ts`, `main.ts`, `quests.ts`; those files rewritten | 07 | no | done (`dfea779`) |
| 09 | [09-copy-pass-b.md](09-copy-pass-b.md) | Appendix B rows and rewrites for `index.html`, `reading.ts`, `neighborhood.ts`, `paint.ts` and the ≈70-line sweep of the remaining modules; all §4.3 files under the copy check | 08 | no | done (`4c9fce0`) |
| **Verification** | | | | | |
| 10 | [10-final-verification.md](10-final-verification.md) | Whole-feature browser QA (design §7) on Chromium and WebKit, the v6-page-refuses-v7 check, full command pass, README note | 09 | no | done (`5d19b4a`; verification fixes `8c28a0b`) |

**Execution order.** 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 09 → 10.

Why this order: the user asked for the save simplification first (01, 02). The name model (03) comes before save v7 (04) because v7 validates `pup` with `validateName`. Save v7 carries `pup`, `start` and the string grades together, as design §5.4 and §6 "Rollback" require, so the registry module lands in 04 with `GradeId` (PD2). The sheet (05) needs v7 and the registry. Rename (06) reuses the sheet. The picker (07) reuses the onboarding state from 05. The copy pass (08, 09) runs last so it sees every string the earlier steps leave, and because it edits `main.ts`, `index.html` and `neighborhood.ts`, which 05–07 also edit.

**Safe parallel group.** Step 03 touches only the new files `src/pup-name.ts` and `src/pup-name.test.ts`, so it may run alongside 01 or 02. Everything else is sequential.

**Integration checkpoints.** After 01: a stored v5 save, a versionless save and an invalid v6 save each load as a fresh game with the reset line; a stored v7 save is left byte-identical with the newer-save message; a normal v6 save plays on; the two-tab suite passes. After 02: slice 1 is done (AC4's source scan passes with v6 as the current version). After 04: `saveVersion` is 7; a v6 save resets; a fresh game still plays (the move-in shows the fallback 「こいぬ」); passing the trial stores `chapter: "9"` and opens the studio. After 05: a fresh save opens on the name sheet, and 決める leads to a move-in with the name in it. After 06: slice 2 is done (AC1, AC2, AC3, AC5). After 07: slice 3 is done (AC6); the shipped game shows no picker. After 09: slice 4 is done (AC8 apart from the browser pass). After 10: whole plan.

## Cross-step contracts

Task files copy these unchanged. "Existing" means in the tree at `1fcab01`. A step may add exports; it may not rename or change one listed here without updating this index and every consuming task file.

### C1. Save reader (step 01; step 04 raises the version) — `src/progress.ts`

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

### C2. Current-version save fixtures (step 01; step 04 updates) — `src/test-support/fixtures/saves.ts`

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

### C3. Compatibility code removed (step 02)

Gone after step 02: `LegacyBrush`, `readBrush` (`brush.ts`); `LegacySkillRecord`, `LegacyLearningState`, `migrateLearning` (`learning.ts`); `cardFromReview` (`scheduler.ts`); the migration-only branches of `backPay` (`rewards.ts`), of `plantingDay` (`garden.ts`) and the legacy じぶんで mode reading in `minigames/shuji.ts`, each only after checking that a fresh save cannot reach it. `validBrush(value: unknown): boolean` and `validLearning(value: unknown): boolean` lose their `legacy` argument. A source-scan test asserts that `src/` (excluding tests) contains none of `upgradeTo`, `Legacy`, `migrateLearning`, `cardFromReview`, `readGarden`, `normalize(`, `backupUnreadableSave`.

### C4. Pup name (step 03) — `src/pup-name.ts`

```ts
export interface PupName { name: string; reading: string | null }   // reading: hiragana, only when name has kanji
export type NameError = "empty" | "long" | "chars" | "space" | "reading-needed" | "reading-chars" | "reading-long";
export type NameResult = { ok: true; value: PupName } | { ok: false; error: NameError };
export const maxNameLength = 8;          // code points
export const maxReadingLength = 12;      // code points
export const nameSuggestions = ["ハナ", "コロ", "タロウ"] as const;
export const fallbackName = "こいぬ";      // N1, N3 (and pupName's fallback)
export const fallbackStageName = "子犬";   // N2
export function hasKanji(rawName: string): boolean;                 // NFKC + trim, then /\p{Script=Han}/u
export function validateName(rawName: string, rawReading: string): NameResult;
export function escapeHtml(text: string): string;                   // & < > " '
export function pupName(p: { pup: PupName | null }): string;       // HTML: ruby(escapeHtml(name), escapeHtml(reading)) | escapeHtml(name) | "こいぬ"
export function pupNamePlain(p: { pup: PupName | null }, fallback?: "こいぬ" | "子犬"): string;  // bare name, else the fallback (default "こいぬ")
```

Validation order (design §5.2): `name = rawName.normalize("NFKC").trim()`; empty → `empty`; any whitespace → `space`; any code point outside `[\p{Script=Hiragana}\p{Script=Katakana}ー々\p{Script=Han}A-Za-z]` → `chars` (・ is not allowed); only prolonged-sound or iteration marks (ー ヽ ヾ ゝ ゞ 々 〻) → `chars` (verification fixes); more than 8 code points → `long`. If the name contains `\p{Script=Han}`: reading = `rawReading.normalize("NFKC").trim()` with ァ–ヶ converted to hiragana (code point − 0x60; ー kept); empty → `reading-needed`; anything outside hiragana plus ー → `reading-chars`; more than 12 → `reading-long`. Otherwise `reading` is `null` and a typed reading is ignored.

### C5. Grades and chapter registry (step 04; step 07 adds `previewChapters`) — `src/chapters.ts`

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

### C6. Save v7 (step 04) — `src/progress.ts`, `src/street.ts`, `src/trial.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts`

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

### C7. Onboarding state (step 05) — `src/onboarding.ts`

```ts
export type OnboardingStep = "name" | "grade" | "move-in" | null;
export function onboardingStep(p: Progress, registry: readonly ChapterEntry[], owned: ReadonlySet<string>): OnboardingStep;
//   introSeen → null; pup === null → "name"; start === null → "grade"; otherwise "move-in"
export function commitName(p: Progress, value: PupName, registry: readonly ChapterEntry[], owned: ReadonlySet<string>): void;
//   sets p.pup = value; when p.start === null and startableGrades(registry, owned).length < 2, also sets
//   start = studyGrade = chapter = "10". Changes nothing else (a rename changes only pup).
export function commitStart(p: Progress, grade: GradeId): void;
//   start = studyGrade = chapter = grade. No badge, grant, reward or other field.
```

### C8. Onboarding view (step 05; step 06 adds rename; step 07 adds the picker) — `src/onboarding-view.ts`, `index.html`

```ts
export interface SheetState { mode: "new" | "rename"; name: string; reading: string; error: NameError | null }
export function nameSheetHtml(state: SheetState): string;
export function pickerHtml(options: readonly ChapterEntry[]): string;                 // step 07
export interface OnboardingDeps {
  current: () => Progress;
  persist: () => boolean;
  registry: () => readonly ChapterEntry[];
  owned: () => ReadonlySet<string>;
  done: () => void;   // after a new-player commit (name or grade): main re-renders and moves focus
}
export interface OnboardingView {
  render(step: "name" | "grade"): void;                                               // into #onboarding
  openRename(dialog: HTMLDialogElement, onClose: (renamed: boolean) => void): void;   // step 06
}
export function mountOnboarding(section: HTMLElement, deps: OnboardingDeps): OnboardingView;
```

DOM hooks (QA scripts rely on them): `<section id="onboarding" aria-labelledby="onboarding-title" hidden>` before `#move-in`; heading `#onboarding-title` (`tabindex="-1"`); name field `#pup-name`; reading field `#pup-reading` (present only when `hasKanji(name)`); error line `#pup-error` (`role="status"`, tied to the field by `aria-describedby`); suggestion buttons `button[data-suggest]`; 決める `#pup-commit`; やめる `#pup-cancel` (rename only); picker options `button[data-grade]`; the move-in line `#move-in-line`; the rename dialog `<dialog id="rename-dialog">` and the 手帳 button `#rename-pup` (step 06).

### C9. Name slots (steps 05 and 06)

| Slot | Step | Where | With a name | Fallback |
| --- | --- | --- | --- | --- |
| N1 | 05 | `#move-in-line` | `${pupName(p)}、${ruby("一級", "いっきゅう")}を めざす。` | same with 「こいぬ」 |
| N2 | 05 | `#move-in-stage` `aria-label` | `はちまきを した ${pupNamePlain(p, "子犬")}が 荷物を 運んでくる` | 子犬 |
| N3 | 06 | dialogue nameplate on the pup's lines | `pupName(p)` passed to `greetingCard(index, replaying, pupLabel: string)` | 「こいぬ」 (replaces 「ぼく」) |
| N4 | 06 | `#notebook-title` | `${pupName(p)}の ${ruby("漢字手帳", "かんじてちょう")}` | `ruby("漢字手帳", "かんじてちょう")` (as today) |

### C10. Copy check and appendix B (steps 08 and 09) — `src/copy-check.test.ts`, design appendix B

`copy-check.test.ts` holds `copyFiles: readonly string[]` (step 08: `src/trial-view.ts`, `src/main.ts`, `src/quests.ts`; step 09 adds `index.html`, `src/reading.ts`, `src/neighborhood.ts`, `src/paint.ts` and the remaining §4.3 modules) and `allowList: readonly { file: string; run: string; reason: string }[]` (an entry excuses its run only in its own `file`; the field was added in step 08 and carried to step 09; the verification fixes add `src/onboarding-view.ts`, `src/pup-name.ts` and `src/chapters.ts` to `copyFiles`). It scans string literals and template text (comments excluded) after removing `ruby(…)` calls, tags and `${…}`; each removal ends a hiragana run. It fails on a run of 6 or more hiragana (spaces and punctuation ignored) that is not on the allow-list (design §5.6). Appendix B is section B of `docs/designs/player-onboarding.md`: the carried review items first (step 08), then one row per changed string: file, key or context, old, new, §A rule, status `provisional`.

## Requirement mapping

| Req / AC | Steps |
| --- | --- |
| R16 one save format | 01, 02 |
| R17 mismatched saves start fresh | 01 (04 re-checks with v6 as the older version) |
| R18 newer saves never overwritten | 01, 04, 10 (v6 page against a v7 save) |
| R19 two-tab guard unchanged, `sanitize` kept | 01, 04 |
| R20 version rule | 04 (shared constraint "Saves") |
| R1 name sheet | 05 |
| R2 validation | 03, 05 (inline errors, IME) |
| R3 kanji names need a reading | 03, 05 |
| R4 name slots N1–N4 | 05 (N1, N2), 06 (N3, N4) |
| R5 | withdrawn by the user |
| R6 rename | 06 |
| R7 name stays on device, escaped | 03, 05, 06 |
| R8 chapter registry | 04 |
| R9 picker only with ≥ 2 startable | 05 (state), 07 (view) |
| R10 a start grants nothing | 05, 07 |
| R11 `GradeId` strings | 04 |
| R12 copy pass, appendix B | 08, 09 |
| R13 no furigana for screen readers | 03, 05, 06, 07, 08, 09 |
| R14 carried review items | 08 |
| R15 release plan | delivered with the design (`docs/release-plan.md`); no task |
| AC1 | 05, 06, 10 · AC2 03, 05 · AC3 03, 05, 10 · AC4 01, 02, 04, 10 · AC5 06, 10 · AC6 05, 07, 10 · AC7 01, 04 · AC8 08, 09, 10 |

## Completion criteria (whole plan)

- `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` and `npm run content:check` pass. `npm run content:release-check` exits 1 listing provisional items, as before (expected until the user's review).
- Step 10's browser QA passes on mobile Chromium and WebKit at 390 × 844 and 320 × 568, furigana on and off, reduced motion on.
- Every step row is `done` with its commit hash, and the planner defaults below are accepted or overridden.
- Owned by the user, outside this plan: the review of every `provisional` string (§A.6 and appendix B, including the carried items), and the phone playtest in design §7.

## Notes carried between steps

- **To step 09 (step 08 review N4, N5):** tie each `allowList` entry to its file (for example a `file` field checked by the test), so an entry cannot excuse the same run in another file. If it is cheap, widen the trial target-kanji test in `trial-view.test.ts` from the trial pool to every item an errand can reach, instead of relying on the trial pool alone.
- **To step 05 (step 04 review):** `validCurrent` accepts a stored `pup` only when it equals exactly what `validateName(pup.name, pup.reading ?? "")` returns (normalised, trimmed, reading converted to hiragana). The name sheet must save `result.value` from `validateName`, never the raw field text, or the next load resets the save.

## Follow-ups (out of this plan)

- `tobikyu` (design §4.4): 「級を 変える」, the placement check and `suggestGrade`. Needs two startable 級.
- `grade-9-chapter` (release plan M4): 9級 ledger, items, stroke data, trial, errands; the registry marks 9級 `startable` and the picker appears. Needs its own architecture brief. With it, hide the playtest 9級 map button with `atLeast(progress.chapter, "9")` instead of `progress.chapter === "9"` (`main.ts:440`, step 04 review N1, deferred by the coordinator).
- Release plan M1 (Capacitor shell spike, storage adapter), M2 (10級 content complete), M3 (10級-only beta on TestFlight and Play testing), M5 (store launch, format freeze and the return of lossless migrations), and the store and children's-policy work in release plan §6–§8.
- Later copy options (design §A.4): grade-aware chrome style and a "ruby only above my 級" furigana mode.

## Planner defaults and open questions

None blocks. Each step proceeds on the stated default unless the coordinator decides otherwise.

| PD | Issue (design ref) | Default used | Steps |
| --- | --- | --- | --- |
| PD1 | Branch | `main`, as the feature record says. One commit per step; engineers do not push. | all |
| PD2 | Design §5.1 puts `chapters.ts` in slice 3, but `commitName` and `onboardingStep` (slice 2) take the registry, and v7 must carry `GradeId` (§5.4, §6 "Rollback"). | The whole of C5 (grades, registry, `startableGrades`, `gradeLabel`, the startable-content check) lands in step 04 with v7. Slice 3 (step 07) adds only the picker view, its wiring and the playtest preview. No player-visible change from the order the user asked for. | 04, 05, 07 |
| PD3 | v7 lands in step 04, one step before the name sheet. | Accepted: between 04 and 05 a fresh game plays with the fallback 「こいぬ」 in N1 and N2. Saves reset twice during this plan (v1–v5 at step 01, v6 at step 04), as R20 allows. | 04, 05 |
| PD4 | Which seed a reset save gets. | `readSave` returns `newProgress(day)` (deterministic, for tests). `main.ts` replaces it with `newProgress(day, randomSeed())` whenever the result came from an absent or reset save. | 01 |
| PD5 | The `storage` event when another tab leaves an unreadable or older value. | Ignore a `reset` result: this tab keeps its progress, and its next write replaces the stored value. `NewerSaveError` shows the existing newer-save message. | 01 |
| PD6 | How strict `validCurrent` is now that `normalize` is gone. | Every field the `Progress` type declares as required must be present and valid; only fields optional in the type (`daily`, `notes.backPayIds`, and optional brush draft flags) may be absent. Unknown top-level keys are tolerated and kept, as today. | 01, 04 |
| PD7 | `:unreadable` backup keys already in players' storage. | Left alone; no cleanup code. | 01 |
| PD8 | Where the reset line appears and for how long. | `#save-status`, set with `innerHTML` from the static `resetMessage` (no user data). It stays until the next save status replaces it. | 01 |
| PD9 | §A.6 「この 子に 名前を つけよう。」 (existing-save intro line) belonged to the withdrawn R5. | Not used. A reset player sees the sheet as a new player does, with the reset line in `#save-status`. | 05 |
| PD10 | `pupNamePlain` needs two fallbacks (N2 「子犬」, N3 attribute uses 「こいぬ」). | Optional `fallback` argument, default 「こいぬ」. | 03, 05, 06 |
| PD11 | `?playtest&picker` "lists 9級 as startable for layout only… saves nothing" (§7). | A playtest-only footer button 「テスト：級の えらび」 (shown only with `?playtest&picker`) opens the picker with `previewChapters` in a dialog. A tap shows 「テスト」 in `#save-status` and closes it. No `Progress` change and no `persist()`. The real two-startable flow is covered by unit tests (C7, `pickerHtml`). | 07 |
| PD12 | Size of the copy pass (≈150 lines plus a ≈70-line sweep). | Two steps split by file (C10). Appendix B is written into the design file's section B, the only design edit this plan makes. | 08, 09 |
| PD13 | How 準 grades are labelled. | `gradeLabel("準2")` is `${ruby("準", "じゅん")}2${ruby("級", "きゅう")}`. Not shown anywhere yet. | 04 |
| PD14 | Display facts of `coming` entries (school year, new-kanji count). | Taken from the official grade overview by the step 04 engineer; not rendered anywhere at this revision; listed in the step's execution record for the user's review. | 04 |
| PD15 | A save with `pup` set and `start` null while fewer than two 級 are startable (registry shrank). | Unreachable with the shipped registry, since `commitName` sets `start`. No extra rule: `onboardingStep` follows design §5.5 exactly. | 05 |
| PD16 | R18 "a v6 page refuses a v7 save" cannot be unit-tested in the new code. | Step 10 builds `1fcab01` in a temporary `git worktree` under the session scratch directory, loads a v7 save there in a browser, checks that it is left byte-identical, and removes the worktree. | 10 |
| PD17 | Ownership argument today. | `noneOwned` (an empty set) everywhere; entitlements are the release plan's. | 04, 05, 07 |

## For implementers

Update your step's **Status** and commit hash in the table above (and nothing else here). Record evidence (runlog IDs), deviations and blockers in your task file's **Execution record**. Put anything that accumulates across steps in [log.md](log.md).
