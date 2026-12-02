# Step 14: End-to-end verification and README

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) (§7 Verification) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 14 — Verification.** Prove the whole 10級 first route works in real mobile browsers in normal play. Run the full command set and update the README. Record what only the user can do (handwriting calibration, physical phone playtest, S3 retest) as pending. This step changes code only to fix defects that block a check, and records each fix as a deviation.

## 2. Requirements and context

The checks below come from design §7 "Browser QA" and the acceptance criteria:

- **AC3 (R6, R7, R14).** On mobile Chromium and WebKit at 320 × 568, a player completes a run.
  - Reloading on item 3 returns to item 3 with the tiles in the same order.
  - Reloading during a writing item keeps the ink.
  - With furigana on, a reading item has no `<rt>` inside the assessed term.
  - A writing item's DOM (`#trial-view`, including attributes and `aria-label`s) does not contain the target kanji.
- **AC4 (R8).** Ink that scores below 40, or has the wrong stroke count, shows the uncertain card (「うーん、よく 見えなかったよ。」).
  - 「もういちど かく」 clears the paper. There are at most 2 retries.
  - 「あとで かく」 moves the item to the end exactly once.
  - When neither choice remains, only「つぎへ」 is offered and the item is recorded as `unclear`.
- **AC5 (R9, R10).** A scripted run with 5 correct shows four task rows and the not-passed line「あと すこし！…」. The word 不合格 never appears.
  - The 手帳 `homework` entry targets the expected kanji and task, following the `suggest()` priority write > read > order > count, then slot order.
  - The retry stays locked (the `trial` entry is `tomorrow`) until the errand is done or the clock advances one day (playtest「テスト：つぎの ひへ」).
- **AC6 (R11, R12).** A passing run in normal play (no `?rank`) grants `badges["collar-10"]`, `chapter: 9` and the studio pin with its 「あたらしい」 ribbon.
  - Each of these leaves exactly one badge: double-tapping the final answer, reloading on the result screen, and finishing the same run in two tabs (two pages in one browser context).
  - Toggling the preview under `?playtest` never changes `progress.chapter` or `badges`.
  - Per Q2, the ribbon clears when the door is painted. It does not clear on a plain visit. The pup shows `has-collar`, and the painter's door line appears while `homeDoor === null`.
- **AC8 (R16).** Open 手帳 at each fixture state at 320 × 568 and 390 × 844. The fixtures, the order of open entries (`doing` → `new` → `tomorrow`, then the fixed story priority) and the expected results are listed in [step 08](08-quest-model.md). The checks:
  - The promise, the rank and up to 4 open entries are visible without horizontal scroll.
  - Each open entry taps through to the right place, brush character, trial item or errand.
  - The dot (`has-new`, `aria-label`「手帳（あたらしい ことが あるよ）」) appears with `new` entries and clears when none remain.
  - Status lines stay within 2 lines with furigana on and off.
  - The folds (`<details>`) toggle by keyboard. Open rows are `button`s named by title and status. `tomorrow` and `done` rows are not focusable.
  - The save JSON gains no quest fields.
- **Regressions.**
  - Paint stall: the「となりの おみせを みる」 preview is hidden once `chapter()` ≤ 9 (Q12) and shows「となりの おみせが ひらいたよ。地図から いってみよう。」 instead.
  - 習字: `brush.practice` (D–S ranks and meters) is byte-identical before and after a trial.
  - The normal save (`kanji-no-sanpo:save`) and the playtest save (`kanji-no-sanpo:playtest-save`) stay separate.
  - Reduced motion on and off: the ribbon bobs and the collar animates only under `no-preference`.
  - No page errors, and no horizontal scroll on any screen.
- **Commands** (design §7): `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` (exit 0), `npm run content:release-check` (expected non-zero while the pilot is provisional, R15).

Shared constraints from the index that apply here:

- All UI and labels are Japanese, tap targets are ≥ 44 px, and nothing scrolls horizontally at 320 px.
- Run verbose commands through runlog.
- Keep browser scratch files and screenshots under the git common dir, never in the working tree.
- Do not edit or "fix" the old untracked `*-browser-qa.mjs` scripts. They assert save v2 and `#notebook-practice`, so they are expected to fail now.

## 3. Dependencies and prerequisites

- **Step 13 must be done**, which implies steps 01–12. This step depends on the existing UI and contracts from those steps, copied unchanged from the index:
  - **C11:** `#trial-view`, the intro「はじめる」, item renderers, the uncertain card, the rest card after 4 distinct items, and the result screen.
  - **C12:** the studio pin `data-new`, `.scene-pup.has-collar`, and the sprites `collar_10.png` and `stamp_hanamaru.png`.
  - **C13:** the 手帳 quest log, `follow(target)`, `[data-open-notebook].has-new`, and `#notebook-practice` removed.
  - **C6/C7:** save `version: 3`, `trial`, `trials["trial-k10-town"]`, `badges["collar-10"]`, `errand`, and `pending.draft`/`tiles`.
- **Fixtures.** Seed saves by writing v3 JSON to localStorage and reloading, the same way the existing QA scripts seed v1/v2 saves. For AC3–AC6, also play the route from a fresh save in normal mode: greet Mugi, plant, open 手帳, take the trial.
- **Correct answers.** Take them from `items` in `src/curriculum-items.ts` (step 03), using the appendix IDs.
- **Writing ink.** Use each character's `brushLessons[c].guide` strokes, scaled to the sheet's client rect. These score `correct`. For uncertain ink, use a wrong stroke count, such as the guide minus one stroke.
- **Tools.**
  - Playwright: `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (`chromium`, `webkit`, `devices`).
  - Touch drawing: the `gesture()` helper pattern in `$(git rev-parse --git-common-dir)/orchestrator/mobile-browser-qa.mjs`. Chromium uses CDP touch, and WebKit uses mouse.
  - runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.
- **No open blockers.** Q2 and Q12 defaults apply.

## 4. Scope and implementation guidance

**Files touched:**

- New, untracked: `$(git rev-parse --git-common-dir)/orchestrator/kanken10-browser-qa.mjs`
- Tracked: `README.md`, `docs/implementation-plans/kanken10-first-route/log.md`, this file's execution record, and this step's row in `index.md`
- Source files only for blocking-defect fixes

**QA script:**

- `node <script> [baseUrl]`, default `http://127.0.0.1:4173/`.
- Launch `chromium` and `webkit`, each with a device descriptor (`devices["Pixel 7"]`, `devices["iPhone 13"]`) overridden to viewport 390×844, then 320×568.
- Run each viewport with `reducedMotion: "reduce"` and with `"no-preference"`.
- Use `timezoneId: "Asia/Tokyo"`.
- Collect `pageerror` and console errors, and fail on any.
- Assert no horizontal scroll (`scrollWidth <= innerWidth`) on every screen visited.
- Save full-page screenshots to `$(git rev-parse --git-common-dir)/orchestrator/reports/kanken10/<engine>-<w>x<h>-<motion>-<case>.png`.
- Print `PASS <case>` lines and exit non-zero on the first failure.

Keep the matrix affordable. Run the full AC3–AC6 play-through once per engine at 320×568 with reduced motion off. Run the AC8 fixture sweep, the R14 checks and the overflow checks at all 8 combinations. Run the motion-specific assertions (ribbon bob, collar animation) at both motion settings.

**Cases (one function each):**

1. **Normal route to the trial.** Fresh normal save (no `?playtest`, no `?rank`):
   - The trial entry is hidden before planting. After planting, it is visible as `new` in the top 4.
   - Tapping it shows the intro, and「はじめる」 starts item 1.
2. **AC3 resume and R14.**
   - On reading items with furigana on: `#trial-view` contains no `rt` inside the underlined assessed term.
   - Toggle furigana off and on. The setting key changes, but the term never has ruby.
   - On writing items: `textContent` and attributes of `#trial-view` exclude the target kanji.
   - Reload on item 3: same item, same tile order (compare button texts), and same partially built answer.
   - Reload mid-writing: the stroke count in `trial.pending.draft` is preserved and redrawn.
   - Reload on an order item with a chosen number and on a count item.
3. **AC4 uncertain flow.**
   - Submit wrong-stroke-count ink: the uncertain card appears.
   - Reload: the card is still there.
   - 「もういちど かく」 gives an empty sheet. Twice is the maximum.
   - 「あとで かく」 appends the item once (`order` has the ID twice). No defer button after that.
   - When both are exhausted, only「つぎへ」 remains, and the response outcome is `unclear`.
4. **AC5 not passed.**
   - Answer to get 5 correct. Check: four result rows with stamps, the not-passed line, no 不合格 anywhere, and the expected errand kanji and task in `save().errand` and in the 手帳 `homework` row.
   - The trial row is `tomorrow` (not a button).
   - Complete the errand: the trial becomes `new`「もういちど うけられるよ」.
   - In a second playtest context, advancing one day also unlocks it.
   - Run 2 uses the b variants (compare `order` with `trialSlots`).
5. **AC6 pass and idempotence.**
   - Pass in normal play. Double-tap the final submit, then check `badges` has one key and `chapter === 9`.
   - Reload on the result screen: still one badge.
   - Two pages in one context finish the same seeded last-item run: one badge.
   - Map: 9級 label, studio pin visible with `data-new`, `.scene-pup.has-collar`, and the 手帳 collar stamp.
   - Visit the studio: the painter door line shows, and the ribbon is still present after the visit (Q2).
   - Paint the door: the ribbon is gone, and the `studio` quest is in the done fold.
6. **Preview isolation.** Under `?playtest`, toggle「テスト：9級の ちず」 both ways. `progress.chapter` and `badges` are unchanged, and the quest list is identical with the preview on.
7. **AC8 fixtures.** Use the step 08 fixture saves at each viewport:
   - Assert the entry ids, chips and order (data attributes or row text), the fold count「ほかにも ◯こ」, the dot on both buttons, and focusability.
   - Tap each open entry and assert the landing: `progress.place`, the brush character `aria-pressed`, the trial item, or the errand header「しゅくだい」.
   - Status lines are ≤ 2 lines (`getClientRects`/line-height) with furigana on and off.
8. **Regressions.**
   - Snapshot `brush.practice` before and after a trial: they are equal.
   - The paint-stall preview is hidden at chapter 9 and shows the opened-shop line.
   - The normal and playtest keys stay independent.
   - Set an unreadable save. On load, `kanji-no-sanpo:save:unreadable` holds the raw string and the S4 message shows.

**Fixes.** If a check fails because of a product defect, fix it in the smallest scope. Add or extend a Vitest test when the defect is in pure logic. Record each fix as a deviation in the execution record. A defect that needs a design decision is a blocker: stop and report it with options.

**README:**

- **Phone playtest section:**
  - The town trial opens from 手帳 after planting (「まちの おためし（10級）」). Players can stop anywhere and resume with「つづきから」.
  - Passing earns the 10級 collar and opens ペンキ工房 in normal play.
  - 「テスト：9級の ちず」 is a preview only and never earns the badge.
  - Note the しゅくだい errand and that the retry unlocks on errand completion or the next day.
- **Development section:**
  - `npm test` (Vitest)
  - `npm run content:check` (ledger, item checks, coverage report)
  - `npm run content:release-check` (fails while any served item is `provisional`, so run it before wider release)
- Keep the existing tone and do not restructure.

**Exclusions.** No new features. Do not touch the design docs. Do not modify the old QA scripts. Do not push.

## 5. Verification

Run each of these via runlog (`/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "14 engineer" -- <cmd>`):

| Command | Expected |
| --- | --- |
| `npm test` | exit 0 |
| `npm run check` | exit 0 |
| `npm run build` | exit 0 |
| `npm run sprites:check` | exit 0 |
| `npm run content:check` | exit 0. The coverage report matches the appendix per-task rows (Q3). |
| `npm run content:release-check` | **non-zero**. Lists all provisional served items. Record the item count and run ID as expected output. |
| `npm run preview` (start unwrapped in the background, stop afterwards), then `node $(git rev-parse --git-common-dir)/orchestrator/kanken10-browser-qa.mjs` | All `PASS` lines, exit 0, for both engines × 2 viewports × 2 motion settings as scoped above |

Also run `node $(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs`. It should still pass. If it fails only on intended v3 or quest-log changes, record that rather than editing it.

**Pending for the user** (record in log.md and in the execution record as *pending*, never as *done*):

- **Handwriting calibration** (design §7):
  - At least 3 writers × 5 finger-written attempts each of 雨・土・水 on phones.
  - Plus lookalikes and wrong characters: 士 for 土, 氷 for 水, and wrong stroke counts.
  - Report the acceptance rate at thresholds 30, 40 and 50, and the false-accept rate.
  - Targets: ≥ 85% of legible samples accepted within 3 tries, and ≤ 10% of wrong characters accepted.
  - Then tune `writeAcceptScore` and record it in the feature record.
- **Physical phone playtest:**
  - A player finishes the pilot run with one reload between items and earns the workshop in normal play.
  - Record the time per run, where the player paused, the number of uncertain writing items, and whether the suggestion made sense in the player's own words.
- **S3 for the step 1 retest:** check whether a player who stops before clearing D finds「‹ 地図へ」 (`今日はここまで` appears only after a tier clears).

## 6. Completion criteria

- [x] `kanken10-browser-qa.mjs` exists under the git common dir's `orchestrator/` and passes on Chromium and WebKit at 390×844 and 320×568, reduced motion on and off. Screenshots are in `orchestrator/reports/kanken10/`.
- [x] All six commands ran via runlog with the expected exits (release-check non-zero), and their run IDs are recorded.
- [x] The README playtest and development sections are updated.
- [x] log.md has a dated entry with run IDs, a matrix summary, the provisional item count, and the three pending-for-user items.
- [x] Any product fixes are committed with their tests and listed as deviations.
- [x] The index row for step 14 is `done` with the commit hash. The commit is `Step 14: End-to-end verification and README` (README, log.md, this file, index row, and any fixes).

## 7. Execution record


**Executed 2026-12-02/03 (engineer).** Housekeeping first, committed as 7ea4b7f: step 13 outcome line in log.md; review N1 (coverage cells now show ● for practice/trial/both and ○ for exposure-only next to the task letter, matching the legend); review N3 (`renderNotebook` restores focus to the same row, brush chip or fold summary after a rebuild while the dialog is open).

| Command | Result | runlog |
| --- | --- | --- |
| `npm test` | exit 0, 291 passed | #221 |
| `npm run check` | exit 0 | #222 |
| `npm run build` | exit 0 | #223 |
| `npm run sprites:check` | exit 0 | #224 |
| `npm run content:check` | exit 0; coverage rows match the appendix per-task table (read 6/6, write 3/4, order 3/4, count 3/2; gaps 73/77/77/75) | #225 |
| `npm run content:release-check` | exit 1 as expected: 31 served items not approved (all provisional) | #226 |
| `model-regressions.mjs` | both PASS lines | unwrapped |
| `kanken10-browser-qa.mjs` (preview on :4173, stopped afterwards) | Chromium: ALL PASS, 691 checks. WebKit: ALL PASS, 751 checks | unwrapped (long-running) |

**Browser matrix.** Script: `.git/orchestrator/kanken10-browser-qa.mjs` (untracked). Screenshots: `.git/orchestrator/reports/kanken10/` (`<engine>-<w>x<h>-<motion>-<case>.png`). Both engines: full normal-play route (fresh save, no `?playtest`/`?rank`) once at 320x568 with motion on (cases 1-5, plus a seeded run that exhausts retries to `unclear`); the AC8 fixture sweep F1-F10 with tap-through, chips, R14 and layout checks, motion assertions, preview isolation and regressions at all 8 combinations (2 sizes x reduce/no-preference); two pages finishing one run (one badge); playtest day-advance unlock. No page or console errors.

**Input used.** All button presses are touch taps (`locator.tap`, `touchscreen.tap`) on both engines. Strokes: Chromium CDP touch events; WebKit synthetic touch-type pointer events on the sheet (host WebKit mouse misroutes under iPhone emulation). Real WebKit pointer input is therefore not exercised. Keyboard fold toggling (Enter/Space) was checked on Chromium only, because WebKit does not Tab to buttons by default.

**Deviations.** No product defects found; no source fixes beyond the housekeeping commit. Old untracked QA scripts were not edited or run (`mobile-browser-qa.mjs`, `street/map/move-in/dialogue-brush-browser-qa.mjs` assert save v2 or `#notebook-practice`); the step QA scripts (`step02`-`step12`, `notebook-*`) were left as they are. The script flexes two assumptions from the plan: item 1 of run 1 has no other kanji, so "ruby kept on surrounding words" is checked on item 2; the 手帳 focus check dispatches a storage event to trigger a rebuild.

**Open gaps (pending for the user, not done):** physical-device coverage (Pixel 8 Android Chrome, iPhone Safari); handwriting calibration (3 writers x 5 attempts each of 雨・土・水, lookalikes 士/氷 and wrong stroke counts, acceptance at thresholds 30/40/50, targets >= 85% legible accepted within 3 tries and <= 10% wrong accepted, then tune `writeAcceptScore`); physical phone playtest of the pilot run (time per run, pauses, uncertain writing items, whether the suggestion made sense); S3 retest (whether a player who stops before clearing D finds「‹ 地図へ」).

**Verification fixes (2026-12-03, engineer).** Fix round after the plan's overall review (`.git/orchestrator/reports/overall-reviewer-1.md`), QA round 1 (`qa-1.md`) and the simulated user (`simuser-1.md`). Commits:

| Finding | Fix | Commit |
| --- | --- | --- |
| B1 (overall, blocking): the intro's「はじめる」 resumed half-done homework instead of starting the unlocked retry | `beginTrial(p, day)` in `trial-view.ts`: resume only a trial-kind run, otherwise `startRun`. Unit tests (half-done errand + next day → trial run 2, errand cleared, learning unchanged; locked retry changes nothing; active run resumes) and browser case `homework` (red on the old build: "got practice run 0") | 3e6bffd |
| Simulated user: 雨 refused every time | Investigated; no scorer change (see below). Tests pin acceptance for 雨・土・水 | 267d6c1 |
| QA minor 1: double tap on「くびわを つける」 opened ペンキ工房 | `main.ts` ignores map clicks for 400 ms after the trial view leaves. Browser case `leave` (second tap aimed at the studio pin; red before the fix) | b35009a |
| Simulated user: the sheet jumped ~50 px (2x screenshot) around「おてほんを ちらっと 見る」 | Cause: after a miss the speech line changes from the two-line prompt to the one-line「もういちど 見てみよう。」 (26 CSS px); the peek itself never moved anything. `.trial-say` reserves two lines plus a ruby row (WebKit grows the ruby-carrying prompt line by 9 px once 字 has ruby). Browser case `peek` (red before: 376 → 350; WebKit 390 → 381 before the follow-up) | 6982c89, 747df61 |
| N1: 字 in「かん字」 without ruby | Read, count and write prompts ruby 字; their ruby-stripped text still equals the appendix; content:check passes. `copy.order` (aria-label only) stays plain | c98dc2e |
| N2/N3: step 14 record and README list | Boxes ticked, log entry has 729ac7d and the review note; README list joined | 9cafc8c |

**Choice for the open practice run (B1).** `startRun` already replaces a practice run and clears the errand (design §5.5, "the homework belongs to the previous run"). The practice items answered before the switch recorded their evidence when answered (§5.4), so starting the retry loses nothing and counts nothing twice; unanswered practice items record nothing. The test asserts `learning` is byte-identical before and after「はじめる」.

**雨 investigation.** The scorer accepts plausible correct writing in the model stroke order and refuses the same shape in another order, because `brushScore` compares stroke i with model stroke i (and `confidentRain` gates 雨 the same way).
- Pure: 400 jittered model-order inks per character (dense sampling, ±3 px wobble, per-stroke nudges, resize and shift) were all accepted at the tight and normal levels; 395/400 for 雨 at a loose level. Committed tests use 200 per character, all ≥ `writeAcceptScore`, and keep the stroke-count requirement.
- The playtester's own 雨, read off screenshot g1 (and h1) onto the 400-unit plane, scores 65 (h1: 61) in the model order and `null` with the dots taken row by row or the centre vertical second.
- Browser replay of g1 with the simulated user's own CDP touch routine (10 moves per segment, 12 ms apart) on Chromium, and synthetic pointer events on WebKit: model order accepted (score 65) on both; the other two orders give the「よく 見えなかった」 card on both. All 8 strokes were recorded in every replay, and the g1 screenshot shows all 8 strokes, so no stroke was lost to the 400 ms settle guard.
- Conclusion: not the harness and not the threshold; the simulated user most likely did not use the standard order (they reported trying several). The saved profile only kept their later deliberate-fail run, so their exact order cannot be recovered. Whether the trial should accept a correct shape written in a non-standard order is a design question (order is assessed separately by the order items), left to the orchestrator.

| Command (state 747df61) | Result | runlog |
| --- | --- | --- |
| `npm test` | exit 0, 304 passed | #255 |
| `npm run check` | exit 0 | #256 |
| `npm run build` | exit 0 | #253 |
| `npm run content:check` | exit 0 | #257 |
| `npm run sprites:check` | exit 0 | #258 |
| `npm run content:release-check` | exit 1 as expected (31 provisional served items) | #259 |
| `kanken10-browser-qa.mjs` (preview :4184, stopped) | ALL PASS, 1574 checks, both engines, both sizes, both motions; new cases `homework`, `leave`, `peek` | #254 (#252 failed on WebKit `peek`, fixed by 747df61) |

The browser QA script (`.git/orchestrator/kanken10-browser-qa.mjs`, untracked) gained the three cases above; `CASES` now defaults to all seven. Replay scripts for the 雨 investigation: scratchpad `ame/replay.mjs`, `ame/peek.mjs` (outside the repository).

**Verification fixes, round 2 (2026-12-03, engineer).** User decisions recorded in `docs/features/kanken10-first-route.md` (a2d1fb0).

| Decision | Change | Commit |
| --- | --- | --- |
| Trial writing scores shape only | `shapeScore` in `brush.ts`: each written stroke is matched to one model stroke (bitmask DP, least total error, either direction), then brushScore's 雨 gate, worst-stroke cap and formula apply unchanged. Trial `answerItem` and `giveUpUnclear` use it; 習字 ranks and errand practice keep `brushScore`. Stroke count still must match. There is no mock-item answer path yet, so "and mock" needs no code. One step 06 test changed by decision: it fed 水 with the strokes in reverse order as the uncertain case, now accepted, so it uses 土's shape in 4 strokes instead | c780696 |
| Legends | 「D→C→B→A→S の じゅんに うまく なるよ。」 under the 習字 tiers; 「◎ ぜんぶ できた」「○ いくつか できた」「△ これから」 under the result rows, wrapping only between entries | 2124650, dcbdcc0 |
| Retry hint and offer | `retryChoice(p, day)`: "hint" while the homework is open and the retry locked, "offer" once unlocked (homework done or next day), nothing after a pass, during a run or before any run. The hint sits under「しゅくだいを する」; the offer「もういちど うける」 (data-act start → `beginTrial`) is on the not-passed result card and on the homework closing card, stacked above「地図へ」 | dcbdcc0 |
| Trial「よく 見えなかったよ」 must not move the sheet | Already held by round 1's two-line-plus-ruby reserve (6982c89, 747df61). The `peek` browser case now also checks the trial unclear card and retry; with the reserve removed it fails (349 → 323), with it it passes. No code change | — |
| New copy listed for review | Content appendix, "Verification round 2 copy" | 1bd6e29 |

**Threshold.** `writeAcceptScore` stays 40. For a model-order ink `shapeScore` equals `brushScore` (tested), and matching can only lower per-stroke errors, so the only effect is to accept other orders and directions. Another character's shape at the right count is still refused (土 split into 8 strokes for 雨, 水 squeezed into 3 for 土, 土 in 4 for 水, 雨's first strokes for 土). Known limit, unchanged by this round: 士 for 土 scores 65 under both scorers; that belongs to the pending handwriting calibration with lookalikes. Browser replay of the playtester's 雨 (g1) now scores 65 as a trial answer in all three orders on Chromium and WebKit.

| Command (state 1bd6e29) | Result | runlog |
| --- | --- | --- |
| `npm test` | exit 0, 322 passed | #260 |
| `npm run check` | exit 0 | #261 |
| `npm run build` | exit 0 | #262 |
| `npm run content:check` | exit 0 | #263 |
| `npm run sprites:check` | exit 0 | #264 |
| `npm run content:release-check` | exit 1 as expected (31 provisional served items) | #265 |
| `kanken10-browser-qa.mjs` (preview :4184, stopped) | ALL PASS, 1638 checks, both engines, both sizes, both motions; new case `round2`, `peek` extended to the trial unclear card | #266 |
