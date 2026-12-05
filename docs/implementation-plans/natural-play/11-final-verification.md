# Step 11: README and final verification

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R1–R19), §2.2, §2.4 (AC1–AC14), §5.1 (README), §7 · [Feature record](../../features/natural-play.md) · [Log](log.md)

**Intricate:** no (documentation and verification). **Suggested tier:** engineer sonnet, reviewer opus (the reviewer must judge whether the browser evidence really covers every AC on both engines).

## 1. Identity and objective

**Step 11: README and final verification.** Rewrite the README for the tool-based 畑, 先生's scene and the 手帳 attention (PD8). Then show in real mobile browsers that the whole feature works: playing the 畑 with tools from a new game to a harvest, the opening, decorations and the sprinkler, the stored v8 `seeded` save, two-tab safety, 先生's first-visit scene and replay, the first rank-up note, and the 手帳 dot, wiggle and first-open note. Do this at three phone sizes on both engines, with reduced motion and furigana each on and off. Run the full command set and add a log entry. When this step is done, the plan is done.

**Fix-forward rule.** In this step, change source code only to fix a defect that blocks a check. Each fix is a **verification fix**, committed separately as `Natural play 11: verification fixes`. Where practical, show a red test or failing browser case before the green one. Add a row to the execution record giving the defect, the file, the fix and the evidence. A fix must not change any contract in the index. If a defect needs a contract change, or more than a small local fix, record it as a blocker and report it to the coordinator. Do not fix it here.

## 2. Requirements and context

### Acceptance criteria (design §2.4, restated)

| AC | Covers | Observable result |
| --- | --- | --- |
| AC1 | R1, R2 | With こて held, tapping an empty cell digs a hole, and tapping an older hole fills it. With 種 held, tapping a hole sows, and the cell shows 種 with a water badge. With じょうろ held, tapping that cell makes the plant growing and watered today. Each action writes one save. |
| AC2 | R3 | No player action reaches `seeded`. `cover` and the `float` outcome are gone. The 土を かぶせる button and the soil swipe are gone. |
| AC3 | R4 | Tapping a ripe plant with no tool, こて, 種 or じょうろ harvests it: +1 seed and +3 どんぐり. |
| AC4 | R5 | With a tool held, its button has `aria-pressed="true"`. Every cell it can act on has `data-tool-target`, and those cells' accessible names end with what the tool would do there. |
| AC5 | R6 | With no tool held and nothing selected, the status line shows the hint for the board's state, and the matching tool has `data-suggested`. |
| AC6 | R7 | A new game can be played to the sprout and the delivery with tools only. Before delivery, the opening plant cannot be picked or moved. Watering the opening sprout still gives the puddle retry. |
| AC7 | R8 | A stored v8 save with `seeded`, `covered` and `hole` plots loads with `reset: false`. Its `seeded` plots become `covered`, with the seed and dates untouched. A save without `guide` loads. A save with an invalid `guide` loads with the bad parts dropped. |
| AC8 | R10, R12 | A fresh save's first desk visit shows 先生's six pages, then the first card. A reload after the scene, or a second visit, goes straight to the card. A save with 習字 work never shows the scene unless asked. The 手帳 replay shows it again and returns to the 手帳. |
| AC9 | R11 | The first clear of the game shows the note and the ladder in the celebration. Later clears do not. |
| AC10 | R13–R15 | When a new errand appears, the 手帳 button wiggles once. Opening the 手帳 clears the dot. Tomorrow's 習字 entry wiggles it once more. Nothing wiggles under reduced motion or while the opening is in progress. |
| AC11 | R16 | The first 手帳 open shows the explanation. After 「わかった」 or closing the dialog, it never shows again, including after a reload. |
| AC12 | R17 | `npm test` (with the copy check) and `npm run content:check` pass. |
| AC13 | R18 | The keyboard alone can pick a tool, act on a cell, put the tool down (Escape) and harvest. VoiceOver and TalkBack announce each result through the status line. Under reduced motion no element animates. |
| AC14 | R19 | A double tap on a cell with こて digs once, because the second tap is guarded. With two tabs, a stale tab that sows is still refused by `isBehind` (`garden.sown`). |

AC2 (model half), AC3–AC5 (rules), AC7, AC9 (`panelContent`), AC10 (keys) and AC12 are proved by unit tests from steps 01–10. In this step, confirm those tests exist and pass, and cover the browser parts.

### Quality constraints (design §2.2, restated)

- **Phone first.** The narrowest layout is 320 × 568. On a 375 × 667 iPhone SE, the board and the tool bar fit together without scrolling past the board. Every target is at least 44 × 44 px, and tool buttons are at least 56 × 56 px. There is no horizontal scroll.
- **One save per action.** Each tool action that changes something writes one save, then re-renders. Hints, selections and picking up a tool write nothing.
- **Reduced motion.** Every new animation (tool actions, shake, suggestion pulse, ripe bounce, 手帳 wiggle, confetti) is skipped. No state is shown by motion alone. The dot still shows.

### Contracts the checks rely on (from the index, unchanged)

**C4 DOM hooks.**

- Tool bar `<div class="tool-bar" role="group" aria-label="どうぐ">` directly after the board and before `#board-status`. It is shown from `planting` on and absent during `choose`. In move or placement mode it is still present, but every button is `disabled`.
- Tool buttons `button.tool[data-tool="trowel|seed|can"]` with `aria-pressed="true|false"`, `data-held` on the held one, and `data-suggested` on the glowing one. Each is at least 56 × 56 px, with a 32 px sprite (`trowel.png`, the seed art, `watering_can.png`) above a one-word label (`toolCopy.names`, or `seedHeld` while a seed is held).
- スプリンクラー: the existing `button[data-sprinkler]`, moved into the bar, with no `aria-pressed`. It shows only when owned and something is waterable. A tap puts any held tool down first.
- Board `.board` gets `data-tool="trowel|seed|can"` while a tool is held. Cells `button.cell[data-cell]` get `data-tool-target` when in `toolTargets`, and their `aria-label` ends with `toolSuffix`. Ripe cells get `data-ripe` when `suggestion.glow === "ripe"`. The 納屋 button `[data-shop]` gets `data-suggested` when `glow === "shop"`.
- Status line `#board-status` (a live region, kept across refreshes) shows the first that applies: a pending result or hint line; the held tool's pick line; with nothing held and nothing selected, `toolCopy.idle[suggestion.line]` (the opening's own line for `"opening"`); the selected cell's status.
- Seed sheet: the existing picker (`button[data-pick]`, `[data-board-close]`), labelled `toolCopy.sheet`. It opens when 種 is tapped while not held and more than one kind is owned, or none is owned (then it shows the no-seeds line and the shop pointer). With one kind, 種 is held at once. While `planting`, 種 picks up `openingSeed` at once (PD16).
- Escape order: move, placement, decoration sheet, seed sheet, then put the held tool down. Lift is こて (no 植え替える button). `cellButtons` returns decoration buttons only (飾る, 動かす, しまう).

**C5.** `animate(cell, kind: "dig" | "fill" | "sow" | "water" | "harvest" | "bounce" | "shake")`. Each runs 200–520 ms and does nothing under reduced motion; the final state is drawn either way. On a wrong-tool hint, the cell shakes and the right tool gets `data-hinted` for 2 s. `data-suggested` pulses twice (1.2 s) when it first appears for a state, then shows a static ring. `data-ripe` cells bounce once per new ripe set, plus a static sparkle. Cursor: `@media (hover: hover) and (pointer: fine) { .board[data-tool="…"] .cell { cursor: url(<sprite>) 8 24, pointer } }`.

**C7 (excerpt).**

- `<section id="shuji-intro" class="shuji-intro" hidden>` in the desk, shown in place of the おけいこ card. The tabs stay visible and are `disabled`.
- Pages use the `mugi-dialogue` structure, with `data-action="shuji-intro-next"` on the page button and `data-action="shuji-intro-skip"` on >> (`aria-label="会話を スキップ"`). Page 3 has the ladder of five `.rank-medal` spans (`aria-hidden`).
- The last label is はじめる, or 戻る in a replay. Ending sets `guide.shujiIntro` and opens the first card in one save, then focuses `#card-heading`.
- Replay: `#replay-teacher` in 手帳 思い出, shown once `guide.shujiIntro` is set. It writes nothing and returns to the visible 手帳 button.

**C8 (excerpt).**

- `<div class="clear-teacher">` sits between `.clear-head` and `.clear-choices` on the first clear of the game only. It holds a 32 px `brush_teacher` sprite and lines R1–R3.
- `<div class="clear-ladder" role="img" aria-label="ランク D、C、B、A、S。今は {R}">` holds five `.rank-medal` spans, with the cleared one `data-lit`.

**C10 (excerpt).**

- `[data-open-notebook]` gets `.has-new` when `unseenKeys(p, day).length > 0`.
- `.attention` is added to the visible 手帳 button 600 ms after a render that has an unwiggled unseen key, but never while `quiet()`. It is removed on `animationend`.
- Opening the 手帳 runs `markNotebookSeen` with one persist.
- `#notebook-intro` (N1–N3; the first line is `tabindex="-1"` and gets focus) has a `button[data-notebook-intro-ok]` labelled わかった. わかった, or closing the dialog, sets `guide.notebookIntro` with one persist.

**C1 (excerpt).** `saveVersion` stays 8. `guide?: { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }`. `sanitize` runs `normalizePlots` (`seeded` → `covered`) and `sanitizeGuide`. The keys are `kanji-no-sanpo:save`, and `kanji-no-sanpo:playtest-save` under `?playtest`.

## 3. Dependencies and prerequisites

- **Steps 01–10 done.** Every step row in the index is `done`, and the code has the hooks above. If one is missing, stop and report it as a blocker.
- **Tools.** Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, and `awake.sh` at `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh`.
- **Emulators.** Android Studio and Xcode are installed. `npm run android -- small` gives a 320 × 568 dp phone and `npm run ios -- small` an iPhone SE (375 pt), per `scripts/android.sh` and `scripts/ios.sh`.

## 4. Scope and implementation guidance

### 4.1 README (PD8)

Edit `README.md` only where behaviour changed:

- **Line 16 (the opening walk-through).** After the packet choice: pick up こて and dig, pick up 種 and sow into the hole, read Mugi's note, then water with じょうろ. Add the 手帳 notes: it moves once when something new is in it, explains itself the first time, and 思い出 can replay 先生's talk.
- **Line 21 (Garden board).** Replace "Pick a cell, then dig…" with: pick a tool from the bar under the board, then tap the soil. こて digs, fills an old hole (a fresh hole needs a second tap) and lifts a growing plant to move it. 種 sows and covers in one step. じょうろ waters. Tap a ripe plant to pick it with any tool or none. The tool the board needs next glows, and the status line says what to do.
- **Line 22 (Tools).** こて is always in the bar and moves plants from the start. The first harvest gives a 大根 packet. The スプリンクラー joins the bar when bought.
- **The 習字 description.** On the first visit, 先生 explains the desk in six pages that can be skipped with >>. The first rank-up adds 先生's note and the D–S ladder.

Keep the README's existing tone and length. Add no new sections.

### 4.2 Browser QA script

- **Location.** Write `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-final-qa.mjs`. Follow `river-step09-qa.mjs`: the device matrix, `preflight()`, the `writes()` save counter, `note()` results, and saves injected into `localStorage`.
- **Save bundle.** Build saves in Node from `currentSaves` and the game's own actions (`useTool`, `choosePacket`, `deliver`, `grant`, `growGarden`) through a vite lib bundle, `reports/natural-play/final-build.mjs` → `final-bundle.mjs`, with `root` set to `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`.
- **The AC7 save.** Build a save with game actions, then set one plot's `stage` to `"seeded"`. This is the only hand edit (PD10).
- **Matrix.** Pixel 7 Chromium and iPhone 13 WebKit × 390 × 844, 375 × 667 and 320 × 568 × furigana on and off × reduced motion on and off. Where a full pass at every combination is too slow, run the full flows at 390 × 844 and 320 × 568 with motion on and furigana on. At the other combinations, run the layout, target-size, reduced-motion and furigana-off checks. Record which subset ran where.

Cases (each a named `note()`):

1. **New game with tools (AC1, AC2, AC5, AC6).**
   - Fresh save under `?playtest`. Pass move-in, naming, grade and Mugi's greeting, and choose a packet. Check that the tool bar appears with こて `data-suggested`.
   - Pick こて: it gets `aria-pressed="true"` and the board `data-tool="trowel"`. Tap a cell: one write, and the cell is `data-stage="hole"`.
   - 種 glows. Pick it: no sheet, because `openingSeed` is picked up while planting. Tap the hole: one write, and the cell is `covered` with a water badge (the badge is hidden on the opening plot while planting, so assert `covered`). Mugi's note shows.
   - じょうろ glows. Water: the `plant` scene completes and the street opens.
   - Assert that no button reads 土を かぶせる, and that no stored plot is ever `seeded`.
2. **Sprout and delivery (AC6).**
   - On the next day (テスト：つぎの ひへ), じょうろ on the opening cell gives the puddle line, and `attempts.sprout.retried` is set.
   - Before delivery, こて on the opening plant gives H20b (むぎに 届ける 苗だよ。) and writes nothing.
   - The scene's 届ける delivers.
3. **More plots, ripe, harvest (AC1, AC3).**
   - Dig, sow (the seed sheet opens with two or more kinds, labelled どの 種を まく？) and water two more plots.
   - こて on a fresh hole gives H11 and does not fill it. A third tap fills it.
   - Advance days, watering each day, until a plot is ripe. The ripe cell has `data-ripe`.
   - Harvest with each of no tool, こて, 種 and じょうろ (a built save with four ripe plots). Each gives +3 どんぐり and +1 seed.
   - The first harvest shows the 大根 grant card (H27). No trowel is granted.
4. **Targets and names (AC4).** For each tool, the cells with `data-tool-target` equal the cells whose `aria-label` ends with that tool's suffix (`、穴を 掘れる`, `、種を まける`, `、水を やれる`, `、収穫 できる`, and the provisional `、埋められる` / `、植え替えられる`). A wrong-tool tap writes nothing and changes the status line.
5. **Decorations, moving and the sprinkler (R9).**
   - With no tool, an empty cell offers 飾る, and a decoration cell offers 動かす and しまう. Each still works with one write.
   - こて on a growing plant enters move mode: the bar is disabled and the prompt reads どこに 移す？. Put the plant down (one write). Escape cancels.
   - With the sprinkler owned, one tap waters every waterable plot with one write.
6. **Double tap and keyboard (AC13, AC14).**
   - Double-tap a cell with こて: one hole and one write.
   - Keyboard only: Tab to the tool bar, Enter picks こて, Tab to a cell, Enter digs. Escape puts the tool down (`aria-pressed="false"`). Enter on a ripe cell with no tool harvests.
   - After each action, `#board-status` text changes and focus stays on the cell.
7. **Stale tab (AC14).** Open two pages on one save. Sow in page A. In stale page B, sow another cell: page B adopts the stored save (`garden.sown` equals A's) and shows no sown line. The stored save keeps A's plot.
8. **Stored v8 save (AC7, R8).** Inject the AC7 save: there is no reset line, and the former `seeded` plot is drawn `covered` with seed and dates unchanged. Then inject a save without `guide`, and one whose `guide.notebookSeen` is a number: both load with no reset line.
9. **習字 first visit and replay (AC8).**
   - A fresh street-open save with no 習字 work: opening 習字 shows `#shuji-intro` with tabs `disabled`. Page through six pages with one write in total at the end (plus the arrival write), then `#card-heading` has focus.
   - Reload: the card opens directly.
   - A save with `srs.done > 0` and no flag: no scene, and the flag is set in the same write as the card.
   - 手帳 → `#replay-teacher` shows the scene with 戻る, writes nothing, and returns focus to the visible 手帳 button. >> skips.
10. **First rank-up (AC9).** A save one check away from the first clear (built with game actions). Draw a stroke-perfect sheet, or inject the ink the unit tests use, so the check clears D. `.clear-teacher` shows R1–R3, and `.clear-ladder` has a `role="img"` label ending 今は D, with D `data-lit`. A second clear on another kanji has no `.clear-teacher`. WebKit: check every drawn stroke landed (redraw once and log it), per the display-sleep memory.
11. **手帳 attention (AC10, AC11).**
    - A street-open save with a new errand (built with game actions). After render, the visible 手帳 button gets `.attention` once (within 1.5 s) and `.has-new`.
    - Opening clears the dot with one write. `#notebook-intro` shows on the first open with focus on its first line. わかった hides it (one write). Close and reopen: no intro. Reload: still no intro, and no wiggle for the same keys.
    - Advance a day: the new `brush@{day}` key wiggles once.
    - With reduced motion: no `.attention` animation runs (the computed `animation-name` is `none`, or the class is never added), and the dot shows.
    - During the opening (`planting`): no `.attention`.
12. **Layout and targets (§2.2).**
    - At each size: `document.documentElement.scrollWidth <= innerWidth`. Every visible button in the garden, the desk scene, the celebration and the 手帳 intro is at least 44 × 44, and each `.tool` is at least 56 × 56.
    - At 375 × 667 and 390 × 844, the whole `.board` and `.tool-bar` are within the viewport after scrolling the board's top into view.
    - Screenshot the garden (tool held), the desk scene page 3, the celebration with the note, and the 手帳 with the intro into `reports/natural-play/final-<engine>-<size>-<variant>-<view>.png`.
13. **Reduced motion (AC13).** With `reducedMotion: "reduce"`, after dig, sow, water, harvest and a wrong-tool tap: no `.dig-overlay` (or the step 05 overlay class) is created, and every element has computed `animation-name: none` or `animation-duration: 0s`. Confetti has no pieces.
14. **Furigana off.** Repeat cases 1 and 9 at 390 × 844 with furigana off. Visible text has no `rt` shown, and accessible names have no readings.

Run it with `npm run build`, then `npm run preview -- --port 4174 --strictPort` in the background (record its PID, stop it at the end), then `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node /Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-final-qa.mjs http://localhost:4174/`. **Never use port 4173.** Before every WebKit combination the script runs a blank-page click preflight and exits 3 when it misses. A first-click miss in WebKit is the environment, not the app: rerun under `awake.sh`. If WebKit cannot run (display locked), record that as a blocker for the coordinator. Do not mark the step done on Chromium alone. Write a JSON summary to `reports/natural-play/final-results.json`.

### 4.3 Emulators and screen readers (AC13)

- **Android.** Run `npm run android -- small` (320 × 568 dp) against `npm run dev` (port 5173) or the preview on 4174, whichever the script supports. Turn on TalkBack and check:
  - the tool group is announced どうぐ;
  - each tool's name and pressed state;
  - a target cell's suffix;
  - the result line after dig, sow, water and harvest (through `#board-status`);
  - the 手帳 dot label 手帳（新しい ことが あるよ）;
  - 先生's pages and the >> label 会話を スキップ.
- **iOS.** Run `npm run ios -- small` (iPhone SE) and check the same with VoiceOver.
- **Evidence.** Record, for each check, the spoken text observed (or a screenshot) under `reports/natural-play/`. If an emulator cannot be driven from this session (no display, no accessibility automation), say so in the execution record and list these checks as deferred to the coordinator's QA phase. Do not claim them.

### 4.4 Not in scope

New features, art, copy changes (beyond a verification fix that restores Appendix A text), and the `qa` / `simulated-user` passes, which the coordinator runs after this plan.

## 5. Verification

Run each command through runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 11 engineer" --timeout <s> -- <command>`:

| Command | Timeout | Expected |
| --- | --- | --- |
| `npm test` | 300 | all pass. The count is at least 1671 plus the tests added by steps 01–10. |
| `npm run check` | 300 | exit 0 |
| `npm run build` | 600 | exit 0 |
| `npm run sprites:check` | 300 | exit 0 (no sprite changes) |
| `npm run content:check` | 300 | `content:check ok` |
| `npm run content:release-check` | 300 | exit 1, listing provisional items only (expected; note the list) |
| `awake.sh node …/natural-final-qa.mjs http://localhost:4174/` | 1800 | every `note()` PASS on Chromium and WebKit |

Also confirm by grep:

- `saveVersion = 8` in `src/progress.ts`;
- no `"seeded"` producer remains (only `validPlot`'s accepted-stages list and `normalizePlots`);
- no `cover(` or `"float"` in `src/`;
- `src/brush-desk.ts`, `src/clear-celebration.ts` and `src/minigames/shuji.ts` are in `copyFiles` if they hold copy.

## 6. Completion criteria

- [ ] README lines 16, 21 and 22 and the 習字 description describe tools, 先生's scene and the 手帳 attention, and nothing else is changed.
- [ ] `natural-final-qa.mjs` passes on Pixel 7 Chromium and iPhone 13 WebKit at 390 × 844, 375 × 667 and 320 × 568, with reduced motion and furigana each on and off (the subset per combination recorded), and every AC1–AC14 browser part is covered by a named case.
- [ ] The emulator TalkBack and VoiceOver checks are recorded with evidence, or explicitly deferred with the reason.
- [ ] All commands in §5 have their expected results, with runlog IDs in the execution record.
- [ ] Any verification fixes are committed separately as `Natural play 11: verification fixes`, each with a defect row.
- [ ] Commit `Natural play 11: README and final verification` on branch `natural-play` (README and any evidence notes only; QA scripts and screenshots stay under `.git/orchestrator/`). No attribution trailers. No push.
- [ ] The index row for step 11 is `done` with commit hashes, and a [log.md](log.md) row gives the pass counts per engine, the runlog IDs, the emulator outcome, and the provisional items still awaiting the user (PD1 and Appendix A's provisional marks).

**Carried from step 05.** Verify that the held-tool cursor (`-webkit-image-set(... 0.5x) 8 24`, 16 px sprites shown at 32 px) renders in WebKit/Safari on a desktop mouse; step 05 only read the computed style in Chromium. If it does not, the plain `url(...) 4 12` fallback applies and is acceptable.

## 7. Execution record

**Engineer record (2026-12-05).**

- **README** (`c3a4f8b`): lines 16, 21, 22 and the 習字 description only. The unrelated "saveVersion (now 7)" in the Save rule paragraph is stale (it is 8) and was left, as the step allows only behaviour changes.
- **Commands at `c3a4f8b`, clean tree:** `npm test` #2375 (1871 passed, 71 files), `check` #2376, `content:check` #2377 (`content:check ok`), `sprites:check` #2378, `build` #2379, `content:release-check` #2380 (exit 1: 80 KanjiVG guides not approved and the provisional p10 items, as expected). Greps: `saveVersion = 8`; the only `"seeded"` in `src/` outside tests is `garden.ts` (`stages` list and `normalizePlots`); no `cover(`; the one `"float"` is the fishing bobber frame in `river-view.ts`; `clear-celebration.ts` and `minigames/shuji.ts` are in `copyFiles` (`brush-desk.ts` holds copy, e.g. `traceCapHint`, and is NOT in `copyFiles`; it predates this plan and is reported to the coordinator, not changed here).
- **Browser QA** (scripts under `.git/orchestrator/`, evidence under `reports/natural-play/`): `natural-final-qa.mjs` reruns steps 04, 05, 07, 08, 10 widened to 390x844, 375x667, 320x568 on Pixel 7 Chromium and iPhone 13 WebKit (furigana on/off; reduced motion on/off where the script varies it) and adds its own cases. Results: 04 324/324, 05 465/465, 07 504/504, 08 264/264, 10 636/636, new cases 507/507 (`final-results-new.json`, `final-results-sub.json`, `final-sub-*.log`). Step 02's script is obsolete (it drives the removed button UI) and was dropped; step 04 covers the same ground.
- **Script fix, not an app defect:** the first 07 run failed 28 checks (手帳 row and replay "zero saves"). Since step 10, closing a first-time 手帳 writes `notebookIntro`, so the old expectation was stale. The step 07 save fixture now has `notebookIntro` set; rerun 504/504.
- **Stale tab (AC14).** With A sowing two cells (sown 3) and stale B sowing one (2), B is refused and adopts. With one sow each (equal count 2) B's write is not refused and replaces A's plot. This is unchanged `isBehind` behaviour (it compares counts; the same on `main`), recorded for the coordinator, not changed here.
- **手帳 heading focus (step 10 carry).** No reachable save has an empty open-quest list (probe over new, met, chosen, planted, delivered: always at least 1, and from the street opening on `brush` is always open or tomorrow). The path was tested with the list's row lookup stubbed to find nothing (simulated): わかった focuses `#notebook-title` with `tabindex="-1"`, the tabindex goes when focus leaves, and a later plain open focuses 閉じる. Passed on both engines.
- **WebKit cursor (step 05 carry).** Desktop WebKit keeps the declaration (computed value `image-set(url(...) 0.5dppx) 8 24, url(...)`) and `CSS.supports` accepts it. Pixels of the OS cursor cannot be captured by screenshot, so rendering itself is not visually confirmed.
- **Emulators.** Android `ky-small` (320 dp; created by `scripts/android.sh small`, Chrome welcome dismissed, preview on 4174 via `adb reverse`), driven over CDP: AX tree gives group どうぐ, こて/種/じょうろ with pressed state, a target cell name ending 、穴を 掘れる, the 手帳 button named 手帳（新しい ことが あるよ）, 先生's page button and 会話を スキップ; `#board-status` (role status) text after dig, sow, water, harvest. Evidence `final-android-ax.json`, `final-android-small-*.png`. iOS `ky-small` (iPhone SE) loads the game in Safari (`final-ios-small-boot.png`). **Deferred to the coordinator's QA:** real TalkBack and VoiceOver speech (not capturable from this session; the Simulator has no VoiceOver) and driving iOS Safari taps. Both `ky-small` devices were shut down (the Android emulator `ky-phone` on 5554 and the iOS `ky-phone` simulator were already running and were left alone).

