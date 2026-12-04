# Step 10: Final verification

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.4 (AC1–AC8), §7 · [Feature record](../../features/player-onboarding.md)

**Intricate:** no (verification and docs).

## 1. Identity and objective

**Step 10: Final verification.** Prove that the whole feature (save reset, naming, rename, the registry with its hidden picker, the copy pass) works in real mobile browsers. Check that a page running the previous code (`1fcab01`, save v6) refuses to overwrite a v7 save. Run the full command set, and add a short README note and a log entry. After this step the plan is done.

This step changes source code only to fix small defects that block a check: a few lines, no contract change. Each fix is recorded as a deviation in the execution record. Larger defects are not fixed here. Record them in the execution record and report them to the coordinator as blockers.

## 2. Requirements and context

### Acceptance criteria (design §2.4, restated)

| AC | Covers | Criterion |
| --- | --- | --- |
| AC1 | R1, R4 | A fresh save shows the name sheet, not the move-in. Tapping 「ハナ」 fills the field, and 決める shows the move-in with 「ハナ、一級をめざす。」. Mugi's dialogue nameplate on the pup's line reads ハナ, and the 手帳 heading reads 「ハナの 漢字手帳」. Reloading at any point after 決める resumes past the name sheet. |
| AC2 | R2 | `validateName` returns the design §5.2 table exactly. The sheet shows the matching error for each rejected input, and 決める stays disabled. |
| AC3 | R3, R13 | Entering 「花子」 reveals 読み方, and 決める stays disabled until 「はなこ」 is entered. Move-in renders `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>、…`. With furigana off, the reading is hidden. The accessible name of the move-in stage contains 「花子が」, not 「はなこ」. |
| AC4 | R16–R18 | With v7 in place, a stored v6 save (any stage, including a passed collar), a save with no `version`, and a v7 save that fails validation each load as a fresh game. Each shows the name sheet and the 「はじめから」 status line, and the first write replaces the stored save. A stored v8 save is left byte-identical, and the page shows the existing newer-save status. `src/progress.ts` and the files listed in design §5.0 contain no reader for an older version (no `upgradeTo*`, `Legacy*`, `migrateLearning`, `cardFromReview`, `readGarden` or `normalize`). |
| AC5 | R6 | From 手帳, 名前を 変える opens the sheet prefilled. やめる leaves the save byte-identical. 決める with 「コロ」 updates N1–N4 without a reload. |
| AC6 | R8–R10 | With the shipped registry, a new player goes name → move-in, and the save has `start: "10"`, `studyGrade: "10"`, `chapter: "10"`. With a fixture registry where 9級 is startable, the picker lists 10級 and 9級. Choosing 9級 stores `"9"` in all three fields and no badge or grant. |
| AC7 | R11, R19, R20 | Current-version fixtures (every garden stage, a passed collar with chapter `"9"`, an active trial, an open errand) built from `newProgress` and the game's own actions round-trip through write and read unchanged. Every existing `isBehind`, `storedAhead` and two-tab test still passes once rebuilt on these fixtures, including grants, wallet, memories, cards, sown and harvested counts, badges, chapter (now by `gradeIndex`), trial runs and errands. `sanitize` still drops an unknown item ID. |
| AC8 | R12–R14 | Appendix B lists every changed string, old → new. `ruby-aria.test.ts` passes, and a new check finds no hiragana-only sentence of 6 or more characters outside the allow-list in the §4.3 files. The browser pass in §7 shows no line wrapping that hides a button at 320 px, with furigana on and off. |

AC2, AC6 (fixture registry part) and AC7 are proved by unit tests from steps 01–07. This step confirms that those tests are present and pass, and covers the browser parts.

### Contracts the checks rely on (from the index, unchanged)

**C1 `readSave` table** (`src/progress.ts`):

| Stored value | Result |
| --- | --- |
| absent | `{ progress: newProgress(day), trialReset: false, reset: false }` |
| not JSON, not an object, no numeric `version`, or `version < saveVersion` | `{ progress: newProgress(day), trialReset: false, reset: true }` |
| `version > saveVersion` | throws `NewerSaveError`; nothing is written |
| `version === saveVersion` and `validCurrent` passes | the save after `sanitize`, `reset: false` |
| `version === saveVersion` and `validCurrent` fails | `{ progress: newProgress(day), trialReset: false, reset: true }` |

On `reset`, `#save-status` shows the reset line (PD8):

```ts
const resetMessage = `${ruby("前", "まえ")}の ${ruby("記録", "きろく")}は ${ruby("使", "つか")}えないので、はじめから に したよ。`;
```

A `NewerSaveError` shows the existing newer-save message (`unreadableMessage` in `main.ts`; its wording may have changed in the copy pass, so read it from the source or appendix B).

**C6 Save v7.** `saveVersion = 7`. `Progress` has `version: 7`, `chapter: GradeId`, `studyGrade: GradeId`, `pup: PupName | null`, `start: GradeId | null`. `newProgress` returns `pup: null`, `start: null`, `chapter: "10"`, `studyGrade: "10"`. `grantCollar` sets `chapter = "9"`. Keys: `kanji-no-sanpo:save`, and `kanji-no-sanpo:playtest-save` under `?playtest`.

**C8 DOM hooks.** `<section id="onboarding">` before `#move-in`; heading `#onboarding-title` (`tabindex="-1"`); name field `#pup-name`; reading field `#pup-reading` (present only when the name has kanji); error line `#pup-error` (`role="status"`, tied by `aria-describedby`); suggestion buttons `button[data-suggest]`; 決める `#pup-commit`; やめる `#pup-cancel` (rename only); picker options `button[data-grade]`; move-in line `#move-in-line`; rename dialog `<dialog id="rename-dialog">`; 手帳 button `#rename-pup`.

**C9 Name slots.**

| Slot | Where | With a name | Fallback |
| --- | --- | --- | --- |
| N1 | `#move-in-line` | `{pupName}、一級を めざす。` (一級 with ruby) | same with 「こいぬ」 |
| N2 | `#move-in-stage` `aria-label` | `はちまきを した {bare name}が 荷物を 運んでくる` | 子犬 |
| N3 | dialogue nameplate on the pup's lines | `pupName(p)` | 「こいぬ」 (replaces 「ぼく」) |
| N4 | `#notebook-title` | `{pupName}の 漢字手帳` (ruby) | 漢字手帳 (as today) |

**Error copy (design §A.6, provisional)**, which the sheet shows in `#pup-error`. Visible text with furigana on reads kanji plus reading, so compare against the plain text with `<rt>` removed: empty 「名前を 入れてね」, long 「8文字までに してね」, space 「空白は 入れないでね」, chars 「使えない 文字が あるよ」, reading-needed 「読み方も 入れてね」, reading-chars 「読み方は ひらがなで 入れてね」, reading-long 「読み方は 12文字までに してね」.

**Validation inputs (design §5.2):** `ハナ` ok; `ｺﾛ` → コロ; `Ｒｙａｎ` → Ryan; `花子`/`ハナコ` → 花子 with reading はなこ; `花子`/(empty) → reading-needed; ` ` → empty; `ポチ たろう` → space; `ポチ2`, `<b>`, `🐶`, `ポチ・タ` → chars; `アレクサンダーくん` (9) → long.

### Planner defaults used here

- **PD11.** `?playtest&picker` shows a playtest-only footer button 「テスト：級の えらび」 that opens the picker with `previewChapters` (9級 startable) in a dialog. A tap shows 「テスト」 in `#save-status` and closes the dialog. No `Progress` change and no `persist()`: the stored playtest save is byte-identical before and after.
- **PD16.** R18 "a v6 page refuses a v7 save" is checked by building `1fcab01` in a temporary `git worktree` under the session scratch directory, loading a v7 save there in a browser, and checking that it is left byte-identical. The worktree is removed afterwards.

### Shared constraints (restated)

- Verbose commands go through runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 10 qa" --timeout <s> -- <command>`.
- Browser scripts import Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs`). Run them against `npm run preview` (port 4173) after `npm run build`. Stop the servers you start.
- **WebKit on this Mac misroutes mouse input while the display sleeps or is locked.** Run the script as `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`. Keep a blank-page click preflight: if the click misses, abort WebKit with a clear `ABORT display asleep` line and record no WebKit app results. Do not blame the app for a first-click failure without the preflight passing.
- Evidence (screenshots, JSON) goes under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/`, never the working tree. Older QA scripts there are reference only: do not edit them.
- The name never leaves the device (R7). Confirm that no request is made during onboarding: record `page.on("request")`, and the only requests should be same-origin static assets. Also confirm that no console message contains the name.
- Commit on `main` with the message `Step 10: Final verification`. Do not push.

## 3. Dependencies and prerequisites

- **Steps 01–09 done** (index rows `done` with hashes). This step relies on their outputs: C1 reader and reset line (01), the compatibility removal and its source-scan test (02), `pup-name.ts` (03), v7, `GradeId` and `chapters.ts` (04), the name sheet and N1/N2 (05), N3/N4 and rename (06), the picker and `?playtest&picker` preview (07), the copy check and appendix B (08, 09).
- Node and npm as in `package.json`. Playwright at the path above. `git` for the worktree.
- A seeded v6 save for AC4: write one with the previous code rather than by hand. Use the PD16 worktree (`1fcab01`): play to a passed-collar or delivered-garden state there, or build it with that revision's `newProgress` plus actions in a small node script. Store it as `$(git rev-parse --git-common-dir)/orchestrator/onboarding-v6-fixtures.json`. A minimal `{"version":6,...}` copy of a real save is fine. Also prepare: a save with no `version`, a v7 save that fails validation (for example `pup: { name: "<b>", reading: null }`), and a v8 save (`{"version":8,"x":1}`).
- No unresolved blockers are known.

## 4. Scope and implementation guidance

### 4.1 Command pass

Run each through runlog and record the run IDs:

- `npm run check`
- `npm test`: confirm that these tests exist and pass: the `validateName` table (AC2), `onboardingStep`/`commitName`/`commitStart` with the shipped and a two-startable fixture registry (AC6), current-version round-trips and the rebuilt two-tab suite (AC7), the `readSave` table rows (AC4), the source-scan test (AC4), `ruby-aria.test.ts` and `copy-check.test.ts` (AC8). Compare the test count with the 1139 baseline (runlog #1413), and explain the difference from deleted migration tests and added tests.
- `npm run build`
- `npm run content:check`
- `npm run sprites:check`
- `npm run content:release-check`: **expected to exit 1**, listing provisional items. Record what it lists. Do not treat it as a failure.

### 4.2 Browser QA script

Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-browser-qa.mjs`.

- **Matrix:** Pixel 7 Chromium and iPhone 13 WebKit, at 390 × 844 and 320 × 568, furigana on and off (`kanji-no-sanpo:furigana` = `off`), reduced motion on.
- **Environment:** `ONLY=` and `CASES=` filters as in `minigame-browser-qa.mjs`.
- **Output:** a PASS/FAIL line per case and a non-zero exit on any failure.

Cases (design §7):

1. **Fresh save, suggestion (AC1).** The page opens on `#onboarding`, `#move-in` is hidden, and focus is on `#onboarding-title`. Tap 「ハナ」 (`button[data-suggest]`): `#pup-name` holds ハナ, focus moves to `#pup-commit`, and it is enabled. Tap 決める: `#move-in-line` text (rt removed) is 「ハナ、一級を めざす。」. Continue through むぎの畑へ to Mugi's greeting: the nameplate on the pup's line (修行です！) reads ハナ. Open 手帳: `#notebook-title` reads 「ハナの 漢字手帳」. Reload before and after むぎの畑へ: the sheet never shows again. The stored save has `version: 7`, `pup: {name:"ハナ",reading:null}`, `start`, `studyGrade` and `chapter` all `"10"`, and no new badge or grant (AC6 shipped part).
2. **Typed kana.** Focus `#pup-name` and use `page.keyboard.insertText("ポチ")`. 決める becomes enabled, and committing it stores ポチ.
3. **Kanji name with reading (AC3).** Type 花子: `#pup-reading` appears, and 決める stays disabled. Type ハナコ in the reading: it is enabled and stores reading はなこ. `#move-in-line` innerHTML contains `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>`. With furigana off, the rt is not visible (computed `visibility: hidden`). The accessible name of `#move-in-stage` contains 「花子が」 and not 「はなこ」.
4. **Every error message (AC2).** For each rejected input from §2, after submit and after `input`: `#pup-error` shows the matching error text, `#pup-name` has `aria-describedby` pointing at it, and `#pup-commit` is disabled.
5. **Enter during composition.** With a valid name typed, dispatch `compositionstart`, then press Enter: nothing commits. Dispatch `compositionend`, then press Enter: it commits. No validation error appears while composing.
6. **Reset from v6 (AC4).** Seed the stored v6 fixture: the page opens on the name sheet, and `#save-status` shows the reset line (「前の 記録は 使えないので、はじめから に したよ。」 with rt removed). The stored value is unchanged until 決める, then has `version: 7`. Repeat with the versionless save and the invalid v7 save.
7. **Newer save (AC4, R18).** Seed `{"version":8,"x":1}`: the stored value is byte-identical after load and after an attempted action, and the newer-save message shows.
8. **Rename (AC5).** From a named save, open 手帳 and tap `#rename-pup`: `#rename-dialog` opens with `#pup-name` prefilled. Tap やめる (`#pup-cancel`): the stored save is byte-identical, and focus returns to 手帳's opener. Reopen, enter コロ and tap 決める: N1 (replay 引っ越しを見る), N2, N3 (replay むぎとの出会いを見る) and N4 show コロ without a reload. The renamed status line shows, and focus returns to the opener.
9. **Two tabs.** Use two pages in one browser context:
   - Naming in tab A while tab B shows the sheet: tab B adopts or stays acceptably (design §6).
   - A rename in A is adopted by B on its storage event.
   - The existing two-tab behaviour holds: a stale tab does not overwrite further progress (for example after planting in A, B's next action adopts A's save).
10. **Masking.** Seed a named save with 花子/はなこ whose next 習字 card is a `write` card for 花. You can build it through `?playtest` and the wall's えらんだ 字, or seed the srs state. Open the desk with the answer hidden, then open 手帳: `#notebook-title` shows はなこ and no 花. After the answer is revealed it shows 花子.
11. **Picker preview (PD11, AC6 layout).** With `?playtest&picker`, the footer button 「テスト：級の えらび」 opens the picker. Check that it:
    - lists 10級 and 9級 (`button[data-grade]`), each with 「{n}級の 漢字」 and the school-year line, and the footer 「ほかの 級は 準備中だよ。」;
    - fits at 320 px.

    Tapping 9級 shows 「テスト」 and leaves the playtest save byte-identical. Without `?playtest&picker` the button is absent, and the shipped flow never shows the picker.
12. **Accessibility tree.** Use `page.accessibility.snapshot()` or `ariaSnapshot`. The move-in stage name and the nameplate contain the bare name. No rt text (はなこ) is exposed anywhere for a kanji name.
13. **Copy walk at 320 px (AC8).** With furigana on and off, walk the opening (sheet, move-in), park, paint, pond, review, the trial (intro, an item, the result) and 手帳. On each screen:
    - Assert that every visible button's bounding box lies inside the viewport and that no text overflows its button (`scrollWidth <= clientWidth`).
    - Assert that there is no horizontal scroll.
    - Assert that every button is at least 44 × 44 px.
    - Take a screenshot into the evidence folder.

    Use `?playtest` and its day advance to reach the places. Seeding a current-version save built in the PD16 worktree is not possible (v6), so drive play or use fixtures written by the new code.
14. **Privacy (R7).** During cases 1 and 8, no request leaves the origin, and no console message contains the name.

### 4.3 PD16 old-page check

```sh
SCRATCH=<session scratch dir>/onboarding-v6
git worktree add --detach "$SCRATCH" 1fcab01
(cd "$SCRATCH" && npm ci --prefer-offline && npm run build && npx vite preview --port 4174 --strictPort)
```

`npm ci` may need `node_modules`. Copying or symlinking the main checkout's `node_modules` is fine if the lockfile is unchanged. Against port 4174, seed a v7 save (copied from case 1's stored value) and load the page. Take an action that would save (for example a tap on the map). Check that the stored value is byte-identical and that the old page shows its existing message. Stop the server, then run `git worktree remove --force "$SCRATCH"` and `git worktree prune`. Record the result in the execution record.

### 4.4 Docs

- `README.md`: add a short note. Cover the onboarding (name sheet, rename from 手帳 → 思い出, the picker appearing only when two or more 級 are startable, `?playtest&picker` for layout). Cover the save rule: until the store launch, any format change raises `saveVersion`, and an older or invalid save starts a fresh game; a newer save is never overwritten.
- `log.md`: one row for step 10 with the run IDs, the QA result per engine and the PD16 result.
- The index row: status `done` and the commit hash.

### 4.5 Exclusions

- No new features, no copy changes beyond a blocking fix, and no edits to older QA scripts.
- No push. The phone playtest and the copy review belong to the user.

## 5. Verification

- Every command in 4.1 has a recorded runlog ID with the expected exit code (0, or 1 for `content:release-check`).
- `onboarding-browser-qa.mjs` passes every case on Chromium and WebKit across the matrix, after a passing WebKit preflight. If WebKit aborts on the preflight, rerun through `awake.sh` with the display awake. Do not record WebKit as passed without it.
- The PD16 check shows the v7 save byte-identical on the `1fcab01` page, and the worktree is removed (`git worktree list` shows only the main checkout).
- `git status` shows only the README, log, index row, this task file's record and any recorded blocking fix.

## 6. Completion criteria

- [ ] Command pass recorded (check, test, build, content:check, sprites:check pass; release-check exits 1 as expected).
- [ ] Browser QA cases 1–14 pass on Pixel 7 Chromium and iPhone 13 WebKit at both sizes, furigana on and off, reduced motion on. Evidence is in `reports/player-onboarding/`.
- [ ] PD16 old-page check passed, and the worktree removed.
- [ ] AC1–AC8 each marked met in the execution record, with the case or test that proves it.
- [ ] README note added. `log.md` row added. Index row `done` with the commit hash.
- [ ] Any blocking fix is recorded as a deviation. Any larger defect is reported to the coordinator.

## 7. Execution record

### Engineer record (2026-12-04, `main` at `e0c2717`)

**Command pass** (runlog, label "player-onboarding 10 engineer ..."): `npm run check` #1582 exit 0; `npm test` #1583 exit 0, 58 files, **1287 tests** passed; `npm run build` #1584 exit 0; `npm run content:check` #1585 exit 0; `npm run sprites:check` #1586 exit 0 (66 sprites, up to date); `npm run content:release-check` #1587 **exit 1 as expected**: coverage table (80 characters, 12 guides served) then "provisional served items: 108", listing the p10 practice and trial items (for example `p10-write-*-01`). Not a failure.

**Test count.** 1139 baseline (#1413) to 1287 is +148. Per the plan log: step 01 removed the migration chain and v1-v5 fixtures (1139 to 1122, -17); then +21 (02), +29 (03, pup-name), +47 (04, chapters and v7), +31 (05, onboarding), +13 (06), +11 (07), +10 (08), +3 (09). The AC tests are present and pass: `src/pup-name.test.ts` (validateName table, AC2), `src/onboarding.test.ts` (`onboardingStep`, `commitName`, `commitStart`, `startPicker`, shipped and two-startable fixture registry, AC6), `src/chapters.test.ts`, `src/progress.test.ts` (readSave table rows, current-version round-trips, rebuilt two-tab and isBehind/storedAhead suites, `sanitize` unknown-item drop, "progress.ts source" scan, AC4 and AC7), `src/no-legacy.test.ts` (source scan for older-version readers, AC4), `src/ruby-aria.test.ts` and `src/copy-check.test.ts` (AC8).

**Browser QA.** `.git/orchestrator/onboarding-browser-qa.mjs` (cases 1-14 of section 4.2; filters `ONLY`, `CASES`, `SIZES`, `FURIGANA`). One runlog run, #1588 (exit 0): Pixel 7 Chromium **484/484** and iPhone 13 WebKit **484/484**, at 390x844 and 320x568, furigana on and off, reduced motion on, after the WebKit blank-page click preflight passed (`PASS webkit preflight (blank-page click landed)`, run through `awake.sh`). Evidence: `.git/orchestrator/reports/player-onboarding/step10/` (screenshots per engine, size and furigana; `results-chromium.json`, `results-webkit.json`). Served from `npx vite preview --port 4180` on the `e0c2717` build; stopped afterwards.
- Case 9 (two tabs) observed behaviour: naming in tab A while tab B showed the sheet, B adopted A's save through the storage event and moved to the move-in with the name (all 8 combinations). A rename in A is adopted by B's 手帳 heading. A stale tab B's next action does not overwrite A's newer save.
- Case 10 uses 雨子 / あめこ (not 花子) because step 06's fixtures are built on the 雨 write card: with the answer hidden the 手帳 heading reads あめこの 漢字手帳 with no 雨; after one check and 答えを 見る it reads 雨子.
- Case 13 walks the sheet, move-in (kana and kanji name), garden, map, pond, park, paint, review, trial intro, item and result, 手帳 and the rename dialog at both sizes. The 44 x 44 rule is applied to controls; scene hotspots (`.front-spot`, `.scene-discovery`, `.scene-mugi`, `[data-cell]`, `.word`) are exempt, as in the step 08 and 09 scripts.
- Case 14: no request left the origin and no console line carried the name in cases 1 and 8.
- The v6 fixtures (`.git/orchestrator/onboarding-v6-fixtures.json`) are: a save played on the `1fcab01` page (move-in done, garden), a planted garden, and a passed collar (chapter "9"). All three were loaded on the old page first and play on as v6 (no newer-save message). The versionless save and an invalid v7 (`pup.name` `<b>`) are made in the script.

**PD16.** `1fcab01` built in a worktree under the session scratch directory (node_modules symlinked; the lockfile is unchanged), served on port 4174. `.git/orchestrator/onboarding-pd16-qa.mjs`, runlog #1589 (exit 0), 20/20 on Chromium and WebKit at both sizes: a v7 save written by the new page, loaded on the old page, shows the old newer-save message and stays byte-identical after load and after the actions that would save (むぎの畑へ, map, 手帳). The server was stopped, and `git worktree remove --force` and `git worktree prune` ran; `git worktree list` shows only the main checkout.

**Acceptance criteria.**
- AC1 met: case 1 (sheet, ハナ, N1 「ハナ、一級を めざす。」, nameplate ハナ on 修行です！, 「ハナの 漢字手帳」, reloads before and after むぎの畑へ).
- AC2 met: `pup-name.test.ts` table; case 4 (every error text, 決める disabled, `aria-describedby`).
- AC3 met: case 3 (reading field, ruby markup, rt hidden with furigana off, accessible name 「花子が」 without 「はなこ」), case 12.
- AC4 met: `progress.test.ts` readSave rows and `no-legacy.test.ts`; case 6 (three v6 saves including a passed collar, versionless, invalid v7: sheet, reset line, stored value unchanged until 決める, then v7), case 7 (v8 byte-identical after load and after an attempted action, message shown), PD16.
- AC5 met: case 8 (prefilled, やめる byte-identical, コロ updates N1-N4 without reload, focus returns to the opener).
- AC6 met: case 1 (start, studyGrade, chapter all "10", no badge or grant), case 11 (picker preview lists 10級 and 9級, fits at 320, 9級 shows テスト and the playtest save is byte-identical, absent without `?playtest&picker`), `onboarding.test.ts` and `chapters.test.ts` (fixture registry).
- AC7 met: unit tests (see above), all passing in #1583.
- AC8 met: appendix B (steps 08 and 09), `ruby-aria.test.ts` and `copy-check.test.ts` pass, case 13 (no overflow, no clipped or off-screen buttons, 44 x 44, furigana on and off, both engines).

**Deviations.** None. No source file changed in this step. Two script bugs of my own were fixed while writing the QA script (a seeded-storage wrapper in the copy walk; the newer-save wording after the copy pass), before the recorded runs.

**Defects found.** None.

**Not verifiable without a real phone.** Real Japanese IME composition and Enter handling on iOS and Android (only synthetic composition events were driven), the on-screen keyboard covering the reading field, real touch and scroll feel, iOS Safari dialog and back-gesture quirks, and the phone playtest and copy review (the user's).

### Verification fixes (2026-12-04, `main` at `7a47291` → `8c28a0b`)

Fixes for the overall review (`player-onboarding-overall-1.md`), QA (`player-onboarding-qa-1.md`) and simulated-user (`player-onboarding-simuser-1.md`) round 1. Red runs: unit #1615 (marks-only names, rename heading, hint, skip label), copy check #1617/#1618, browser #1622 (Chromium: B1 duplicate ids and unlabelled rename field, dialog styling, reset line below the fold, heading ring, furigana gaps).

| Finding | Fix | Evidence |
| --- | --- | --- |
| Overall B1 (blocking) | `OnboardingView.render` shows the section and closes an open rename dialog first; new `hide()` hides and empties it. `renderView` calls `hide()` on every non-naming render; the two clear-on-commit lines in `onboarding-view.ts` are gone. | fixes QA cases 1 (two tabs, adoption, then rename: ids unique, one `<label>`, `textbox "名前"`, no reading in the tree) and 2 (another tab's restart while renaming: dialog closes, one sheet) |
| Rename heading | rename mode heading 「名前(なまえ)を 変(か)える」; §A.6 row and appendix B row 185, provisional | `onboarding-view.test.ts`; case 3 |
| QA D1 | `#rename-dialog` uses the `#notebook` frame; the inner sheet drops its card | case 3 (computed border, background, radius equal; inner border 0) |
| QA D2 | while the sheet is shown, `.walk` is a flex column and the footer (only `#save-status` is visible then) sits above the sheet; one live region still | case 4 (status and heading inside 320×568, focus on the heading, footer back below after naming) |
| QA D3 | `<span class="keep">8文字</span>` in the name hint | `onboarding-view.test.ts`; case 5 |
| Furigana gaps | `.furigana-off rt { display: none; }` (was `visibility: hidden`) in `style.css`, app-wide | case 6 (no ruby wider than its base with furigana off; readings shown when on; no reading in the accessibility tree) at 320 and 390, both engines |
| Skip 「>>」 | it already had `aria-label="会話をスキップ"` (the simulated user saw only the glyph); now 「会話を スキップ」, appendix B row 186 | `dialogue.test.ts`; case 7 |
| Heading ring | `#onboarding-title:focus { outline: none; }` (sheet, picker, rename dialog only) | case 8 (no outline at load; Tab to a control still shows one) |
| Marks-only names | `validateName` rejects a name of only ー ヽ ヾ ゝ ゞ 々 〻 with `chars`; design §5.2 and C4 updated | `pup-name.test.ts`; case 9 |
| N2 | `copyFiles` adds `onboarding-view.ts`, `pup-name.ts`, `chapters.ts`; five allow-list entries for §A.6 runs | `copy-check.test.ts` |
| N3 | `index.html` `#move-in-stage` aria-label and `#move-in-line` text removed (`main.ts` always sets both before the move-in shows); allow-list entry dropped | `copy-check.test.ts` |
| N4, N5 | C10 shows `{ file, run, reason }`; `collarStamp` doc comment moved back | — |

Decisions: ヷ (and ヸ ヹ ヺ) stay accepted as valid katakana. ゟ stays accepted: NFKC folds it to 「より」 before validation, so the stored name is より. 〻 was added to the marks set because it is `Script=Han` and would otherwise pass. A name of only 々 still shows the reading field (it counts as kanji) while the `chars` error shows; left as is. N1 and N6 (beyond B1's single owner) not changed, as instructed.

Step 10's script: case 3's 「reading hidden with furigana off」 read `visibility`; it now also accepts `display: none` (a deliberate change). Its other 964 checks passed unchanged.

Commands: `npm test` #1625 (59 files, 1291 tests); `npm run check` #1626; `npm run build` #1623; `npm run content:check` #1629; `.git/orchestrator/onboarding-fixes-qa.mjs` #1627 **338/338** (Pixel 7 Chromium and iPhone 13 WebKit after a passing preflight, 390 and 320, furigana on and off, reduced motion); `onboarding-browser-qa.mjs` #1628 964/968 (the 4 failures are the visibility assertion above), then `CASES=3` #1630 56/56 on both engines. Served with `vite preview --port 4180` from the fixed build; stopped. Evidence: `.git/orchestrator/reports/player-onboarding/fixes/`.

### Follow-up round 2026-12-04 (`main` at `1d23cb3` → `8f5b482`)

Task: the coordinator's brief (no task file), implementing the user's decisions of 2026-12-04 on the simulated-user report `player-onboarding-simuser-1.md`. Baseline: `npm test` #1645 (1321 pass). Red: #1647 (6 failures: `studioBadgeHtml`, `renamedLine` missing; reading prompt, `aria-disabled`, いつか line, header button absent), then copy check #1648 (the new prompt's run 「むの？ ひらがなで」, allow-listed with its reason).

| Decision | Change | Evidence |
| --- | --- | --- |
| 1. 【新】 badge | `studioBadgeHtml()` = 【新(しん)】, `aria-hidden`; CSS: a small tag left of the studio art, lifted 10 px above the pin, `font-feature-settings: "halt"` | `notebook-title.test.ts`; follow-up QA case 1: ≤ 48 × 30 px, ≤ 3% of the art, no overlap, reading shown/hidden with furigana, both engines and sizes |
| 2. Reading prompt | the reading hint is replaced by 「漢字(かんじ)の 名前(なまえ)だね。なんて 読(よ)むの？ ひらがなで 入(い)れてね。」 above the field (`#pup-reading-hint`, still in `aria-describedby`); the block scrolls into view (`block: "nearest"`) without moving focus, only outside composition; 決める is `aria-disabled` (not `disabled`), so a tap reaches `submit()`, which shows 「読み方も 入れてね」 and focuses the reading field. `validateName` and the IME guards are unchanged | `onboarding-view.test.ts`; case 2 (nothing during composition, focus stays in the name field, tap and Enter show the error, commit after the reading) |
| 3. Rename | 「✎ 名前を 変える」 (`#rename-pup-quick`) under the 手帳 heading, after 閉じる in DOM and tab order; same handler as `#rename-pup` (kept); focus returns to the 手帳 opener as before; a saved rename also shows `#rename-toast` (visual, `aria-hidden`, about 4 s, masked like the chrome) while `#save-status` stays the announcement; `renamedLine()` moved into `onboarding-view.ts` | `notebook-title.test.ts` (header markup), `onboarding-view.test.ts`; case 3 (44 px, accessible name, 閉じる first focus, toast in view and gone after 4 s, やめる shows none) |
| 4. Move-in | N1 = 「{名前}、いつか 一級(いっきゅう)を めざす。」 | `onboarding-view.test.ts`, `pup-voice.test.ts` green; case 4 |
| 5. Provisional marks | design §A.6 gains a Status column (approved, 3 provisional rows); appendix B rows approved except row 144 (provisional); B.3 item 17 resolved; §4.1 describes the new behaviour; feature-copy comments in `onboarding-view.ts`, `main.ts`, `quests.ts`, `copy-check.test.ts`, `dialogue.test.ts`, `onboarding-view.test.ts` updated. Curriculum items and other designs' copy comments untouched | `grep` of the design: 4 `provisional` rows |

New provisional strings: the reading prompt, 「✎ 名前を 変える」 (heading button), N1 with いつか, the 【新(しん)】 badge.

Regression scripts: pinned strings updated where the copy changed on purpose (N1 with いつか; 決める checked through `aria-disabled` in `onboarding-browser-qa.mjs` cases 3–4 and `onboarding-fixes-qa.mjs` case 9).

Commands: `npm test` #1750 (59 files, 1325 tests); `npm run check` #1753; `npm run build` #1754 (once, last; updates `dist/` for the phone preview on 4173, which was left running). Browser, against a scratch build of `8f5b482` served by `vite preview --port 4180 --bypass-lock` (stopped): `onboarding-followup-qa.mjs` #1733 **296/296**; `onboarding-browser-qa.mjs` #1706 **968/968**; `onboarding-fixes-qa.mjs` #1727 **338/338**; Pixel 7 Chromium and iPhone 13 WebKit (preflight passed), 390 × 844 and 320 × 568, furigana on and off, reduced motion. Evidence: `.git/orchestrator/reports/player-onboarding/followup/`.

Assumptions: the toast is visual only to avoid a double announcement; a tap on an invalid 決める for any error (not only the reading) now shows that error. Not verifiable here: real IME and on-screen keyboard over the prompt (phone check).
