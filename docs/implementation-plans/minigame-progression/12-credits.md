# Step 12: Credits and attribution

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) R11, AC6, §4.2, §4.3, §5.5 "Licence", §A.2 · [Architecture](../../architecture/minigame-progression.md)

## 1. Identity and objective

**Step 12.** Show the KanjiVG attribution in the game and record the third-party data in the repository. After this step, 手帳 → おもいで has a last row 「このゲームについて」 that opens a credits panel. The wall footer line 「書き順：KanjiVG（CC BY-SA 3.0） ›」 is visible and opens the same panel. `README.md` and `docs/assets.md` describe the KanjiVG data, its licence and how it is regenerated. The app keeps working, and every check passes.

**Re-sequenced (2026-12-03, coordinator decision A).** This step now runs after step 08 and before step 09, because slice 1 serves KanjiVG-derived guides (9 of the 12 served kanji) and the build that serves them must show the attribution. Step 09 verifies the panel as part of slice 1. The credits text keeps 「77字」: the attribution covers the derived data the build distributes (all 77 guides are in `src/strokes/kanjivg-k10.json`), not only the kanji served today.

## 2. Requirements and context

- **R11.** The KanjiVG-derived file carries its licence (CC BY-SA 3.0), attribution and a note of the changes; step 11 already put these in the JSON. The game shows the attribution in two places: a credits page in 手帳, and one line under the wall. The repository README and `docs/assets.md` record the third-party data.
- **AC6 (credits part).** The credits page shows the KanjiVG notice and links. The page opens from 手帳 and from the wall footer, and its links have `rel="noopener"` (design §7 browser QA).
- **Trademark notice (provisional; user guidance, not in the design).** The このゲームについて panel also shows this notice verbatim, as plain text, after the KanjiVG block: 「漢検」「漢字検定」は、公益財団法人 日本漢字能力検定協会の登録商標です。『漢字横丁』は独自に開発した漢字学習ゲームで、同協会の公認・監修を受けたものではありません。 Mark the copy provisional in the step's copy table and the code comment, like the §A.2 copy. The notice is project copy, so unlike the KanjiVG `attribution` it lives in TypeScript (for example an exported constant in `src/credits.ts`). It carries no ruby and no links. The later store listing carries the same notice.
- **Design §4.3, credits panel layout.** 手帳 → おもいで gets a last row 「このゲームについて」, which opens a small panel:

```
このゲームについて
かきじゅんの データ
  雨・土・水 いがいの 77字の かきじゅんは、KanjiVG を もとに しています。
  KanjiVG © Ulrich Apel  ・  CC BY-SA 3.0
  [KanjiVG のページ ›]  [ライセンス ›]
  このゲームで つかう かたちに なおしてあります（せんの ばしょ・かず を かえていません）。
```

  The exact notice line (「KanjiVG © Ulrich Apel ・ CC BY-SA 3.0」 in the sketch) is the `attribution` field of `src/strokes/kanjivg-k10.json`. Step 11 copied that field from the pinned release's licence notice. Read it from the JSON at build time and do not retype it. The other lines in the sketch are the layout and the Japanese framing. The links open in a new tab with `target="_blank" rel="noopener"`. The wall footer line opens the same panel.
- **Design §4.2.** The wall footer line links to the credits page. Slice 1 hid it; step 07 left a `credits?` dependency on `mountWall`.
- **Design §5.5, licence.** The JSON is a derivative of KanjiVG and is licensed CC BY-SA 3.0 as a whole (share-alike). The licence boundary is that separate data file. The hand guides (`src/strokes/hand.ts`) and the game's code stay project-owned. README gains a "Third-party data: KanjiVG" section with the notice and links, and `docs/assets.md` gets a matching line.
- **§A.2 copy (provisional, copy exactly; ruby written 字(よみ) here and built with `ruby()`):**

| Key | Copy |
| --- | --- |
| footer | 書(か)き順(じゅん)：KanjiVG（CC BY-SA 3.0） |
| credits row | このゲームについて |
| credits body | 書(か)き順(じゅん)の データ ・ 雨(あめ)・土(つち)・水(みず) 以外(いがい)の 77字(じ)の 書(か)き順(じゅん)は、KanjiVG を もとに しています。 ・ このゲームで 使(つか)う 形(かたち)に 直(なお)して あります（線(せん)の 数(かず)と 順番(じゅんばん)は 変(か)えて いません）。 ・ KanjiVG のページ ・ ライセンス |

- **Contract C10, pinned-release facts (copied from the index, unchanged).** KanjiVG `r20260714` (published 2026-07-14), tag commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`. Release page https://github.com/KanjiVG/kanjivg/releases/tag/r20260714. Files fetched from `https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/kanji/<5-digit lowercase hex code point>.svg` (for example 水 → `06c34.svg`), plus `COPYING` and `README.md` at the same tag. Licence: Creative Commons Attribution-Share Alike 3.0 (CC BY-SA 3.0), © Ulrich Apel, https://creativecommons.org/licenses/by-sa/3.0/.
  - `vendor/kanjivg/` holds the 77 SVGs unchanged, `COPYING`, `README.md` and `SOURCE.md` (tag, commit, URLs, retrieval date and a SHA-256 per file).
  - `scripts/kanjivg-import.mjs`: `--fetch` downloads the files at the pinned tag into `vendor/kanjivg/` and verifies or writes the SHA-256 list. Default mode converts `vendor/kanjivg/*.svg` to `src/strokes/kanjivg-k10.json`. `--check` regenerates in memory and exits non-zero if the committed JSON differs. `npm run kanjivg:import` runs the default mode. Output is deterministic (sorted keys, ledger order).
  - `src/strokes/kanjivg-k10.json` shape (design §5.5): `{ source: "KanjiVG", release: "r20260714", commit, license: "CC BY-SA 3.0", attribution, changes, guides: { [kanji]: { strokes: [[[x, y], …], …], numbers: [[x, y], …], types: [...], turns: {...}, reviewStatus: "provisional" } } }`.
- **Link targets.** 「KanjiVG のページ」 → https://kanjivg.tagaini.net/ (KanjiVG's home page). If that page is unreachable when you check it, use https://github.com/KanjiVG/kanjivg and record the choice. 「ライセンス」 → https://creativecommons.org/licenses/by-sa/3.0/.
- **Shared constraints (from the index).** All UI and `aria-label`s are Japanese. Player-facing kanji carry ruby via `ruby()` (`src/scenes.ts`) under the furigana setting. Tap targets are ≥ 44 × 44 px. The layout fits 320 × 568 and 390 × 844 with no horizontal scroll. Any animation is instant under `prefers-reduced-motion: reduce`. This step adds no save fields and no new storage keys.

## 3. Dependencies and prerequisites

- **Steps 07, 08 and 11 (done before this):** the wall and its hidden footer (07), the 手帳 without brush chips (08, which also edits `neighborhood.ts` and `main.ts`), and the KanjiVG data (11).
- **Step 11:** `src/strokes/kanjivg-k10.json` exists with the header fields above, including `attribution` (the notice copied from the release) and `changes`. `vendor/kanjivg/` holds `COPYING`, `README.md` and `SOURCE.md`, and `scripts/kanjivg-import.mjs --check` passes.
- **Step 07:** `src/kanji-wall.ts` (contract C7, copied unchanged):

```ts
export type WallState = "locked" | "untried" | "tried" | PracticeRank;
export interface WallCell { kanji: Kanji10; state: WallState; playable: boolean }
export function wallCells(p: Progress, game: MinigameId, playable: (kanji: Kanji10) => boolean): WallCell[];   // 80, ledger order
export function mountWall(host: HTMLElement, deps: { current: () => Progress; day: () => number; game: MinigameId;
  playable: (kanji: Kanji10) => boolean; open: (kanji: Kanji10) => void; credits?: () => void; playtest: boolean }): { render(): void };
```

  The footer line is hidden while `credits` is absent.
- **Step 05:** the adapter contract C6 (copied unchanged):

```ts
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
```

- **Contract C11 (this step produces it; copied from the index, unchanged):** `mountNeighborhood` returns `openCredits(): void`; `MinigameDeps`/`mountWall` receive it as `credits`. 手帳 おもいで gains the last row 「このゲームについて」.

**Existing code (inspected at `e01fb12`):** `src/neighborhood.ts` mounts the 手帳 `<dialog id="notebook">` with the おもいで fold `#notebook-memories` (heading from `questCopy.headings.memories`) and returns an object used by `main.ts`. `main.ts` builds it as `mountNeighborhood(() => progress, chapter, persist, goTo, follow, talkToMugi, () => day, testEnabled)`. `README.md` has the sections "Run locally", "Phone playtest" and "Development". `docs/assets.md` is titled "Art and audio" and covers art and audio only.

## 4. Scope and implementation guidance

### Contract C11 (produce exactly this)

`mountNeighborhood` returns `openCredits(): void`; `MinigameDeps`/`mountWall` receive it as `credits`. 手帳 おもいで gains the last row 「このゲームについて」.

Adding `credits?: () => void` to `MinigameDeps` is an additive change and the only change to C6 (index rule: steps may add exports).

### Files

| File | Change |
| --- | --- |
| `src/neighborhood.ts` (existing) | Last おもいで row 「このゲームについて」 (a ≥ 44 px button). Add the credits panel and return `openCredits()` from `mountNeighborhood`. The panel can be a section inside the 手帳 dialog or its own `<dialog>`; see the guidance below. |
| `index.html` (existing) | Add the panel's markup if it is static (for example `<dialog id="credits" aria-labelledby="credits-title">`). |
| `src/credits.ts` (new, optional) | Builds the panel HTML from the JSON header (`attribution`, `release`, `license`), so the panel and its test share one source. |
| `src/minigames/types.ts`, `src/minigames/shuji.ts` (existing from 05) | `MinigameDeps.credits?: () => void`; pass it through to `mountWall`. |
| `src/main.ts` (existing) | Pass `neighborhood.openCredits` into the 習字 adapter deps. Watch the order: `mountNeighborhood` runs after `mountBrush`/the adapter today, so pass a closure (`() => neighborhood.openCredits()`). |
| `src/neighborhood.css` or `src/style.css` | Panel styling at 320 and 390 px. |
| `README.md` (existing) | New section "Third-party data: KanjiVG" (details below). |
| `docs/assets.md` (existing) | Matching line or short section (details below). |
| Tests | `src/credits.test.ts` (or a test beside `neighborhood.ts`, as the project does for DOM-free helpers). |

### Guidance and invariants

- **Notice from data.** Import the JSON header (`attribution`, `license`, `release`) and render `attribution` as text (`textContent`, or escape it). Do not paste the notice into TypeScript. A unit test asserts that the rendered panel contains `attribution` exactly and contains no hard-coded copy of it.
- **Panel content order:** the heading 「このゲームについて」, the subheading 「書き順の データ」, the 77字 line, the notice line, the two links, then the changes line. Add ruby on 雨・土・水 and 字 through `ruby()`. Write "KanjiVG" in Latin letters.
- **Links.** Use `<a href="…" target="_blank" rel="noopener">` with ≥ 44 px targets. The labels are 「KanjiVG のページ ›」 and 「ライセンス ›」.
- **Opening and closing.** `openCredits()` works from the open 手帳 (the おもいで row) and from the 習字 wall footer while 手帳 is closed. The panel gets a close control (「閉じる」, plan copy, provisional) and closes on Escape. Focus moves to the panel heading on open and returns to the opener on close. If you nest it inside 手帳, opening from the wall must open 手帳 too; a separate `<dialog>` avoids that and is preferred.
- **Wall footer.** With `credits` provided, the footer line 「書き順：KanjiVG（CC BY-SA 3.0） ›」 appears under the grid as a button or link with a ≥ 44 px target. Tapping it calls `credits()`. Remove nothing else from the wall.
- **README "Third-party data: KanjiVG".** Cover:
  - The 77 stroke guides other than 雨・土・水 are derived from KanjiVG `r20260714` (commit `d95a976…`, full hash), © Ulrich Apel, CC BY-SA 3.0, with links to the release page and the licence.
  - `src/strokes/kanjivg-k10.json` is a derivative licensed CC BY-SA 3.0 as a whole (share-alike); anyone redistributing it must keep the notice.
  - The changes made, copied from the JSON's `changes` field.
  - The unchanged sources in `vendor/kanjivg/` (with `COPYING` and `SOURCE.md`).
  - How to reproduce: `node scripts/kanjivg-import.mjs --fetch`, then `npm run kanjivg:import`, then `node scripts/kanjivg-import.mjs --check`.
  - The game's code and the hand guides in `src/strokes/hand.ts` are not covered by that licence.
- **`docs/assets.md`.** Add a "Third-party data" section or line that names the KanjiVG stroke data, the file, the licence and a pointer to the README section. Keep the existing art and audio sections unchanged.
- **Exclusions.** Do not change the stroke data, the importer or the scorer, and add no save fields. Do not touch `trial.ts`.

## 5. Verification

Write the tests first where practical (Vitest, beside the code).

**Unit tests:**
- The credits panel HTML contains the JSON `attribution` string exactly once, the licence name `CC BY-SA 3.0` and the §A.2 body lines, with the ruby stripped for comparison.
- Both links have `target="_blank"` and `rel` containing `noopener`, and their `href`s are the KanjiVG page and https://creativecommons.org/licenses/by-sa/3.0/.
- The panel text contains the trademark notice exactly, character for character (including the corner brackets and the full stops), and it appears once. The test compares against the string literal in the test file, not the exported constant, so a silent edit fails.
- No TypeScript source file contains the attribution string verbatim (a grep-style test over `src/**/*.ts`, excluding tests), so the notice has one source.
- `wallCells`/wall tests from step 07 still pass. A wall mounted with `credits` renders the footer; without `credits` it renders none.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "12 engineer" -- npm test
$R run --label "12 engineer" -- npm run check
$R run --label "12 engineer" -- npm run build
$R run --label "12 engineer" -- npm run content:check
$R run --label "12 engineer" -- node scripts/kanjivg-import.mjs --check
```

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`; script under `$(git rev-parse --git-common-dir)/orchestrator/step12-qa.mjs`; mobile Chromium (Pixel 7) and WebKit (iPhone 13); against `npm run preview` after `npm run build`; stop the server afterwards). Run at 390 × 844 and 320 × 568, with reduced motion on and off:
- Open 手帳 → おもいで → 「このゲームについて」. Check that the panel shows the notice, both links and the changes line, with no horizontal scroll and links at least 44 px tall. Check that `rel` includes `noopener` and `target` is `_blank`. Close with the button and with Escape, and check that focus returns to the row.
- In the same panel, check that the trademark notice is visible in full (no clipping at 320 × 568) and reads exactly as in the requirement above.
- Open 習字 → 字の かべ, tap the footer line, check that the same panel opens, close it, and check that the wall is still shown.
- Run once with furigana on and once with it off: ruby appears and disappears on 雨・土・水・字.
- No page errors in the console.

## 6. Completion criteria

- [ ] Contract C11 delivered: `openCredits()` returned by `mountNeighborhood`, `credits` passed to the adapter and the wall, おもいで last row 「このゲームについて」.
- [ ] The panel shows the JSON `attribution`, licence, both links (`target="_blank" rel="noopener"`) and the §A.2 copy; the wall footer opens it.
- [ ] The panel shows the provisional trademark notice verbatim (unit test and browser check above).
- [ ] README "Third-party data: KanjiVG" and the `docs/assets.md` line written, with the pinned tag, commit, licence, links and reproduction commands.
- [ ] Unit tests and the browser check pass on Chromium and WebKit at both sizes; `npm test`, `npm run check`, `npm run build`, `npm run content:check` and `kanjivg-import.mjs --check` pass (runlog IDs recorded).
- [ ] Index row 12 set to `done` with the commit hash; commit `Step 12: Credits and attribution`.

## 7. Execution record

### Execution record (engineer, 2026-12-03)

- **Built (test-first; red = runlog #700-era `credits.test.ts` run failing on the missing module).** `src/credits.ts` (`creditsHtml`, `mountCredits`, `trademarkNotice`, `kanjivgLinks`, `creditsCopy`), a separate `<dialog id="credits">` in `index.html`, おもいで last row `#open-credits`, `mountNeighborhood().openCredits()` (C11), `MinigameDeps.credits` passed through `brush-desk.ts` to `mountWall`, `main.ts` passes `() => { neighborhood.openCredits(); maskChrome(); }`. README "Third-party data: KanjiVG" and a `docs/assets.md` section. The `src/credits.test.ts` suite covers the attribution (once, escaped, never repeated in TS source), licence, A.2 lines in order, links, trademark notice verbatim, and wall footer with and without `credits`.
- **Checks (runlog):** npm test 745/745 (#738), check (#739), content:check (#740), kanjivg-import --check (#741); build (final run, last line above); browser QA `.git/orchestrator/step12-qa.mjs` Chromium Pixel 7 216/216 (#737), WebKit iPhone 13 216/216 (#736, run under `awake.sh`), both sizes, reduced motion on/off, furigana on/off, real mouse input.
- **Deviations / notes.**
  1. The JSON `attribution` reads "KanjiVG (http://kanjivg.tagaini.net). Copyright (C) 2009/2010/2011 Ulrich Apel. ... Creative Commons Attribution-Share Alike 3.0 Licence. https://creativecommons.org/...", not the sketch's 「KanjiVG © Ulrich Apel ・ CC BY-SA 3.0」. The panel shows the attribution verbatim, plus a line with the JSON `license` ("CC BY-SA 3.0") so the licence name is also shown.
  2. Leak guard: the panel names 雨・土・水, so `#credits` is added to the chrome mask roots (PD25). While a 雨 `write` card is hidden, the panel shows あめ (checked in the browser).
  3. The trademark notice contains kanji of the wider 80 (漢, 字, 検, 日, 本, 力 ...). A unit test asserts it holds no currently served kanji, so widening `servedKanji` to include one will fail it until the mask/notice conflict is resolved (see PD25 widening checklist; 字 is already on that list).
  4. Safari does not focus buttons on click and restores focus to the dialog underneath, so `mountCredits` remembers the last clicked button and refocuses it after close (deferred one tick). Found by the WebKit run.
  5. The KanjiVG home page returned HTTP 200, so https://kanjivg.tagaini.net/ is used.
- **Provisional copy:** all credits strings (heading, subheading, body, changes, link labels, 閉じる, row, footer, trademark notice) are provisional, awaiting user confirmation.

