# Step 07: Starting-級 picker

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R8–R10, R13), §2.4 (AC6), §4.2, §5.3, §5.5, §7, §8 (A3), §A.6 · [Feature record](../../features/player-onboarding.md)

**Intricate:** no. The state logic (`onboardingStep`, `commitStart`) already exists from step 05; this step adds a view, its wiring and a playtest-only preview.

## 1. Identity and objective

**Step 07: Starting-級 picker (slice 3).** Build the 級 picker that a brand-new player sees after the name sheet when two or more 級 are startable and accessible, wire it into the `"grade"` onboarding step, and add a playtest-only layout preview (`?playtest&picker`) that saves nothing. With the shipped registry only 10級 is startable, so the shipped game never shows the picker: name → move-in, as after step 05. After this step slice 3 is done.

## 2. Requirements and context

- **R8 (consumed, built in step 04).** The chapter registry lists the twelve 級 in order (10, 9, 8, 7, 6, 5, 4, 3, 準2, 2, 準1, 1). Each entry has a status (`startable`, `street-only` or `coming`), an access rule (`free` or a product ID) and display facts. At this revision 10級 is `startable` and free, 9級 is `street-only` and free, every other 級 is `coming`. This step does not change the shipped registry.
- **R9.** After the name sheet, a brand-new player sees the 級 picker only when two or more 級 are startable and accessible (`startableGrades(registry, owned).length >= 2`). Otherwise it is skipped and the start is 10級 (step 05's `commitName` already sets that). The picker shows one button per startable, accessible 級, in registry order. Line 1 reads 「{n}級の 漢字」; line 2 gives the school year and the number of new kanji. A footer says that other 級 are in preparation. No option is preselected, and a tap commits the choice (no separate confirm button).
- **R10.** Choosing a 級 sets `start`, `studyGrade` and `chapter` to it. It grants no badge and no reward for lower 級. The opening story (the move-in, Mugi, the garden, the 習字 invitation) plays the same for every start.
- **R13.** No screen reader reads furigana. Every `<rt>` is emitted by `ruby()` with `aria-hidden="true"`; `aria-label`, `title` and `alt` use bare kanji. `src/ruby-aria.test.ts` must keep passing.
- **A3.** While only one 級 is startable, the picker is not shown and nothing hints at it. With the shipped registry the 9級 studio stays a reward for the 10級 collar.
- **Paid or unowned chapters** are not listed (they are not in `startableGrades` unless owned). Today `owned` is always `noneOwned`.
- **AC6.** With the shipped registry, a new player goes name → move-in, and the save has `start: "10"`, `studyGrade: "10"`, `chapter: "10"`. With a fixture registry where 9級 is startable, the picker lists 10級 and 9級. Choosing 9級 stores `"9"` in all three fields and no badge or grant.
- **Trademark.** The picker says 「{n}級の 漢字」, never 漢検 or 漢字検定.

**Copy (design §A.6, provisional; ruby written as 字(よみ), built with `ruby()` and `gradeLabel`).** Copy exactly:

| Key | Copy |
| --- | --- |
| picker heading | どの 級(きゅう)から はじめる？ |
| picker option line 1 | {n}級(きゅう)の 漢字(かんじ) |
| picker option line 2 | {小学(しょうがく)1年生(ねんせい)}で 習(なら)う {count}字(じ) |
| picker footer | ほかの 級(きゅう)は 準備中(じゅんびちゅう)だよ。 |

`{n}級(きゅう)` is `gradeLabel(entry.grade)`. `{小学1年生}` is `entry.schoolYear` (already ruby HTML). `{count}` is `entry.newKanji` in half-width digits.

**Planner defaults that apply.**

- **PD11.** `?playtest&picker` "lists 9級 as startable for layout only… saves nothing" (§7). A playtest-only footer button 「テスト：級の えらび」 (shown only with `?playtest&picker`) opens the picker with `previewChapters` in a dialog. A tap shows 「テスト」 in `#save-status` and closes it. No `Progress` change and no `persist()`. The real two-startable flow is covered by unit tests (C7, `pickerHtml`).
- **PD17.** Ownership argument today: `noneOwned` (an empty set) everywhere; entitlements are the release plan's.

**Shared constraints (from the index, restated).** Tap targets ≥ 44 × 44 px; layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll; instant under `prefers-reduced-motion: reduce`. Every player action is one `saveUnlessBehind` write through `persist()`; choosing a start 級 is not progress, so `isBehind` gets no new rule. `chapters.ts` and `onboarding.ts` stay pure (no DOM, no `main.ts`). Tests are Vitest in `node`, views tested as HTML strings, test-first with a red run recorded where practical. Work on `main`, one commit `Step 07: Starting-級 picker`; do not push.

## 3. Dependencies and prerequisites

Depends on **step 06** (sequenced after it because both edit `main.ts`, `index.html` and `src/onboarding-view.ts`) and on the outputs of **steps 04 and 05**, which exist when this step starts:

### C5. Grades and chapter registry (step 04; this step adds `previewChapters`) — `src/chapters.ts`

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

**Produced here:** `previewChapters` — `chapters` with the 9級 entry's status set to `"startable"` (everything else identical). Playtest-only; never passed to `onboardingStep` or `commitName`.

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

### C8. Onboarding view (step 05; step 06 adds rename; this step adds the picker) — `src/onboarding-view.ts`, `index.html`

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

**Existing at step start (from 05/06; inspect before editing):** `main.ts` `renderView` checks `onboardingStep(progress, chapters, noneOwned)` before its `opening` logic and shows `#onboarding` for `"name"` and `"grade"`; `render("name")` works. If step 05 left `render("grade")` as a stub, this step fills it in. No blockers.

## 4. Scope and implementation guidance

**Affected paths (proposed changes):**

- `src/chapters.ts`: add `previewChapters` (C5). No change to `chapters`.
- `src/onboarding-view.ts`: add `pickerHtml(options)` and make `render("grade")` draw it into `#onboarding`.
  - Heading `<h2 id="onboarding-title" tabindex="-1">` with the §A.6 heading; it takes focus when the picker opens (the same focus rule as the sheet).
  - One `<button type="button" data-grade="{grade}">` per option in the given order, two lines: line 1 `${gradeLabel(g)}の ${ruby("漢字", "かんじ")}`, line 2 `${schoolYear}で ${ruby("習", "なら")}う ${newKanji}${ruby("字", "じ")}`. No `aria-pressed`, no preselected or default-focused option.
  - Footer `ほかの ${ruby("級", "きゅう")}は ${ruby("準備中", "じゅんびちゅう")}だよ。`
  - The picker is rendered only from `startableGrades(deps.registry(), deps.owned())` mapped back to entries; `pickerHtml` itself renders whatever it is given.
  - A tap on `button[data-grade]`: `commitStart(deps.current(), grade)`, then `deps.persist()` once, then `deps.done()`. Guard against a double tap (ignore taps after the first commit until the next render).
- `src/main.ts`: nothing new for the real flow beyond confirming `"grade"` calls `onboarding.render("grade")` and that `done` leads to the move-in. Add the PD11 preview: with `?playtest&picker`, show a footer button 「テスト：級の えらび」 (playtest-styled like `#advance-day`); it opens a `<dialog>` whose content is `pickerHtml(previewChapters)`; a tap sets `#save-status` to 「テスト」 and closes the dialog; it never calls `commitStart` or `persist()`.
- `index.html`: the preview button in `.walk-footer` (hidden by default) and its dialog element, if the dialog is not created in script.
- Styles: the option buttons are full-width, ≥ 44 px tall, wrap line 2 under line 1 without clipping at 320 px; instant under reduced motion.

**Invariants to keep.** `onboardingStep`, `commitName` and `commitStart` are unchanged. The shipped registry is unchanged (9級 stays `street-only`). Choosing a start grants nothing: no `badges`, `grants`, `wallet`, `inventory` change. The opening story is not branched on `start`. No new `isBehind` rule. The name is not touched.

**Exclusions.** Changing study 級 after onboarding, 飛び級, the placement check and `suggestGrade` (later `tobikyu`). Any 9級 curriculum (`grade-9-chapter`). Paid chapters or an "add a chapter" entry. The copy pass (steps 08–09).

## 5. Verification

**Unit tests first (Vitest, `node`).** Record a red run before implementing.

- `src/onboarding-view.test.ts` (extend): `pickerHtml` with a two-startable fixture registry (10 and 9 startable, free) renders exactly two `button[data-grade]`, `"10"` then `"9"`, each with line 1 and line 2 text as above (school year and count from the entry), the heading and the footer; no option has `aria-pressed`/`autofocus`/`checked`; every `<rt>` in the output carries `aria-hidden="true"`; the HTML contains no 漢検 or 漢字検定.
- `src/onboarding.test.ts` (extend or confirm from step 05): with the shipped `chapters` and `noneOwned`, after `commitName` on `newProgress` `onboardingStep` never returns `"grade"` and the save has `start`, `studyGrade`, `chapter` all `"10"`. With the fixture registry, after `commitName` the step is `"grade"`; `commitStart(p, "9")` sets the three fields to `"9"`, and `badges`, `grants`, `wallet`, `inventory` deep-equal their values before the call; the step is then `"move-in"`.
- `src/chapters.test.ts`: `previewChapters` differs from `chapters` only in the 9級 entry's status; `startableGrades(previewChapters, noneOwned)` is `["10", "9"]`; `startableGrades(chapters, noneOwned)` is `["10"]`.
- `src/ruby-aria.test.ts` still passes (it already scans every source file).

**Commands** (through runlog, label `player-onboarding 07 engineer`):

```sh
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "player-onboarding 07 engineer" --timeout 300 -- npm test
$R run --label "player-onboarding 07 engineer" --timeout 120 -- npm run check
$R run --label "player-onboarding 07 engineer" --timeout 300 -- npm run build
$R run --label "player-onboarding 07 engineer" --timeout 120 -- npm run content:check
```

All pass; the test count rises by the new tests.

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step07-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs` there). Run against `npm run preview` (port 4173) after `npm run build`, mobile Chromium (Pixel 7) and WebKit (iPhone 13), 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Run it as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` and keep a blank-page click preflight that aborts WebKit when the click misses (the display-sleep issue). Evidence and screenshots go to `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop the preview server afterwards. Cases:

1. **Shipped build, no picker.** Fresh storage, no `?playtest`: name sheet → tap 「ハナ」 → 決める → the move-in shows (no element `button[data-grade]` appears at any point, and nothing mentions other 級). The stored save has `start`, `studyGrade`, `chapter` all `"10"` and `version: 7`.
2. **Preview layout.** `?playtest&picker` on a named playtest save: the 「テスト：級の えらび」 button is visible (and absent with `?playtest` alone or without `?playtest`). Opening it shows the heading, two options (10級 and 9級, line 2 with school year and count) and the footer; at 320 × 568 and 390 × 844 there is no horizontal scroll, every option is ≥ 44 × 44 px, and no text is clipped; with furigana off the readings are hidden. Screenshot each size.
3. **Preview saves nothing.** Record `localStorage` `kanji-no-sanpo:playtest-save` before; tap the 9級 option: `#save-status` reads 「テスト」, the dialog closes, and the stored value is byte-identical to before.
4. **Accessibility tree.** In the preview, the option buttons' accessible names contain 漢字 and no reading text from `rt`.

## 6. Completion criteria

- [ ] `pickerHtml`, `render("grade")` and `previewChapters` exist as in C5 and C8; a tap commits through `commitStart`, one `persist()`, then `done()`.
- [ ] Unit tests above written first (red run recorded) and green; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass with runlog IDs recorded.
- [ ] `onboarding-step07-qa.mjs` passes on Chromium and WebKit (or WebKit is reported as aborted by the preflight, with the reason); evidence paths recorded.
- [ ] Shipped registry unchanged; no badge or grant from a start; no new `isBehind` rule.
- [ ] New strings recorded as `provisional` in the execution record (they are §A.6 strings, plus 「テスト：級の えらび」 and 「テスト」, which are playtest-only).
- [ ] Commit `Step 07: Starting-級 picker` on `main` (not pushed); step 07 row in [index.md](index.md) set to `done` with the hash; a log line in [log.md](log.md).

## 7. Execution record


**Engineer (sonnet).** Red run #1531 (`previewChapters` and `pickerHtml` missing). Green: `npm test` #1537 (1261 → 1269 tests), `npm run check`, `npm run build` and `npm run content:check` pass (the `check`/`build` lines are runlog runs after the unit tests); browser QA `onboarding-step07-qa.mjs` 112/112 on Chromium (Pixel 7) and WebKit (iPhone 13; preflight passed) at 390 × 844 and 320 × 568, furigana on and off, reduced motion on (#1538). Evidence: `.git/orchestrator/reports/player-onboarding/step07-*.png` and `step07-results.json`.

- `previewChapters` added to `chapters.ts` (shipped `chapters` untouched). `pickerHtml` and the `"grade"` render path in `onboarding-view.ts`; a tap on `button[data-grade]` calls `commitStart`, one `persist()`, then `done()`, with a `picked` flag so a double tap commits once (cleared when the picker is drawn anew). The picker is drawn from `startableGrades` mapped back to entries; the heading takes focus.
- Preview: `#preview-picker` in `.walk-footer` (shown only with `?playtest&picker`, outside the opening) opens `#picker-preview` (a `<dialog>`) with `pickerHtml` of the startable `previewChapters`; a tap writes 「テスト」 to `#save-status` and closes it. No `commitStart`, no `persist()`; the playtest save was byte-identical in every run.
- Styles: `.grade-option` full width, min height 56 px, wraps without clipping at 320 px (checked).
- Browser cases 1-4 of the task all pass; case 4 reads the accessibility snapshot of the dialog (names have 漢字, no readings).
- Provisional strings: §A.6 picker heading, option lines 1 and 2, footer (exact); playtest-only 「テスト：級の えらび」 and 「テスト」.
- The preview server ran on port 4180 and was stopped.
- Assumption: the preview dialog reuses `id="onboarding-title"` for its heading; it can only open while `#onboarding` is hidden and empty, so ids do not clash.

**Review round 1 (sonnet): clean, two non-blocking items applied** (`.git/orchestrator/reports/07-reviewer-1.md`, reruns #1539–1542). Findings 3–4 left as is.
- **Item 1 fixed (test first).** The tap path had no unit test. `src/onboarding.ts` now exports pure `pickerOptions(registry, owned)` (startable and accessible entries in registry order) and `startPicker(deps)` (`choose(value)`: first tap commits via `commitStart`, one `persist()`, then `done()`; later taps and non-級 values return false; `reset()` on redraw). `onboarding-view.ts` calls both; behaviour is unchanged. Red #1543 (5 failed); green `npm test` #1544 (1274 tests), check #1545, build #1546.
- **Item 2 fixed.** The preview dialog has a 「テスト：とじる」 button (`#picker-preview-close`, playtest-only, provisional) that closes without saving or touching `#save-status`. Browser case 5 added (visible, ≥ 44 px, in viewport, closes, save byte-identical); QA 128/128 on Chromium and WebKit (#1547, port 4180, stopped).
