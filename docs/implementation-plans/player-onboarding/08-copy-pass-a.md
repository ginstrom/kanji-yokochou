# Step 08: Copy pass A (trial view, main, quests) and the copy check

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R12–R14), §2.4 (AC8), §4.3, §5.6, §A, appendix B · [Feature record](../../features/player-onboarding.md)

**Intricate:** no (copy and a source-scan test; no save or state logic).

## 1. Identity and objective

**Step 08: Copy pass A.** Rewrite the pre-existing hiragana player copy in `src/trial-view.ts`, `src/main.ts` and `src/quests.ts` under the design §A rules. Record every change as an old → new row in appendix B of the design, all `provisional`, headed by the review items carried over from `minigame-progression`. Add `src/copy-check.test.ts`, a regression guard that fails on long hiragana-only runs in the checked files. Step 09 extends the same check and appendix to the remaining files.

## 2. Requirements and context

**Requirements (design §2.1).**

- **R12.** Every player-facing string in the files listed in §4.3 is reviewed against §A rules and rewritten where it breaks them. The result is an old → new table (appendix B, produced by the plan's copy step), and every row is `provisional`. Learning content (scene notes, practice and trial items, answer choices) is out of scope (§A.3).
- **R13.** No screen reader reads furigana, including in new copy and in the player's name. Every `<rt>` is emitted by `ruby()` with `aria-hidden="true"`. `aria-label`, `title` and `alt` text use bare kanji. The existing `ruby-aria.test.ts` covers the new files.
- **R14.** The open review items carried over from `minigame-progression` are listed in appendix B's header for the same review sitting: the Japanese review of its provisional copy, and the homophone neighbours on write cards (§4.3).

**Acceptance (AC8, the parts this step covers).** Appendix B lists every changed string, old → new. `ruby-aria.test.ts` passes, and a new check finds no hiragana-only sentence of 6 or more characters outside the allow-list in the checked files. (The 320 px browser pass with furigana on and off is checked here for this step's screens, and again for everything in step 10.)

**Scope of this step (design §4.3 rows; counts are lines without `ruby(` at `87e58b5`).**

| File | ≈ lines | What |
| --- | ---: | --- |
| `src/trial-view.ts` | 35 | Trial chrome: intro, buttons, result rows, stamps, pips label, 「かん字」 → 「漢字」. Item text is excluded. |
| `src/main.ts` | 32 | Save-status messages, park, paint, pond and review result lines, Mugi recap lines, raincoat, painter preview. `window.confirm` stays in kana. The onboarding strings added by steps 01–07 (the reset line, the renamed status, slots N1–N4) are already §A.6 copy and are not rewritten. |
| `src/quests.ts` | 29 | Quest titles, chips, statuses, empty state. |

Examples of strings that break the rules today: 「つづきから あそべるよ。」 (`main.ts` `showSaveStatus`) and 「まちの おためしだよ。8もん あるけど…」 (`trial-view.ts`).

**Copy rules (design §A.1, restated).** The minigame-progression §A rules apply unchanged:

- natural Japanese in kanji, with ruby (through `ruby()`) on every kanji, including kanji above the study 級;
- simple at 10級 and 9級, with 分かち書き spaces between phrases;
- kana where children's books use kana: particles and endings, auxiliary verbs (～てみる), formal nouns (こと, ところ, とき), onomatopoeia, and words such as どんぐり, ちょうちん, かかし, じょうろ, こて, つぼみ, とれごろ, なぞり, おけいこ, おしまい, まいど, まく, つむ, はねる, はらう;
- the exceptions: write prompts keep the 10級 exam format; wall cells show bare kanji; `aria-label`s and `title`s use bare kanji; a native `window.confirm` keeps kana; developer-only text, the KanjiVG attribution and the trademark notice are not converted.

**Additions (design §A.2).**

1. The player's name is inserted only through `pupName` (visible) or `pupNamePlain` (attributes), never by hand, with no honorifics (くん, ちゃん). When a line uses the name as a subject, give it its own phrase: 「ハナが 来たよ」.
2. Grade names: 「{n}級」 and 「{n}級の 漢字」. Never 漢検 or 漢字検定 in UI copy (exceptions: the promise line and the このゲームについて notice).
3. Digits: half-width Arabic numerals in UI copy (「10級」「8問」). Quoted handwriting such as the promise keeps its written form.
4. Exam-like screens: the trial's chrome (buttons, result rows, stamps) follows the general rules. Trial and practice item text follows the 10級 exam format and is learning content.
5. Answer choices are content: a label that is itself an answer choice in a reading task stays in the form the task needs.
6. No furigana for screen readers: every reading goes through `ruby()`; hand-written `<rt>` is forbidden (and tested).

**Out of scope (design §A.3).** Scene notes (`scenes.ts`), practice and trial items (`curriculum-items.ts`), the ledger, KanjiVG attribution, test-only and playtest text, and code comments. This feature changes no write prompt unless the user's review asks for it.

**Appendix B header: carried review items (R14, design §4.3).** List these first, so one review sitting covers them all:

- The provisional copy from minigame-progression design §A.5 and plan contract C15, the step 23b toy lines, and the 「一日 一つ」 ruby at 320 px.
- The homophone neighbours on write cards, from step 13 of minigame-progression: ひと 一/人, ひ 火/日, き 気/木 and た 田/立, the 学/校 and 千 生 天 年 neighbours, and 八, which relies on a fact. The source is `npm run content:check`'s homophone report. Any reworded prompt keeps the 10級 exam format (§A.3) and its `provisional` status.

**Planner default PD12 (index).** Size of the copy pass (≈150 lines plus a ≈70-line sweep): two steps split by file (contract C10). Appendix B is written into the design file's section B, the only design edit this plan makes.

**Shared constraints (index, restated).** All UI and `aria-label`s are Japanese; tap targets ≥ 44 × 44 px; layout fits 320 × 568 and 390 × 844 portrait with no horizontal scroll. Never 漢検 or 漢字検定 in UI copy. Tests are Vitest in `node`, beside the code, and must pass `npm run check`. Verbose commands go through runlog. Work on `main`, one commit `Step 08: Copy pass A`, no push.

## 3. Dependencies and prerequisites

- **Step 07 done** (and so 01–06). Steps 01–07 added onboarding strings to `main.ts`, `index.html`, `neighborhood.ts` and the new onboarding modules; those are §A.6 copy already and are left as they are. Expect `main.ts` to contain the reset line (`resetMessage`), the renamed status line and the N1/N2 slot rendering from contracts C1 and C9.
- Existing: `ruby()` in `src/scenes.ts`; `src/ruby-aria.test.ts` (scans every non-test `src/**/*.ts` file and `index.html` for a bare `<rt>`); `npm run content:check` (prints the homophone report).
- No blockers.

### Contract C10 (copied from the index, unchanged)

`copy-check.test.ts` holds `copyFiles: readonly string[]` (step 08: `src/trial-view.ts`, `src/main.ts`, `src/quests.ts`; step 09 adds `index.html`, `src/reading.ts`, `src/neighborhood.ts`, `src/paint.ts` and the remaining §4.3 modules) and `allowList: readonly { run: string; reason: string }[]`. It scans string literals and template text after removing `ruby(…)` calls, tags and `${…}`, and fails on a run of 6 or more hiragana (spaces and punctuation ignored) that is not on the allow-list (design §5.6). Appendix B is section B of `docs/designs/player-onboarding.md`: the carried review items first (step 08), then one row per changed string: file, key or context, old, new, §A rule, status `provisional`.

**Check design (design §5.6, restated).** The allow-list covers the §A "kana where children's books use kana" words and the kana-only exceptions: `confirm` text, write prompts and answer choices. Each entry gives its reason. The check is a guard against regressions, not proof of good copy; the user's review is that proof. Spaces (including 分かち書き spaces) and punctuation do not break a run, so 「つづきから あそべるよ」 counts as one run.

## 4. Scope and implementation guidance

**Files (inspected paths):** `src/trial-view.ts`, `src/main.ts`, `src/quests.ts`, their tests (`src/trial-view.test.ts`, `src/quests.test.ts`, and any other test that pins one of their strings, e.g. `src/trial.test.ts`, `src/trial-errand.test.ts`), `docs/designs/player-onboarding.md` section B. **New:** `src/copy-check.test.ts`.

**Order of work.**

1. **Inventory.** List every player-facing string in the three files (string literals and template text, excluding comments, test-only and playtest-only text, item text and learning content). Mark each as keep (already follows §A, or an allowed kana form) or change.
2. **Draft appendix B first.** In `docs/designs/player-onboarding.md` section B, write the header (the carried review items above, verbatim in substance), then one row per changed string: file, key or context, old, new (ruby written as 字(よみ), as in §A.6), the §A rule applied, `provisional`. Keep the placeholder sentence of section B replaced by the real content; do not edit any other part of the design.
3. **Red check.** Write `src/copy-check.test.ts` per C10 with `copyFiles` set to this step's three files and an initial allow-list. Run it against the unchanged files and record the red run (the failing runs list is a useful cross-check against your inventory).
4. **Apply.** Rewrite the strings with `ruby()` for every kanji, matching the appendix rows exactly. Strings set with `textContent` that now contain ruby must be set with `innerHTML` (static strings only; never interpolate the player's name except through `pupName`/`pupNamePlain`). Keep `window.confirm` text in kana. Keep `aria-label`/`title`/`alt` as bare kanji (no ruby).
5. **Tests.** Update every test that pins an old string to the new one (prefer asserting on `plainText` of the HTML where the existing tests do so). Extend the allow-list only with entries that carry a reason; every entry must be a genuine §A kana exception, not a way to silence copy that should change.
6. **Green.** Run the suite, check, build and content check.

**Invariants.** No behaviour change: only displayed text and the DOM property used to set it. No change to learning content, item text, answer choices or write prompts. No 漢検/漢字検定. Digits half-width. Every `<rt>` comes from `ruby()`.

**Exclusions.** `index.html`, `reading.ts`, `neighborhood.ts`, `paint.ts` and the remaining modules belong to step 09. Onboarding copy (§A.6) is not rewritten.

## 5. Verification

- `npm test` through runlog, including `src/copy-check.test.ts` (red before apply, green after) and `src/ruby-aria.test.ts`:
  `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 08 engineer" --timeout 600 -- npm test`
- `npm run check`, `npm run build` and `npm run content:check` through runlog (`--timeout 600`). `npm run content:release-check` still exits 1 listing provisional content (expected).
- **Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step08-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (pattern: `minigame-browser-qa.mjs`). Against `npm run preview` after `npm run build`, on mobile Chromium (Pixel 7) and WebKit (iPhone 13), at 320 × 568 (and 390 × 844 for a spot check), furigana on and off, reduced motion on: seed a named current-version save (built in the page from the game's own flow, or a JSON produced by `newProgress` plus actions) and walk the trial (intro, items, result), the park, paint, pond and review result lines, the save status, and the 手帳 quest list. For each screen assert no horizontal scroll and that every visible button's text box lies inside its button and the viewport (no wrapping that hides a button or its label). Take screenshots to `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/step08/`. Run WebKit through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>` with a blank-page click preflight that aborts WebKit when it misses. Stop the preview server afterwards.

## 6. Completion criteria

- [ ] Appendix B (design section B) has the carried review items header and one `provisional` row for every string changed in the three files.
- [ ] The three files follow §A; `window.confirm` stays kana; no learning content changed.
- [ ] `src/copy-check.test.ts` exists per C10 with this step's `copyFiles` and a reasoned allow-list; red run recorded before the change, green after.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] `onboarding-step08-qa.mjs` passes on Chromium and WebKit at 320 px, furigana on and off.
- [ ] One commit `Step 08: Copy pass A`; index row updated to `done` with the hash; log entry in [log.md](log.md).

## 7. Execution record


**Engineer (opus).** Baseline `npm test` #1550 (1274). Red: `copy-check.test.ts` against the unchanged files, #1551 (92 runs found, matching the inventory). Green: `npm test` #1552 (1284 tests), `npm run check` #1553, `npm run build` #1554, `npm run content:check` #1555; `content:release-check` #1556 exits 1 listing unserved provisional content (expected). Browser QA `onboarding-step08-qa.mjs` 376/376 on Chromium (Pixel 7) and WebKit (iPhone 13, preflight passed) at 320 × 568 and 390 × 844, furigana on and off, reduced motion on (#1559; #1558 was an earlier run with a wrong review fixture). Evidence and the generated fixtures: `.git/orchestrator/reports/player-onboarding/step08/`. Preview ran on port 4180 and was stopped.

- **Appendix B** (design section B): B.0 carried review items, B.1 notation and the strings kept on purpose, B.2 has 118 `provisional` rows (quests 38, trial-view 44, main 36), and B.3 lists 10 lines flagged for the reviewer.
- **Copy check** `src/copy-check.test.ts`: it parses the source with the TypeScript compiler API, so comments, imports and `ruby()` arguments are never scanned. A removed `${…}` or tag ends a run (it stands for a word); without this, the §A.6 lines would fail. Allow-list entries match whole runs exactly. There are 32 entries, each with a reason, and a test fails on any unused entry. A rule at 6 hiragana also flags ordinary grammar (「を もらったよ」, 「～ておいたよ」), so most entries are particles and endings.
- **Setters**: strings that now hold ruby are set with `innerHTML` (save status, scene retry feedback). In `neighborhood.ts` (a step 09 file), `speak()` and the notebook headings, fold summaries and empty line moved to `innerHTML`; only static strings pass through them. No wording changed there.
- **trial-view**: `copy` is exported as `trialCopy`. Attribute text sits in `trialCopy.aria` (bare kanji). This fixes the collar ceremony `aria-label`, whose ruby markup used to break the attribute. A test keeps the chrome of read and write cards free of the trial's target kanji (雨 土 水 休 赤 白), because the trial has no write mask.
- Kept: the `window.confirm` text, あり / なし, the §A.6 copy, and the names むぎ and ペンキやさん. Learning content and scene notes are untouched.
- For step 09: index.html chrome (the 手帳 button's icon overflows its content box by 3 px; this was already so and is not a layout break), and `curriculum-items.ts` result lines are still in kana (out of scope).

**Review round 1 (opus): clean, no wrong furigana** (`.git/orchestrator/reports/08-reviewer-1.md`, reruns #1560–1564). These doc-only follow-ups were applied, and no code changed, so the reruns stand:
- N1: appendix B.3 item 7 now lists every kanji above the elementary list (adds 丈 and 途 as new, and 隣, 戻, 苗 and 袋 as already used in earlier copy).
- N2: new B.3 item 11 covers particles and endings set apart by a space (「はじめから に したよ」, 「8問 だよ」); the reset line comes from §A.6.
- N3: contract C10 (index and the copy in step 09) and design §5.6 now state that a removed `${…}`, `ruby()` call or tag ends a hiragana run.
- N4 and N5: passed to step 09 in the index's "Notes carried between steps" (allow-list entries tied to files; a wider trial target-kanji test).
