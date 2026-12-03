# Step 09: Slice 1 verification

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §2.4 (AC1–AC5), §4.1–§4.2, §7 · [Feature record](../../features/minigame-progression.md) (Q1 なぞり cap)

## 1. Identity and objective

**Step 09: Slice 1 verification.** Prove that slice 1 (spaced 習字 おけいこ over the 12 served kanji, `write` cards, 字の かべ, えらんだ 字, the daily `brush` quest, the KanjiVG credits and save v4) works in real mobile browsers in normal play, that existing v3 saves carry over, that the なぞり cap holds, and that two tabs cannot lose a committed grade. Run the full command set and add a short README note. After this step slice 1 is shippable on its own.

**Re-sequenced (2026-12-03, coordinator decision A).** Steps 10, 11, 13 and 12 now run before this step. Slice 1 therefore ships the guide registry, the 77 imported KanjiVG guides, the write prompts and the credits panel, but serves only the 12 kanji in `servedKanji` (`src/strokes/served.ts`): 一 右 雨 円 王 音 下 火 花 貝 土 水. The other 68 are locked (じゅんびちゅう) and never queued. Cases below that assumed 3 playable kanji are rewritten for 12.

This step changes source code only to fix small defects that block a check (a few lines, no contract change), and records each fix as a deviation. Larger defects are recorded in the execution record and reported to the coordinator as blockers instead of being fixed here.

## 2. Requirements and context

Checks come from design §2.4 and §7 "Browser QA" (the slice 1 parts), plus the user's Q1 decision.

- **AC1 (R1–R3).** From a fresh save that has planted, the first 習字 card is 雨 `order`. Pressing つぎへ after a check that scores ≥ 50 shows 「明日 また 出るよ」 and opens the next card. On a day with 6 or more never-seen playable kanji, exactly 5 are introduced. With 12 served kanji the browser can now show this: on a fresh save, after 5 new kanji are graded, the queue line shows no 「新しい 字」 part and no sixth new kanji is offered that day (also cite the step 01/04 unit tests). A `write` card for a kanji appears no earlier than the day after its `order` card was first graded (use the playtest 「テスト：つぎの ひへ」 button to advance).
- **AC2 (R3, R4).** つぎへ with no check skips with no grade change: `srs.cards[skill]` JSON is identical before and after. Reloading mid-visit returns to the same card with the same ink (stroke count in `brush.draft`) and the same best result (`brush.study.best`). A card graded `again` in a session returns after 3 other cards, or next if fewer remain (with 12 served kanji and `many-due`, check the 3-card rule in the browser and cite the unit tests too).
- **AC3 (R5, R6).** The wall shows 80 cells at 320 and 390 px with ≥ 44 px targets and no horizontal scroll (6 columns at 320, 7 at 390). Cell states match a fixture save: grey (`untried`), `tried`, D…S frames with their letter, じゅんびちゅう (`locked`, 68 cells: every unserved kanji, `aria-disabled`, tap sets 「この 字の お手本は まだ 準備中だよ。」). Accessible names follow §A.2 (「火、まだ」, 「土、練習中」, 「雨、ランク B」, 「学、準備中」). Tapping 土 opens 土 in えらんだ 字; 「おけいこに 戻る ›」 commits the grade and returns to the queue; 「‹ 壁に 戻る」 commits and returns to the wall. Exactly the 12 served kanji are playable.
- **Credits (AC6 credits part, step 12).** The wall footer 「書き順：KanjiVG（CC BY-SA 3.0）」 is visible and opens the このゲームについて panel; 手帳 → おもいで → 「このゲームについて」 opens the same panel; links have `target="_blank"` and `rel` containing `noopener`; the trademark notice shows in full. Slice 1 serves KanjiVG-derived guides, so this is a ship gate.
- **Served kanji (decision A).** No unserved kanji is ever offered: a save where all 12 served kanji are introduced and nothing is due shows the empty state; a save with a due `森:order` card does not offer it. Each newly served derived kanji (一 右 円 王 音 下 火 花 貝) draws its お手本, なぞり overlay and stroke numbers, and its guide written in model order clears D.
- **AC4 (R7, R8).** A v3 save with 雨 at B (`brush.practice.雨 = { cleared: 3, best: … }`) and two sheets loads as v4 with `ranks.shuji.雨` at B, the same `sheets` and `hanging`, and the wall shows 雨 in the silver frame with the letter B. A `write` visit with a correct first check and no peek adds `unaided` once to that kanji's `write` skill; a peeked visit adds `hinted`. The `write` card's DOM (`#brush-desk` text, attributes and `aria-label`s) never contains the target kanji until a correct check reveals the お手本 with 「正解！」. Trial isolation (trial fields byte-identical with and without srs, ranks and wallet state) is a step 03 unit test — cite it.
- **AC5 (R9).** The 手帳 `brush` entry is `new` with 「今日は あと {n}枚」 while cards remain today and `tomorrow` (「今日の おけいこは おしまい。明日も あるよ」) after the queue empties; it has no chips; tapping it opens おけいこ. The trial errand's 「習字で なぞる」 opens えらんだ 字 on that kanji in なぞり mode.
- **なぞり cap (user decision Q1, contract C2).** Ranks earned by tracing are capped at C on the wall and in rank records. In the browser: on a kanji at C (`ranks.shuji[k].cleared === 2`), submit guide-perfect ink in なぞり; `ranks.shuji[k]` is unchanged (no clear, no `best` change), the desk shows 「B からは、なぞらずに 書いてみよう。」 and the wall still shows C. The same ink in おてほん clears B. From a kanji at D, a traced perfect sheet clears C. A pre-existing saved B (from the v3 fixture) is kept (PD2).
- **Per-minigame count (C16, step 05 fix round).** The empty state's 「{n}枚」 equals the number of visits graded in 習字 today, from `daily.shuji`; it survives a reload; a trial or errand answer graded today (including one that grades a 習字 `write` card) does not change it; with no 習字 grade today the count sentence is omitted.
- **Two tabs (C3 `isBehind`).** Two pages in one browser context on the same save: tab A commits a graded visit (`srs.done` +1); tab B, stale, then commits nothing new but takes an action that persists. Tab B adopts the stored save (its `srs.done` equals A's and A's card is intact). Also: a stale tab whose `srs.done` is lower cannot overwrite a rank or card written by the other tab.
- **Quality constraints (design §2.2).** All UI Japanese; ruby on player-facing kanji under the furigana setting (check on and off; the `write` target never gets ruby or appears at all); tap targets ≥ 44 px; no horizontal scroll at 320 × 568 and 390 × 844; with `prefers-reduced-motion: reduce` the card slide, toast and S-frame shimmer are instant; rank frames carry letters; no 不合格 or 「まちがい」 anywhere.
- **Layout (§4.1).** At 390 × 844 the order is toolbar, heading + 2-tab switch, queue line (`role="status"`), card header (chip, kanji, next rank, meter), modes, model + sheet, coaching, the four tool buttons, full-width つぎへ (≥ 52 px tall). At 320 × 568 the model shows above the sheet only in おてほん, the sheet is full content width, the ladder is in a `<details>` 「ランクの 見方」, tools are a 2×2 grid, nothing overlaps. 「今日はここまで」 and the old 雨・土・水 picker are gone.
- **Other §7 slice 1 items.** Rest card after the 10th card in one session (「ここで ひと休み できるよ。」, 「続ける」, 「地図へ 戻る」) — reachable only with enough cards; in slice 1 drive it with a playtest fixture save holding ≥ 10 due cards for 雨・土・水 `order`/`write` across days, or cite the unit test if fewer than 10 distinct cards can be due (record which). Empty state (「今日の おけいこは おしまい！ {n}枚 書いたね。」, 「字の 壁を 見る」, 「地図へ」). `write` card peek (「お手本を ちらっと 見る」 shows the model ~1.5 s and marks the visit hinted) and reveal (「答えを 見る」 after an incorrect/unscorable check; the visit grades `again`). In `?playtest`, the wall shows 「due {d} ・ new {n}/5 ・ cards {c}」.
- **Regressions.** The opening (greet, plant, sprout, deliver), park, paint, trial and errand flows still play; the normal and playtest save keys stay separate; furigana, sound and clock keys are untouched; no page errors.
- **Commands:** `npm test`, `npm run check`, `npm run build`, `npm run sprites:check`, `npm run content:check` (exit 0), `npm run content:release-check` (exit 1 expected, listing provisional items).

Shared constraints from the index that apply here:

- All UI, labels and errors are Japanese, copied from design §A; tap targets ≥ 44 px; no horizontal scroll at 320 px; animations instant under reduced motion.
- Trial isolation: `trial.ts` imports none of `scheduler`, `ranks`, `play`, `rewards`, `catalog`, `garden`.
- Saves: only `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save`; one `saveUnlessBehind` write per action.
- Verbose commands go through runlog. Browser scratch scripts and screenshots live under `$(git rev-parse --git-common-dir)/orchestrator/`, never in the working tree. Stop servers you start.
- Do not edit `kanken10-browser-qa.mjs` or `model-regressions.mjs`; their 習字-picker checks are expected to fail after step 05. Run `kanken10-browser-qa.mjs` once and record which checks fail and that each failure is an expected slice 1 change (picker, 「今日はここまで」, `brush.practice`, save version); any other failure is a regression to investigate.
- One commit, message `Step 09: Slice 1 verification`, on the plan branch. Do not push.

## 3. Dependencies and prerequisites

**Steps 08 and 12 must be done**, which implies steps 01–07, 07b, 10, 11 and 13. Contracts consumed (copied from the index):

- **C1** `src/scheduler.ts`: `SrsState { cards; intro: { day; kanji }; done }`, `newPerDay = 5`, `relearnAfter = 3`, `remainingToday(...)`, `nextCard(...)`.
- **C2** `src/ranks.ts`: `Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }`, `rankGoals.shuji = [50, 62, 73, 84, 92]`, `traceCap = 2`; when `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing and returns null.
- **C3** save v4: `version: 4`, `srs`, `ranks`, `grants`, `wallet`, `inventory`, `brush.study: Visit | null`; `upgradeToV4` maps `brush.practice` → `ranks.shuji` and seeds `order` cards for 雨・土・水 that have ranks (`reps 1`, `due` = load day); `isBehind` adopts the stored save when it has a higher `srs.done`, a higher `wallet.earned`/`spent`, or a grant ID this tab lacks.
- **C4** `recordAnswer(..., srs: SrsState | null)`; `SkillRecord.review` no longer written.
- **C5** `src/play.ts`: `Session` (`current`, `next`, `focus`, `attempt`, `commit`, `remaining`, `ranks`, `balance` = 0, `today`), `visitGrade`, one grade per visit, skip leaves the card byte-identical.
- **C6** `src/minigames/shuji.ts`: `MinigameView.open("study" | "wall" | { focus, task?, mode? })`, mounted on `#brush-desk`.
- **C7** `src/kanji-wall.ts`: `wallCells`, `WallState = "locked" | "untried" | "tried" | PracticeRank`, `mountWall`.
- **C8** `src/quests.ts`: `QuestTarget` with `{ brush: "study" }` and `{ brush: { focus, mode? } }`; `brush` entry daily, no chips.
- **C9** `src/strokes/`: `guideFor`, `guidedKanji` (80), `hasGuide` = `isServed(k) && guideFor(k) !== undefined`, `servedKanji` (12) in `src/strokes/served.ts`; `guideProblems()`, `unapprovedGuides()`.
- **C10** `src/strokes/kanjivg-k10.json` (77 provisional guides, CC BY-SA 3.0); `node scripts/kanjivg-import.mjs --check`.
- **C11** `openCredits()`; the wall footer and the 手帳 おもいで row 「このゲームについて」.
- **C15** plan copy: 「B からは、なぞらずに 書いてみよう。」, 「{字} {R} クリア！」.

**Fixtures.** Seed saves by writing JSON to `localStorage` and reloading, as the existing QA scripts do. Build them from `src/test-support/fixtures/saves.ts` where possible (export what you need to a JSON file under the orchestrator folder, as step 05 of the first route did with `step05-fixtures.json`):

- `fresh-planted`: v4 save just after the opening planting (street open, no cards).
- `v3-brush`: v3 save, garden delivered, 雨 at B (`cleared: 3`), 土 at C, two sheets, `hanging` set, a finished trial run and an errand.
- `wall-mix`: v4 save with 雨 at S, 土 at D, 水 tried with no rank (a card with `lastDay` set), so the wall shows S, D, tried, 9 untried served kanji and 68 locked.
- `cap-c`: v4 save with 土 at C (`cleared: 2`) and 水 at D (`cleared: 1`).
- `many-due`: playtest v4 save with every served card (12 kanji × `order`/`write`, 24 cards) due today, for the queue line, the 3-card `again` return and the rest card after 10.
- `all-introduced`: v4 save with all 12 served kanji introduced on earlier days and nothing due today, plus a due `森:order` card (unserved), for the served-kanji check.

**Ink.** Use each kanji's guide strokes (`guideFor(c)!.strokes`; step 10 landed before this step) scaled to the sheet's client rect; these score ≈ 100. For an unscorable check, use the guide minus one stroke. For a low score, offset the guide's strokes so the score falls between 0 and 49 (measure it with `brushScore` in a Node snippet first).

**Tools.** Playwright at `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs` (`chromium`, `webkit`, `devices`); the touch `gesture()` helper pattern in `$(git rev-parse --git-common-dir)/orchestrator/mobile-browser-qa.mjs` (CDP touch on Chromium, synthetic touch pointer events on WebKit); runlog at `/Users/ryan/.claude/skills/orchestrator/scripts/runlog`.

**No open blockers.** Planner defaults PD2 (saved ranks above C kept), PD3 (おてほん and `write` count as untraced), PD5, PD8–PD10, PD24 (served allow-list) and PD25 (write-card leaks outside the desk; none for the 12 served kanji) apply.

## 4. Scope and implementation guidance

**Files touched.**

- New, untracked: `$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs` and its fixture JSON.
- Tracked: `README.md` (short note), `docs/implementation-plans/minigame-progression/log.md`, this file's execution record, this step's row in `index.md`.
- Source files only for small blocking-defect fixes, each with a test where the defect is in pure logic.

**QA script.** `node minigame-browser-qa.mjs [baseUrl] [--slice 1]`, default `http://127.0.0.1:4173/`. Step 24 extends the same script for slices 2–4, so structure it as named case functions selected by slice.

- Launch `chromium` and `webkit` with `devices["Pixel 7"]` and `devices["iPhone 13"]`, viewport overridden to 390 × 844 and 320 × 568; each with `reducedMotion: "reduce"` and `"no-preference"`; `timezoneId: "Asia/Tokyo"`.
- Fail on any `pageerror` or console error. Assert `scrollWidth <= innerWidth` on every screen visited. Assert every visible button and wall cell is ≥ 44 × 44 px.
- Screenshots to `$(git rev-parse --git-common-dir)/orchestrator/reports/minigame/<engine>-<w>x<h>-<motion>-<case>.png`.
- Print `PASS <case> <engine> <viewport> <motion>` lines, collect failures, exit non-zero if any.

Keep the matrix affordable: run the full play-through cases once per engine at 320 × 568 with reduced motion off; run the layout, wall, furigana and overflow cases at all 8 combinations; run motion assertions (slide, toast, S shimmer) at both motion settings.

**Cases (one function each).**

1. **First card (AC1).** `fresh-planted`, normal mode: enter 習字 from the map pin → おけいこ tab active, chip 「新しい 字」, kanji 雨, `order` heading 「お手本を 見て 書こう」. Also enter via 「習字をのぞく」 and via the 手帳 `brush` row: same card. Write the guide in おてほん, 「先生に 見せる」, つぎへ → toast 「明日 また 出るよ」, next card shown, `srs.cards["雨:order"]` has `due = day + 1`, `srs.done === 1`, `srs.intro.kanji` includes 雨.
2. **Skip and resume (AC2).** つぎへ before any check: the card JSON is identical and no toast grade. Draw 2 strokes, reload: same card, `brush.draft.length === 2` and the strokes redrawn. Check once (score recorded), reload: `brush.study.best` and `checks` unchanged, the meter matches. 「‹ 地図へ」 does not commit (card unchanged); return resumes the visit.
3. **Again and relearn (AC2).** `many-due`: make every check unscorable, つぎへ → toast 「また すぐ 出るよ」; the same card returns after exactly 3 other cards (24 due cards are enough). Record the observed sequence.
4. **write card (AC1, AC4, R13).** Advance one day after case 1 (playtest clock), or use `many-due`: a 雨 `write` card appears with heading 「言葉を 漢字で 書こう」 and the kana prompt with 「あめ」 boxed; assert 雨 is absent from `#brush-desk` text, attributes and `aria-label`s; no mode buttons. Correct first check, no peek → 「正解！」 with the お手本 and reading; つぎへ grades `easy`; `learning.skills["雨:write"].unaided` +1 exactly once (repeat on a later day: no second unaided). Peek path → `hinted` +1. Incorrect then 「答えを 見る」 → visit grades `again`. Unscorable check → 「うーん、よく 見えなかったよ。もう 一度 書いてみよう。」 and no overlay.
5. **Wall (AC3).** `wall-mix` at all 8 combinations: 80 cells, 12 playable and 68 locked, columns 6 at 320 and 7 at 390, states and accessible names as §2 lists, frames carry letters, the S cell shimmers once only under `no-preference`; header 「10級の 字 ・ 試した {n}/80 ・ S {s}」 and legend. Tap a locked cell: status line message, nothing else. Tap 土 → えらんだ 字 chip, 土 `order`; the 「お手本で / 自分で」 toggle switches to 土 `write` (free before a check). Check, then 「おけいこに 戻る ›」 → grade committed, queue shown. Repeat with 「‹ 壁に 戻る」 → wall shown. Keyboard focus order is row by row. `?playtest` shows the due/new/cards line.
6. **v3 carry-over (AC4).** Load `v3-brush` in normal mode: after one action the stored save has `version: 4`, `ranks.shuji.雨.cleared === 3`, `ranks.shuji.土.cleared === 2`, `sheets` and `hanging` deep-equal to the source, trial run, `trials`, `badges` and `errand` deep-equal, `grants` has `quest:park` when the raincoat is earned and `badge:collar-10` when held. Wall: 雨 silver B, 土 bronze C. The hanging sheet still shows in the garden scene. Repeat under `?playtest` with the playtest key.
7. **なぞり cap (Q1).** `cap-c`: open 土 from the wall, なぞり mode, perfect ink, check → no clear, `ranks.shuji.土` deep-equal before/after, cap hint shown, wall still C. Switch to おてほん, perfect ink → B clears with 「土 B クリア！」. Open 水 (at D), なぞり, perfect ink → C clears. Visit graded `hard` whenever any check was traced.
8. **Two tabs (C3).** Two pages, one context, `many-due`. Tab A commits one graded visit. Tab B (opened before A's commit) commits a different card: B adopts the stored save (no write), and after B's next action the stored `srs.done` equals A's value + B's subsequent commit, A's graded card intact. Then the reverse order. No rank or card is lost in either order.
9. **Quest and errand link (AC5).** `many-due`: 手帳 `brush` row `new`, status 「今日は あと {n}枚」 matching `remainingToday`; work through the queue to the empty state (「今日の おけいこは おしまい！ …」, buttons 「字の 壁を 見る」 and 「地図へ」); 手帳 row now `tomorrow` and not focusable. Seed an errand with `brushLink` and tap 「習字で なぞる」 in the errand practice: えらんだ 字 on that kanji in なぞり.
10. **Rest card.** `many-due` holds 24 due cards: confirm the rest card after the 10th and both its buttons.
10a. **Per-minigame count (C16).** `fresh-planted`: grade 3 cards, reload, work through to the empty state: the count is the number graded since the start of the day (3 plus any after the reload), and `daily.shuji` in the save matches. Then answer a trial writing item (or an errand practice item) for a served kanji and return to 習字: the count is unchanged. On a fixture with `daily.shuji` from yesterday and nothing graded today, the empty state omits the count sentence.
10b. **Served kanji and credits.** `all-introduced`: entering 習字 shows the empty state (森 is due but unserved and never offered); the wall shows 森 locked. On a fresh save, grade 5 new kanji: the fifth leaves the queue line without 「新しい 字」 and no sixth new kanji is offered (AC1). For each of 一 右 円 王 音 下 火 花 貝, opened from the wall: the お手本, なぞり overlay and stroke numbers draw, and the guide written in model order clears D. Credits: the wall footer and 手帳 → おもいで open the panel; links and the trademark notice as in §2.
11. **Layout and furigana.** At each viewport, check the §4.1 element order and sizes (つぎへ full width, ≥ 52 px tall; tools 2×2 at 320; ladder `<details>` at 320). Toggle furigana: ruby on the `order` card's kanji and on UI kanji follows the setting; the furigana key changes and nothing else in storage.
12. **Regressions.** Run the opening from a fresh save to delivery, a park visit, a paint order, a trial start and resume; no page errors. Then run `kanken10-browser-qa.mjs` once and classify each failure (expected slice 1 change vs regression).

**README.** Add a short "習字 おけいこ" note under the existing development or playtest section: the spaced queue, つぎへ, the wall, the 5-new-kanji-a-day limit, that tracing caps ranks at C, and that `?playtest` shows the due/new/cards line and the next-day button drives the schedule. Keep it to a few lines.

**Fix-forward.** If a check fails: when the fix is small (a few lines, no contract or save-shape change), fix it test-first, rerun the affected checks and record it as a deviation with its commit. Otherwise record the failure (case, engine, viewport, screenshot path, expected vs actual) in the execution record, mark the step `blocked` in the index, and report it.

## 5. Verification

Commands, all through runlog:

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "09 engineer" -- npm test
$R run --label "09 engineer" -- npm run check
$R run --label "09 engineer" -- npm run build
$R run --label "09 engineer" -- npm run sprites:check
$R run --label "09 engineer" -- npm run content:check
$R run --label "09 engineer" -- npm run content:release-check      # exit 1 expected; record the listed IDs and guides
$R run --label "09 engineer" -- node scripts/kanjivg-import.mjs --check
# start `npm run preview` (port 4173) after the build; stop it afterwards
$R run --label "09 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/minigame-browser-qa.mjs" http://127.0.0.1:4173/ --slice 1
$R run --label "09 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/kanken10-browser-qa.mjs" http://127.0.0.1:4173/   # failures classified, not fixed
```

Expected: every command exit 0 except `content:release-check` (1, provisional items only) and `kanken10-browser-qa.mjs` (failures only in expected slice 1 changes). The QA script prints PASS for every case on both engines, both viewports and both motion settings where the matrix requires them.

Cite, by test name and run ID, the unit tests that cover what the browser cannot reach in slice 1: the 5-new-kanji limit with 6 playable kanji (01/04), the 3-card relearn return (01/04), trial isolation byte-identity (03), skip byte-identity (04), `write` eligibility the day after `order` (01).

## 6. Completion criteria

- [x] `minigame-browser-qa.mjs` exists under the git common dir orchestrator folder, structured by slice, and passes all slice 1 cases on mobile Chromium and WebKit at 390 × 844 and 320 × 568, reduced motion on and off, furigana on and off (runlog ID recorded).
- [x] AC1–AC5, the なぞり cap, the served-kanji limit (12 playable, 68 locked, none of the 68 ever queued), the credits panel and the two-tab check are each shown by a named case or a cited unit test.
- [x] v3 → v4 carry-over confirmed for both save keys.
- [x] `kanken10-browser-qa.mjs` failures classified; none is an unexpected regression.
- [x] `npm test`, `check`, `build`, `sprites:check`, `content:check` exit 0; `content:release-check` exits 1 with only provisional items (runlog IDs recorded).
- [x] README note added.
- [x] Any fixes recorded as deviations with commits; any unfixed defect recorded and reported.
- [ ] A log line added to `log.md` (cases, check counts, run IDs). Left to the coordinator per the brief.
- [x] Index row 09 set to `done` with the commit hash; commit `Step 09: Slice 1 verification`.

## 7. Execution record

**Engineer/QA: sonnet. HEAD at start `d2f7fad`. No source changes (no defects found that blocked a check).**

### Commands (all via runlog, label "09 engineer")

| Command | Run | Result |
| --- | --- | --- |
| `npm test` | #755 | exit 0, 35 files, 745 tests |
| `npm run check` | #756 | exit 0 |
| `npm run build` | #757 | exit 0 (main chunk 170.55 kB, kanjivg chunk 31.90 kB) |
| `npm run content:check` | #758 | exit 0 |
| `npm run content:release-check` | #759 | exit 1 as expected: 108 served items not approved (provisional) and 77 guides not approved (9 served: 一 右 円 王 音 下 火 花 貝; 68 unserved) |
| `node scripts/kanjivg-import.mjs --check` | #760 | exit 0 |
| `npm run sprites:check` | #761 | exit 0 |

(#748-754 were the same commands run with a quoting mistake, exit 127, no effect.)

### Browser QA

Script: `.git/orchestrator/minigame-browser-qa.mjs [url] [--slice 1]` (named cases; layout cases at all 16 engine x viewport x motion x furigana combinations, play-through cases at two combinations per engine: 320x568 motion on furigana on, and 390x844 reduced motion furigana off). Real mouse input; fails on any pageerror or console error. Screenshots in `.git/orchestrator/reports/minigame/`; the 390x844 playtest set for both engines is in `/private/tmp/claude-501/s/214708789849/scratchpad/step09/`.

| Run | Scope | Result |
| --- | --- | --- |
| #763 | Chromium + WebKit first attempt | Chromium 533/534; WebKit leg aborted by the preflight ("display asleep": blank-page click landed at -2885, 2947). No WebKit results recorded. |
| #768 | Chromium full | 533/534. The one failure was a test artefact (the "meter before reload" was read mid-animation); script fixed. |
| #769 | Chromium, `skip-resume` at both play combinations, fixed script | all pass |
| #770 | WebKit full (display awake) | 526/534. All 8 failures are the keyboard focus-order check: macOS WebKit tabs to buttons only with Option (test artefact, an iPhone has no Tab key). Script now uses Alt+Tab on WebKit. |
| #771 | WebKit, `wall` at all 8 combinations, fixed script | 152/152 |

Case to criterion map (pass on both engines unless stated): `first-card` (AC1 first card via map pin, 「習字をのぞく」 and 手帳 row; sheared-guide score 50-83 gives 「明日 また 出るよ」, due = day + 1, done 1), `five-new-and-write-next-day` (AC1 5 new then empty state with no 新しい 字; no write card the same day, a write card the day after via 「テスト：つぎの ひへ」), `skip-resume` (AC2), `again-relearn-rest` (AC2 3-card return observed 一 右 雨 円 一; rest card after the 10th and 20th card with both buttons), `write-card` (AC1/AC4: no 雨 in desk, toolbar or document; unaided once, hinted on peek, reveal grades again, unclear line), `wall` (AC3: 80 cells, 6/7 columns, 12 playable/68 locked, names, header, letters, S shimmer only without reduced motion, locked tap, えらんだ 字, toggle, both return buttons, keyboard order, `?playtest` line), `v3-carry-over` (AC4 both save keys), `trace-cap` (Q1), `two-tabs` (C3, both orders; the stale tab is simulated by blocking its storage events), `quest-empty-count` (AC5, C16, errand 「習字で なぞる」), `count-fresh-and-trial` (C16), `served-and-credits` (served-kanji limit, 森 never offered, each of the 12 served kanji draws model and なぞり overlay and clears D with guide ink in model order, credits from wall footer and 手帳), `layout-furigana` (§4.1 order, つぎへ >= 52 px and full width, 320 px 2x2 tools, `<details>` ladder, ruby on/off, only the furigana key changes, motion).

### kanken10-browser-qa.mjs (not edited)

#765 (Chromium, original) stops at its first failure, which is expected. To classify the rest, a copy `kanken10-classify-copy.mjs` that logs instead of throwing was run: Chromium #766 and #767 (remaining cases), WebKit #772 and #773. Failures, identical on both engines, all expected slice 1 changes: "save keys are v3" (save is now v4); the three "F10" checks (the 手帳 dot is lit because the daily brush quest is not done; step 08 accepted this); the `[data-brush]` picker sweep (picker removed in step 05/08, the script cannot continue past it); "習字 legend under the rank meter" (the ladder legend is now inside the collapsed `<details>` 「ランクの 見方」). Everything else passes (ALL PASS 69 checks for the remaining cases). No unexpected regression.

### Unit tests cited for what the browser cannot reach (all in #755)

5 new a day: `scheduler.test.ts` "introduces at most 5 new kanji a day and resets the next day"; 3-card relearn: `scheduler.test.ts` "returns an again card after exactly 3 other cards"; write eligibility: `scheduler.test.ts` "is not eligible on the day its order card was first graded, and is the next day" and `play.test.ts` "makes 雨 write eligible from the queue the day after its order card"; skip identity: `play.test.ts` "skips a write visit with no check: the card JSON is identical"; trial isolation: `trial.test.ts` "AC4: the trial fields are byte-identical with and without srs, ranks and wallet state".

### Deviations and notes

- No source file changed. README: added a short 「習字 おけいこ」 section and replaced the outdated step 4 sentence about 「今日はここまで」 and the 雨・土・水 picker (README only).
- The task's log.md line was not added (the brief reserves log.md for the coordinator).
- The brief's per-run "furigana on/off" matrix is run for layout cases at all 16 combinations and for play-through cases at 2 per engine, to keep the run affordable.
- AC1's 「明日 また 出るよ」 needs a "good" grade (score 50-83). A perfect sheet grades easy and says 「3日後に また 出るよ」; the QA uses sheared guide ink (scores about 76) for that check. The scorer ignores shift and scale.
- The first-card path 「習字をのぞく」 needs the planted garden stage with `plantedOn`.
- WebKit headless mouse input was misrouted while the display slept (first attempt, #763); WebKit results come from runs with the display awake (#770, #771).
- Only real-device play can settle: Pixel 8 and iPhone finger touch input, palm and scroll interplay on the sheet, pressure of real strokes against the scorer, the celebration panel and toast feel, sound cues, ruby legibility and tap comfort at real size, first stroke on a real iPhone, and two-tab behaviour with a truly suspended mobile tab.
