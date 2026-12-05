# Step 12: verification fixes

[Plan index](index.md) · [Design](../../designs/natural-play.md) §4.1, §4.4, §4.5 · [Log](log.md)

## Task

Fix the overall review's should-fix findings, and investigate four reports from the simulated first-time player (iPhone 13 WebKit, 390 × 844), fixing those that are defects against the approved design. Approved behaviour and copy do not change; anything that would change them is reported as a decision.

1. README: `saveVersion` is 8, and the D5 exception (additive `guide?`, `seeded` read as `covered`, no bump).
2. Design §4.1: a save adopted from another tab puts the held tool down. The `storage` event path (`main.ts` → `adoptStored` → `render`) left `held` and `fresh` set.
3. Nits: a stale "soil swipe" comment in `style.css`; a note that the `cover` label in `choice-buttons.ts` is plant-note data, never a board button.
4. Simulated player: (a) status line below the fold, (b) stale 「芽が出たよ」 on a ripe plant, (c) rain every playtest day, (d) the 手帳 garden entry 「じょうろに メモが ついてるよ」.

Added mid-step by the user's decisions of 2026-12-05 (relayed by the coordinator; recorded as D9–D11 in the design):

5. D9: with no tool held, a tap on a cell a tool would act on points at that tool: the status line says H29 「{こて/種/じょうろ}を タップしてね。」, the tool is highlighted for 2 s and bounces (no motion under reduced motion). Kept: a ripe plant harvests (D1); the undelivered opening plant gives H20b; cells no tool acts on still select.
6. D10: S4 reworded to 「はじめは お手本を なぞろう。上手に なったら、自分の 力で 書いてね。」
7. D11: the PD1 suffixes 「、埋められる」「、植え替えられる」 are final.

Added after the first report, the user's decisions on 4a and 4b (2026-12-05):

8. D12: when a tap writes the status line and it is off screen, it scrolls into view (`block: "nearest"`; smooth, instant under reduced motion).
9. D13: while the sprout opening's plant is ripe and undelivered, the idle line is H25c.

## Execution record

**Fixes (commit `ae16f45`).**

| # | Defect | Fix | Evidence |
| --- | --- | --- | --- |
| 1 | README said `saveVersion` 7 | Now 8, plus one sentence on the D5 exception | diff |
| 2 | Storage-event adoption kept the held tool (tab A showed 「花×0」 after tab B sowed the last 花 seed) | `GardenView.adopted()` (puts the tool down and forgets the fresh hole); `adoptStored` calls it | Red: `npx vitest run src/garden-view-adopt.test.ts`, 2 failed (`view.adopted` missing), not via runlog. Green in the full suite. Browser `natural-fixes-qa.mjs` 20/20 |
| 3 | Comment nits | `style.css` comment; `choice-buttons.ts` comment | diff |

**Decisions D9–D11 (commits `b95a110`, `d900a94`).**

| # | Change | Evidence |
| --- | --- | --- |
| 5 | `tapNudge(p, cell, day)` in `plot-board.ts` (pure: the tool that would act, `"openingLocked"`, or null) and `toolCopy.tapTool` (H29); `garden-view.ts` `pointAt` selects the cell as before and sets the line, the 2 s highlight and a 480 ms bounce (skipped under reduced motion), with focus on the cell. A first version selected nothing; the rerun of `natural-final-qa.mjs` then could not reach the per-cell 飾る button on an empty cell (R9 decorations case), so the selection was kept (the user's wording: the tap "no longer *just* selects"). While a tool is pointed at, the suggestion's glow is held back so only that tool is lit (found in the browser screenshot: 種's suggestion ring showed beside the こて hint). | Red: `tapNudge is not a function` (4 failed), view tests 2 failed, then 1 failed for the single highlight (all via `npx vitest`, not runlog). Two old view tests that asserted "no-tool tap selects" were changed deliberately to D9 |
| 6 | `teacherIntro[3]` in `dialogue.ts` | Red: 2 failed (`dialogue.test.ts`, `shuji-intro.test.ts`) |
| 7 | Design H28 and D11, index PD1 rows, log.md and the feature record | docs |

Design records: §4.2 "Taps with no tool" note, §8 D9–D11, Appendix A.1 H28 (suffixes) and H29, A.2 S4. The QA script `natural-step07-qa.mjs` (outside the repo) now looks for 「なぞろう」 on page 4.

**Investigation of item 4 (no code change; all pre-existing on `main` or as designed).**

- (a) The status line renders directly under the tool bar, as §4.1 places it (browser check: status top within 40 px of the bar's bottom, both engines and sizes). At 390 × 844 the page header and street scene come first, so with the sprout scene's buttons above the board (opening `sprout`) the bar and status sit below the fold. Not a defect against the design; a layout decision.
- (b) In opening `sprout`, §4.4 row 4 shows the existing opening line (「…の 芽が 出たよ。」). The sprout day's rain (`gardenRain` returns true for every day while the opening is `sprout`) waters the opening plant, so it can ripen before delivery; §4.2's "It cannot be ripe before then anyway" does not hold. The line is as designed; the premise is wrong. Decision.
- (c) `gardenRain` is true on every day while the opening is `sprout` (same on `main`, `garden.ts`). The player never delivered the 苗, so the sprout note 「今日は雨。水やりはお休み！」 stays. Not a defect.
- (d) 「じょうろに メモが ついてるよ」 is the sprout quest's `new` status, unchanged from `main`; it refers to Mugi's story note (the sprout scene), not removed UI. Its target is `{ place: "garden" }` with no highlight (same on `main`), so from the garden it only closes the 手帳. Not a defect against this design.
- Out of scope, confirmed untouched by this branch: 習字 新しい紙 on a failed sheet (no change to the paper/acorn logic in `shuji.ts` or `brush-desk.ts`); the むぎ name tag as a tap target (no change in `neighborhood.ts`).

**Browser (preview on port 4174, built at `09c5c8d`; Chromium Pixel 7 and WebKit iPhone 13).**

- `natural-fixes-qa.mjs` (new, outside the repo) 92/92 at 390 × 844 and 320 × 568: storage-event adoption puts 種 down (no 「×0」, a later tap sows nothing); the status line sits directly under the tool bar; a no-tool tap on empty soil and on a hole says H29, lights only that tool, keeps the cell selected, bounces with motion on and not under reduced motion, and saves nothing; a no-tool tap on the undelivered opening plant says H20b; 先生 page 4 shows S4 with no horizontal scroll. Screenshots `fixes-*.png` in `.git/orchestrator/reports/natural-play/`.
- `natural-final-qa.mjs` (390 × 844, 375 × 667, 320 × 568; furigana and reduced motion on/off): sub 04 324/324, 05 465/465, 07 504/504 (page 4 expectation updated to 「なぞろう」), 08 264/264, 10 636/636; new cases 507/507.

**D12 and D13.** `suggestion()` returns `openingNote` (H25c) in `sprout` when the opening plot has growth 4. `statusReveal(rect, viewHeight, reduced)` (exported from `garden-view.ts`) decides the scroll; `revealStatus()` runs after every cell tap and tool tap. Red: `plot-board.test.ts` 1 failed (`opening` for `openingNote`), and the `statusReveal` test failed to load (missing export), via `npx vitest`. Browser, `natural-fixes-qa.mjs` 108/108 (the earlier 92 plus, at 390 × 844 on both engines with motion on and off: sprout save opened at the top of the page, status line off screen before the tap, a no-tool tap on cell 0, then 「こてを タップしてね。」 on screen; with the opening plant hand-edited ripe, the idle line is H25c). The on-screen check allows 1 px for WebKit's sub-pixel layout (bottom 844.16 at a height of 844). Screenshots `fixes-d12-*.png`. The full `natural-final-qa.mjs` was not rerun for D12/D13. Neither change touches the paths it covers beyond the status line.

**Commands at the committed head with a clean tree:** see log.md.
