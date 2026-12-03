# Step 06: Name slots N3 and N4, and rename from 手帳

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R4, R6, R7, R13), §2.4 (AC1, AC5), §4.1, §A.6 · [Feature record](../../features/player-onboarding.md)

**Intricate:** no.

## 1. Identity and objective

**Step 06: Name slots N3 and N4, and rename from 手帳.** Put the pup's name on Mugi's dialogue nameplate (N3, replacing 「ぼく」) and in the 手帳 heading (N4). Add 名前を 変える to the 思い出 fold of 手帳: it opens the step 05 name sheet in rename mode, prefilled, as a modal `<dialog>` with やめる below 決める. After this step slice 2 (naming) is complete: AC1, AC2, AC3 and AC5 hold.

## 2. Requirements and context

- **R4 (slots N3, N4).** When no name is set, each slot shows its fallback. Other copy may keep 「きみ」. N1 and N2 are done in step 05.
- **R6 (rename).** 手帳 → 思い出 has a **名前を 変える** button, placed after 持ち物 (`#open-inventory`) in the `.choices` row of `#notebook-memories`. It closes 手帳 and opens the same sheet, prefilled with the current name and reading, with **やめる** below 決める. A rename changes only the name and its reading (`pup`). やめる or 決める returns focus to the button that opened 手帳 (one of the `[data-open-notebook]` buttons).
- **R7.** The name never leaves the device: no network request, no `console` output, no playtest panel line carries it. It is escaped wherever it is rendered (`pupName` / `pupNamePlain` already escape).
- **R13.** No screen reader reads furigana: every `<rt>` comes from `ruby()` with `aria-hidden="true"`; attributes use bare kanji. `src/ruby-aria.test.ts` already scans every source file for a bare `<rt>`.
- **AC1 (this step's parts).** After naming 「ハナ」: Mugi's dialogue nameplate on the pup's line reads ハナ, and the 手帳 heading reads 「ハナの 漢字手帳」. (The sheet, the move-in line and reload behaviour were covered in step 05.)
- **AC5.** From 手帳, 名前を 変える opens the sheet prefilled. やめる leaves the save byte-identical. 決める with 「コロ」 updates N1–N4 without a reload.
- **Masking (design §4.1).** During a write card, the 手帳 heading is inside the chrome mask (`createChromeMask` in `main.ts` covers `notebook`). A kanji name containing the target kanji is shown as its reading, like any other ruby word (`maskTarget` turns a whole ruby word into its reading). A kanji name always has a reading (R3), so the mask always has kana to show.
- **Two tabs (design §6).** The name is not progress. If two tabs rename, the last write wins. `isBehind` gets no new rule. A stale tab that adopts the stored save also adopts its name.
- **Copy (design §A.6, provisional, copy exactly; ruby written as 字(よみ), built with `ruby()`):**

| Key | Copy |
| --- | --- |
| 手帳 button | 名前(なまえ)を 変(か)える |
| cancel (rename) | やめる |
| renamed status | 名前(なまえ)を {名前}に したよ。 |
| N4 | {名前}の 漢字手帳(かんじてちょう) |

`{名前}` is `pupName(p)`. The renamed status line goes into `#save-status` (with `innerHTML`, built only from `ruby()` and `pupName`) after a successful `persist()`.

## 3. Dependencies and prerequisites

Depends on **05** (and through it on 03 and 04). Existing at `1fcab01`: `greetingCard(index, replaying)` in `src/dialogue.ts` (nameplate `speaker === "mugi" ? "むぎ" : "ぼく"`), its callers `src/garden-view.ts` (~line 244, `greetingCard(progress.street.greetingLine, false)`) and `src/main.ts` (~line 466, `greetingCard(greetingReplay, true)`); `renderNotebook` in `src/neighborhood.ts`; `#notebook-title` in `index.html` (static `<ruby>漢字手帳…</ruby>`); `createChromeMask` / `maskTarget` (`src/chrome-mask.ts`, `src/minigames/mask.ts`).

Contracts consumed (copied unchanged from the index):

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

Contract produced/completed here (copied unchanged from the index):

### C9. Name slots (steps 05 and 06)

| Slot | Step | Where | With a name | Fallback |
| --- | --- | --- | --- | --- |
| N1 | 05 | `#move-in-line` | `${pupName(p)}、${ruby("一級", "いっきゅう")}を めざす。` | same with 「こいぬ」 |
| N2 | 05 | `#move-in-stage` `aria-label` | `はちまきを した ${pupNamePlain(p, "子犬")}が 荷物を 運んでくる` | 子犬 |
| N3 | 06 | dialogue nameplate on the pup's lines | `pupName(p)` passed to `greetingCard(index, replaying, pupLabel: string)` | 「こいぬ」 (replaces 「ぼく」) |
| N4 | 06 | `#notebook-title` | `${pupName(p)}の ${ruby("漢字手帳", "かんじてちょう")}` | `ruby("漢字手帳", "かんじてちょう")` (as today) |

## 4. Scope and implementation guidance

Inspected paths are marked (existing); the rest are proposed.

1. **N3 — `src/dialogue.ts` (existing).** `greetingCard(index: number, replaying: boolean, pupLabel: string): string`. The nameplate on a `"pup"` line renders `pupLabel` (HTML from `pupName(p)`); Mugi's lines keep 「むぎ」. Update both callers: `src/garden-view.ts` (~244) and `src/main.ts` (~466) pass `pupName(progress)`. `dialogue.ts` stays free of `Progress`; it takes the label only.
2. **N4 — `src/neighborhood.ts` (existing) `renderNotebook`.** Set `#notebook-title` `innerHTML` per C9 N4 on every render, so a rename shows without reload. The static markup in `index.html` stays as the fallback. The chrome mask re-applies after `refreshNotebook` as today (`persist()` already calls `neighborhood.refreshNotebook()` then `maskChrome()`); make sure the rename path ends the same way.
3. **Rename button — `index.html`.** Add `<button type="button" id="rename-pup">` with the §A.6 text built as in other static buttons (`<ruby>名前<rt aria-hidden="true">なまえ</rt></ruby>を <ruby>変<rt aria-hidden="true">か</rt></ruby>える`; static HTML must carry `aria-hidden` on every `<rt>`) after `#open-inventory` in `#notebook-memories`. Add `<dialog id="rename-dialog" aria-labelledby="onboarding-title">` (or a rename-specific heading id if two headings would share an id; keep ids unique) near the other dialogs.
4. **Rename mode — `src/onboarding-view.ts`.** Implement `openRename(dialog, onClose)`: render `nameSheetHtml({ mode: "rename", name: p.pup?.name ?? "", reading: p.pup?.reading ?? "", error: null })` into the dialog, `showModal()`, focus the heading, reuse step 05's IME-safe validation (no validation during composition; Enter submits only when 決める is enabled and `isComposing` is false). やめる (`#pup-cancel`), Escape and the dialog's `cancel` event close it with no mutation and no `persist()` → `onClose(false)`. 決める calls `commitName(p, value, deps.registry(), deps.owned())` (which changes only `pup` once `start` is set), then `deps.persist()`; on success close → `onClose(true)`; on failure keep the dialog open (the save-status line shows the failure as today). Rename does not call `deps.done()`.
5. **Wiring — `src/main.ts`.** `#rename-pup` click: remember the 手帳 opener, `notebook.close()`, `onboarding.openRename(renameDialog, (renamed) => …)`. On close: when `renamed`, re-render (N1–N4 update without reload: `render()` covers the move-in replay, nameplate, notebook) and set `#save-status` `innerHTML` to `` `${ruby("名前", "なまえ")}を ${pupName(progress)}に したよ。` ``; in both cases return focus to the remembered opener. If another tab's save was adopted inside `persist()`, show the adopted state and no renamed line.
6. **Masking.** Add `#rename-dialog` to the `createChromeMask` element list only if it can be opened while a write card is on screen (手帳 can be opened from the desk toolbar, so it can). The 手帳 heading is masked by the existing notebook entry; verify with the 花子 / 花 case.
7. **Exclusions.** No new `isBehind` rule. No change to N1/N2 code beyond what re-rendering needs. No copy changes outside §A.6 rows above (the copy pass is steps 08–09). Other uses of 「きみ」 and the painter's line stay.

## 5. Verification

Test-first: write each test, record a red run, then implement.

- `src/dialogue.test.ts` (new or extended): `greetingCard(1, false, pupName({ pup: { name: "ハナ", reading: null } }))` puts ハナ in `.dialogue-name` for the pup line; Mugi's lines still say むぎ; with `pupName({ pup: null })` the pup plate is こいぬ; 「ぼく」 no longer appears; a kanji name renders `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>`.
- Notebook heading (HTML string test of whatever helper builds it, e.g. an exported `notebookTitleHtml(p)` in `neighborhood.ts`): 「ハナの 漢字手帳」 with ruby on 漢字手帳; no name → the bare `ruby("漢字手帳", "かんじてちょう")`; every `<rt>` has `aria-hidden`.
- Masking: `maskTarget(notebookTitleHtml({ pup: { name: "花子", reading: "はなこ" } …}), "花")` contains はなこ and no 花.
- Rename logic: on `currentSaves.garden("delivered")` with `pup` set and `start: "10"`, `commitName(p, { name: "コロ", reading: null }, chapters, noneOwned)` changes only `pup` (deep-equal the rest against a clone). `nameSheetHtml({ mode: "rename", … })` prefills `#pup-name` (and `#pup-reading` for a kanji name) and contains `#pup-cancel` below `#pup-commit`; `mode: "new"` has no `#pup-cancel`.
- `src/ruby-aria.test.ts` passes (covers the new markup).
- Commands (through runlog, label `player-onboarding 06 engineer`): `npm test` (`--timeout 600`), `npm run check`, `npm run build`, `npm run content:check`.
- Browser QA: write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step06-qa.mjs` (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`; Pixel 7 Chromium and iPhone 13 WebKit; 390 × 844 and 320 × 568; furigana on and off; reduced motion on) against `npm run preview` after `npm run build`. Run it via `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`, with a blank-page click preflight that aborts WebKit if it misses. Cases:
  1. Fresh save → tap 「ハナ」 → 決める → move-in → garden; Mugi's greeting shows the pup nameplate ハナ; 手帳 heading reads 「ハナの 漢字手帳」.
  2. 手帳 → 名前を 変える: 手帳 closes, the dialog opens prefilled with ハナ, focus on its heading. やめる: storage value for the save key is byte-identical to before opening; focus returns to the 手帳 opener.
  3. 名前を 変える → type/insert 「コロ」 → 決める: without reload, the 手帳 heading, the greeting nameplate (replay むぎとの 出会いを 見る) and the move-in replay (引っ越しを 見る: `#move-in-line`, `#move-in-stage` aria-label) all show コロ; `#save-status` shows 「名前を コロに したよ。」; focus returns to the opener; stored `pup` is `{ name: "コロ", reading: null }` and nothing else changed.
  4. Seed a named save with 花子 / はなこ and a write card for 花 open: the 手帳 heading reads はなこ (no 花 in its text) while the answer is hidden.
  5. Accessibility tree: the nameplate and heading expose the bare name, no `rt` text.
  6. No horizontal scroll and 44 px targets in the rename dialog at 320 px.
  Evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop servers you start.

## 6. Completion criteria

- [ ] N3 and N4 render per C9, with fallbacks; 「ぼく」 is gone from `dialogue.ts`.
- [ ] 名前を 変える opens the prefilled rename dialog; やめる writes nothing; 決める changes only `pup` and updates N1–N4 without reload; renamed status line shown; focus returns to the opener.
- [ ] A kanji name containing a write card's target is masked to its reading in the 手帳 heading.
- [ ] Unit tests red then green; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] `onboarding-step06-qa.mjs` passes on Chromium and WebKit (or the WebKit preflight abort is recorded).
- [ ] One commit `Step 06: Name slots N3 and N4, and rename from 手帳`; index row updated with status `done` and the hash; log.md entry added.

## 7. Execution record

**Engineer (sonnet), 2026-12-04, on `main` from `3e627bf`; commit hash in the index row.**

Built: N3 (`greetingCard(index, replaying, pupLabel)`; callers in `garden-view.ts` and `main.ts` pass `pupName(progress)`; 「ぼく」 is gone), N4 (`notebookTitleHtml(p)` exported from `neighborhood.ts`, set on `#notebook-title` in `renderNotebook`), `#rename-pup` after 持ち物 and `<dialog id="rename-dialog" aria-labelledby="onboarding-title">` in `index.html`, `openRename` in `onboarding-view.ts`, wiring in `main.ts`, `#rename-dialog` added to the chrome mask list.

| Check | runlog | Result |
| --- | --- | --- |
| Red: `dialogue.test.ts`, `notebook-title.test.ts`, `onboarding-view.test.ts` before the code | #1497 | 7 failed (the rename `nameSheetHtml` and `commitName` tests passed already: step 05 had the stub) |
| Green | #1499 | 26 passed |
| `npm test` | #1511 | 1261 passed (+11) |
| `npm run check` / `build` / `content:check` | #1512 / #1513 / #1514 | pass |
| Browser QA, `onboarding-step06-qa.mjs`, Chromium only | #1509 | 92/92 (#1506: 28/36, two script/markup faults below) |
| Browser QA, both engines via `awake.sh` | #1510 | 184/184, WebKit preflight passed; Pixel 7 Chromium and iPhone 13 WebKit, 390x844 and 320x568, furigana on and off, reduced motion |

Evidence: `.git/orchestrator/reports/player-onboarding/step06-qa.json`, `step06-*-rename*.png`.

Deviations and notes:
- The sheet's `bindSheet` (listeners, IME guards) was extracted from `mountOnboarding` so the section and the rename dialog share it. The rename dialog is bound once per dialog.
- 「やめる」 was rendered before 決める in step 05's stub; the task says below, so `nameSheetHtml` now puts it after 決める (#1506 caught it).
- Duplicate ids: the sheet's ids (`#onboarding-title`, `#pup-name`, ...) exist once at a time. `#onboarding` is emptied after a new-player commit hides it, and the dialog is emptied on close.
- A rename closes through one path for やめる, Escape (`cancel`) and 決める. A failed `persist()` keeps the dialog open.
- The renamed line is skipped when `adopt()` ran since 手帳 closed (another tab's newer save was adopted inside `persist()`); a counter `adopted` in `main.ts` detects it.
- Opener focus: `main.ts` remembers the `[data-open-notebook]` button that opened 手帳 and focuses it on close (renamed or not).
- Case 4 uses a 雨子/あめこ save with a 雨:write card due: the 手帳 heading reads あめこ with no 雨.
- The preview ran on port 4180 with `--bypass-lock` (Vite's lock named the stale 4173 PID 38139, which no longer exists); stopped. `npm run build` rewrote `dist/`, which the 4173 preview serves.
- Not mine, left uncommitted: `docs/features/player-onboarding.md` (coordinator's edit).
- §A.6 strings added (provisional): 名前を 変える; やめる; 名前を {名前}に したよ。; {名前}の 漢字手帳.
- Unchanged and still open for the user's phone: real Japanese IME in the rename dialog and the on-screen keyboard over 決める/やめる at small sizes.

**Review round 1 (opus): 1 blocking, 2 notes** (`.git/orchestrator/reports/06-reviewer-1.md`).
- **B1 fixed.** The `#notebook` click bubbled to `maskChrome()` after the rename dialog opened, and the mask rewrote the `value` attribute of `#pup-name` (雨子 became あめ子; 決める unedited stored it). Red: unit `chrome-mask.test.ts` #1519 (2 failed); browser cases 4b on the old build #1521 (100/108: the field read あめ子 and stored `{"name":"あめ子"}`). Fix: `maskableAttribute` in `src/chrome-mask.ts` skips the `value` of input, textarea, select and option; the dialog's other text and attributes stay masked (4b checks no 雨 in its text).
- **N2 covered (browser).** Case 4c: another tab's newer save (`wallet.earned + 1`) lands before 決める; the dialog closes, the stored pup stays ハナ, no renamed line. It passed on the old build too: the behaviour was already right. No unit test: the logic sits in `main.ts`, which has no DOM harness.
- **N3** accepted as browser-only coverage.
- Reruns: `npm test` #1522 (1263 passed), check #1523, build #1524, browser QA both engines #1525 (216/216, WebKit preflight passed).
