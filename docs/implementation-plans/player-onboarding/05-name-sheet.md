# Step 05: Name sheet for new players

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R1–R4, R7, R9, R10, R13), §2.2, §2.4 (AC1, AC2, AC3, AC6), §4.1, §5.2, §5.5, §A.6 · [Feature record](../../features/player-onboarding.md)

**Intricate: yes** (onboarding state machine, IME-safe input handling, first-run flow in `main.ts`).

## 1. Identity and objective

**Step 05: Name sheet for new players.** Build the pure onboarding state (`src/onboarding.ts`: `onboardingStep`, `commitName`, `commitStart`), the name sheet view (`src/onboarding-view.ts`, new-player mode), the `#onboarding` section in `index.html`, and the `main.ts` wiring that shows the sheet before the move-in. Fill name slots N1 (move-in line) and N2 (move-in stage `aria-label`).

Result: a fresh save (or a save that reset) opens on the name sheet. A suggestion tap or a typed valid name enables 決める. 決める saves once and shows the move-in with the name in it. A reload after 決める resumes past the sheet. With the shipped registry the picker is never reached (`commitName` sets `start: "10"`). Rename (step 06) and the picker view (step 07) are not built here, but the state logic for both is.

## 2. Requirements and context

Restated from the design; the design links are for traceability.

- **R1 Name sheet.** A brand-new save opens on a name sheet before the move-in screen: a heading, one text field, three suggested names as buttons, and **決める**. 決める is disabled until the field holds a valid name. A new player cannot skip the sheet (coordinator default: no skip button), but a suggestion makes naming one tap. A suggestion tap fills the field and moves focus to 決める.
- **R2 Validation** (rules in C4 below). Errors are shown inline in Japanese. Validation runs on submit and on `input` after composition ends; it **never runs during IME composition** (`compositionstart` … `compositionend`). Enter submits only when 決める is enabled and `event.isComposing` is false.
- **R3 Kanji names need a reading.** When the normalised name contains a kanji (`hasKanji`), a second field 読み方 appears and is required (hiragana or katakana, 1–12 characters, stored as hiragana). The name is then shown as ruby under the furigana setting. Kana and Latin names have no reading.
- **R4 Name slots, this step's part.** N1 (move-in line) and N2 (move-in stage `aria-label`), table C9. N3 and N4 are step 06. Other copy may keep 「きみ」.
- **R7 Privacy.** The name never leaves the device: no network request carries it, no `console` output, no playtest panel line. It is escaped wherever it is rendered (`pupName`, `pupNamePlain`, `escapeHtml`), even though the allowed characters cannot form markup.
- **R9 / R10 state.** After the name, a new player sees the 級 picker only when two or more 級 are startable and accessible; otherwise it is skipped and the start is 10級. Choosing a 級 sets `start`, `studyGrade` and `chapter` to it and grants nothing (no badge, no reward, no grant). The opening story plays the same for every start. This step builds the state for both paths (C7); the picker view is step 07.
- **R13 No furigana for screen readers.** Every `<rt>` comes from `ruby()` with `aria-hidden="true"`. `aria-label`, `title`, `alt` use bare kanji. `src/ruby-aria.test.ts` already scans every source file for a bare `<rt>`; add an HTML-string check that every `<rt>` in `nameSheetHtml` output is hidden.
- **Quality constraints (§2.2).**
  - Layout at 320 × 568 and 390 × 844 portrait, no horizontal scroll; tap targets ≥ 44 × 44 px; the text fields use a 16 px or larger font (iOS must not zoom).
  - Name and reading fields: `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, `enterkeyhint="done"`, `lang="ja"`.
  - The sheet's heading (`#onboarding-title`, `tabindex="-1"`) takes focus when the sheet opens.
  - Errors go in the `role="status"` line `#pup-error`, tied to the field with `aria-describedby`.
  - Under `prefers-reduced-motion: reduce`, the sheet appears without animation.
  - Saving uses the existing single `saveUnlessBehind` write per action (`persist()`); each commit calls `persist()` once. Naming is not progress for `isBehind` (no new rule).
- **Sheet layout (§4.1).** Heading 「はじめまして」 and the move-in pup art (hachimaki), small; prompt; the field labelled 「名前」 with its hint; the three suggestion buttons under a visually hidden heading; for a kanji name the 「読み方（ひらがな）」 field with its hint below; the error line; then 決める (primary). No やめる in new mode (that is step 06's rename mode). The pup art is the same sprite the move-in uses (`hachimakiPup`, rendered by `neighborhood.ts` line ~118 as `image(hachimakiPup, "move-in-pup")` inside `.move-in-actor`); reuse that sprite at a smaller size, no new art.
- **Flow (§4.1).**

  ```
  fresh save ─▶ name sheet ─決める─▶ [級 picker, if ≥ 2 startable] ─▶ move-in (with name) ─むぎの畑へ─▶ garden
  ```

  はじめから (restart) makes a new save, so the full onboarding runs again. A save that reset (step 01) goes through the same flow, with the reset line in `#save-status`.

### Copy (design §A.6, all `provisional`; copy exactly)

Ruby is written as 字(よみ); build every one with `ruby()` from `src/scenes.ts`, never by hand.

| Key | Copy |
| --- | --- |
| sheet heading | はじめまして |
| prompt | この 子犬(こいぬ)の 名前(なまえ)は？ |
| field label | 名前(なまえ) |
| field hint | ひらがな・カタカナ・漢字(かんじ)・ローマ字(じ)で 8文字(もじ)まで |
| suggestions (heading, visually hidden) | 名前(なまえ)の れい |
| suggestions | ハナ ・ コロ ・ タロウ (from `nameSuggestions`) |
| reading label | 読(よ)み方(かた)（ひらがな） |
| reading hint | 漢字(かんじ)の 名前(なまえ)には 読(よ)み方(かた)も 入(い)れてね |
| error empty | 名前(なまえ)を 入(い)れてね |
| error long | 8文字(もじ)までに してね |
| error space | 空白(くうはく)は 入(い)れないでね |
| error chars | 使(つか)えない 文字(もじ)が あるよ |
| error reading-needed | 読(よ)み方(かた)も 入(い)れてね |
| error reading-chars | 読(よ)み方(かた)は ひらがなで 入(い)れてね |
| error reading-long | 読(よ)み方(かた)は 12文字(もじ)までに してね |
| commit | 決(き)める |
| N1 | {名前}、一級(いっきゅう)を めざす。 |
| N2 (aria) | はちまきを した {名前}が 荷物を 運んでくる (bare kanji, attribute) |

Not used (PD9): 「この 子(こ)に 名前(なまえ)を つけよう。」.

### Acceptance criteria (this step's part)

- **AC1 (move-in part).** A fresh save shows the name sheet, not the move-in. Tapping 「ハナ」 fills the field, and 決める shows the move-in with 「ハナ、一級を めざす。」 (N1). Reloading at any point after 決める resumes past the name sheet. (The nameplate and 手帳 heading parts of AC1 are step 06.)
- **AC2.** `validateName` returns the §5.2 table exactly (step 03 tests it). The sheet shows the matching error for each rejected input, and 決める stays disabled.
- **AC3.** Entering 「花子」 reveals 読み方, and 決める stays disabled until 「はなこ」 is entered. The move-in renders `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>、…`. With furigana off, the reading is hidden. The accessible name of the move-in stage contains 「花子が」, not 「はなこ」.
- **AC6 (state part).** With the shipped registry, a new player goes name → move-in, and the save has `start: "10"`, `studyGrade: "10"`, `chapter: "10"`. With a fixture registry where 9級 is startable, `onboardingStep` returns `"grade"` after the name; `commitStart(p, "9")` stores `"9"` in all three fields and no badge or grant. (The picker view is step 07.)

## 3. Dependencies and prerequisites

- **Step 04 done** (it depends on 02 and 03). It provides, in the tree:
  - `src/pup-name.ts` (C4, step 03), `src/chapters.ts` (C5) and save v7 (C6). Contracts copied below.
  - `saveVersion = 7`; `newProgress` returns `pup: null`, `start: null`, `chapter: "10"`, `studyGrade: "10"`.
- **Step 01** provides the reset line in `#save-status` and `readSave(...).reset`; a reset save is a fresh v7 game here.
- **Existing code** (inspected at `1fcab01`): `index.html` `#move-in` with `#move-in-stage` (`role="img"`, static `aria-label="はちまきをした こいぬが にもつを はこんでくる"`) and the static line `<p class="intro">こいぬ、<ruby>一級…</ruby>をめざす。</p>`; `main.ts` `renderView()` computes `opening = !progress.introSeen || replayingMoveIn` and hides/shows `moveIn`, `map`, `toolbar`, `lane`, `desk`, `trialSection`, `restart`, `advanceDay`, `previewChapter`; `continueMoveIn` sets `introSeen = true`; `restart` builds `newProgress(day, randomSeed())`, `persist(true)`, `render()` and focuses `moveInTitle`. Styles for the move-in live in `src/neighborhood.css`.
- No blocker.

### Contracts consumed (copied from the index)

**C4. Pup name (step 03) — `src/pup-name.ts`**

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

Validation order (design §5.2): `name = rawName.normalize("NFKC").trim()`; empty → `empty`; any whitespace → `space`; any code point outside `[\p{Script=Hiragana}\p{Script=Katakana}ー々\p{Script=Han}A-Za-z]` → `chars` (・ is not allowed); more than 8 code points → `long`. If the name contains `\p{Script=Han}`: reading = `rawReading.normalize("NFKC").trim()` with ァ–ヶ converted to hiragana (code point − 0x60; ー kept); empty → `reading-needed`; anything outside hiragana plus ー → `reading-chars`; more than 12 → `reading-long`. Otherwise `reading` is `null` and a typed reading is ignored.

**C5. Grades and chapter registry (step 04; step 07 adds `previewChapters`) — `src/chapters.ts`**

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

**C6. Save v7 (step 04)**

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

`newProgress` returns `pup: null`, `start: null`, `chapter: "10"`, `studyGrade: "10"`. `validCurrent` adds: `chapter` and `studyGrade` pass `isGradeId`; `pup` is null or `validateName(pup.name, pup.reading ?? "")` is ok with an equal value; `start` is null or a `GradeId`.

### Contracts produced by this step (copied from the index)

**C7. Onboarding state (step 05) — `src/onboarding.ts`**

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

**C8. Onboarding view (step 05; step 06 adds rename; step 07 adds the picker) — `src/onboarding-view.ts`, `index.html`**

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

This step builds: `nameSheetHtml` for `mode: "new"` (the `"rename"` branch may be stubbed to render the same markup plus `#pup-cancel`; step 06 completes it), `mountOnboarding` with `render("name")`, and every hook above except `pickerHtml`, `button[data-grade]`, `#rename-dialog`, `#rename-pup` and `openRename` (steps 06 and 07). `render("grade")` may render nothing or a placeholder until step 07; with the shipped registry it is unreachable.

**C9. Name slots, this step's rows**

| Slot | Step | Where | With a name | Fallback |
| --- | --- | --- | --- | --- |
| N1 | 05 | `#move-in-line` | `${pupName(p)}、${ruby("一級", "いっきゅう")}を めざす。` | same with 「こいぬ」 |
| N2 | 05 | `#move-in-stage` `aria-label` | `はちまきを した ${pupNamePlain(p, "子犬")}が 荷物を 運んでくる` | 子犬 |

### Planner defaults that apply

- **PD9.** §A.6 「この 子に 名前を つけよう。」 (existing-save intro line) belonged to the withdrawn R5. Not used. A reset player sees the sheet as a new player does, with the reset line in `#save-status`.
- **PD10.** `pupNamePlain` takes an optional `fallback` argument, default 「こいぬ」; N2 passes 「子犬」.
- **PD15.** A save with `pup` set and `start` null while fewer than two 級 are startable is unreachable with the shipped registry, since `commitName` sets `start`. No extra rule: `onboardingStep` follows design §5.5 exactly.
- **PD17.** Ownership today is `noneOwned` (an empty set) everywhere; entitlements are the release plan's.

## 4. Scope and implementation guidance

**New files (proposed):** `src/onboarding.ts`, `src/onboarding.test.ts`, `src/onboarding-view.ts`, `src/onboarding-view.test.ts`, styles in an existing stylesheet (`src/style.css` or `src/neighborhood.css`, whichever holds the move-in styles' neighbours).

**Changed files (inspected):** `index.html`, `src/main.ts`.

1. **`src/onboarding.ts`** (pure; imports `Progress` type, `chapters.ts`, `pup-name.ts` types only; no DOM). Implement C7 exactly. `commitName` with `p.start !== null` changes only `pup` (step 06 relies on this for rename). `commitStart` touches only `start`, `studyGrade`, `chapter`.
2. **`src/onboarding-view.ts`.**
   - `nameSheetHtml(state)` returns the sheet markup (heading `#onboarding-title`, small pup art, prompt, label/field `#pup-name` with hint, visually hidden suggestions heading and three `button[data-suggest]`, `#pup-reading` with its label and hint only when `hasKanji(state.name)`, `#pup-error` with `role="status"`, `#pup-commit` disabled unless `validateName(state.name, state.reading).ok`). Field values are set with `escapeHtml`. The error line shows the §A.6 text for `state.error`, or is empty. `aria-describedby` on each field points at its hint and `#pup-error`.
   - `mountOnboarding(section, deps)`: `render("name")` writes the sheet into `section` and focuses `#onboarding-title`. Input handling:
     - Track composition with `compositionstart` / `compositionend` on both fields. While composing, do not validate, do not re-render, do not change 決める.
     - On `input` when not composing, and on `compositionend`: recompute validity, toggle 決める, show or hide `#pup-reading` (without re-rendering the field being typed into, so the caret and IME state survive). Show an error inline only for a non-empty field that fails (an empty untouched field shows no error); on submit, show the error for any failure, including `empty`.
     - Enter in a field submits only when 決める is enabled and `event.isComposing` is false (also guard `keyCode === 229`).
     - A suggestion tap fills `#pup-name`, clears the reading, revalidates and focuses `#pup-commit`.
     - Submit: `validateName`; on ok, `commitName(deps.current(), value, deps.registry(), deps.owned())`, `deps.persist()` once, then `deps.done()`. On failure, show the error and keep focus in the field.
   - No `console` calls and no network APIs in either module (R7); the name is never logged.
   - Styles: fields at `font-size: 16px` or larger; buttons at least 44 × 44 px; the pup art small (for example max-width about 120 px); fits 320 px wide; any entry animation disabled under `prefers-reduced-motion: reduce`.
3. **`index.html`.** Add `<section id="onboarding" aria-labelledby="onboarding-title" hidden></section>` before `#move-in`. Give the move-in line `id="move-in-line"`. The static N1/N2 text may stay as a pre-script default; `main.ts` overwrites both on every render.
4. **`src/main.ts`.**
   - Mount: `const onboarding = mountOnboarding(section, { current: () => progress, persist: () => persist(), registry: () => chapters, owned: () => noneOwned, done: () => { render(); moveInTitle.focus({ preventScroll: true }); window.scrollTo(0, 0); } })`.
   - `renderView()`: compute `const step = onboardingStep(progress, chapters, noneOwned)` **before** the existing `opening` logic. When `step` is `"name"` or `"grade"` (and not `replayingMoveIn`): show `#onboarding`, call `onboarding.render(step)` only when entering the step (do not re-render the sheet on every `render()`, or typing state is lost), and hide everything else: `moveIn`, `map`, `toolbar`, `lane`, `desk`, `trialSection`, `restart`, `advanceDay`, `previewChapter`. Otherwise hide `#onboarding` and keep today's behaviour (`"move-in"` is today's `opening`).
   - Move-in: on render, set `#move-in-line` innerHTML to N1 and `#move-in-stage` `aria-label` to N2 (C9), so the 手帳 replay also shows the name.
   - Restart: after `newProgress(day, randomSeed())`, the sheet shows; focus `#onboarding-title` instead of `moveInTitle` when `onboardingStep` is `"name"`.
   - The `storage` event and `adopt()` already call `render()`; a stale tab on the sheet that adopts a named save moves on (design §6 accepts a tab staying on the sheet until it reloads or adopts).
   - Leave the reset line from step 01 in `#save-status` untouched by the sheet.

**Invariants to keep.** One `persist()` per commit. No grant, badge, reward or wallet change from naming or starting (R10). `isBehind` unchanged. The move-in, its replay from 手帳 and 「むぎの畑へ」 behave as today after the sheet. No hand-written `<rt>`.

**Exclusions.** No rename, やめる behaviour, N3 nameplate or N4 手帳 heading (step 06). No picker markup (step 07). No copy changes outside §A.6 strings and N1/N2 (steps 08–09).

## 5. Verification

**Unit tests first (Vitest, `node`).** Record a red run before green.

- `src/onboarding.test.ts`:
  - `onboardingStep` for every row: `introSeen` true → `null` (even with `pup` null); `pup` null → `"name"`; `pup` set, `start` null → `"grade"`; both set → `"move-in"`. Run with the shipped `chapters` and with a local fixture registry where 9級 is `startable` and free.
  - `commitName` with shipped `chapters` + `noneOwned`: sets `pup`, and `start`, `studyGrade`, `chapter` all `"10"`; `start` never null afterwards; every other field deep-equal to before (no grant, badge, wallet, inventory change).
  - `commitName` with the two-startable fixture: sets only `pup`; `onboardingStep` then returns `"grade"`.
  - `commitName` on a save with `start` already set (rename path): only `pup` changes.
  - `commitStart(p, "9")`: `start`, `studyGrade`, `chapter` are `"9"`; `badges`, `grants`, `wallet`, `inventory` unchanged (AC6 state part).
  - A product-access startable entry not in `owned` does not count toward the two-startable rule.
- `src/onboarding-view.test.ts` (HTML strings):
  - New-mode sheet has the §A.6 heading, prompt, label, hint, visually hidden suggestions heading, three `data-suggest` buttons in order ハナ コロ タロウ, `#pup-commit` 決める, no `#pup-cancel`.
  - `#pup-name` has `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, `enterkeyhint="done"`, `lang="ja"`, and `aria-describedby` that includes `pup-error`; `#pup-error` has `role="status"`.
  - `#pup-reading` absent for 「ハナ」, present for 「花子」.
  - 決める disabled for `""`, 「ポチ2」, 「花子」 with empty reading; enabled for 「ハナ」 and 「花子」/「はなこ」.
  - Each `NameError` renders its exact §A.6 text in `#pup-error`.
  - Every `<rt>` in the output has `aria-hidden="true"`; a name such as `<b>` in `state.name` appears escaped.
- N1/N2 strings: a test (in `onboarding-view.test.ts` or a small helper test) that the N1 builder gives `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>、<ruby>一級…</ruby>を めざす。` for 花子/はなこ, 「ハナ、…」 for ハナ, and 「こいぬ、…」 for `pup: null`; N2 gives 「はちまきを した 花子が 荷物を 運んでくる」 and 「…子犬が…」 for `pup: null`. If the builders live in `main.ts`, move them to `onboarding-view.ts` (as exported helpers) so they can be tested.
- R7: a test that `src/onboarding.ts` and `src/onboarding-view.ts` source text contains no `console.`, `fetch(`, `XMLHttpRequest` or `sendBeacon`.

**Commands** (through runlog, label `player-onboarding 05 engineer`):

- `runlog run --label "player-onboarding 05 engineer" --timeout 300 -- npm test`
- `runlog run --label "player-onboarding 05 engineer" --timeout 180 -- npm run check`
- `runlog run --label "player-onboarding 05 engineer" --timeout 300 -- npm run build`
- `runlog run --label "player-onboarding 05 engineer" --timeout 120 -- npm run content:check`

(`runlog` is `/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.) Expected: all pass; the test count rises by the new tests.

**Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step05-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs` in the same folder). Run against `npm run preview` (port 4173) after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Run it as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` and keep a blank-page click preflight that aborts WebKit (exit non-zero, no WebKit results recorded) when the click misses: headless WebKit on this Mac misroutes mouse input while the display sleeps. Evidence (screenshots, JSON) goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`. Stop the preview server afterwards. Cases:

1. Fresh save (empty storage): `#onboarding` visible, `#move-in` hidden, focus on `#onboarding-title`, 決める disabled, no horizontal scroll, every button ≥ 44 × 44 px.
2. Tap 「ハナ」: field holds ハナ, focus on `#pup-commit`, 決める enabled. Tap 決める: move-in visible, `#move-in-line` text 「ハナ、一級を めざす。」 (furigana off: no reading visible), stored save `version: 7`, `pup: { name: "ハナ", reading: null }`, `start`/`studyGrade`/`chapter` `"10"`, `introSeen` false.
3. Reload after 決める: the move-in shows, not the sheet. Continue 「むぎの畑へ」, reload: the garden shows.
4. Typed kana with `page.keyboard.insertText("コロ")`: 決める enabled; submit with Enter works.
5. Kanji name: insertText 「花子」 → `#pup-reading` appears, 決める disabled; insertText 「ハナコ」 into the reading → enabled; 決める → `#move-in-line` innerHTML contains `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>`; with furigana off the `rt` is hidden.
6. Every error message: 「ポチ たろう」 (space), 「ポチ2」 (chars), 「アレクサンダーくん」 (long), 花子 with empty reading (reading-needed, on submit), 花子 / 「hanako」 (reading-chars), 花子 / a 13-character reading (reading-long), empty on submit via Enter-less click attempt or cleared field (empty). Each shows its §A.6 text in `#pup-error` and 決める stays disabled.
7. IME: dispatch `compositionstart` on `#pup-name`, set a value, press Enter (with `isComposing` true in the dispatched event): nothing commits and no error appears; dispatch `compositionend` then `input`: validation runs; Enter now commits.
8. Seeded v6 save (a valid v6 save from `1fcab01`'s format in `kanji-no-sanpo:save`): page opens on the name sheet, `#save-status` shows 「前の 記録は 使えないので、はじめから に したよ。」; after 決める the stored save is v7.
9. Accessibility tree (`page.accessibility.snapshot()` or `ariaSnapshot`): after naming 花子, the move-in stage's accessible name contains 「花子が」 and not 「はなこ」; no node exposes `rt` text (no はなこ in the tree).
10. はじめから from the garden (accept the confirm): the sheet shows again with focus on its heading.

Record per-engine pass/fail and screenshots of the sheet at 320 × 568 (furigana on and off) in the execution record.

## 6. Completion criteria

- [ ] `src/onboarding.ts` and `src/onboarding-view.ts` implement C7 and this step's part of C8 exactly; N1 and N2 follow C9.
- [ ] Unit and HTML-string tests above written first and passing; red and green runlog IDs recorded.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs).
- [ ] `onboarding-step05-qa.mjs` passes all cases on Chromium and WebKit (or WebKit preflight abort recorded and rerun with the display awake).
- [ ] No hand-written `<rt>`; no `console`/network use in the new modules.
- [ ] One commit `Step 05: Name sheet for new players`; index row 05 set to `done` with the commit hash; a line in [log.md](log.md).
- [ ] Execution record lists the §A.6 strings added (all `provisional`) for the user's review, and any deviation.

## 7. Execution record

**Engineer, 2026-12-04, on `main` from `1569ff7`; commit `7d6e483`.**

Built: `src/onboarding.ts` (C7), `src/onboarding-view.ts` (`nameSheetHtml`, `nameErrorText`, `moveInLine` (N1), `moveInStageLabel` (N2), `mountOnboarding` with `render("name" | "grade")`), `#onboarding` and `#move-in-line` in `index.html`, the sheet styles in `src/neighborhood.css`, and the `main.ts` wiring (the sheet is drawn only when its step starts; N1 and N2 are set on every move-in render, including the 手帳 replay; はじめから focuses the sheet heading; `#onboarding-title` added to `visibleHeading()`).

| Check | runlog | Result |
| --- | --- | --- |
| Baseline `npm test` | #1461 | 1219 passed |
| Red: `onboarding.test.ts` against stubs | #1464 | 11 failed, 5 passed (the R7 scans pass on the stubs) |
| Green: `onboarding.test.ts` | #1465 | 16 passed |
| Red: `onboarding-view.test.ts` against stubs | #1466 | 15 failed |
| Green: both new files | #1468 | 31 passed (#1467 failed on a test-helper regex that missed `<h2>`; fixed in the test) |
| `npm test` | #1469 | 1250 passed (+31) |
| `npm run check` | #1470 | pass |
| `npm run build` | #1471 | pass |
| `npm run content:check` | #1474 | pass |
| Browser QA, `onboarding-step05-qa.mjs` via `awake.sh` | #1473 | 400/400 on Pixel 7 Chromium and iPhone 13 WebKit, 390×844 and 320×568, furigana on and off, reduced motion; WebKit preflight passed. #1472 was 200/208: a script locator matched two `<rt>` (fixed with `.first()`), not an app fault |

Evidence: `.git/orchestrator/reports/player-onboarding/step05-qa.json` and `step05-*.png` (sheet at 320×568 with furigana on and off for each engine, the reading field, the move-in).

**IME.** Playwright cannot drive a real Japanese IME. Case 7 dispatches synthetic `compositionstart`, composing `input` events with an invalid intermediate value, a composing Enter, `compositionend`, a Safari-style Enter with `keyCode` 229, then a real Enter: no validation or commit while composing, none on the 229 Enter, commit after. **The real-keyboard check (iOS and Android Japanese keyboards, kanji conversion into 花子) is left for the user's phone.**

**Deviations and decisions.**
- `mountOnboarding`'s DOM handling has no unit test: the project has no DOM library under Vitest (`environment: node`). The browser script covers it (cases 1–10).
- Enter while 決める is disabled does not commit but shows the current error and moves focus to the failing field. Without this, `empty` and `reading-needed` could never be shown, since 決める cannot be clicked while disabled. A field the player emptied after typing also shows its error (`empty`); an untouched empty field stays quiet.
- No `<form>`: Enter is handled in `keydown` so the IME guards decide it, not implicit submission.
- `OnboardingView` exposes only `render` in this step; `openRename` is step 06. The `"rename"` branch of `nameSheetHtml` is the stub the task allows (same markup plus `#pup-cancel`).
- `render("grade")` empties the section (picker is step 07; unreachable with the shipped registry).
- The sheet saves `result.value` from `validateName` (index note from step 04); case 5 reloads a 花子/はなこ save typed as ハナコ and it loads without a reset.

**§A.6 strings added (all `provisional`, for the user's review):** はじめまして; この 子犬の 名前は？; 名前; ひらがな・カタカナ・漢字・ローマ字で 8文字まで; 名前の れい (hidden heading); 読み方（ひらがな）; 漢字の 名前には 読み方も 入れてね; the seven errors (名前を 入れてね, 8文字までに してね, 空白は 入れないでね, 使えない 文字が あるよ, 読み方も 入れてね, 読み方は ひらがなで 入れてね, 読み方は 12文字までに してね); 決める; N1 {名前}、一級を めざす。; N2 はちまきを した {名前}が 荷物を 運んでくる.

**For later steps.** Step 06: `nameSheetHtml` already takes `mode: "rename"` and renders `#pup-cancel`; `mountOnboarding`'s listeners are delegated on the section, so a rename dialog can mount its own instance or reuse the handlers. `commitName` on a started save changes only `pup`. Older QA scripts that expect a fresh save to open on the move-in now see the sheet, as the index predicts.

**Review round 1 (opus): clean, three notes** (`.git/orchestrator/reports/05-reviewer-1.md`, reruns #1475–1481). The coordinator rewrote the step's commits without trailers: code `7d6e483`, records `15da2d7` (hashes above updated). Each note got a browser case in `onboarding-step05-qa.mjs` first, because `mountOnboarding` has no DOM under Vitest. The red run is #1482 (Chromium) and #1486 (both engines).

| Note | Red | Fix |
| --- | --- | --- |
| N1: `#pup-error` (a live region) was rewritten on every keystroke | 3 mutations for 3 inputs keeping the same error (#1482) | `showError` writes only when the error changes (`shownError`, reset on render). 0 mutations |
| N2: two scripted clicks on 決める saved twice | 2 save writes (#1482) | `submit()` returns when the section is hidden. 1 write |
| N3: the reading field and 決める are low at 320×568 | WebKit 320×568: after `focus()` the reading field ends at 582 px in a 568 px viewport (#1486); Chromium already scrolled it | `focusin` on a field calls `scrollIntoView({ block: "center" })`. The on-screen keyboard's overlap can't be reproduced headless, so it **stays on the user's real-phone check** (iOS and Android Japanese keyboards) |

Reruns after the fixes: `npm test` #1487 (1250 passed), `check` #1488, `build` #1489, browser QA #1490 (424/424, Chromium and WebKit, WebKit preflight passed).

**Review round 2 (opus): clean** (`.git/orchestrator/reports/05-reviewer-2.md`, reruns #1491–1495). It accepted the N1–N3 fixes in `95a22ff`. Still open, for the user's phone: a real Japanese IME (iOS and Android), and whether the on-screen keyboard covers the reading field or 決める.
