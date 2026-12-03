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
