# Step 10: 手帳 attention and first open

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R13–R16, R18), §2.4 (AC10, AC11), §4.9, §4.10, §5.1, §5.6, §8 (D6, D7), Appendix A.3 · [Feature record](../../features/natural-play.md)

**Intricate: yes** (the R15 quiet gate spans main's state, a save on opening a dialog, two tabs). Suggested tier: engineer opus, reviewer opus.

## 1. Identity and objective

**Step 10: 手帳 attention and first open.** The 手帳 dot means "something you have not seen" (D6). When a new attention key appears that the page has not wiggled for, the visible 手帳 button flashes and wiggles once, 600 ms after the screen settles, unless a quiet time applies (R15). Opening the 手帳 marks every current key as seen in one save. The first time the 手帳 opens, a short explanation (N1–N3) sits above 「今 やる こと」 with a 「わかった」 button; it is never shown again once dismissed or once the dialog closes.

After this step AC10 and AC11 hold in the browser on both engines.

## 2. Requirements and context

Restated from the design:

- **R13 Attention.** When an open `new` entry appears whose attention key the player has not yet seen in the 手帳, the visible 手帳 button flashes and wiggles once, about 1 s, after the screen settles. It does not repeat for the same keys until the page reloads.
- **R14 Seen.** Opening the 手帳 marks every current `new` key as seen (`guide.notebookSeen`), in one save. The dot shows unseen keys only (D6).
- **R15 Quiet times.** No attention plays during onboarding, the move-in, Mugi's greeting, the opening before the street opens (`isStreetOpen` false), 先生's scene, an open dialog, or under reduced motion. Under reduced motion the dot still shows.
- **R16 First open.** The first time the 手帳 opens, a short explanation sits at the top of the page with a 「わかった」 button. It is seen once (`guide.notebookIntro`), set on 「わかった」 or when the dialog closes.
- **R18 Accessibility.** Keyboard and screen-reader use stay complete. Every animation is skipped under `prefers-reduced-motion: reduce`; no state is shown only by motion. The wiggle is a visual extra: its text equivalent is the dot's existing aria label.
- **D6.** Dot = unseen new keys, cleared by opening (not "any `new` entry"). 「今 やる こと」 still lists everything open.
- **D7.** The wiggle starts only once `isStreetOpen` is true (after the opening plant is in).
- **Design §4.9, restated.**
  - **Unseen** = `attentionKeys(p, day)` − `(p.guide?.notebookSeen ?? [])` (step 09's `unseenKeys`).
  - **Dot.** `.has-new` follows `unseen.length > 0`, not `hasNewQuest`. The dot's aria label (`questCopy.dotLabel`, bare kanji) is unchanged. `hasNewQuest` stays exported.
  - **Wiggle.** `refreshNotebook` adds `.attention` to the visible 手帳 button when `unseen` has a key not in the page's in-memory `wiggled` set, R15 allows it, and the button is visible. It plays 600 ms after the render, once; the keys then go into `wiggled`. Animation: a 900 ms keyframe, background flash to the dot colour and back twice, and rotate ±8° for 3 cycles, ending at rest. `.attention` is removed on `animationend`. `@media (prefers-reduced-motion: reduce)` disables it; the dot still shows.
  - **Opening.** `guide.notebookSeen` becomes the current `attentionKeys` (which also prunes old keys), saved with one persist. The dot clears.
  - **First open.** When `guide.notebookIntro` is not set, a `.notebook-intro` block sits above 「今 やる こと」 with N1–N3 and a 「わかった」 button. 「わかった」 hides it, sets the flag and persists. Closing the dialog also sets the flag. Focus goes to the intro's first line (`tabindex="-1"`) when shown, else as today.
  - **Speaker.** The block is narration with no speaker (the 手帳 is the pup's own). No pup line is added; `pup-voice.test.ts` needs nothing.
- **Copy (Appendix A.3, exact; step 09 puts it in `questCopy.intro`).** N1 この 手帳(てちょう)には、今(いま) やる ことが 書(か)いて あるよ。 · N2 タップすると、その 場所(ばしょ)へ 行(い)けるよ。 · N3 新(あたら)しい お知(し)らせが 来(く)ると、手帳(てちょう)が 動(うご)くよ。 · N4 わかった. Dot aria (existing, kept): 手帳（新しい ことが あるよ）.
- **AC10.** When a new errand appears, the 手帳 button wiggles once. Opening the 手帳 clears the dot. Tomorrow's 習字 entry wiggles it again once. Nothing wiggles under reduced motion or while the opening is in progress.
- **AC11.** The first 手帳 open shows the explanation. After 「わかった」 or closing, it never shows again, including after a reload.
- **Planner defaults.** PD12: seen-marking on open and the intro flag are two separate actions, one persist each. PD15: the R15 gate reaches `neighborhood.ts` as a `quiet` callback parameter (C10). PD7: view tests use stub containers or fake timers; there is no jsdom.

## 3. Dependencies and prerequisites

- **Step 01 (C1, consumed)** — `src/progress.ts`:
  ```ts
  export interface Guide { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }
  interface Progress { /* every existing field */ guide?: Guide }
  export const guideSeenCap = 64;
  export function sanitizeGuide(value: unknown): Guide | undefined;
  /** Sets a one-time flag. True when it changed (the caller persists once). */
  export function setGuideFlag(p: Progress, flag: "shujiIntro" | "notebookIntro"): boolean;
  /** Replaces `guide.notebookSeen` with `keys` (deduplicated, order kept, capped to the last guideSeenCap). True when it changed. */
  export function markNotebookSeen(p: Progress, keys: readonly string[]): boolean;
  ```
  `guide` is not progress: `isBehind` ignores it.
- **Step 07 (C7, consumed)** — `src/main.ts` exposes `const teacherSceneShowing = (): boolean`, true while 先生's scene (first visit or replay) is on screen. `index.html` has `#replay-teacher` in 思い出 beside `#replay-mugi`; step 07 already sets its visibility (`guide.shujiIntro`) in `renderNotebook`. Do not move it.
  - **Carried from step 07 review.** `teacherSceneShowing()` has only a source-pattern test so far (`src/minigames/shuji-intro.test.ts`); nothing has exercised it behaviourally. This step must: the browser check confirms no wiggle while 先生's scene shows, both on a first visit and in the 手帳 replay, and that a withheld key wiggles after the scene ends.
- **Step 09 (C9, consumed)** — `src/quests.ts`:
  ```ts
  /** One stable key per open `new` entry of quests(p, day), in list order (design §4.9). */
  export function attentionKeys(p: Progress, day: number): string[];
  /** attentionKeys minus p.guide?.notebookSeen. */
  export function unseenKeys(p: Progress, day: number): string[];
  export const questCopy: { /* existing */ intro: { lines: readonly [N1, N2, N3]; ok: string /* N4 わかった */ } };
  ```
  Keys: mugi/plant/paint/studio/shop → id; sprout → `sprout`; park → `park:1` / `park:2`; brush → `brush@{day}`; garden → `garden@{day}:water` or `:ripe`; memo → `memo@{day}`; trial → `trial:{runs}`; homework → `homework@{errand.createdOn}`; river → `river:buy-rod` / `river:try`.
- **Produced here (C10, copied unchanged from the index):**
  - `mountNeighborhood(…, placeFront = () => {}, quiet: () => boolean = () => false)`: `quiet` is main's R15 gate (onboarding step shown, `!introSeen` or move-in replay, Mugi's greeting or its replay, `!isStreetOpen(p.garden)`, `teacherSceneShowing()`, any `dialog[open]`, reduced motion).
  - Dot: `[data-open-notebook]` gets `.has-new` and the existing aria label when `unseenKeys(p, day).length > 0` (not `hasNewQuest`).
  - Wiggle: in `refreshNotebook`, when an unseen key is not in the in-memory `wiggled` set and `!quiet()`, schedule (600 ms, one pending timer) adding `.attention` to the visible 手帳 button (re-checking `quiet()` then); add those keys to `wiggled`; remove `.attention` on `animationend`. CSS keyframe 900 ms (flash to the dot colour twice, rotate ±8° three cycles); none under reduced motion.
  - Open: `markNotebookSeen(p, attentionKeys(p, day))` and one `persist()` when it changed; the dot clears.
  - First open: `<div id="notebook-intro" class="notebook-intro" hidden>` above 「今 やる こと」 in `index.html` with N1–N3 (first line `tabindex="-1"`, focused when shown) and `<button type="button" data-notebook-intro-ok>` N4. Shown while `!guide.notebookIntro`. わかった hides it, `setGuideFlag(p, "notebookIntro")`, one persist, focus the first quest row or the heading. Closing the dialog while it shows does the same flag and persist.
  - `#replay-teacher` visibility (`guide.shujiIntro`) is set in `renderNotebook` (step 07 adds the line).
- **Existing code (inspected at `8a90822`).**
  - `src/neighborhood.ts` `mountNeighborhood(current, chapter, persist: () => void, visit, follow, talkToMugi, day, playtest, placeFront = () => {})` (around line 109). `refreshNotebook()` (around line 382) toggles `.has-new` from `hasNewQuest` on every `[data-open-notebook]` and sets/removes `aria-label` from `questCopy.dotLabel` (tags and `<rt>` stripped), then re-renders the page if open. The opener click handler (around line 392) calls `renderNotebook()` then `notebook.showModal()`. `renderNotebook()` (around line 357) builds the title, rank, quest lists and folds, 思い出 visibility, and restores focus. The notebook `click` handler routes `[data-quest]` rows to `follow`.
  - `src/main.ts`: `mountNeighborhood(() => progress, chapter, persist, goTo, follow, talkToMugi, () => day, testEnabled, (spot) => gardenView.pickFront(spot))` (around line 161). `persist()` calls `saveUnlessBehind` (may adopt and `render()`), then `neighborhood.refreshNotebook()`. `render()` = `renderView()` + `refreshNotebook()` + `maskChrome()`. `renderView` computes `onboardingStep(progress, chapters, noneOwned)` (skipped while `replayingMoveIn`), `opening = !progress.introSeen || replayingMoveIn`, `greetingReplay !== null` (Mugi replay); Mugi's live greeting is `progress.street.greetingLine !== null && !progress.street.metMugi`. `isStreetOpen` is in `src/street.ts`. main also adds its own opener click listener (`notebookOpener`, `maskChrome`) after the neighborhood's.
  - `index.html` lines ~70–110: `<dialog id="notebook">`, `#quest-now-title`, `#quest-list`, `#quest-empty`, the folds, `#notebook-memories` with `#replay-move-in` and `#replay-mugi`. Two `button.book-button[data-open-notebook]` (map and place toolbars).
  - `src/neighborhood.css` line ~779: `.book-button.has-new::after` (the red dot). Reuse its colour for the flash.

## 4. Scope and implementation guidance

Paths: `src/neighborhood.ts`, `src/neighborhood.css`, `src/main.ts`, `index.html`, tests beside them (a new `src/notebook-attention.test.ts` or additions to an existing neighborhood/notebook test). Proposed, not inspected: how you split a small pure helper out (e.g. a `shouldWiggle(unseen, wiggled)` function) is your choice; keeping the decision logic pure and the DOM part thin makes the tests easy.

1. **Signature.** Add `quiet: () => boolean = () => false` after `placeFront`. Keep every existing parameter and its order.
2. **Dot.** In `refreshNotebook`, compute `unseen = unseenKeys(current(), day())`; drive `.has-new` and the aria label from `unseen.length > 0`. Keep `hasNewQuest` exported (tests still use it); `neighborhood.ts` stops importing it if unused.
3. **Wiggle.** Keep `wiggled: Set<string>` and one pending timer in the mount closure. When `unseen` has a key not in `wiggled` and `!quiet()`: if no timer is pending, start a 600 ms timer. When it fires: re-read `unseen` and `quiet()`; if still not quiet and some key is new, add all current unseen keys to `wiggled`, and add `.attention` to the `[data-open-notebook]` whose `getClientRects().length > 0` (do nothing if none is visible, and do not consume the keys then). Remove `.attention` on that button's `animationend` (a `{ once: true }` listener); restarting is not needed because a key set wiggles once. Keys seen while quiet are not added to `wiggled`, so they wiggle when the quiet time ends (for example, the first wiggle comes when the street opens, D7). Under reduced motion `quiet()` is true, so no class is ever added; the CSS override is the second guard.
4. **CSS.** A `@keyframes notebook-attention` of 900 ms on `.book-button.attention`: background flashes to the dot colour and back twice and the button rotates ±8° three cycles, ending at rest (`transform: none`). Add `@media (prefers-reduced-motion: reduce) { .book-button.attention { animation: none; } }`. The animation must not change layout (transform only, no size change).
5. **Open.** In the neighborhood's opener click handler, before `renderNotebook()`: `if (markNotebookSeen(p, attentionKeys(p, day()))) persist();`. One persist. The dot clears because `persist()` → `refreshNotebook()` (or call it yourself if `persist` did not run). Note that `persist()` may adopt another tab's save (it re-renders); render the notebook from `current()` after it.
6. **Intro block.** In `index.html`, add the block from C10 above `#quest-now-title`, with empty `<p>` slots (text filled from `questCopy.intro` in `renderNotebook`, as headings are, so the copy stays in `quests.ts`) and the `[data-notebook-intro-ok]` button. `renderNotebook` sets `hidden = !!p.guide?.notebookIntro`. On open, when shown, focus its first line (`tabindex="-1"`) instead of the default. 「わかった」: hide it, `setGuideFlag(p, "notebookIntro")`, `persist()`, focus the first `button.quest-row` or `#notebook-title`. On the notebook `close` event: if the block was shown and the flag is unset, `setGuideFlag` + `persist()`. Each is one persist (PD12).
7. **main.ts.** Pass `quiet` to `mountNeighborhood`, true when any of: `onboardingStep(progress, …)` is non-null (onboarding shown), `!progress.introSeen || replayingMoveIn`, Mugi's greeting in progress (`street.greetingLine !== null && !street.metMugi`) or `greetingReplay !== null`, `!isStreetOpen(progress.garden)`, `teacherSceneShowing()`, `document.querySelector("dialog[open]") !== null`, `matchMedia("(prefers-reduced-motion: reduce)").matches`. The function is called lazily, so it may reference state declared later in the file.
8. **Copy check.** No new copy module: N1–N4 live in `quests.ts` (step 09) and `index.html` holds only empty slots. If you put any literal Japanese in `index.html`, it is already in `copyFiles`.

Invariants to preserve: `refreshNotebook` still runs after every save and render; `hasNewQuest` stays exported; the 手帳's existing focus restore (`focusSpot`) keeps working; no write on a page load or render (only on open, わかった or close); two-tab rules unchanged (`guide` is not progress, so a stale tab may overwrite `notebookSeen` or `notebookIntro`; the result is at most one repeat of the dot/wiggle or the intro, which is accepted, design §5.6).

Exclusions: attention on map pins or other places (design §6.4); changing quest rules or keys (step 09); 先生's scene (step 07); README (step 11).

## 5. Verification

**Unit tests first (Vitest, environment `node`, PD7).** Use stub containers (pattern: `src/garden-view-adopt.test.ts`: `vi.stubGlobal("window", …)`, stub elements with `classList`, `getClientRects`, `addEventListener`) or factor the decision into a pure helper and test that plus a thin DOM test; use `vi.useFakeTimers()` for the 600 ms delay. Build saves from `currentSaves` / game actions with explicit days. Cover:

- The dot follows `unseenKeys`, not `hasNewQuest`: a save whose only `new` entry is today's brush key already in `notebookSeen` has no dot; an unseen key shows it with the aria label.
- Opening marks seen: `notebookSeen` equals `attentionKeys` after open, exactly one persist; a second open with nothing new persists nothing.
- Wiggle: `.attention` is added once after 600 ms for a new key set; a second `refreshNotebook` with the same keys adds nothing; a new key (e.g. a new `homework@{day}` errand) wiggles again once; the next day's `brush@{day+1}` key wiggles again once.
- Quiet: no `.attention` for each R15 condition (onboarding, `!introSeen`, move-in replay, Mugi greeting and replay, `!isStreetOpen`, `teacherSceneShowing()`, an open dialog, reduced motion); a key withheld while quiet wiggles once the gate opens; quiet becoming true during the 600 ms cancels that play and keeps the keys unconsumed.
- Intro: shown while `!guide.notebookIntro`; わかった sets the flag with one persist and hides it; closing the dialog while shown sets it with one persist; once set it is never shown, including after `readSave` of the written save.
- Two tabs: a stale save with an older `notebookSeen` adopted after open yields at most one repeat of the dot (and no reset); `isBehind` is unaffected by `guide`.

Record a red run before the green run. Then:

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 10 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 10 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 10 engineer" --timeout 300 -- npm run content:check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 10 engineer" --timeout 600 -- npm run build
```

**Browser check.** Write `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step10-qa.mjs` following `river-step09-qa.mjs` (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, blank-page click preflight that aborts WebKit with exit 3, `writes()` save counter, saves built in Node through a vite lib bundle with `root` set to `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play`). Serve with `npm run preview -- --port 4174 --strictPort` (or another free port; **never 4173**) after `npm run build`; stop the server you started. Run as `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/awake.sh node /Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step10-qa.mjs`. Matrix: Pixel 7 Chromium and iPhone 13 WebKit, 390 × 844 and 320 × 568, furigana on and off, reduced motion on and off. Check:

- A save past the opening whose keys are all seen, then a new errand appears (inject a save with a fresh errand, or produce it in the page): the visible 手帳 button gets `.attention` once (screenshot mid-animation, about 900 ms window after 600 ms), and not again on later renders.
- Opening the 手帳 clears `.has-new` with exactly one save write; closing and reopening writes nothing.
- Playtest `?playtest` and テスト：つぎの ひへ: the next day's 習字 key wiggles the button once again.
- Nothing gets `.attention` during the opening (before `isStreetOpen`), during Mugi's greeting, or with reduced motion on; under reduced motion the dot still shows.
- First open of a save with no `guide.notebookIntro` shows the intro with focus on its first line; わかった hides it (one write); reload and reopen: not shown. A second save closed with Escape while the intro shows: reload and reopen, not shown.
- Layout: the intro block fits 320 × 568 without horizontal scroll; the wiggle does not shift layout.

Evidence (screenshots, JSON results) goes under `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/reports/natural-play/`, never the working tree. A WebKit first-click miss with a failed preflight is the display-sleep environment issue, not an app bug: rerun under `awake.sh` and record it.

## 6. Completion criteria

- [ ] Unit tests above written red first, then green; `npm test`, `npm run check`, `npm run content:check`, `npm run build` green (runlog IDs recorded).
- [ ] `mountNeighborhood` takes `quiet` as C10 says; main passes the full R15 gate including `teacherSceneShowing()`.
- [ ] Dot from `unseenKeys`; wiggle once per new key set, 600 ms after render, never when quiet or under reduced motion; `.attention` removed on `animationend`.
- [ ] Opening marks seen with one persist; intro shown until わかった or close, one persist each; never again after reload.
- [ ] Browser QA passes on Chromium and WebKit at 390 × 844 and 320 × 568, furigana on/off, reduced motion on/off; evidence path recorded.
- [ ] Commit `Natural play 10: 手帳 attention and first open` on branch `natural-play` (no attribution trailers, no push).
- [ ] Index row 10 updated with status and commit hash; a log.md line added after review.

## 7. Execution record

Engineer (opus). The rules live in a new DOM-free module `src/notebook-attention.ts` (stub-element shapes only): `notebookQuiet(p, view)` (the R15 gate: `view` carries what only main knows: onboarding step, move-in replay, Mugi replay, `teacherSceneShowing()`, `dialog[open]`, reduced motion; the save gives `!introSeen`, Mugi's greeting as `greetingLine !== null && !metMugi`, and `!isStreetOpen`), `mountNotebookAttention` (dot from `unseenKeys`, in-memory `wiggled` set, one pending 600 ms timer that re-checks `quiet()` and the visible button, `.attention` removed on `animationend` with `{ once: true }`; `open()` marks seen with one persist) and `mountNotebookIntro` (N1–N4 from `questCopy.intro`; わかった or the dialog's `close` sets `notebookIntro` with one persist; focus on the first line when shown). `neighborhood.ts` takes `quiet` after `placeFront` and wires both; `hasNewQuest` stays exported, no longer imported there. `main.ts` passes `notebookQuietNow`. `index.html`: `#notebook-intro` (empty slots, first `<p tabindex="-1">`) before `section.quest-now`; `#notebook-title` gained `tabindex="-1"` so わかった can focus it when there is no quest row. CSS: two 900 ms keyframes (turn ±8° three cycles, flash to the dot colour twice), `animation: none` under reduced motion.

Tests: `src/notebook-attention.test.ts` (33). Red #2341 (module missing); #2342 2 failed (my hand-built save failed `validCurrent`; switched to `currentSaves.garden`, fixtures from game actions); green, full `npm test` #2345. Pre-commit `npm test` #2348 (1871 passed), `check` #2349, `content:check` #2350, `build` #2347. Final runs at the committed head are in the step report.

Browser: `/Users/ryan/personal/kanji-yokochou/.git/orchestrator/natural-step10-qa.mjs` (saves from `reports/natural-play/step10-entry.ts` via `step10-build.mjs`; a new key arrives through a second same-origin tab's save, adopted by the storage event). Chromium Pixel 7 and WebKit iPhone 13, 390 × 844 and 320 × 568, furigana on/off, reduced motion on/off: **408/408 passed** (preflight ok, run twice, second after styling わかった). Covers: new errand → one wiggle on the map button, no layout shift, no repeat on later renders; open clears the dot with one write, close/reopen none; playtest next day → one wiggle; no wiggle during the opening (gate opens → one wiggle), Mugi's greeting, onboarding, reduced motion (dot still shown); 先生's scene on a first visit (button visible with dot, no wiggle; held-back keys wiggle once on the toolbar button after >>) and in the 手帳 replay (an errand arriving mid-replay is withheld, wiggles once when the replay ends); intro first open (focus on its first line, above 今 やる こと, no horizontal scroll at 320), わかった one write, Escape one write, gone after reload. Evidence: `.git/orchestrator/reports/natural-play/step10-results.json` and `step10-*.png`. Server on 4174 stopped.

Deviations: none from C10. Note for later steps: the intro sits before `section.quest-now`, not inside it.

Review round 1 fixes (reviewer opus). Blocking: the static `tabindex="-1"` on `#notebook-title` made `showModal()` focus the heading on every plain open (before: 閉じる). Fixed: the attribute is removed from `index.html`; the わかった fallback sets `tabIndex = -1` on the title only just before focusing it. The browser script now asserts that a plain open focuses 閉じる (16 new checks). Nit taken: a capture-phase `close` listener on `document` refreshes the attention, so a key that arrived while another dialog (shop, 持ち物) was open can wiggle once it closes. That has no browser assertion; the refresh path it calls is the unit-tested one. Browser rerun: 424/424 passed (Chromium and WebKit, same matrix). Build #2358.

Review round 2 (reviewer opus): clean (#2362 `npm test` 1871, #2363 `check`, #2364 `content:check` at `d215ebf`). Follow-up taken: the heading's temporary `tabindex="-1"` is removed when the heading loses focus, which includes the dialog closing, so a later plain open still focuses 閉じる. No unit test: the listener lives in `mountNeighborhood`, which the node-only stub setup does not mount. Outcome: done, clean after 2 rounds.
