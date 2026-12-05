# Step 07: 習字 first-visit scene and its replay

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R10, R12), §2.4 (AC8), §4.7, §4.10 (Dialogue), §5.1, §5.4, Appendix A.2 (S0–S8) · [Feature record](../../features/natural-play.md)

**Intricate: yes** (the desk's open/persist path, single-save ending, replay routing in `main.ts`). Suggested tier: engineer opus, reviewer sonnet.

## 1. Identity and objective

**Step 07: 習字 first-visit scene and its replay.** The first time the 習字 desk opens on a save with no 習字 work, 先生 speaks six short pages (S1–S6) in the dialogue-card style, in place of the おけいこ card. The player pages through or skips with >>; the end sets `guide.shujiIntro` and opens the first card in one save. Existing players with 習字 work never see it unasked; their flag is set silently on their next desk visit, in the same save as the visit. The scene can be replayed from 手帳 思い出 (「先生の お話を 聞く」), which writes nothing and returns to where the player was.

After this step: AC8 holds in unit tests and in the browser. Step 10 consumes `teacherSceneShowing()` for its quiet gate.

## 2. Requirements and context

Restated from the design:

- **R10 First-visit scene.** The first time the desk opens on a save with no 習字 work, 先生 speaks six short pages in the dialogue-card style before the first card. They cover what the desk is for, the daily new kanji, ranks D→S, tracing up to C, どんぐり and the 字の 壁. It can be paged through or skipped with >>. It is seen once (`guide.shujiIntro`).
- **R12 Replay.** 先生's scene can be watched again from the 手帳's 思い出 section, beside 「むぎとの 出会いを 見る」.
- **AC8.** A fresh save's first desk visit shows 先生's six pages, then the first card. A reload after the scene, or a second visit, goes straight to the card. A save with 習字 work never shows it unasked. The 手帳 replay shows it again and returns to the 手帳.
- **§4.7 When.** `goTo("brush")` while `guide.shujiIntro` is not set and the save has no 習字 work (`srs.done === 0` and no `ranks.shuji` entry). Existing players with 習字 work skip it, and their flag is set silently on the first desk visit.
- **§4.7 Where.** In the desk, in place of the おけいこ card. The desk heading and tabs stay visible. The panel `#shuji-intro` uses the `mugi-dialogue` structure: a 先生 nameplate and the `brush_teacher` sprite at 2× (84 px) beside the text. One page per tap, with >> to skip.
- **§4.7 Illustrations.** The ladder page shows the existing `rank-medal` markup D C B A S in a row (`aria-hidden`, since the text says it).
- **§4.7 Next labels.** 次へ on pages 1–5. 「はじめる」 on page 6, or 戻る in a replay.
- **§4.7 Ending.** The last page or >> sets `guide.shujiIntro = true`. Then the desk opens the next card in the same single save as `shujiView.open` (one persist). Focus moves to the card heading.
- **§4.7 Reload mid-scene.** Starts again from page 1 (the flag is not set yet). There is no page index in the save.
- **§4.7 Replay.** 思い出 gains 「先生の お話を 聞く」, shown once `guide.shujiIntro` is set. It closes the 手帳 and opens the desk with the scene in replay mode. The last page reads 戻る and returns to where the player was, as `greetingReplay` does for Mugi. It writes nothing.
- **§4.10 Dialogue a11y.** One button per page; the >> skip is labelled 「会話を スキップ」. Every animation is skipped under reduced motion; no state is shown only by motion.
- **§5.4 Separate actions.** The desk's panel uses its own actions, `shuji-intro-next` and `shuji-intro-skip`, so Mugi's greeting handler does not see them.

**Copy (Appendix A.2, copy exactly; ruby written 字(よみ)).** S0–S7 come from `dialogue.ts` (step 06); S8 is static text in `index.html`.

| Key | Where | Copy |
| --- | --- | --- |
| S0 | nameplate | 先生(せんせい) |
| S1 | page 1 | ようこそ、習字(しゅうじ)の 教室(きょうしつ)へ。毎日(まいにち) 少(すこ)しずつ、字(じ)を 書(か)いて 覚(おぼ)えようね。 |
| S2 | page 2 | 新(あたら)しい 字(じ)は 1日(にち) 5つ。前(まえ)に 書(か)いた 字(じ)も、また 出(で)てくるよ。 |
| S3 | page 3 (ladder shown) | 上手(じょうず)に 書(か)けると、字(じ)の ランクが 上(あ)がるよ。D から 始(はじ)まって、一番(いちばん) 上(うえ)は S！ |
| S4 | page 4 | なぞって 書(か)くのは C まで。B からは、自分(じぶん)の 力(ちから)で 書(か)いてね。 |
| S5 | page 5 | どんぐりも、書(か)くと 増(ふ)えるよ。書(か)いた 字(じ)は 「字(じ)の 壁(かべ)」で 見(み)られるよ。 |
| S6 | page 6 | さあ、書(か)いてみよう！ |
| S7 | last-page button | はじめる |
| S8 | 手帳 replay button | 先生(せんせい)の お話(はなし)を 聞(き)く |

**Planner defaults in force.** PD4: the ladder illustration is on page 3 (index 2) only. PD6: the desk tabs stay visible and are `disabled` while the scene shows. PD7: view tests use stub containers or HTML strings (no jsdom). PD14: S8 is static ruby text in `index.html` (`#replay-teacher`), as `#replay-mugi` is.

**Shared constraints (from the index, apply here).**

- Language and a11y: Japanese UI copied from Appendix A; kanji carry ruby through `ruby()` (never hand-written `<rt>` in TS; `index.html` uses `<rt aria-hidden="true">` as its existing buttons do); `aria-label`s bare kanji; targets ≥ 44 × 44 px; fits 320 × 568, 375 × 667, 390 × 844 with no horizontal scroll; every new animation skipped under `prefers-reduced-motion: reduce`. No 6+ hiragana run unless allow-listed; every module that gains copy goes in `copyFiles` in `src/copy-check.test.ts`. No pup lines.
- Saves (D5): `saveVersion` stays 8; `guide` is optional and not progress; one `saveUnlessBehind` write per player action that changes something (`persist()` in `main.ts`); the replay writes nothing. Two-tab rules unchanged.
- Tests: test-first with Vitest (`npm test`, environment `node`), beside the code, `memoryStorage()`, explicit days and seeds, fixtures from `src/test-support/fixtures/saves.ts` built by the game's own actions. Record a red run before green where practical. End with `npm test`, `npm run check`, `npm run content:check` green.
- Branch `natural-play` in `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`; one commit `Natural play 07: 習字 first-visit scene`; no attribution trailers; do not push.

## 3. Dependencies and prerequisites

- **Step 01 (C1), consumed.** In `src/progress.ts`: `interface Guide { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }`, `Progress.guide?: Guide`, and `setGuideFlag(p: Progress, flag: "shujiIntro" | "notebookIntro"): boolean` (true when it changed; the caller persists once).
- **Step 06 (C6), consumed.** In `src/dialogue.ts`:

  ```ts
  export type Speaker = "mugi" | "pup" | "teacher";
  export interface Line { speaker: Speaker; line: string }
  export const teacherIntro: readonly Line[];             // S1–S6, all speaker "teacher", ruby HTML
  export const teacherCopy: { name: string; start: string; back: string };  // S0 先生(せんせい), S7 はじめる, 戻(もど)る
  export interface DialogueOpts {
    last: string;                                  // the last page's next label
    pupLabel: string;                              // the pup's nameplate
    illustration?: string;                         // HTML inserted (aria-hidden) above the line
    actions?: { next: string; skip: string };      // data-action values; default "dialogue-next" / "dialogue-skip"
  }
  export function dialogueCard(script: readonly Line[], index: number, opts: DialogueOpts): string;
  ```

  Nameplates: teacher `teacherCopy.name`. Non-last pages say `次(つぎ)へ`. The skip button keeps `aria-label="会話を スキップ"` and `>>`. The `teacher` sound cue plays nothing.
- If either is not yet in the tree, stop and report; do not re-implement them here.

**Produced (C7, copy unchanged from the index).**

```ts
// minigames/shuji.ts (pure)
/** The scene is due: no flag, no 習字 work (srs.done === 0 and no ranks.shuji entry). */
export function shujiIntroDue(p: Progress): boolean;
```

- Desk markup gains `<section id="shuji-intro" class="shuji-intro" hidden>` in place of the おけいこ card (card and wall hidden while it shows; heading visible; tabs visible and `disabled`, PD6). It renders `dialogueCard(teacherIntro, page, { last, pupLabel, illustration, actions: { next: "shuji-intro-next", skip: "shuji-intro-skip" } })`; page 3 (index 2) has the ladder illustration: five `<span class="rank-medal">` D C B A S in a row, `aria-hidden="true"` (PD4). `last` is `teacherCopy.start`, or `teacherCopy.back` in a replay. Each page tap shows the next page and focuses its button.
- **Arrival.** `goTo("brush")` (and quest `follow`) with `shujiIntroDue(p)`: `place = "brush"` is persisted once and the scene shows from page 1; no card is opened. Without `shujiIntroDue` and no flag: `setGuideFlag(p, "shujiIntro")` and `shujiView.open(target)` in the **same** single persist. With the flag: unchanged.
- **Ending.** Last page or >> (not a replay): `setGuideFlag(p, "shujiIntro")` and the desk opens the next card through the same path as `shujiView.open("study")`, one persist in total; focus `#card-heading`. A reload mid-scene restarts at page 1.
- **Replay.** `#replay-teacher` (index.html, in 思い出 beside `#replay-mugi`, text S8 `先生(せんせい)の お話(はなし)を 聞(き)く`), shown once `guide.shujiIntro` is set. It closes 手帳 and shows the desk with the scene in replay mode (main.ts view state `teacherReplay: number | null`, like `greetingReplay`); `progress.place` is not changed and nothing is written. The last page (戻る) or >> ends it and returns as `returnFromReplay` does (focus the visible 手帳 button, restore scroll).
- **Showing signal.** `main.ts` exposes, for step 10, `const teacherSceneShowing = (): boolean` true while the scene (first visit or replay) is on screen.

Step 10 (C10) relies on `teacherSceneShowing` and on `#replay-teacher` being toggled in `renderNotebook`.

## 4. Scope and implementation guidance

**Inspected code (at `8a90822`).**

- `src/main.ts`:
  - `goTo(place, target = "study")` (≈ line 607): sets `place`, `mapOpen = false`, then `if (place === "brush") shujiView.open(target); else persist();`, then `render()` and focuses `#brush-title`. `shujiView.open` persists exactly once (via `okeiko.open` → `deps.persist()`).
  - `follow(target)`: `{ brush: "study" | {focus…} }` routes to `goTo("brush", …)`; quest rows and the ずかん kanji row reach the desk this way. A `{ focus }` target on a due save shows the scene first (the target is dropped; the end opens `"study"`). Note this in the execution record if you choose otherwise.
  - `greetingReplay: number | null`, `showGreeting(index)` (writes nothing when replaying), `returnFromReplay()` (re-render, focus the visible `[data-open-notebook]`, restore `replayScroll`), and the `replayMugi` click handler (≈ line 930: save `replayScroll`, close 手帳, set the replay, scroll to top). Model `teacherReplay` and `#replay-teacher` on these.
  - `renderView()`: `brushing = !onMap && !conversationReplay && progress.place === "brush"`; `desk.hidden = opening || !brushing`; `if (brushing) { shujiView.render(); return; }`. The replay must show the desk even though `progress.place` may be anything: treat `teacherReplay !== null` like a brushing render (and hide the lane, map, garden), without touching `progress.place`. `toolbarNotebook.hidden = conversationReplay` hides the toolbar's 手帳 during Mugi's replay; do the same for the teacher replay, and make the back button (`backToMap`) read 戻る and end the replay, as `showMap()` does for `greetingReplay`.
- `src/brush-desk.ts`: `deskTemplate()` (markup with copy keys, `#okeiko-card`, `#kanji-wall`, `.desk-tabs`, `img.desk-teacher` from `brush_teacher.png`); `mountDesk(desk, okeiko, deps, playable)` returns the `MinigameView` (`render`, `open`, …). Add the `#shuji-intro` section and the panel's render, page and click handling here. The 84 px teacher sprite sits beside the text (reuse the imported `teacher` asset).
- `src/minigames/shuji.ts`: `createOkeiko` — `open(target)` always ends with `deps.persist()`; `show()` (the render path) opens the next card and persists when none is open. **Pitfall:** while the scene shows, the desk's render must not call `okeiko.show()` (it would open a card and persist). The intro panel must take the card's place before `show()` runs.
- `src/neighborhood.ts` `renderNotebook()`: `greetingReplay.hidden = !state.street.metMugi;` — add `#replay-teacher` the same way: `hidden = !state.guide?.shujiIntro`.
- `index.html` line ≈ 96: `<button type="button" id="replay-mugi" hidden>むぎとの <ruby>出会<rt aria-hidden="true">であ</rt></ruby>いを <ruby>見<rt aria-hidden="true">み</rt></ruby>る</button>` — add `#replay-teacher` beside it with S8 in the same markup style, `hidden` by default.
- `src/copy-check.test.ts` `copyFiles`: already lists `index.html`, `src/main.ts`, `src/neighborhood.ts`, `src/dialogue.ts`. Add `src/brush-desk.ts` and `src/minigames/shuji.ts` if this step adds any copy string to them (prefer keeping all scene copy in `dialogue.ts`).

**Proposed changes.**

1. `shujiIntroDue(p)` in `src/minigames/shuji.ts` (pure): `!p.guide?.shujiIntro && p.srs.done === 0 && Object.keys(p.ranks.shuji ?? {}).length === 0`.
2. Desk view: an intro state (`page: number | null`, `replay: boolean`) exposed through the desk's view API (for example `showIntro(replay: boolean)` and `introShowing()`; names are the engineer's choice, contracts above are what is fixed). While showing: `#shuji-intro` visible with `dialogueCard(…)`, `#okeiko-card`, `#kanji-wall` and `#okeiko-queue` hidden, tabs `disabled`, heading visible. Clicks on `[data-action="shuji-intro-next"]` advance (focus the new page button) or, on the last page, end; `[data-action="shuji-intro-skip"]` ends. The end calls back into `main.ts` (first visit: flag + open + render + focus `#card-heading`; replay: end replay and return).
3. `main.ts`:
   - `goTo("brush")`: if `shujiIntroDue(progress)`, `persist()` once and show the scene from page 1 (no `shujiView.open`); else if `!progress.guide?.shujiIntro`, `setGuideFlag(progress, "shujiIntro")` then `shujiView.open(target)` (its one persist writes both); else unchanged.
   - A render of the desk while `shujiIntroDue(progress)` (for example after a reload with `place === "brush"`) shows the scene from page 1 and opens no card.
   - First-visit end: `setGuideFlag(progress, "shujiIntro")`, then `shujiView.open("study")` (one persist total), `render()`, focus `#card-heading`.
   - `teacherReplay` view state plus the `#replay-teacher` handler: save `replayScroll`, `notebook.close()`, start the replay at page 0, `window.scrollTo(0, 0)`, render, focus the page button. End: clear it and `returnFromReplay()`. Writes nothing (no `persist`, no change to `progress`). An adopted save from another tab during the replay leaves it running (it reads nothing from the save but the pup name).
   - `export`/module-level `const teacherSceneShowing = (): boolean` — true while the first-visit scene or the replay is on screen.
   - Speech: stop `speechSound` on entering and leaving the scene; the teacher cue plays nothing (step 06), so no sound call is needed.
4. `neighborhood.ts`: toggle `#replay-teacher` in `renderNotebook`.
5. `index.html`: the `#replay-teacher` button.
6. CSS (`src/style.css` or the desk's stylesheet): `.shuji-intro` layout with the 84 px sprite beside the `mugi-dialogue` card and the medal row; fits 320 px; no animation (or reduced-motion gated).

**Invariants.** No page index in the save. The replay never writes. Mugi's greeting handler (`dialogue-next` / `dialogue-skip`) is unaffected. `saveVersion` unchanged. Two-tab rules unchanged.

**Exclusions.** The first rank-up note (step 08); the 手帳 attention and intro (step 10); README (step 11). Do not change `dialogue.ts` beyond what step 06 delivered (report a gap instead).

## 5. Verification

**Unit tests (red first), beside the code.**

- `src/minigames/shuji.test.ts` (or a new `shuji-intro.test.ts`): `shujiIntroDue` is true for a fresh street-open save (`currentSaves` with the street open); false with `guide.shujiIntro`; false with `srs.done > 0`; false with any `ranks.shuji` entry.
- Desk/view tests over stub containers or HTML strings (PD7): the intro panel's HTML has six pages with S1–S6 text (plain-text compare), 次へ on pages 1–5, はじめる on page 6 and 戻る in replay; the ladder (five `.rank-medal`, `aria-hidden="true"`) only on page 3; the actions are `shuji-intro-next`/`shuji-intro-skip`; tabs `disabled` while it shows.
- Flow tests with a counted `persist` (and `memoryStorage()` where the real save path is used): arrival on a due save persists `place` exactly once and opens no card (`brush.study` / session current unchanged); ending sets `guide.shujiIntro` and opens a card with exactly **one** persist; a non-due save without the flag gets the flag in the same single persist as `open`; a save with the flag is unchanged; reading the save back after arrival (reload mid-scene) is still due, so the scene starts at page 1; replay makes zero persists and leaves `progress` deep-equal; `teacherSceneShowing()` is true during the scene and the replay, false otherwise. If parts of this live in `main.ts` and cannot be unit-tested, extract the decision into a pure helper (for example `briefArrival(p): "intro" | "flagAndOpen" | "open"`) and test that, and cover the rest in the browser check.
- `copy-check.test.ts` and `ruby-aria.test.ts` pass with any new files listed.

Commands (through runlog):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 07 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 07 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 07 engineer" --timeout 300 -- npm run content:check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 07 engineer" --timeout 300 -- npm run build
```

**Browser check.** Script `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step07-qa.mjs`, Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, patterned on `river-step09-qa.mjs` (device matrix, blank-page preflight that aborts WebKit with exit 3, `writes()` save counter, saves injected into `localStorage`). Build saves in Node through a vite lib bundle as `reports/river-fishing/step09-build.mjs` does, with `root` set to `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`. Serve with `npm run build && npm run preview -- --port 4174 --strictPort` (or another free port, **never 4173**); stop the server you started. Run as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node /Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step07-qa.mjs`. Matrix: Pixel 7 Chromium and iPhone 13 WebKit, 390 × 844 and 320 × 568, furigana on and off, reduced motion on. Evidence (screenshots, JSON) under `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/reports/natural-play/`.

Checks:

1. Fresh street-open save with no 習字 work: open the desk from the map pin and from the 手帳 習字 row; the scene shows page 1 (先生 nameplate, sprite, S1), no card; exactly one save written on arrival; tabs disabled; page through: 次へ ×5, page 3 shows the medals, page 6 says はじめる; tapping it shows a card, focus on `#card-heading`, exactly one more save, `guide.shujiIntro === true` in storage.
2. Same save, tap >> on page 2: card shows, one save, flag set.
3. Reload mid-scene (page 4): the scene shows page 1 again. Reload after the scene, and a second visit from the map: straight to the card.
4. A save with 習字 work (`srs.done > 0`, no flag): the desk opens straight to the card; the flag is set in that same single save.
5. Replay: open 手帳 → 思い出 → 「先生の お話を 聞く」 (hidden before the flag, visible after): the 手帳 closes, the scene shows with replay labels (page 6 says 戻る); tap through or >>: returns to the page the player was on, focus on the visible 手帳 button; zero saves written during the replay; `progress.place` unchanged in storage.
6. No horizontal scroll and all buttons ≥ 44 × 44 px at 320 × 568; no page errors.

## 6. Completion criteria

- [x] `shujiIntroDue` and the scene, arrival, ending, silent flag and replay behave as in C7; unit tests red then green.
- [x] Exactly one persist on arrival, one on ending, one on a non-due first visit; zero during a replay (unit and browser evidence).
- [x] `#replay-teacher` in `index.html` with S8, toggled in `renderNotebook`.
- [x] `teacherSceneShowing()` available in `main.ts` for step 10.
- [x] Copy matches Appendix A exactly; any new copy file is in `copyFiles`.
- [x] `npm test`, `npm run check`, `npm run content:check`, `npm run build` green (runlog IDs recorded).
- [x] Browser check passes on Chromium and WebKit at both sizes, furigana on/off, reduced motion on (counts recorded; a WebKit preflight abort is recorded as environment).
- [x] Commit `Natural play 07: 習字 first-visit scene` on `natural-play`, no trailers; index row 07 updated with status and hash; log.md line added.

## 7. Execution record

**Engineer, 2026-12-05 (opus).** Built on `64f309f`; baseline `npm test` #2295 1800 passed (69 files).

- `shujiIntroDue` and a DOM-free scene controller `createShujiIntro(deps, okeiko)` (`page`, `replaying`, `showing`, `arrive`, `resume`, `replay`, `next`, `skip`, `stop`; `IntroStep` = `"page" | "opened" | "replayEnded"`) in `src/minigames/shuji.ts`. `shuji.mount` now returns `DeskView` (`MinigameView` + `replayIntro(done)`, `stopIntro()`, `introShowing()`); `shuji` is `satisfies Minigame`.
- `src/brush-desk.ts`: `introLadder`, `introCard(page, replay, pupLabel)` (all copy from `dialogue.ts`), `#shuji-intro` section (84 px `brush_teacher` beside the card; the 42 px heading sprite is hidden while it shows), `renderIntro()` (queue, wall, card, rest, empty, gallery, toast hidden; tabs `disabled`; never calls `okeiko.show()`). `open(target)` calls `intro.arrive()` first; `render()` calls `intro.resume()` first. Hiding the desk drops the page (MutationObserver), so the next arrival starts at page 1.
- `src/main.ts`: `teacherReplay` view state, `#replay-teacher` handler, `endTeacherReplay()`, `showMap()` ends a teacher replay (戻る), `export const teacherSceneShowing = (): boolean => !desk.hidden && shujiView.introShowing()`. `goTo`/`follow` unchanged: the desk's `open` does the arrival decision.
- `index.html` `#replay-teacher` (S8) after `#replay-mugi`; `renderNotebook` toggles it on `guide.shujiIntro`. CSS in `src/neighborhood.css` beside the dialogue styles; no animation (the S medal's existing shine is already reduced-motion gated).

Tests: `src/minigames/shuji-intro.test.ts` (17). Red #2296 (14 failed: missing exports) and #2299 (3 failed: wiring), green #2298/#2301. Full verification at the committed head is in the plan log.

Deviations: (1) `teacherReplay` in `main.ts` is a boolean; the page index lives in the desk's controller for both modes (one owner of the page). (2) A `{ focus }` or `wall` target on a due save is dropped; the scene's end opens おけいこ (`"study"`), as the task file suggested. (3) The flow tests drive the controller with `createOkeiko` and the real save path (`memoryStorage`), not `main.ts`; tabs-disabled is covered in the browser. Correction (review round 1): `teacherSceneShowing` is not exercised by the browser script, only by a source-pattern test in `shuji-intro.test.ts`; step 10 carries the behavioural check. (4) No copy added to `brush-desk.ts`/`shuji.ts`, so `copyFiles` is unchanged.

Browser: `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step07-qa.mjs` (saves from `reports/natural-play/step07-build.mjs`), runlog #2304: 360/360 on Pixel 7 Chromium and iPhone 13 WebKit, 390x844 and 320x568, furigana on/off, reduced motion on (plus motion on at 390 furigana on); WebKit preflight passed. Evidence `reports/natural-play/step07-results.json` and `step07-*-page1/page3/replay.png`.

For step 10: `teacherSceneShowing` is exported from `main.ts`; `#replay-teacher` is toggled in `renderNotebook`.

**Review round 1 (reviewer opus): clean.** All five decisions accepted. Follow-ups done in the review commit: (1) `.desk-tab:disabled` is dimmed in the desk palette (`src/style.css`), since the disabled tabs looked enabled during the scene; (2) the execution record corrected above (`teacherSceneShowing` has only a source-pattern test) and a carried note added to `10-notebook-attention.md`; (3) accepted nit, not fixed: a player with 習字 work who reloads on the desk (render path, no `open`) gets `guide.shujiIntro` only on the next desk visit through `open`. Verification at the review commit is in the plan log.

