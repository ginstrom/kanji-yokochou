# Step 09: Copy pass B (index.html, reading, neighborhood, paint and the sweep)

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R12–R13), §2.4 (AC8), §4.3, §5.6, §A · [Feature record](../../features/player-onboarding.md)

**Intricate:** no.

## 1. Identity and objective

**Step 09: Copy pass B.** Finish slice 4. Rewrite the remaining pre-existing player-facing hiragana strings in `index.html`, `src/reading.ts`, `src/neighborhood.ts`, `src/paint.ts` and the ≈70-line sweep of other modules, following the §A rules. Append one appendix B row per changed string, and put every remaining §4.3 file under the copy check. When this step is done, every file in design §4.3 is in `copyFiles`, the check passes, and appendix B lists every string the copy pass changed, all `provisional`.

## 2. Requirements and context

**Requirements (design §2.1).**

- **R12.** Every player-facing string in the files listed in §4.3 is reviewed against §A rules and rewritten where it breaks them. The result is an old → new table (appendix B, produced by the plan's copy step), and every row is `provisional`. Learning content (scene notes, practice and trial items, answer choices) is out of scope (§A.3).
- **R13.** No screen reader reads furigana, including in new copy and in the player's name. Every `<rt>` is emitted by `ruby()` with `aria-hidden="true"`. `aria-label`, `title` and `alt` text use bare kanji. The existing `ruby-aria.test.ts` covers the new files.

**Acceptance (design §2.4).**

- **AC8 (R12–R14).** Appendix B lists every changed string, old → new. `ruby-aria.test.ts` passes, and a new check finds no hiragana-only sentence of 6 or more characters outside the allow-list in the §4.3 files. The browser pass in §7 shows no line wrapping that hides a button at 320 px, with furigana on and off.

**Copy rules (design §A, restated).**

- **§A.1 base rules** (minigame-progression design §A, unchanged): natural Japanese in kanji, with ruby on every kanji; simple at 10級 and 9級, with 分かち書き; kana where children's books use kana (particles and endings, auxiliary verbs such as ～てみる, formal nouns こと・ところ・とき, onomatopoeia, and words such as どんぐり, ちょうちん, かかし, じょうろ, こて, つぼみ, とれごろ, なぞり, おけいこ, おしまい, まいど); the write-prompt, wall, attribute and dev-text exceptions (wall cells show bare kanji; `aria-label`s and `title`s use the same words with bare kanji; a native `window.confirm` keeps kana; developer-only text, the KanjiVG attribution and the trademark notice are not converted).
- **§A.2 additions.**
  1. The player's name is inserted only through `pupName` (visible) or `pupNamePlain` (attributes), never by hand. No honorifics (くん, ちゃん). As a subject the name gets its own phrase: 「ハナが 来たよ」.
  2. Grade names: 「{n}級」 and 「{n}級の 漢字」. Never 漢検 or 漢字検定 in UI copy, except the promise line and the このゲームについて notice (vision.md "Trademark usage").
  3. Digits: half-width Arabic numerals in UI copy (「10級」「8問」). Quoted handwriting such as the promise keeps its written form.
  4. Exam-like screens: trial chrome follows the general rules; trial and practice item text is learning content.
  5. Answer choices are content: any label that is itself an answer choice in a reading task stays in the form the task needs (the paint order's colour and count buttons, scene action buttons the note's words decide).
  6. No furigana for screen readers: every reading goes through `ruby()`; hand-written `<rt>` is forbidden and tested.
- **§A.3 out of scope:** scene notes (`scenes.ts`), practice and trial items (`curriculum-items.ts`), the ledger, KanjiVG attribution, test-only and playtest text, and code comments.
- **Second person.** 「きみ」 remains acceptable outside the name slots (design A6). The painter's line 「きみの いえの 戸」 stays as it is, because it is also learning content (`studioFirstVisit` in `curriculum-items.ts`).

**Scope rows from design §4.3 for this step** (approximate counts of lines without `ruby(` at `87e58b5`):

| File | ≈ lines | What |
| --- | ---: | --- |
| `index.html` | 27 | Headings and labels in the move-in, the map, 手帳 (思い出, 見つけた もの, 先生の 手紙). The footer test buttons are excluded. The move-in line (N1, `#move-in-line`) and the stage label (N2) are already §A.6 copy, set by `main.ts` since step 05: do not rewrite them. |
| `src/reading.ts` | 10 | Hint glosses (meaning lines). |
| `src/neighborhood.ts` | 10 | Keepsake names and lines, the 「あたらしい」 pin badge, the collar stamp `alt`, the map nav label. |
| `src/paint.ts` | 7 | Legends and `aria-label`s. Colour and count choice buttons stay kana (they are the answer choices of a reading task). |
| `toy-view`, `catalog`, `plot-board`, `garden-view`, `shop-view`, `inventory-view`, `balance-view`, `credits`, `play`, `grant-view`, `garden`, `choice-buttons`, `dialogue` (all `src/*.ts`) | ≈ 70 | Check against §A. Most are names §A keeps in kana (かかし, こて, どんぐり), so few should change. |

Examples of strings outside the rules seen at design time: `index.html` 「みつけた もの」, 「おもちゃの おもいで」, the letter 「せんせいの てがみ「ふでを もって おいで。まずは ごきんじょに ごあいさつ。」」, the map nav label 「まちの いく ところ」; `neighborhood.ts` frog line 「ケロッ。ここ、ぼくの おきにいり。」 (a neighbour's line, not the pup's nameplate; rewrite it under §A like any other line, keeping the frog's voice).

**Copy check (design §5.6).** `copy-check.test.ts` scans the §4.3 source files for string literals and template text, after removing `ruby(…)` calls, tags and `${…}`. It fails on any run of 6 or more hiragana characters, ignoring spaces and punctuation, unless the run is on an allow-list. The allow-list covers §A "kana where children's books use kana" words and the kana-only exceptions: `confirm` text, write prompts, and answer choices. Each allow-list entry gives its reason. The check is a guard against regressions, not proof of good copy. The user's review is that proof.

**Planner default PD12 (index).** Size of the copy pass (≈150 lines plus a ≈70-line sweep): two steps split by file (C10). Appendix B is written into the design file's section B, the only design edit this plan makes.

### Contract C10 (copied unchanged from the index)

> ### C10. Copy check and appendix B (steps 08 and 09) — `src/copy-check.test.ts`, design appendix B
>
> `copy-check.test.ts` holds `copyFiles: readonly string[]` (step 08: `src/trial-view.ts`, `src/main.ts`, `src/quests.ts`; step 09 adds `index.html`, `src/reading.ts`, `src/neighborhood.ts`, `src/paint.ts` and the remaining §4.3 modules) and `allowList: readonly { run: string; reason: string }[]`. It scans string literals and template text (comments excluded) after removing `ruby(…)` calls, tags and `${…}`; each removal ends a hiragana run. It fails on a run of 6 or more hiragana (spaces and punctuation ignored) that is not on the allow-list (design §5.6). Appendix B is section B of `docs/designs/player-onboarding.md`: the carried review items first (step 08), then one row per changed string: file, key or context, old, new, §A rule, status `provisional`.

## 3. Dependencies and prerequisites

- **Step 08 (required, done before this step).** Produces `src/copy-check.test.ts` with `copyFiles` = `src/trial-view.ts`, `src/main.ts`, `src/quests.ts`, its scanner and `allowList`; appendix B in the design file with its header (carried review items, R14) and the rows for those three files; and the rewritten strings in those files.
- **Steps 05–07 (done).** `index.html` already has `#onboarding`, `#move-in-line`, `#rename-dialog`, `#rename-pup`; `main.ts` renders N1/N2; `neighborhood.ts` renders N4 (`#notebook-title`) with `pupName`; `dialogue.ts` `greetingCard(index, replaying, pupLabel)` renders N3. All §A.6 onboarding strings are already final provisional copy: leave them alone.
- No blockers. Environment: `npm install` already done; Node per `package.json` engines.

## 4. Scope and implementation guidance

**Process (design §4.3, steps 1–3).**

1. Read each file in scope and list its player-facing strings (skip comments, test-only text, playtest/dev text such as the footer test buttons and `テスト：…` labels, learning content per §A.3, and answer-choice labels per §A.2 rule 5).
2. For each string that breaks §A, draft the new form and append a row to appendix B in `docs/designs/player-onboarding.md` section B: file, key or context, old, new, §A rule applied, `provisional`. Write ruby in the table as 字(よみ), as §A.6 does. Do not edit any other part of the design file, and do not reorder or rewrite step 08's rows or header.
3. Apply the changes. Every kanji goes through `ruby()` in TypeScript; in `index.html` use `<ruby>字<rt aria-hidden="true">よみ</rt></ruby>` exactly as the existing static markup does (`ruby-aria.test.ts` forbids a bare `<rt>`). `aria-label`, `title` and `alt` get bare kanji, no ruby.
4. Update any test that pins an old string (search the `*.test.ts` files for each old string before changing it).
5. Add `index.html`, `src/reading.ts`, `src/neighborhood.ts`, `src/paint.ts` and every sweep module (`src/toy-view.ts`, `src/catalog.ts`, `src/plot-board.ts`, `src/garden-view.ts`, `src/shop-view.ts`, `src/inventory-view.ts`, `src/balance-view.ts`, `src/credits.ts`, `src/play.ts`, `src/grant-view.ts`, `src/garden.ts`, `src/choice-buttons.ts`, `src/dialogue.ts`) to `copyFiles`. Confirm each path exists first; if one has a different name, use the real one and note it in the execution record. For `index.html`, make sure the scanner reads text nodes and attribute values (it has no string literals); if step 08's scanner handles only TypeScript, extend it here and say so.
6. Add allow-list entries only for runs §A deliberately keeps in kana (for example kana item names such as どんぐり or かかし in a longer kana phrase, answer choices, confirm text). Each entry gives its reason. Prefer rewriting a string over allow-listing it.

**Invariants to keep.**

- Item names in `catalog.ts` that §A keeps in kana stay kana; if a catalog name changes, its `rb`/ruby form must still pass `ruby-aria.test.ts` and any tests keyed on the name.
- Paint colour and count buttons, and scene action buttons, are not changed (answer choices).
- The painter's 「きみの いえの 戸」 line and `studioFirstVisit` are not changed. 「きみ」 may stay elsewhere.
- Do not touch N1–N4 or the §A.6 onboarding strings, the promise line, the このゲームについて trademark notice or the KanjiVG attribution.
- No write-card target may leak: strings shown on the desk or in masked chrome still go through the existing masking (`maskTarget`, chrome mask), which handles whole ruby words. Do not add bare kanji text that bypasses `ruby()` in masked areas.
- Layout: no button may wrap out of view at 320 px with furigana on; prefer shorter wording over CSS changes, and record any CSS change.
- `window.confirm` text stays kana.

**Exclusions.** No logic change; no change to learning content; no new copy beyond rewrites (except allow-list reasons and appendix B rows).

## 5. Verification

- **Unit and static checks** (through runlog, label `player-onboarding 09 engineer`):
  - `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 09 engineer" --timeout 600 -- npm test` — passes, including `src/copy-check.test.ts` with every §4.3 file in `copyFiles` and `src/ruby-aria.test.ts`. Record a red run first: add the new files to `copyFiles` before rewriting and capture the failing runs it reports.
  - `… --timeout 300 -- npm run check`, `… --timeout 600 -- npm run build`, `… --timeout 300 -- npm run content:check` — pass.
- **Browser QA.** Write `$(git rev-parse --git-common-dir)/orchestrator/onboarding-step09-qa.mjs` (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, pattern `minigame-browser-qa.mjs`). Run against `npm run preview` after `npm run build`, on Pixel 7 Chromium and iPhone 13 WebKit, at 320 × 568 (and 390 × 844 for a smoke pass), furigana on and off, reduced motion on. Run it through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`, with a blank-page click preflight that aborts WebKit if the click misses (display asleep). Seed a named v7 save (built in the page from the game's own flow or a fixture JSON made with `newProgress`-equivalent fields) and walk: the opening (name sheet → move-in), the map, 手帳 with every fold open (思い出, 見つけた もの, おもちゃの 思い出, quests), park, paint, pond, review, the garden board sheets (seed picker, もちもの) and the shop. At each screen assert that every visible `button` is fully inside the viewport and its text is not clipped (`scrollWidth <= clientWidth` and bounding box within the viewport), no horizontal scroll, and that the accessibility tree exposes no `rt` text. Save screenshots and a results JSON under `$(git rev-parse --git-common-dir)/orchestrator/reports/player-onboarding/step09/`. Stop the preview server afterwards.
- **Appendix B check.** Every string changed in this step's diff (outside tests) has a row; `git diff` of the design file touches only section B.

## 6. Completion criteria

- [ ] All in-scope strings reviewed; those breaking §A rewritten; tests pinning old strings updated.
- [ ] Every §4.3 file is in `copyFiles`; each allow-list entry has a reason; the check passes.
- [ ] Appendix B has a `provisional` row for every string changed in this step, appended after step 08's rows.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] `onboarding-step09-qa.mjs` passes on Chromium and WebKit at 320 px, furigana on and off (or WebKit abort recorded with reason and re-run with the display awake).
- [ ] One commit `Step 09: Copy pass B`; status and commit hash set in the index's task table; a row added to [log.md](log.md).

## 7. Execution record

**Engineer (opus).** Baseline `npm test` #1565 (1284). Red: every §4.3 file added to `copyFiles` before any rewrite, #1566 (copy check fails with 61 runs across the new files). Green (final state): `npm test` #1571 (1287 tests), `npm run check` #1572, `npm run build` #1573, `npm run content:check` #1574. Browser QA `onboarding-step09-qa.mjs` 468/468 on Chromium (Pixel 7) and WebKit (iPhone 13, preflight passed) at 320 × 568 furigana on and off and 390 × 844 furigana on, reduced motion on, through `awake.sh` (#1575). Evidence: `.git/orchestrator/reports/player-onboarding/step09/` (screenshots, `results.json`, fixtures copied from step 08). Preview ran on port 4180 and was stopped.

- **Appendix B**: new section B.2b with rows 119–184 (66 `provisional` rows: index.html 12, reading 10, neighborhood 11, paint 7, toy-view 10, catalog 1, plot-board 1, garden-view 10, dialogue 4) and a "kept on purpose" paragraph; B.3 items 12–19 added. No other part of the design changed.
- **Copy check**: `copyFiles` now holds every §4.3 file (all paths existed as named). Allow-list entries carry a `file` and excuse a run only in that file (step 08 review N4); one step 08 entry was split into a `main.ts` and a `quests.ts` entry. The scanner reads `index.html` (text nodes and attribute values, after removing comments, scripts, styles and `<rt>` readings) and drops `字(よみ)` readings of the catalog's `rb` notation. 38 step 09 entries, each with a reason.
- **Trial target test widened** (step 08 review N5, "if cheap"): it now covers the trial pool plus every served practice item an errand can reach (kanji of the trial or 雨・土・水), and asserts the walk's assumption (2 served read and write items among 雨・土・水).
- **Setters and attributes**: `#meaning` (gloss) and `#street-say` keepsake lines moved to `innerHTML`; both receive only static strings from `reading.ts` / `neighborhood.ts`, never the pup's name. Attributes built from ruby copy use bare text (`plainText` in `neighborhood.ts`, `bare` in `toy-view.ts`; new unit check on the bag's `aria-label`).
- **Markup**: `index.html` 「今の 修行」 is wrapped in a `<span>` and its trailing full-width space dropped, because `.notebook-level` is a flex row and spread the spaced words apart; the flex gap keeps the spacing to the rank. No CSS changed.
- **手帳 "3 px icon overflow"** (step 08 note): measured; the icon sits inside the content box. The 3 px is the new-quest dot (`.book-button.has-new::after`, `right: -3px`), which overhangs the corner by design. Not changed; the QA checks that the dot is the only overflow.
- For step 10: B.3 items 12–19 are for the user's review; the N2 placeholder in `index.html` is still the old kana line (allow-listed, always replaced at runtime).

**Review round 1 (opus): clean** (`.git/orchestrator/reports/09-reviewer-1.md`, reruns #1576–1581). Doc-only follow-ups applied in appendix B; no code changed, so the reruns stand:
- N1: B.3 item 17 gives the badge measurement (30–33 px, 50–57% of the studio roof at 320/390 px, readable, no overlap) and the two options (kana on one line, or move the badge above the roof); recommendation kana.
- N2: row 140 and B.3 item 12 mark the 色 gloss as not rendered today, and note that its ruby would give away the paint answers' readings if it is ever shown.
- N3: B.3 item 13 names 「町の 行き先」 as the reviewer's recommended alternative.
- Added B.3 item 20: row 171 uses 確 (5th grade); first-grade books write たしかめよう.
