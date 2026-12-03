# Step 07b: 習字 clear celebration

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §4.2, §5.10, §A.1 · [Feature record](../../features/minigame-progression.md) (Q1) · User note: `docs/feedback.md`, first paragraph

## 1. Identity and objective

**Step 07b.** Add a short celebration when a 習字 check clears a rank tier, then let the player choose what happens next. The user note (`docs/feedback.md`, decided 2026-12-03 to be a step between 07 and 08): "After clearing a level in shuuji, there should be some feedback: confetti, a sound, maybe a flashing [D], [C], etc. Then there should be an option to go to the kanji board and see your progress, keep practicing, or go to the next character."

After this step, a check that clears D, C, B, A or S shows confetti, a short sound (when the player's sound setting is on) and a flashing rank frame with its letter, then a panel with three buttons: **字の かべを 見る** (open the wall), **もうすこし れんしゅう** (stay on this kanji) and **つぎへ** (the next scheduled card). The celebration is view-only: it changes no scheduling and no rank logic.

## 2. Requirements and context

Traceability to the user note:

| Note | Requirement here |
| --- | --- |
| "confetti" | CN1: confetti burst on a clear. |
| "a sound" | CN2: a short cue through the existing sound setting. |
| "maybe a flashing [D], [C], etc." | CN3: the rank frame for the tier cleared flashes, with its letter. |
| "go to the kanji board and see your progress" | CN4a: 字の かべ button. |
| "keep practicing" | CN4b: stay-on-this-kanji button. |
| "go to the next character" | CN4c: つぎへ (the next scheduled card). |

- **CN0. When it fires, and what counts as a clear.** Reuse the rank-earned moment steps 04–06 already define: `AttemptResult.cleared` (C5) returned by `session.attempt(...)` for a check. The celebration fires **exactly when `cleared` is non-null**, once per cleared tier (`recordRankScore` returns a tier only when it is newly cleared, so a repeat of the same tier never re-fires). It applies to `order` and `write` cards, to queue, new and focus visits. **No new rank rule.**
  - A check blocked by the なぞり cap (`AttemptResult.capped === true`, `cleared === null`) is not a clear: no celebration. The existing cap hint 「B からは、なぞらずに 書いてみよう。」 shows as in step 05. While tracing, only D and C can be celebrated (C2); B, A and S celebrate only after an untraced check.
  - A check that clears two tiers at once is not possible under C2 (one tier per `recordRankScore` call); if a later change allowed it, celebrate the highest.
  - Not celebrated: skips, unscorable checks, a score that clears nothing, reloading mid-visit (the tier was recorded earlier; the panel is not saved or replayed).
- **CN1. Confetti.** About 24 small coloured paper pieces fall for about 1.6 s from the top of the desk, in a layer that is `aria-hidden="true"`, `pointer-events: none`, `position: fixed; inset: 0; overflow: hidden` (so it can never cause horizontal scroll), removed from the DOM when done. Colours come from the rank-frame tokens of step 07 plus paper and ink tokens; not red/green only. CSS animation only, no canvas, no library, no new asset.
- **CN2. Sound.** Through the project's existing sound setting and code, found in the repo:
  - The setting: `soundEnabled` in `src/main.ts` (key `kanji-no-sanpo:sound`, the 「おと」 button `#sound`, default on, synced across tabs). It is passed to the trial view as `soundOn: () => soundEnabled`.
  - The code: `src/dialogue-sound.ts` (`makeDialogueSound()`, one shared `AudioContext`, short sine-note cues in a `Cue` table, `play(cue)` / `stop()`), instantiated in `main.ts` as `speechSound`, and played only `if (soundEnabled)`. The trial view has its own `makeStamp()` in `src/trial-view.ts` (not exported; do not reuse or move it).
  - **Minimal addition.** Add one cue `"clear"` to `Cue` and `notes` in `src/dialogue-sound.ts`: four rising notes, e.g. `[523, 659, 784, 1047]` (C5 E5 G5 C6), same envelope as the others (about 0.34 s total; the existing 0.082 s spacing). Add to `MinigameDeps` (C6; additive, optional, like step 12's `credits?`) `cue?: (name: "clear") => void`. `main.ts` implements it as `(name) => { if (soundEnabled) void speechSound.play(name); }`. The sound setting is therefore read in one place and no new setting, storage key or button is added. The cue is requested inside the tap that triggered the check, so the browser lets the `AudioContext` start. Muted means silent; the panel and frame are unchanged. Sound is not motion, so reduced motion does not silence it.
- **CN3. Flashing rank frame with the letter.** A large rank badge (about 64 px) in the panel header uses step 07's rank-frame tokens (iron D, bronze C, silver B, gold A, diamond S, light and dark) and always contains the letter as text (「D」…「S」, `aria-hidden` on the badge, with the letter also in the heading text below). Colour is never the only signal. The flash is a 3-pulse brightness/outline animation over about 1.2 s (no more than 3 flashes in any second, small area, no red flash). Under `prefers-reduced-motion: reduce` the badge simply shows its final framed state, no pulses.
- **CN4. Reduced motion.** Both confetti and the flash are instant under `prefers-reduced-motion: reduce`: no confetti pieces are rendered, the badge is static, the panel appears without a slide. Put every keyframe under `@media (prefers-reduced-motion: no-preference)`, as the repo does (`src/style.css`, `src/neighborhood.css`, `src/trial.css`).
- **CN5. The three choices.** Shown in a panel at the bottom of the desk, DOM order as the user listed them. Each button is at least 48 px tall, full width of the panel, and always at least 44 × 44 px.

| Choice | Label (provisional unless marked existing) | Action |
| --- | --- | --- |
| Wall | 字の かべを 見る (existing, §A.1 empty state) | `session.commit()` (null for a skip, which cannot happen after a check), then `open("wall")` with focus returning to this kanji's cell (step 07: "move focus to the cell just practised"). One `persist()`. Same code path as step 07's 「‹ 壁に 戻る」. |
| Keep practising | もうすこし れんしゅう (new) | Closes the panel. No commit, no persist, no card change. The desk stays exactly as the check left it (ink, result, best, mode, stroke count) and the player keeps using the existing clear/redo controls and 「先生に 見せる」. The visit stays open and is still graded once at its eventual つぎへ or return. Also `Escape`. |
| Next | つぎへ (existing, §A.1) on queue and new visits; on a focus visit (えらんだ 字, no つぎへ) the label is 「おけいこに 戻る ›」 (existing, §A.1) | Same handler as the desk's own つぎへ / 「おけいこに 戻る ›」: `session.commit()`, the usual toast (「また すぐ 出るよ」 / 「明日 また 出るよ」 / 「{n}日後に また 出るよ」), then `session.next()`; the rest card and empty state apply as usual. One `persist()`. |

  On a focus visit the wall button keeps its step 07 label 「‹ 壁に 戻る」 (existing) and everything else is identical. Opening the wall, choosing つぎへ or leaving 「‹ 地図へ」 with the panel open leaves no panel behind (a new card or tab has no panel).
- **CN6. Fits small screens.** At 320 × 568 and 390 × 844 the panel is `max-height: 100%` of the desk with its own `overflow-y: auto`, three buttons stacked, header (badge + text) about 72 px, total about 260 px at 320 wide; no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`); the sheet and the meter above stay visible behind it where space allows. The in-desk inline line 「{字} {R} クリア！」 (C15, step 05) is not shown while the panel is open (the panel heading carries the same text) and shows again if the player chooses もうすこし れんしゅう.
- **CN7. Not allowed to change.** `scheduler.ts`, `ranks.ts`, `play.ts`, `visit.ts`, `learning.ts` and `progress.ts` are untouched; `attempt`, `commit` and `gradeCard` are not called differently; saves and their keys, `Progress` fields and `isBehind` are untouched. The panel state lives in the view only. Rank frames and wall logic from step 07 are reused, not changed. The write card's target kanji must not enter the DOM before the existing correct/reveal view shows it: on a `write` card the panel heading shows the kanji only once the desk already shows it (a cleared check is a correct check, so the correct view is up); otherwise use the letter only.

**Copy (new, `provisional`; ruby shown as 字(よみ), built with `ruby()` under the furigana setting; all kana except where noted). No failure or scolding wording.**

| Key | Copy | Source |
| --- | --- | --- |
| heading | {字} {R} クリア！ | existing C15 (step 05) |
| subline | よく 書(か)けたね！ | new, provisional |
| wall | 字(じ)の 壁(かべ)を 見(み)る | existing §A.1 (empty state) |
| wall (focus visit) | ‹ 壁(かべ)に 戻(もど)る | existing §A.1 |
| keep | もう 少(すこ)し 練習(れんしゅう) | new, provisional |
| next | 次(つぎ)へ | existing §A.1 |
| next (focus visit) | おけいこに 戻(もど)る › | existing §A.1 |
| panel `aria-label` / live announcement | {字} {R} クリア！ よく 書けたね！ | new, provisional |

  Mark the new strings `provisional` where the repo marks copy status (the same way as the §A copy; follow how step 05 marks its table, and list them in `docs/features/minigame-progression.md` or the copy table the repo uses). Do not add them to the design file in this step.
- **Shared constraints (index).** Japanese UI and `aria-label`s; tap targets ≥ 44 × 44 px; fits 320 × 568 and 390 × 844 with no horizontal scroll; every new animation instant under `prefers-reduced-motion: reduce`; rank frames carry their letter; no harsh failure copy; trial isolation unchanged; pure logic stays pure; one `persist()` per player action; verbose commands through runlog; no push.

## 3. Dependencies and prerequisites

- **Steps 01–07 done.** The おけいこ desk plays `order` and `write` cards through the session (05, 06); the wall, its rank-frame tokens (CSS custom properties for iron/bronze/silver/gold/diamond, light and dark) and えらんだ 字 return buttons exist (07). `main.ts` mounts `shuji` on `#brush-desk`.
- **Contract C5 (step 04), the parts used here (unchanged):**

```ts
export interface AttemptInput { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean }
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points 0 until step 19
export interface Session {
  current(): Visit | null;
  next(): Visit | null;                               // opens the next card (or null = empty state); commits nothing
  focus(kanji: Kanji10, task?: Task): Visit;           // from the wall or a quest; uses a new slot only once a visit is graded
  attempt(input: AttemptInput): AttemptResult;
  commit(): CommitResult | null;
  remaining(): { due: number; fresh: number };
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                                   // 0 until step 19
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };   // in memory, this page load
}
```

- **Contract C2 (step 02), `PracticeRank` and the cap (unchanged):** `practiceRanks = ["D","C","B","A","S"]`; `traceCap = 2`; when `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing and returns null (so `AttemptResult.capped` is true and nothing is celebrated).
- **Contract C6 (step 05), extended additively here:**

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number;
  cue?: (name: "clear") => void }   // added in step 07b; main.ts supplies it, gated by the sound setting
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
```

  (Step 12 adds `credits?` the same way. The index C6 block is the pre-07b shape; this step and step 12 both only add optional fields. The index C6 block already shows `cue?`; task files 05, 07 and 12 copy the older shape, which stays valid because the field is optional.)
- **Existing code to inspect before editing (verified in the tree):** `src/dialogue-sound.ts` (`Cue`, `notes`, `makeDialogueSound`), `src/main.ts` (`soundEnabled`, `speechSound`, the `mountTrial` deps with `soundOn`, `renderSound`), `src/trial-view.ts` (`makeStamp`, for reference only), `src/minigames/shuji.ts` and `src/brush-desk.ts` from steps 05–07 (where the adapter handles the result of `session.attempt`, shows the C15 line, and implements つぎへ, the return buttons and `open("wall")`), the step 07 CSS file for the frame tokens.
- No new environment or data setup.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/clear-celebration.ts` (new) | Pure part: `celebration(result: AttemptResult, visit: Visit, shown: { kanji: boolean }): ClearCelebration \| null` returning `{ rank: PracticeRank; showKanji: boolean; wall: "wall" \| "back"; next: "next" \| "return" }` (`null` when `cleared` is null; `wall`/`next` pick the labels by `visit.source === "focus"`), plus the constants `confettiCount = 24`, `confettiMs = 1600`. DOM part: `mountCelebration(host, deps: { reduced: () => boolean; onWall: () => void; onKeep: () => void; onNext: () => void }): { show(c: ClearCelebration): void; hide(): void; open(): boolean }` building the panel, badge, confetti layer, focus handling (see below). No imports from `main.ts`, `play`, `scheduler` or `ranks` beyond types. |
| `src/clear-celebration.test.ts` (new) | Pure tests below. |
| `src/clear-celebration.css` (new, imported by the adapter) | Panel, badge (frame tokens from step 07), confetti keyframes and the flash keyframes, all animation rules inside `@media (prefers-reduced-motion: no-preference)`; dark-mode values; `max-height`/`overflow-y` for 320 × 568. |
| `src/minigames/shuji.ts` (existing) | After each `session.attempt` result: when `celebration(...)` is non-null, call `deps.cue?.("clear")` once and `celebrate.show(...)`. Wire `onWall`/`onNext` to the existing step 07 / step 05 handlers (the same functions the buttons call, not copies), `onKeep` to `hide()`. Hide the panel on card change, tab change, leave and render of a new visit. Do not persist for `onKeep`. |
| `src/minigames/types.ts` (existing) | Add `cue?: (name: "clear") => void` to `MinigameDeps`. |
| `src/dialogue-sound.ts` (existing) | Add `"clear"` to `Cue` and `notes` (CN2). Nothing else. |
| `src/main.ts` (existing) | Pass `cue: (name) => { if (soundEnabled) void speechSound.play(name); }` to the shuji mount. Nothing else. |

### Guidance and invariants

- **Where the clear is read.** The adapter already has `AttemptResult` from `session.attempt`; add no second source and do not diff `ranks` before and after. `Session.today().cleared` is for the empty state only and is not used here.
- **Focus and keyboard.** On show, move focus to the panel heading (`tabindex="-1"`), not to a button, so an accidental double-tap on 「先生に 見せる」 cannot choose for the player. Panel is `role="group"` with `aria-labelledby` the heading; the heading is also announced once through the desk's existing `role="status"` line (not a second live region). `Escape` = もうすこし れんしゅう. After 「もう 少し 練習」 move focus back to the 「先生に 見せる」 button. After the wall opens, focus goes to the practised cell (step 07).
- **Double taps.** A second tap on any panel button after the first is ignored (the panel is hidden before the handler runs, handlers are idempotent through the session: `commit()` on an already committed visit returns null).
- **Timers.** Confetti removes itself on `animationend` or after `confettiMs` (whichever first); `hide()` removes it immediately. No timer outlives the view.
- **Sound.** One cue per celebration; `speechSound.stop()` is already called on navigation. A failing `AudioContext` is swallowed by the existing `try/catch`.
- **Reduced motion detection.** Prefer CSS only; the JS check (`matchMedia("(prefers-reduced-motion: reduce)")`) only decides whether to create confetti nodes at all.
- **Exclusions:** no change to scoring, ranks, the scheduler, `play.ts`, saves or the wall; no new setting; no new asset or library; no celebration for the trial or the town; no どんぐり amount (step 19 appends 「 +{n}」 to the C15 line only); no changes to the quest (step 08).

## 5. Verification

Write the tests first (Vitest, explicit `day`, `memoryStorage()` where storage is used, no wall clock). Record a red run before the green run where practical.

**Unit tests (`src/clear-celebration.test.ts`, additions to `src/minigames/shuji.test.ts`):**
- `celebration({ cleared: null, capped: false }, …)` is `null`; `capped: true` with `cleared: null` is `null`.
- `celebration({ cleared: "C", capped: false }, visit, …)` returns rank C; for a visit with `source: "queue"` / `"new"`: `wall: "wall"`, `next: "next"`; for `source: "focus"`: `wall: "back"`, `next: "return"`.
- Write card: `showKanji` is false until the desk shows the kanji.
- With a fake `deps.cue` and a fake session: one cleared check calls `cue("clear")` exactly once; a capped check, an unscorable check and a no-clear check call it zero times; the same tier twice in a row (second returns `cleared: null`) calls it once in total.
- Sound gating: the `main.ts` `cue` helper is a one-line closure; test it by extracting `cueIfSound(soundEnabled, play, name)` or by a test that `soundEnabled = false` never calls `speechSound.play` (put the helper in `src/dialogue-sound.ts` if extracted, so it is unit-testable).
- `notes.clear` has ≥ 3 notes, ascending, all within 200–2000 Hz (export `cueNotes` for the test if the table is private).
- No scheduling or rank change: run a fixed sequence through `createSession` (check clearing D, `commit`) once with the adapter's celebration wiring on and once with it off; the resulting `Progress` JSON is byte-identical. (The panel keeps no field on `Progress`.)
- Keep practising: after `onKeep`, `brush.study` JSON and `srs` are byte-identical to just before, `persist` call count unchanged.
- Wall choice: after `onWall`, `srs.done` increased by 1 (commit), the wall is showing, and focus target is this kanji's cell.
- Next choice: after `onNext`, `srs.done` increased by 1 and `session.current()` is the next card (or null for the empty state); the toast text matches `toastFor(result, day)`.
- Reduced motion: with `reduced() === true` no confetti nodes are created and the badge has no animation class.
- The cap: with `ranks.shuji.土 = { cleared: 2, best: 0 }`, a なぞり check at 95 does not celebrate; the same score in おてほん clears B and does.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "07b engineer" -- npm test
$R run --label "07b engineer" -- npm run check
$R run --label "07b engineer" -- npm run build
$R run --label "07b engineer" -- npm run sprites:check
```

**Scheduling guard (acceptance check):** `git diff --stat <step 07 commit>..HEAD -- src/scheduler.ts src/ranks.ts src/play.ts src/visit.ts src/learning.ts src/progress.ts` is empty.

**Browser check** (Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, script `$(git rev-parse --git-common-dir)/orchestrator/step07b-qa.mjs`, untracked; against `npm run preview` after `npm run build`; mobile Chromium Pixel 7 and WebKit iPhone 13; viewports 390 × 844 and 320 × 568; reduced motion on and off; fixture saves seeded through `localStorage`):
- A fresh-ish save (雨 uncleared): draw 雨 in model order, 「先生に 見せる」 with a score ≥ 50 → panel appears with 「雨 D クリア！」 and 「よく 書けたね！」, the badge shows the letter D, the confetti layer exists (motion allowed) with about 24 children and is gone within 2.5 s.
- With `prefers-reduced-motion: reduce`: no confetti children, badge `animationName` is `none`, panel present.
- The `AudioContext` cue: stub `AudioContext` in the page (count `createOscillator` calls) → four oscillators when sound is on; zero when `kanji-no-sanpo:sound` is `off` (toggle with the 「おと」 button); panel and badge identical both ways.
- Three buttons present, each ≥ 44 px tall and wide, no horizontal scroll at 320 and 390, panel does not push the page; buttons reachable by keyboard; `Escape` closes it.
- もうすこし れんしゅう: panel gone, ink and result still on the sheet, `srs.done` unchanged in `localStorage`, 「先生に 見せる」 still works.
- つぎへ: toast and next card; `srs.cards["雨:order"].lastDay` is today and `srs.done` +1.
- 字の かべを 見る: wall opens, 雨 cell shows rank D, focus on the 雨 cell, `srs.done` +1; reload → desk resumes sensibly (the next card, since the visit was committed).
- なぞり cap: with 土 at `{ cleared: 2, best: 0 }`, a なぞり check ≥ 92 shows the cap hint and no panel; switching to おてほん and checking the same sheet stays capped (PD3); after あたらしい かみ, a sheet written in おてほん checking ≥ 73 shows 「土 B クリア！」.
- `write` card (step 06): a correct clear shows the panel; the target kanji is in the DOM only because the correct view shows it; before the check the DOM has none of it.
- Focus visit from the wall (土): panel buttons read 「‹ 壁に 戻る」, もうすこし れんしゅう, 「おけいこに 戻る ›」.
- Screenshots of the panel at both sizes (light and dark) saved next to the script.

## 6. Completion criteria

- [ ] A cleared tier (`AttemptResult.cleared`) shows the panel, confetti (motion allowed), the flashing framed letter and one `"clear"` cue (sound on); a capped, unscorable or no-clear check shows none of these.
- [ ] Three choices work as specified (wall with focus on the cell, keep practising with no state change, つぎへ / おけいこに もどる ›); one `persist()` for wall and next, none for keep.
- [ ] Sound goes through `soundEnabled` and `speechSound` only; no new setting, key or button.
- [ ] Confetti and flash instant under `prefers-reduced-motion: reduce`; the letter is always shown; tap targets ≥ 44 px; no horizontal scroll at 320 × 568 and 390 × 844.
- [ ] New copy marked `provisional`; no failure wording.
- [ ] `git diff --stat` for `scheduler.ts`, `ranks.ts`, `play.ts`, `visit.ts`, `learning.ts`, `progress.ts` is empty.
- [ ] All tests pass; `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` pass (runlog IDs recorded); browser check passes on Chromium and WebKit at both sizes.
- [ ] Index row 07b set to `done` with the commit hash, commit `Step 07b: 習字 clear celebration`.

## 7. Execution record
