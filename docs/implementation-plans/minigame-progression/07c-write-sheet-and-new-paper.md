# Step 07c: Full-size sheet on write cards, and 新しい紙 without a dialog

[Plan index](index.md) · [Step 06](06-write-cards.md) (write cards) · [Step 07b](07b-clear-celebration.md) · User notes from the Pixel 8 playtest, 2026-12-03 (moved here from `docs/feedback.md`)

## 1. Identity and objective

**Step 07c.** Two small 習字 desk changes from the user's playtest. The user's note, verbatim: "Shuuji Kyoushitsu: When we don't use a tehon, we should see a large drawing surface like when we trace a character. Also the new page button should not show an "are you sure" dialog."

After this step:

1. On a `write` card (the kana prompt, 「言葉を 漢字で 書こう」), the drawing sheet is as large as it is in なぞり: the full width of the desk. At the moment, `src/style.css` (rule `.okeiko-card[data-task="write"] .brush-model[hidden] { display: block !important; visibility: hidden; }`) keeps an invisible 120 px model box beside the sheet. That rule exists so a peek or the revealed answer never moves the sheet. The result is that the sheet is only about half the width of the desk at 390×844 (see `/private/tmp/claude-501/s/214708789849/scratchpad/step09/chromium-390x844-write-card-hidden.png` against `…-guide-花-trace.png`).
2. **新しい紙** clears the sheet at once, with no `window.confirm`. The confirm is in `src/brush-desk.ts`, in the `clear` click handler (「この かみを けして、あたらしく かく？」). The status line 「新しい 紙を 出したよ。」 and the focus move stay as they are.

Out of scope: お手本 mode (the model beside the sheet stays), 自分で and なぞり (already full width), and the reset dialog in `main.ts` (「いまの きろくを けして、はじめから あそぶ？」). That reset dialog keeps its confirm because it erases the whole save.

## 2. Requirements

- **R-a. Full-size sheet.** On a write card, `.brush-sheet` has the same rendered width as on a なぞり card at 320×568, 390×844 and the desktop width, within 2 px. Its aspect ratio stays 1, and the ink and scoring coordinates stay correct, because the canvas backing store must follow the new size the same way it does in なぞり.
- **R-b. The sheet never moves.** A peek (お手本を ちらっと 見る) and the revealed answer show the model without moving or resizing the sheet. That was the reason for the invisible box, and the reason still holds. Recommended: when the model is visible on a write card, show it in the free space to the right of the write-tools row (beside the peek button), or as an overlay that stays clear of the sheet. Pick whichever keeps the 390×844 layout tidy. Record the choice in the execution record. Do not draw the model inside the sheet: that would make the card a tracing exercise.
- **R-c. No leak.** While the answer is hidden, nothing reveals the target before a peek or the reveal: not the DOM text, aria labels, alt text, sizes or layout (this repeats steps 06 and 07b).
- **R-d. 新しい紙.** One tap clears the draft. No dialog of any kind. 一つ 戻す behaves as before. If clearing a draft after a check needs any guard, a disabled state is acceptable but a confirm is not.
- **R-e. Accessibility.** Focus and the status announcement after 新しい紙 are unchanged. The peek and answer model keeps its accessible name rules from step 06.

## 3. Tests

- Unit: the `clear` handler no longer calls `window.confirm`. Stub it to throw, then assert the draft is empty after one click.
- Browser (Chromium, plus WebKit through `sh .git/orchestrator/awake.sh` after a blank-page sanity click), at 320×568 and 390×844:
  - the write card's sheet width equals the なぞり sheet width (±2 px);
  - the sheet's bounding box is the same before and during a peek, and after the reveal;
  - a stroke drawn at the sheet's centre lands at the canvas centre;
  - 新しい紙 clears with no dialog. Fail on any `dialog` event.
- Screenshots of the write card hidden, peeking and revealed at 390×844, in `/private/tmp/claude-501/s/214708789849/scratchpad/step07c/`.

## 4. Acceptance criteria

1. R-a to R-e hold, with tests and browser evidence (runlog IDs).
2. `npm test`, `npm run check` and `npm run build` pass.
3. Index row 07c is set to done with the commit hash, and the execution record is filled in below.

## 5. Execution record

Engineer: sonnet. Code commit: see index row 07c.

- Layout choice (R-b): on a write card the model canvas moves (DOM move in `renderCard`) into `.write-model-slot`, the right-hand 96 px column of the `.write-tools` row, beside the peek button. Other cards keep it beside the sheet. The row has a fixed `min-height: 132px` (room for peek + reveal stacked, each up to 61 px when the label wraps), and stays in the layout after the reveal with the buttons hidden and the model shown. Not drawn inside the sheet.
- Also needed for "sheet never moves": `.card-header` has `min-height: 59px` on write cards, because the kanji appears in the header only after the reveal and it grew the header by 17 px. Peek/reveal buttons are now hidden whenever the answer is shown (previously the whole row was hidden).
- 新しい紙: confirm removed from the `clear` handler; status line and focus unchanged.
- Red: runlog 828 (3 failing). Green: `npx vitest run src/write-sheet.test.ts` passes.
- Full pass: npm test #855 (857 passed), npm run check #856, npm run build #857, all exit 0.
- Browser, `.git/orchestrator/step07c-browser.mjs` (Chromium Pixel 7 #850; WebKit iPhone 13 via awake.sh #851; both ALL PASS, 320x568, 390x844 and 1100x800): write sheet width equals なぞり width (within 2 px) and is square; sheet box identical (within 0.6 px) hidden, during peek, after peek and after reveal; model clear of the sheet; centre stroke inks the canvas centre; 新しい紙 clears in one tap with `window.confirm` stubbed to throw and no `dialog` event or page error.
- Intermediate failures found by the browser run and fixed: header growth on reveal (17 px, both engines), row height varying 104 vs 107 px in WebKit at 320 px.
- Screenshots: /private/tmp/claude-501/s/214708789849/scratchpad/step07c/{chromium,webkit}-{320x568,390x844,1100x800}-{hidden,peek,revealed}.png
- Deviations: (1) the unit test cannot mount the desk (vitest runs in node, no DOM), so the unit-level check is a source-level guard (no confirm in the `clear` handler, no invisible-model rule, slot present); the stub-confirm-throws behaviour is covered in the browser run. (2) Furigana-off was not run separately: it only toggles `rt` visibility, which does not change layout.
- Later steps: none depend on this.
