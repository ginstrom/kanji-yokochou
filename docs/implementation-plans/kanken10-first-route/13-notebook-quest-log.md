# Step 13: 手帳 quest log UI

[Plan index](index.md) · [Design §4.5](../../designs/kanken10-first-route.md#45-手帳-as-a-quest-log) · [Appendix: 手帳 quest log copy](../../designs/kanken10-first-route-content.md#手帳-quest-log-copy-provisional)

## 1. Identity and objective

**Step 13 — 手帳 quest log UI.** Turn the `<dialog id="notebook">` into the quest log of design §4.5: render the entries from the pure `quests(progress, day)` (step 08), dispatch each tappable entry through a new `follow(target)` callback implemented in `main.ts`, show the 手帳 dot on both 手帳 buttons while any entry is `new`, and move the letter, replays and discoveries into a memories fold. Add the playtest-only「80字の ちず」 coverage page. After this step the whole route (plant → trial → result → errand → retry → pass → studio) is playable from 手帳 with no seeded state.

## 2. Requirements and context

- **R16.** 手帳 is a quest log. Entries are derived from progress and the day; nothing quest-related is stored. Four states `new`, `doing`, `tomorrow`, `done`. At most 4 open entries shown, a fold for further open entries and a fold for done entries. Every `new`/`doing` entry taps through to its place or activity. A dot on both 手帳 buttons while any entry is `new`. The quest log replaces the separate due-memo button (`#notebook-practice`) and any trial section, and keeps the promise, rank line, discoveries and replays.
- **R6.** The trial is reached as a 手帳 quest entry (start or resume).
- **R10.** The しゅくだい errand is a 手帳 quest entry leading to playable practice.
- **R1/R2, AC1.** The playtest 手帳 page shows 80 cells, each with four task marks.
- **AC8.** For each fixture state the log shows the promise, rank and up to 4 open entries at 320 × 568 without horizontal scroll; each tap lands on the right place, brush character, trial item or errand; the dot appears and clears with `new` entries; the save JSON gains no quest fields.
- **Preview isolation.** The quest log (and the rank line in 手帳) reads `progress.chapter`, never the preview `chapter()`. `?playtest&rank=9` adds no studio quest.

### Page layout, top to bottom (design §4.5)

Dialog width `min(100vw - 16px, 420px)`.

1. **Header.** 漢検手帳 and「閉じる」 (unchanged).
2. **Promise and rank, one compact block.** The promise「いつか、漢検１級に合格する。」 (existing `promise`), then「いまの修行 10級」 (existing `rankLabel(progress.chapter)`), with the collar stamp (`collarStamp()` from step 11) beside it once `badges["collar-10"]` is held. The teacher's letter moves out of this block into the memories fold.
3. **「いま やること」.** Up to 4 open entries (the first 4 open entries in `quests()` order).
4. **「ほかにも ◯こ」.** A `<details>` holding the remaining open entries; ◯ is their count. Hidden when there are none.
5. **「できたこと（◯）」.** A `<details>` of done entries in `quests()` order (reverse story priority, newest beat first), closed by default. Hidden when there are none.
6. **「おもいで」.** A `<details>` closed by default, containing: the teacher's letter (「せんせいの てがみ「ふでを もって おいで。まずは ごきんじょに ごあいさつ。」」), 「引っ越しを見る」 (`#replay-move-in`), 「むぎとの出会いを見る」 (`#replay-mugi`, hidden until `street.metMugi`), 「みつけた もの」 (discoveries list, hidden when empty, as today). Under `?playtest` only, the last row is「80字の ちず」.

When the open list is empty, 「いま やること」 shows「きょうは ここまで。また あそびに きてね。」.

At 320 px the promise block (~70 px) plus 4 rows (~60 px each) fit inside 568 px with the header; the folds scroll inside the dialog.

### Entry row

- `new`/`doing` rows: a full-width `<button type="button">`, min-height 52 px, grid of a 24 px icon and a text block. Accessible name = title + status (no extra hidden text needed beyond the chip text). A `›` (aria-hidden) marks them as tappable.
- `tomorrow` and `done` rows: plain `<li>` content, **not** buttons and not focusable; tapping does nothing and nothing looks broken. `tomorrow` rows are dimmed with a small moon mark; `done` rows carry the 花丸 stamp chip.
- Icon: `QuestIcon` → existing map pin art (`map_garden`, `map_park`, `map_paint`, `map_brush`, `map_studio`) scaled to 24 px with `image-rendering: pixelated`; `teacher` → `brush_teacher.png`; `letter` → reuse the existing letter visual (`.scene-letter` art or a pin-sized equivalent; implementer's choice, no new sprite).
- Text block: first line = state chip + title at 0.95rem; second = status at 0.82rem clamped to 2 lines (`-webkit-line-clamp: 2`).
- Chip copy (appendix): `new`「あたらしい」(warm) · `doing`「とちゅう」 · `tomorrow`「あしたね」(dimmed) · `done`「できた」.
- **Brush row.** The row body (a button) follows the entry's `target` (desk on the lowest-ranked character, as `quests()` already sets). Below/beside it, three chips 雨・土・水 from `entry.chips`, each its own ≥ 44 px button showing the next tier (「つぎは C」, or「S！」 when complete) that calls `follow({ brush: character })`. Chips must be sibling buttons, not nested inside the row button.
- Section headings and chips come from `questCopy` (C9); titles/status strings come from `QuestEntry` (already HTML with ruby). Do not re-author copy here.

### 手帳 dot

Both `[data-open-notebook]` buttons (map header and place toolbar) get class `has-new` (styled like the existing `.has-letter` dot in `src/neighborhood.css`, animated only under `prefers-reduced-motion: no-preference`) and `aria-label`「手帳（あたらしい ことが あるよ）」 while `hasNewQuest(progress, day)`; otherwise the class is removed and the `aria-label` is removed (the visible 手帳 text names the button). It is recomputed after every `persist()` and every `render()`, so starting the thing clears it immediately. It never reflects `tomorrow` entries.

## 3. Dependencies and prerequisites

Required steps: **08** (quest model), **12** (result and homework UI, which itself needs 07, 10, 11). Through them also 03, 05, 06.

Interfaces consumed (copied unchanged from the index):

**C9 — `src/quests.ts` (step 08)**

```ts
export type QuestId = "mugi" | "plant" | "sprout" | "park" | "paint" | "brush" | "memo" | "trial" | "homework" | "studio";
export type QuestState = "new" | "doing" | "tomorrow" | "done";
export type QuestTarget = { place: Place } | { brush: BrushCharacter } | { trial: "run" } | { trial: "errand" };
export type QuestIcon = "garden" | "park" | "paint" | "brush" | "studio" | "teacher" | "letter";
export interface QuestEntry { id: QuestId; state: QuestState; title: string; status: string; icon: QuestIcon;
  target: QuestTarget | null; chips?: { character: BrushCharacter; next: PracticeRank | "S" }[] }
export const questPriority: readonly QuestId[];   // mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush
export function quests(progress: Progress, day: number): QuestEntry[];   // open (doing→new→tomorrow, then priority), then done (reverse priority)
export function practiceQuest(progress: Progress, day: number): QuestEntry | null;
export function hasNewQuest(progress: Progress, day: number): boolean;
export const questCopy: { headings…; chips…; dotLabel: string; empty: string };
```

`title`/`status` are HTML (ruby on kanji). `target` is `null` for `tomorrow`/`done`. `parkScene(progress, day): SceneId | null` lives in `src/street.ts`. Trial `doing` status is「つづきから（{answeredCount+1}/8）」.

**C11 — `src/trial-view.ts` (steps 10, 12)**

```ts
export type TrialScreen = "auto" | "intro";
export function mountTrial(section: HTMLElement, deps: {
  current: () => Progress; persist: () => void; leave: () => void; day: () => number;
  soundOn: () => boolean; brush: (character: BrushCharacter, mode: BrushMode) => void;
}): { render(screen?: TrialScreen): void };
```

`index.html` has `<section id="trial-view" aria-labelledby="trial-title" hidden>`. `main.ts` routes `place === "trial"` to it. `"auto"`: active run → its current item (or rest card); `p.trial === null` and `trials[trialId].lastRun` present → result screen; else intro. `"intro"` forces the intro card (used by `follow({ trial: "run" })` when no run is active). The intro's「はじめる」 calls `startRun`.

**C12 — map, studio and collar (step 11)**

Sprites `art/collar_10.sprite.toml` (2 frames) and `art/stamp_hanamaru.sprite.toml` → `src/assets/sprites/collar_10.png`, `stamp_hanamaru.png`. Studio pin gets `data-new` while `badges["collar-10"] && homeDoor === null` (ribbon cleared by painting, Q2). `.scene-pup` gets class `has-collar` while the badge is held. `neighborhood.ts` exports `collarStamp(): string` (HTML for the 手帳 rank block).

**C13 — 手帳 (this step produces it)**

`mountNeighborhood` gains a `follow: (target: QuestTarget) => void` callback (replacing `reviewAvailable`) and a `day: () => number` getter. `main.ts` implements `follow`: `{place}` → `goTo`; `{brush: c}` → `chooseBrushCharacter` then `goTo("brush")`; `{trial:"run"}` → resume the active run or `trialView.render("intro")` on place `trial`; `{trial:"errand"}` → `startErrand` (or resume). Both `[data-open-notebook]` buttons get class `has-new` and `aria-label`「手帳（あたらしい ことが あるよ）」 while `hasNewQuest`. `#notebook-practice` is removed.

Also used: `coverage()` and `kanji10`, `tasks` from `src/curriculum.ts` (C3: `coverage(): Record<Kanji10, Record<Task, CellCoverage>>`, `CellCoverage = { exposure: boolean; practice: number; trial: number }`, exposure only on `read`); `startRun`, `startErrand`, `retryUnlocked` from `src/trial.ts`; `chooseBrushCharacter` from `src/brush.ts` (existing).

Existing code (inspected at `73e9f7e`): `src/neighborhood.ts` `mountNeighborhood(current, chapter, persist, visit, reviewAvailable, talkToMugi)` fills the notebook in the `[data-open-notebook]` click handler (`#notebook-rank`, `#notebook-practice`, `#replay-mugi`, `#notebook-discoveries`) and wires `#notebook-practice` to `visit("review")`. `index.html` holds the notebook markup (`.notebook-page`, `.notebook-letter`, `.notebook-level`, the `.choices.single` replay buttons, `.notebook-finds`). `main.ts` wires `#replay-move-in` and `#replay-mugi` by ID and calls `mountNeighborhood(() => progress, chapter, persist, goTo, () => !!nextReview(progress, day), talkToMugi)`.

## 4. Scope and implementation guidance

Files (all existing unless noted): `index.html`, `src/neighborhood.ts`, `src/neighborhood.css`, `src/main.ts`; optionally a small new pure helper (e.g. `src/notebook-layout.ts`) if you want to unit-test splitting entries into visible/more/done.

1. **Markup (`index.html`).** Restructure the dialog per the layout above: promise+rank block (with a slot for the collar stamp), a quest list container for「いま やること」, `<details>` for「ほかにも ◯こ」,「できたこと（◯）」 and「おもいで」. Keep the IDs `#replay-move-in`, `#replay-mugi`, `#notebook-discoveries`, `#notebook-rank`, `#notebook-promise` so existing wiring keeps working. Delete `#notebook-practice`. Headings and summary text with kanji carry ruby.
2. **Rendering (`neighborhood.ts`).** Replace the notebook fill in the opener handler with `renderNotebook()` that calls `quests(current(), day())`, splits open (`state !== "done"`) into first 4 + rest and done, and renders rows per the entry-row spec. Render on open and re-render if progress changes while open (e.g. `storage` event) — simplest: export `renderNotebook` and call it from `main.ts`'s `render()` when the dialog is open. Rank uses `progress.chapter`; collar stamp via `collarStamp()` when the badge is held.
3. **Dispatch.** One delegated click listener on the dialog: row buttons and brush chips carry `data-quest` / `data-brush` attributes; on click, `notebook.close()` first, then `follow(target)`. Do not dispatch for `tomorrow`/`done` items (they are not buttons).
4. **`follow` (`main.ts`).** Implement per C13:
   - `{ place }` → `goTo(place)` (for `review`, `goTo` already sets `activeReview` via `nextReview`).
   - `{ brush: c }` → `chooseBrushCharacter(progress.brush, c)`, then `goTo("brush")`.
   - `{ trial: "run" }` → if `progress.trial?.kind === "trial"`, go to place `trial` and `trialView.render("auto")`; otherwise go to place `trial` and `trialView.render("intro")` (the intro's「はじめる」 calls `startRun`). If `canVisit("trial")` is false, do nothing.
   - `{ trial: "errand" }` → if a practice run is active, resume it; otherwise `startErrand(progress, day)`, `persist()`, then show place `trial` with `render("auto")`.
   - Focus the destination heading and scroll to top, as `goTo` does today.
5. **Dot.** A `refreshNotebookDot()` in `neighborhood.ts` (or `main.ts`) applies `has-new` + `aria-label` to every `[data-open-notebook]`; call it at the end of `persist()` and `render()` in `main.ts`. CSS: reuse the `.has-letter::after` dot style for `.book-button.has-new::after`; its animation only under `prefers-reduced-motion: no-preference`.
6. **Remove the memo button.** Delete `#notebook-practice` and its handler; drop the `reviewAvailable` parameter. The `memo` quest (target `{ place: "review" }`) replaces it.
7. **「80字の ちず」 (playtest only).** Under `?playtest`, the last row of the memories fold is a button「80字の ちず」 that reveals (inside the dialog) a grid of 80 cells in `kanji10` order. Each cell shows the character (ruby per the global setting is not required on a reference grid, but keep the reading available as `title`/`aria-label`, e.g. from `ledger[k].kun`/`on`) and four task marks (よ / か / じ / す for read / write / order / count) each marked as none / exposure (read only) / practice / trial / both, from `coverage()`. It must fit 320 px without horizontal scroll (e.g. 8 columns). Pass whether playtest is enabled into `mountNeighborhood` (a boolean argument or getter; implementer's choice).
8. **Styles (`neighborhood.css`).** Dialog width `min(100vw - 16px, 420px)`; rows ≥ 52 px; chips; dimmed `tomorrow`; 2-line clamp; 44 px brush chips; folds scroll inside the dialog (`max-height` with `overflow:auto` on the dialog body).

**Invariants.** No new save fields (the dot and states are derived). Preview (`?rank=9`) changes neither entries nor the rank line. Furigana toggle still applies to everything except as R14 requires (not relevant here). All copy comes from `questCopy` / `QuestEntry`; do not invent strings except the「80字の ちず」 legend marks.

**Out of scope.** Quest rules themselves (step 08 — if a fixture result looks wrong, record it and fix in `quests.ts` only if it contradicts §4.5, noting the deviation); trial/result/errand screens (10, 12); studio ribbon and collar art (11).

## 5. Verification

### Unit tests (Vitest, test-first where logic exists)

- If you add a layout helper: splitting `QuestEntry[]` into first-4 / more / done, counts in headings, empty-list copy.
- A test that `quests()` output with and without a preview flag is identical is already in step 08; do not duplicate.

### Browser QA (Playwright, mobile Chromium Pixel 7 and WebKit iPhone 13, at 320 × 568 and 390 × 844)

Build and serve: `npm run build` then `npm run preview` (port 4173). Seed each fixture by writing the save JSON to `kanji-no-sanpo:save` (normal play, no `?rank`) and reloading. Script and screenshots under `$(git rev-parse --git-common-dir)/orchestrator/` (e.g. `notebook-browser-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`).

AC8 fixtures (same contents as step 08's file; `D` = fixture day; expected open order shown as visible-4 | more-fold, then done):

| F | State | Open (visible \| ほかにも) | Done |
| --- | --- | --- | --- |
| F1 | fresh | mugi(new) | — |
| F2 | met Mugi, stage choose | plant(new) | mugi |
| F3 | planted on D, day D | trial, park, paint, brush (new) \| sprout (tomorrow) | plant, mugi |
| F4 | planted on D, day D+1 (sprout) | sprout, trial, park, paint (new) \| brush | plant, mugi |
| F5 | F3 + `evidence.parkClosed` on D | trial, paint, brush (new), sprout (tomorrow) \| park (tomorrow) | plant, mugi |
| F6 | F3 + active trial run, 2 answered | trial (doing「つづきから（3/8）」), park, paint, brush \| sprout | plant, mugi |
| F7 | run 1 not passed on D, errand open, day D | homework, park, paint, brush (new) \| sprout, trial (tomorrow) | plant, mugi |
| F8 | F7 with `errand.done` | trial (new「もういちど うけられるよ」), park, paint, brush \| sprout | homework, plant, mugi |
| F9 | passed, chapter 9, `homeDoor` null | studio, park, paint, brush (new) \| sprout | trial, plant, mugi |
| F10 | everything done, no memo due, `lastReviewDay !== day` | empty copy | brush, paint, park, studio, trial, sprout, plant, mugi |

If step 08 recorded a different expected table, use step 08's (it owns the rules) and note the difference.

Checks at each fixture and viewport:

- Promise, rank and up to 4 open entries visible without horizontal scroll (`scrollWidth <= innerWidth`); entry order and chips match the table; folds present/hidden as expected; brush chips show the next tier.
- Tap each open entry (and each brush chip): the dialog closes and the pup lands on the right place, the brush desk with that character selected, the trial intro/current item, or the errand's first practice item.
- Dot: present with `aria-label`「手帳（あたらしい ことが あるよ）」 while a `new` entry exists (F1, F3, F8…); clears right after starting the thing (e.g. F1 → talk to Mugi; F8 → start the run); absent in F10.
- Furigana on and off: every status line stays within 2 lines (row height check).
- Keyboard: Tab reaches each row button and chip; Enter/Space toggles each `<details>`; `tomorrow`/`done` items are not focusable; each row button's accessible name contains its title and status.
- `?playtest` shows「80字の ちず」 with 80 cells × 4 marks and no horizontal scroll at 320 px; normal play does not show it.
- `?playtest&rank=9` at F3: no studio entry, rank line reads 10級.
- After all interactions, the saved JSON has no keys beyond the v3 shape (no quest fields).
- Full route with no seeded state (fresh save): plant → next day (playtest clock) → open trial from 手帳 → finish a run → homework from 手帳 → retry → pass → studio entry → paint door → studio entry done.

### Commands (via runlog)

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "13 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "13 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "13 engineer" -- npm run build
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "13 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/notebook-browser-qa.mjs"
```

## 6. Completion criteria

- [ ] 手帳 renders the §4.5 layout from `quests()`; `#notebook-practice` and `reviewAvailable` are gone.
- [ ] `follow(target)` implemented in `main.ts` for all four target kinds; dialog closes first.
- [ ] Dot (`has-new` + aria-label) on both buttons, derived after every `persist()`/`render()`.
- [ ] Playtest-only「80字の ちず」 with 80 × 4 marks (AC1 UI half).
- [ ] Browser QA passes for F1–F10 on Chromium and WebKit at both viewports, plus the full route from 手帳; screenshots saved.
- [ ] `npm test`, `npm run check`, `npm run build` pass (runlog IDs recorded below).
- [ ] Index row 13 set to `done` with the commit hash; commit `Step 13: 手帳 quest log UI`.

## 7. Execution record

### Execution record (engineer, step 13)

- Housekeeping commits first: a594f32 (log.md step 12 line), 9a7185f (unused trial `copy.done` removed).
- Built: `src/notebook-layout.ts` (+ test, red/green: `splitQuests`), notebook markup in `index.html`, `renderNotebook`/`refreshNotebook` and 80字の ちず in `src/neighborhood.ts`, styles in `src/neighborhood.css`, `follow()` plus dot refresh in `src/main.ts`. `mountNeighborhood(current, chapter, persist, visit, follow, talkToMugi, day, playtest)`; `reviewAvailable` and `#notebook-practice` are gone. The dot is refreshed at the end of every successful `persist()` and every `render()` (render split into `render` + `renderView`); an open dialog re-renders then.
- Rows carry `data-id`, `data-quest` (index into the rendered entries) and chips `data-brush`; one delegated click listener closes the dialog, then calls `follow`.
- Results: runlog #206 npm test (291 pass), #207 check, #208 build, #209 Chromium + #210 WebKit `notebook-browser-qa.mjs` (F1-F10 at 390 and 320: order, folds, chips, clamp with furigana on/off, no horizontal scroll, every tap-through landing, dot on/clear, memories, playtest 80x4 map, rank=9 preview, v3 save keys), #211 `notebook-route-qa.mjs` (fresh `?playtest` save, 手帳 only: mugi, plant, trial run 1, rest and resume from the doing entry, しゅくだい, retry with fresh variants, pass, studio door; Chromium and WebKit, both sizes). Screenshots: `.git/orchestrator/reports/kanken10/13/`.
- Input notes: WebKit used taps (`locator.tap`) throughout; strokes in WebKit (plant cover, trial writing) are synthetic touch-type pointer events, Chromium uses CDP touch. WebKit does not Tab to buttons by default, so there rows are checked as focusable native buttons; Tab traversal and Enter/Space on `<details>` were verified on Chromium only.
- Deviations/notes: (1) the "dot clears after starting" check uses F1 (greeting started) and F2 (seed chosen), because F8 still has park/paint/brush new, so its dot correctly stays on after the run starts. (2) The 2-line check compares `scrollHeight` to the clamped `clientHeight` (ruby makes line boxes taller than 2x line-height). (3) At 320x568 the promise block with furigana is tall, so about 2.5 rows show before the dialog scrolls (allowed: the dialog scrolls inside itself; promise font reduced to .95rem).
- For step 14: old browser QA scripts still reference `#notebook-practice` and will fail; use `notebook-browser-qa.mjs` / `notebook-route-qa.mjs` as the base.
