# Step 08: First rank-up note

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R11), §2.4 (AC9), §4.8, §4.10, §5.1, §5.7, Appendix A.2 (R1–R4) · [Feature record](../../features/natural-play.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet. Why: one new boolean computed from ranks already in memory, one extra block in an existing pure `panelContent` and its DOM paint; the patterns (celebration tests, copy, reduced motion) are all in place.

## 1. Identity and objective

**Step 08: First rank-up note.** When a 習字 check clears the first tier of the whole game, the existing clear celebration panel also shows a 先生 note (three lines) and a D–S ladder strip with the new rank lit. Later clears show the panel exactly as today. Nothing new is saved.

## 2. Requirements and context

Restated from the design:

- **R11 First rank-up note.** When a check clears the first tier of the whole game, the celebration panel also shows a 先生 note and a D–S ladder with the new rank lit. This needs no flag: it is the clear that takes the save from no cleared tier to one.
- **§4.8 Detection.** `firstClear = result.cleared !== null && before every shuji RankProgress had cleared === 0`. The adapter computes it from the ranks before the check (`rankOf` over `ranks.shuji`, already in memory) and passes it to `celebration(...)` as a new field.
- **§4.8 Panel.** When `firstClear`, the panel adds a `.clear-teacher` block between the heading and the choices: a 32 px 先生 sprite; three lines R1–R3; a ladder strip of the five medals, with the cleared one filled and the rest outlined.
- **§4.8 Accessibility.** The strip is `role="img"` with the label 「ランク D、C、B、A、S。今は D」. The panel's accessible name is unchanged. The block is read in order after the heading.
- **§4.8 What does not change.** The panel's three choices are unchanged, and nothing more is saved. Confetti follows the existing reduced-motion rule. If the player reloads before reading it, the note is not shown again. That is accepted, since the desk's 「ランクの 見方」 fold keeps the legend.
- **AC9 (R11).** The first clear of the game shows the note and the ladder in the celebration. Later clears do not.
- **§5.7 Copy placement.** The rank-up note is in `celebrationCopy`. §5.1: `src/copy-check.test.ts` adds `src/clear-celebration.ts` and `src/minigames/shuji.ts` (if they hold new copy) to `copyFiles`.

**Copy (Appendix A.2, copy exactly; ruby written 字(よみ), implement with `ruby()`):**

| Key | Where | Copy |
| --- | --- | --- |
| R1 | first rank-up note, line 1 | 先生(せんせい)「はじめての ランクアップ！」 |
| R2 | line 2 | 同(おな)じ 字(じ)を また 書(か)くと、次(つぎ)の ランクに 進(すす)めるよ。 |
| R3 | line 3 | 字(じ)の 壁(かべ)で、全部(ぜんぶ)の 字(じ)の ランクが 見(み)られるよ。 |
| R4 | ladder strip label (aria, bare) | ランク D、C、B、A、S。今は {R} |

**Shared constraints (from the index, every step).**

- Language and a11y: all UI and `aria-label`s Japanese, copied from Appendix A; player kanji through `ruby()` from `src/scenes.ts` (never hand-written `<rt>`; `src/ruby-aria.test.ts`); `aria-label`, `alt` bare kanji. Every new animation skipped under `prefers-reduced-motion: reduce`; no state shown by motion alone. Layout fits 320 × 568, 375 × 667 and 390 × 844 with no horizontal scroll. No copy run of 6+ hiragana unless allow-listed; every module that gains copy is in `copyFiles`. No pup lines are added.
- Pure rules stay DOM-free (`celebration`, `panelContent` are pure). `rewards.ts` stays the only writer of inventory, wallet and grants.
- Saves: `saveVersion` stays 8; this step writes nothing new. One persist per action is unchanged (the check already persists once).
- Tests: test-first with Vitest (`npm test`, environment `node`), beside the code, explicit days and seeds, fixtures from `src/test-support/fixtures/saves.ts` built by the game's own actions. Record a red run before green. End with `npm test`, `npm run check`, `npm run content:check` green.
- Verbose commands through runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 08 <role>" --timeout <s> -- <command>` (`npm test` ~7 s → `--timeout 300`).
- Branch and commits: worktree `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`, branch `natural-play`, commit `Natural play 08: First rank-up note`, no attribution trailers, no push.

## 3. Dependencies and prerequisites

- **Steps:** none functionally. Sequenced after step 07 because both add entries to `copyFiles` in `src/copy-check.test.ts`; if 07 already added `src/minigames/shuji.ts` or `src/clear-celebration.ts`, do not add them twice. May run in parallel with 07 only if the coordinator orders the two `copyFiles` edits.
- **Existing code (inspected at `8a90822`):**
  - `src/clear-celebration.ts`: `ClearCelebration { kanji, rank, showKanji, wall, next }`; `celebrationCopy` (sub, wall, wallBack, keep, next, nextReturn); `celebration(result, visit, shown)` returns null when `result.cleared === null`; `PanelContent { label, heading, badge, rank, wall, next }`; `panelContent(null)` returns all-empty strings ("a hidden panel must not keep a kanji in the DOM"); `mountCelebration(host, deps)` builds `.clear-panel` (`.clear-head` with badge and `.clear-text`, then `.clear-choices`) and `paint(c)` fills it from `panelContent`.
  - `src/clear-celebration.css`: panel styles; `.clear-panel` is `position: fixed` at the bottom, `max-height: calc(100dvh - 16px)`, `overflow-y: auto`.
  - `src/minigames/shuji.ts` `createOkeiko(...).check()`: computes `before = { ...rankOf(deps.current().ranks, game, kanji) }`, then `session().attempt(...)`, then `celebrate = celebration(result, visit, { kanji: !hidden(visit) })`.
  - `src/ranks.ts`: `RankProgress { cleared: number; best: number }`, `rankOf(ranks, game, kanji)`, `practiceRanks` (D C B A S).
  - The `rank-medal` markup (`src/brush-desk.ts` `deskTemplate`, styled in `src/style.css`) and the `brush_teacher.png` sprite (`src/assets/sprites/brush_teacher.png`).
  - Tests: `src/clear-celebration.test.ts`, `src/minigames/shuji.test.ts` (`createOkeiko` with stub deps; `src/zukan-view.test.ts` shows the minimal deps shape).

## 4. Scope and implementation guidance

**Contract C8 (copy unchanged from the index):**

```ts
export interface ClearCelebration { /* existing fields */ firstClear: boolean }
export function celebration(result: AttemptResult, visit: Visit, shown: { kanji: boolean }, firstClear?: boolean): ClearCelebration | null;  // default false
export interface PanelContent { /* existing fields */ teacher: string }   // "" unless c.firstClear
export const celebrationCopy: { /* existing */ teacher: { lines: readonly [R1, R2, R3]; ladderLabel: (rank: PracticeRank) => string /* R4, bare */ } };
```

`firstClear` is computed in the okeiko `check()` before the attempt: every value of `deps.current().ranks.shuji` has `cleared === 0` (an empty record counts). The panel inserts `<div class="clear-teacher">` between `.clear-head` and `.clear-choices`: a 32 px `brush_teacher` sprite (`alt=""`), R1–R3 as paragraphs, and `<div class="clear-ladder" role="img" aria-label="ランク D、C、B、A、S。今は {R}">` with five `.rank-medal` spans, the cleared one `data-lit`. Nothing is saved; the panel's accessible name and choices are unchanged.

**Changes (proposed):**

1. `src/clear-celebration.ts`
   - Add `firstClear: boolean` to `ClearCelebration`; `celebration(...)` takes an optional fourth `firstClear = false` and copies it in.
   - Add `celebrationCopy.teacher = { lines: [R1, R2, R3], ladderLabel: (rank) => \`ランク D、C、B、A、S。今は ${rank}\` }` (ruby HTML for the lines; the label bare).
   - Add `teacher: string` to `PanelContent`: `""` for null and when `!c.firstClear`; otherwise the block HTML (sprite `<img src=... width="32" height="32" alt="">`, three `<p>`, the ladder `div` with `practiceRanks.map` medals, `data-lit` on `c.rank`). Build it in a small pure helper so it is testable as a string. The sprite import lives in this module (as `brush-desk.ts` imports it).
   - In `mountCelebration`: add an empty `<div class="clear-teacher" hidden>` slot between `.clear-head` and `.clear-choices`; `paint` sets its `innerHTML` from `content.teacher` and `hidden = content.teacher === ""`. `hide()` already paints null, which empties it. Focus still goes to the heading; the panel `aria-label` stays `celebrationLabel(c)`.
2. `src/minigames/shuji.ts` `check()`: before `session().attempt(...)`, `const firstOfGame = Object.values(deps.current().ranks.shuji).every((r) => r === undefined || r.cleared === 0);` then `celebration(result, visit, { kanji: !hidden(visit) }, firstOfGame)`. Use the ranks already in memory; no new persist, no new state.
3. `src/clear-celebration.css`: `.clear-teacher` (flex row: sprite then text, small gap, `image-rendering: pixelated` on the sprite), `.clear-ladder` (row of five medals, the lit one filled with its metal tokens, the others outlined). Static only: no new animation. Check the panel still fits within `100dvh - 16px` at 320 × 568 (it scrolls inside if not; the heading must stay in view on open).
4. `src/copy-check.test.ts`: add `"src/clear-celebration.ts"` and `"src/minigames/shuji.ts"` to `copyFiles` unless step 07 already did. Any existing 6+ hiragana run these files already hold must be fixed or allow-listed with its reason (check `hiraganaRuns`; R1 「はじめての」 is 5 hiragana, fine).

**Exclusions.** No change to the badge, heading, confetti, choices, cue, the desk's 「ランクの 見方」 fold, `ranks.ts`, scheduling or the save. No flag in `guide`. No pup lines.

## 5. Verification

Unit tests (write first, record red):

- `src/clear-celebration.test.ts`:
  - `celebration(...)` without a fourth argument gives `firstClear: false`; with `true` gives `true`; null result stays null.
  - `panelContent(null).teacher === ""`; `panelContent(c)` with `firstClear: false` has `teacher === ""`; with `firstClear: true` contains R1–R3 (plain text match after stripping `<rt>` and tags), five `rank-medal` spans in D C B A S order, exactly one `data-lit` on `c.rank`, `role="img"` and `aria-label="ランク D、C、B、A、S。今は D"` for a D clear, and an `alt=""` sprite.
  - `celebrationCopy.teacher.ladderLabel("D")` is `ランク D、C、B、A、S。今は D`; ruby is present on every kanji of R1–R3 (no bare kanji outside `<ruby>`).
  - Existing `label`, `heading`, `wall`, `next` values are unchanged by the new field.
- `src/minigames/shuji.test.ts` (with `createOkeiko` and a scorer stub that returns a clearing score):
  - Empty `ranks.shuji` → the first clearing check's `celebration()` has `firstClear: true`.
  - `ranks.shuji` with only `cleared: 0` entries (earlier unscored attempts) → `firstClear: true`.
  - A save where some kanji already cleared D → a clearing check on another kanji has `firstClear: false`; and the second clear in the same session after a first clear → `false`.
  - The check persists the same number of times as before (count `persist` calls) and the save JSON gains no new key.
- `src/copy-check.test.ts` passes with the new files listed.

Commands (through runlog): `npm test`, `npm run check`, `npm run content:check`, `npm run build`.

Browser check: script `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step08-qa.mjs`, pattern `river-step09-qa.mjs` (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`; saves built in Node by a vite lib bundle with `root` = the worktree, injected into `localStorage`). `npm run build`, then `npm run preview -- --port 4174 --strictPort` (another free port is fine; **never 4173**). Run as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node <script>`, with a blank-page click preflight that aborts WebKit (exit 3) on a miss. Matrix: Pixel 7 Chromium and iPhone 13 WebKit, 390 × 844 and 320 × 568, furigana on and off, reduced motion on and off.

- Save A: street open, desk reached, no 習字 clears (and `guide.shujiIntro` set if step 07 is in, so the desk opens on a card). Trace or draw a clearing D attempt and check: `.clear-teacher` visible between heading and choices, three lines, `.clear-ladder[role="img"]` with the R4 label for D, D lit; the panel's `aria-label` unchanged; panel fully on screen or scrollable within the viewport at 320 × 568; no horizontal scroll; under reduced motion no confetti and no animation on the block.
- Save B: one kanji already at D. A clearing check on another kanji shows the panel with no `.clear-teacher` content (hidden).
- Drawing in WebKit: the display can drop for 0–3 s about every 10 s even under `awake.sh`; check each drawn stroke landed (stroke count or ink on the canvas) and redraw once if not, logging it. A first-click miss is environment, not app.
- Save evidence (screenshots and a results JSON) under `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/reports/natural-play/`. Stop the server you started.

## 6. Completion criteria

- [ ] C8 implemented exactly as in the index; `celebration`'s existing callers compile unchanged.
- [ ] Unit tests above red then green; `npm test`, `npm run check`, `npm run content:check`, `npm run build` green (runlog IDs recorded).
- [ ] Browser check passes on Chromium and WebKit at both sizes, furigana and reduced motion on and off; evidence path recorded.
- [ ] No new save field or persist; Appendix A R1–R4 copied exactly.
- [ ] Commit `Natural play 08: First rank-up note`; index row 08 set to `done` with the hash; a log.md line added.

## 7. Execution record

Engineer record (step 08).
- Red: runlog 2315 (11 failures: new tests, `firstClear`/`teacher` absent). Green after implementing C8 as written.
- `celebration(..., firstClear = false)`, `celebrationCopy.teacher`, `teacherNote(rank)` (exported pure helper), `PanelContent.teacher`, `.clear-teacher` slot in `mountCelebration`; `check()` computes `firstOfGame` from `ranks.shuji` before the attempt. No new persist or save key.
- Existing tests updated deliberately: two `celebration` `toEqual`s gain `firstClear: false`; `panelContent(null)` gains `teacher: ""`.
- Deviation: adding `src/minigames/shuji.ts` to `copyFiles` surfaced three existing runs (`じゅうよっか`, `にじゅうよっか`, `の おけいこは おしまい`); allow-listed with reasons rather than changing existing copy. Step 07 had not added either file to `copyFiles`.
- Browser: `.git/orchestrator/natural-step08-qa.mjs` (saves via `reports/natural-play/step08-entry.ts`), Pixel 7 Chromium and iPhone 13 WebKit, 390x844 and 320x568, furigana on/off, reduced motion on/off: 176/176 passed, 0 redraws; evidence `reports/natural-play/step08-results.json` and `step08-*-A.png` / `-B.png`.

Review round 1 (reviewer sonnet): one nit, fixed. At 320 px R1 wrapped leaving 「プ！」 alone; `.clear-teacher-text p` gets `word-break: keep-all` (copy unchanged), so 「ランクアップ！」 stays together. Browser QA rerun 176/176; screenshot `reports/natural-play/step08-webkit-320-on-rm-A.png` checked.

