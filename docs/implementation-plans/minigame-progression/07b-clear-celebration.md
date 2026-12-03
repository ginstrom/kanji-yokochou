# Step 07b: 習字 clear celebration and progress feedback

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §4.2, §5.10, §A.1 · [Feature record](../../features/minigame-progression.md) (Q1) · User notes: `docs/feedback.md`, first paragraph (celebration) and the 習字 progress-bar request (quoted in §1)

## 1. Identity and objective

**Step 07b.** Add a short celebration when a 習字 check clears a rank tier, then let the player choose what happens next. The user note (`docs/feedback.md`, decided 2026-12-03 to be a step between 07 and 08): "After clearing a level in shuuji, there should be some feedback: confetti, a sound, maybe a flashing [D], [C], etc. Then there should be an option to go to the kanji board and see your progress, keep practicing, or go to the next character."

After this step, a check that clears D, C, B, A or S shows confetti, a short sound (when the player's sound setting is on) and a flashing rank frame with its letter, then a panel with three buttons: **字の かべを 見る** (open the wall), **もうすこし れんしゅう** (stay on this kanji) and **つぎへ** (the next scheduled card). The celebration is view-only: it changes no scheduling and no rank logic.

**Added 2026-12-03 (coordinator decision, user request, `docs/feedback.md`):** "The progression in the shuuji kyoushitsu should show the bar moving as the player gets closer to earning a rank. If the progress is better than the current best, that should have encouraging feedback, maybe a taiko festival style sound and \"ii zo\", \"sono choushi\" etc." The step is now **clear celebration and progress feedback**. In the same view-only way it also (a) animates the desk's rank progress bar from its old value to its new one after every check, and (b) when a check beats the player's best for that kanji without clearing a rank, shows a short encouraging line and plays a short taiko-style cue. A clear shows the celebration above instead, never both. Part PF (after CN7) specifies it; CN0–CN7 stay as written, except that `MinigameDeps.cue` takes `"clear" | "progress"`.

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
  - **Minimal addition.** Add one cue `"clear"` to `Cue` and `notes` in `src/dialogue-sound.ts`: four rising notes, e.g. `[523, 659, 784, 1047]` (C5 E5 G5 C6), same envelope as the others (about 0.34 s total; the existing 0.082 s spacing). Add to `MinigameDeps` (C6; additive, optional, like step 12's `credits?`) `cue?: (name: MinigameCue) => void`, where `export type MinigameCue = "clear" | "progress"` (the `"progress"` cue is added by PF5). `main.ts` implements it as `(name) => { if (soundEnabled) void speechSound.play(name); }`. The sound setting is therefore read in one place and no new setting, storage key or button is added. The cue is requested inside the tap that triggered the check, so the browser lets the `AudioContext` start. Muted means silent; the panel and frame are unchanged. Sound is not motion, so reduced motion does not silence it.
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

## Part PF. Rank progress bar and personal-best feedback (added 2026-12-03)

**What the desk has now (inspected at this commit).** `src/brush-desk.ts` `renderRank(kanji)` shows, in the card header, the medal and 「次(つぎ)は {R}」 and a 56 px `<progress id="card-meter">` whose value is `practicePercent(rank)` from `src/ranks.ts`, plus the five-tier `<details>` ladder. It is redrawn only by a full render, so the bar jumps, carries no number, and cannot be seen to move after a check.

- **PF0. What "closer to earning a rank" means (exact).** The ladder is `rankGoals.shuji = [50, 62, 73, 84, 92]`. For a kanji with `RankProgress { cleared, best }` the **target** is tier `practiceRanks[cleared]` with goal `rankGoals.shuji[cleared]`; **progress** is the player's **best score on that kanji since the last clear** against that goal:

  `percent = min(100, floor(100 × best / goal))`, which is the existing `practicePercent(progress)`. `best` is the highest score recorded since the last clear (`recordRankScore` raises it only when `score > best` and resets it to 0 on a clear). It is **not** a count of sheets and has nothing to do with the scheduler's `reps`. A lower or equal score leaves the bar where it is (the bar never goes down, except back to 0 at a clear). `cleared === 5` (S done): target none, bar full. `best` is shared by `order` and `write` visits of the same kanji (both feed `recordRankScore`); the bar is per kanji and reads the current card's kanji.
  - Pure helpers in a new `src/rank-bar.ts` (imports only `ranks.ts` and the `AttemptResult` type from `play.ts`; no DOM):

```ts
export interface RankBar { target: PracticeRank | null; best: number; goal: number | null; percent: number }
export function rankBar(progress: RankProgress, game?: MinigameId): RankBar;
//   target = practiceRanks[cleared] ?? null; goal = rankGoals[game][cleared] ?? null; best = Math.floor(progress.best);
//   percent = practicePercent(progress, game) (100 at S)
export type BarKind = "cleared" | "improved" | "same";
export interface BarChange { kind: BarKind; from: RankBar; to: RankBar; then: RankBar | null; praise: boolean; first: boolean }
export function barChange(before: RankProgress, after: RankProgress, result: AttemptResult, locked: boolean, game?: MinigameId): BarChange;
//   "cleared":  after.cleared > before.cleared (result.cleared non-null). from = rankBar(before); to = same target, percent 100, best = goal;
//               then = rankBar(after) (the next tier at 0%, or the finished state at S). praise false.
//   "improved": after.cleared === before.cleared and after.best > before.best and !result.capped and !locked.
//               from = rankBar(before), to = rankBar(after), then null. praise = after.best >= praiseFloor.
//   first (any kind except "cleared"): true when the kanji has no rank entry yet and the check was scored (PF4b); then praise is false and the line is the first-attempt line. For "same" with first true (defensive: a locked sheet) from = to, so the bar does not move.
//   "same":     anything else (lower or equal score, unscorable check, capped, locked). from = to = rankBar(after); praise false.
export const praiseFloor = 25;     // later checks need a best of at least 25 for the line and cue; the bar moves for any gain; the first check on a kanji ignores the floor (PF4b)
export const barMs = 700;          // animation length
export function praiseLine(index: number, target: PracticeRank | null): string;   // the four lines in "Copy" below, in order, index % 4; line 4 falls back to line 1 when target is null
```

- **PF1. The bar, in the desk.** Move `#card-meter` out of the narrow header span into its own row under the header (`.card-progress`): the medal and 「次(つぎ)は {R}」 on the left, the bar filling the remaining width (min 120 px, 8 px tall, rounded, visible track), and the number label: 「ベスト {best} / {goal}」 (plain numbers, `best` floored). At S: no number, label 「最高(さいこう)ランク」, bar full. Keep the element id and the `aria-label` (「{R} ランクまでの 進み具合」, step 05) and add `aria-valuetext` 「ベスト {best}、{R} ランクの 目標は {goal}」 (bare text, no ruby). The five-tier `<details>` ladder is unchanged and shows the final values without animation. Colour is never the only signal: the number, the label and the length of the fill all carry it; the fill keeps at least 3:1 contrast against its track in light and dark. At 320 × 568 the number label wraps under the bar (no horizontal scroll; the header above no longer holds the meter).
- **PF2. Animation.** After a check, `renderRank` receives the `BarChange` for that check and moves the bar value from `from.percent` to `to.percent` over `barMs` (ease-out) by stepping `meter.value` with `requestAnimationFrame` (the `<progress>` element has no cross-browser CSS transition); the number label shows `to.best` as soon as the move starts. For `"cleared"`, the bar fills to 100, holds about 300 ms, then the row redraws as `then` (new medal letter, bar at 0%, new goal); the celebration panel (CN) appears at the start of the fill, not after it. For `"same"` nothing moves. Any new render, card change, tab change, `hide()` or a second check cancels the running animation and snaps to the final value. **Under `prefers-reduced-motion: reduce`** (the same `matchMedia` check as CN4) the bar and label jump straight to the final value, with no hold and no frame loop. A reload, a resumed visit, or any render with no fresh check draws the bar static (no replay).
- **PF3. The cap (なぞり) must not claim a rank it cannot reach.** `locked` = the existing `okeiko.capHint()` value (a traced sheet at `cleared >= traceCap`, step 05; false at S). While locked:
  - the bar and number are drawn dimmed with a dashed outline (not a colour-only cue), the number label is replaced by 「なぞらずに 書(か)くと 進(すす)むよ」, and `aria-valuetext` reads the same words;
  - a traced check never gives progress, praise, `"progress"` cue or bar movement (`kind` is `"same"`, because `recordRankScore` changes nothing and `AttemptResult.capped` is true);
  - the existing cap hint 「B からは、なぞらずに 書(か)いてみよう。」 stays the only message. Switching to おてほん on a clean sheet unlocks the bar immediately; PD3 still applies (a sheet with any traced stroke stays traced until あたらしい かみ).
  - A traced check below `traceCap` (D or C still to earn) is not locked and behaves normally.
- **PF4. Personal-best feedback (the "ii zo" line).** After the first attempt (PF4b), `kind === "improved"` with `praise` shows one line in the existing `#okeiko-clear` status line (`role="status"`, announced once; no new live region) and requests `deps.cue?.("progress")` once. The lines rotate in order by a per-view counter (`praiseLine(counter++, target)`), starting at the first line on each page load; no randomness, so it is testable and never repeats the same line twice in a row. The line stays until the next check, card change or tab change, and is not saved or replayed on reload. A `"cleared"` check shows the CN celebration (its `"clear"` cue and the C15 clear line) and **no** praise line and **no** `"progress"` cue. A `"same"` check adds nothing: no scolding line, no "try again" copy, no sound; the bar simply stays. An improvement below `praiseFloor` moves the bar and number only. The first scored check on a kanji (best 0 to something) counts as an improvement. After a clear, `best` restarts at 0, so the first check of the new tier can be praised even if its score is below the previous goal; that is intended ("better than your best for this rank").
- **PF4b. The first attempt always gets a warm line (user, 2026-12-03: "Maybe the very first attempt gets a ganbare or something encouraging").** `first` is true when the kanji has **no entry in `ranks.shuji`** before the check (`ranks.shuji[kanji] === undefined`, read in the PF6 snapshot) and the check returned a score (a null score, such as an unreadable `write` sheet, is not a first attempt and shows only its existing message), and the view has not already shown the first-attempt line for that kanji in this page load (a `Set<Kanji10>` in the view: a score of 0 stores no entry, so this stops repeats). Then, whatever the score (even 3, even if `best` does not rise), the status line shows the fixed first-attempt line 「はじめの 一枚(いちまい)、がんばったね！」 and the softer cue `"start"` plays once. It does not use or advance the rotation counter, and `praiseFloor` does not apply to it; the floor applies only to later checks. Rules:
  - A first check that clears a rank (possible: D at 50) gets the celebration and the `"clear"` cue instead, never this line.
  - A first check under a capped sheet gets the line and cue too (defensive: it cannot arise from rank logic, since a cap needs `cleared >= 2`, but the rule is "capped never moves the bar", not "capped is never encouraged"), and the bar stays; its `kind` is `"same"`. The cap hint is shown as usual; the line is the only added message.
  - If the first check also raises `best` (the normal case) the bar animates as in PF2.
  - Never a "try again" or score-based wording; the line is the same at 3 points and at 49.
- **PF5b. The softer cue `"start"`.** The same drum branch as PF5 (same oscillator shape, frequency ramp 190 to 62 Hz, same gates), but quieter and shorter: two hits ドン、ドコ at `at = 0, 0.22` s with `gain = 0.10, 0.08` (about 0.5 s). I chose a softer taiko, not the full don, don-do-ko, because the first attempt is a welcome and not a record; it is still the taiko family so the player learns the sound. `MinigameCue` becomes `"clear" | "progress" | "start"`. Export it in `drumHits` as a record by cue name. One cue per check.
- **PF5. Taiko cue, through the existing sound code.** `"progress"` is a second added cue in `src/dialogue-sound.ts`, on the same `AudioContext`, `play(cue)` / `stop()` and `if (soundEnabled)` gate as `"clear"` (CN2); no new setting, key or button. A drum is a short pitched thump, so `play` gets a second small branch beside the sine-note branch: a `drums` table `{ at, gain }[]` for `"progress"` and, per hit, one sine oscillator whose frequency falls exponentially from 190 Hz to 62 Hz over 0.12 s, with gain rising from 0 to its peak at +0.006 s then decaying exponentially to 0.0005 by +0.24 s:
  - pattern ドン、ドン ドコ (don, don-do-ko): hits at `at = 0, 0.30, 0.46, 0.58` s with `gain = 0.16, 0.16, 0.10, 0.12` (about 0.85 s in all, peak gain ≤ 0.16; a low thump at 0.16 is about as loud as the 0.065 sine cues);
  - muted means silent; not silenced by reduced motion (sound is not motion); requested inside the tap that triggered the check, as `"clear"` is; one cue per check; `stop()` and navigation stop it as they do the others.
  - Export `drumHits` so tests can check the table without an `AudioContext`.
- **PF6. Where the data comes from.** `shuji.ts` `check()` takes `const before = { ...rankOf(deps.current().ranks, game, kanji) }` **before** calling `session().attempt(...)` and `rankOf` again after, then `barChange(before, after, result, locked, game)`. `AttemptResult` stays `{ cleared, capped }` (contract C5 unchanged; both reads are `ranks.shuji` through `rankOf`, and CN0's rule "do not diff `ranks` to find a clear" still holds: the clear is read from `result.cleared`, the diff only feeds the bar). The adapter exposes `progressChange(): BarChange | null` (the change for the check just made; cleared on uncheck, new card, tab change and leave) and the desk reads it when it renders after the check. Nothing is added to `Progress`, `Visit` or the save; a resumed visit has no change. `locked` is read from `capHint()` after the check's `attempt`.
- **PF7. Copy.** Every new string is in "Copy" below, all `provisional`, written per the index furigana rule; none says 失敗 / だめ / まちがい / もっと がんばれ; a non-improving check says nothing.
- **PF8. Fits and does not shift.** The new row keeps the header the same height at 320 × 568 and 390 × 844. The row has a fixed min-height so the line and the number changing do not move the sheet. No horizontal scroll.
- **PF9. Not allowed to change.** The same files as CN7 (`scheduler.ts`, `ranks.ts`, `play.ts`, `visit.ts`, `learning.ts`, `progress.ts`) stay untouched (`rank-bar.ts` only imports from them); no new save field; no change to what `recordRankScore` returns or stores; no extra `persist()` (the check already persists once).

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
| progress number label (PF1) | ベスト {best} / {goal} | new, provisional |
| progress `aria-valuetext` (PF1) | ベスト {best}、{R} ランクの 目標は {goal} | new, provisional (bare text) |
| progress at S (PF1) | 最高(さいこう)ランク | new, provisional |
| progress locked while tracing (PF3) | なぞらずに 書(か)くと 進(すす)むよ | new, provisional |
| personal-best line 1 (PF4) | いいぞ！ | new, provisional |
| personal-best line 2 (PF4) | その 調子(ちょうし)！ | new, provisional |
| personal-best line 3 (PF4) | 前(まえ)より 上手(じょうず)に なったね！ | new, provisional |
| personal-best line 4 (PF4) | {R} に 近(ちか)づいたよ！ ({R} = the next rank letter; line 1 when none) | new, provisional |
| first-attempt line (PF4b), fixed, not in the rotation | はじめの 一枚(いちまい)、がんばったね！ | new, provisional |
| 「次(つぎ)は {R}」 and meter `aria-label` 「{R} ランクまでの 進み具合」 | unchanged | existing (step 05) |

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
  cue?: (name: "clear" | "progress" | "start") => void;   // added in step 07b; main.ts supplies it, gated by the sound setting
  maskChrome?: (target: Kanji10 | null) => void }          // added in step 06 (PD25); keep it when adding cue?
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
| `src/rank-bar.ts` (new), `src/rank-bar.test.ts` (new) | PF0 pure helpers and their tests (`rankBar`, `barChange`, `praiseLine`, constants). |
| `src/clear-celebration.css` (new, imported by the adapter) | Panel, badge (frame tokens from step 07), confetti keyframes and the flash keyframes, all animation rules inside `@media (prefers-reduced-motion: no-preference)`; dark-mode values; `max-height`/`overflow-y` for 320 × 568. |
| `src/minigames/shuji.ts` (existing) | PF6: snapshot `rankOf` before `attempt`, compute `barChange`, expose `progressChange()`; on `"improved"` with `praise`, set the `okeiko-clear` line to `praiseLine(counter++, …)` and call `deps.cue?.("progress")` once (never together with the celebration). After each `session.attempt` result: when `celebration(...)` is non-null, call `deps.cue?.("clear")` once and `celebrate.show(...)`. Wire `onWall`/`onNext` to the existing step 07 / step 05 handlers (the same functions the buttons call, not copies), `onKeep` to `hide()`. Hide the panel on card change, tab change, leave and render of a new visit. Do not persist for `onKeep`. |
| `src/minigames/types.ts` (existing) | Add `export type MinigameCue = "clear" \| "progress" \| "start"` and `cue?: (name: MinigameCue) => void` to `MinigameDeps`. |
| `src/dialogue-sound.ts` (existing) | Add `"clear"` to `Cue` and `notes` (CN2) and the `"progress"` drum cue with its `drums` table and branch (PF5). Nothing else. |
| `src/brush-desk.ts`, `src/style.css` (existing) | PF1–PF3: the `.card-progress` row, number label, rAF bar animation (`barMs`, cancelled on re-render, instant under reduced motion), locked state with dashed outline, `aria-valuetext`; `renderRank` takes the optional `BarChange`. The `<details>` ladder is unchanged. |
| `src/main.ts` (existing) | Pass `cue: (name) => { if (soundEnabled) void speechSound.play(name); }` to the shuji mount (it already covers both cue names). Nothing else. |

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

**Progress feedback tests (PF; write first).**
- `rankBar`: `{ cleared: 0, best: 0 }` gives target D, goal 50, percent 0; `{ 0, 31.8 }` gives best 31, percent 63; `{ 2, 36.5 }` gives target B, goal 73, percent 50; `{ 5, 0 }` gives target null, goal null, percent 100.
- `barChange` table: best 31 → 44 with `cleared: null` is `improved`, percent 62 → 88, `praise` true; 20 → 22 is `improved` with `praise` false (below `praiseFloor`); a lower or equal score is `same`; `cleared: "D"` is `cleared` with `to.percent` 100, `then` = target C at 0%, and `praise` false; `capped: true` is `same`; `locked: true` is `same` even if `best` differs; an unscorable check (`score: null`) is `same`.
- First attempt: `barChange` with no rank entry (`first`) gives `first: true` for scores 3, 24 and 49 (not 25-gated, `praise` false) and for a `cleared` result `first` is false (the celebration instead); a null score is never first; with an existing entry, or after the first line was shown for that kanji in this page load, `first` is false. Adapter: the first scored check on 雨 sets the line to 「はじめの 一枚、がんばったね！」, calls `cue("start")` once and never `cue("progress")`; the second check (best 31 → 44) shows 「いいぞ！」 (rotation index 0, unaffected by the first line) and `cue("progress")`; a first check scoring 55 shows the celebration and `cue("clear")` only; a first check scoring 3 shows the line and cue and the bar still rises to 6 percent; a locked first check (fixture) shows the line and cue, the bar does not move, and `ranks` JSON is unchanged. A reload then a check on a kanji that already has an entry gives no first line.
- `praiseLine(0..5, "C")` gives the four lines in order, then wraps; line 4 with target `null` equals line 1; no line contains 失敗, だめ, まちがい.
- Adapter with a fake session: a check that raises `best` from 31 to 44 calls `cue("progress")` once and sets the status line to the first praise line; the next improving check gives the second line; a check below best calls `cue` zero times and leaves the line empty; a clear calls `cue("clear")` once and `cue("progress")` zero times, shows the C15 clear line and no praise; an unscorable check calls nothing.
- The cap: with `ranks.shuji.土 = { cleared: 2, best: 0 }` a なぞり check at 95 gives `progressChange().kind === "same"`, no `cue`, no praise, a locked bar with the label 「なぞらずに 書くと 進むよ」, and the stored `ranks` JSON unchanged; the same score in おてほん on a fresh sheet clears B (celebration, no praise). The bar is not locked for a traced check at `cleared: 1`.
- Animation (fake `requestAnimationFrame` and clock): the value rises monotonically from the old to the new percent and lands exactly on it at `barMs`; a re-render or a second check mid-animation snaps to the final value and leaves no pending frame; with `reduced() === true` the value is final after the call with zero frames requested. A render with no fresh check never animates.
- Drum cue: `drumHits.progress` has 4 hits and `drumHits.start` has 2 (0 and 0.22 s, gain 0.10 and 0.08), `at` strictly ascending within 0–1 s, `gain` ≤ 0.16; with a fake `AudioContext`, `play("progress")` creates 4 oscillators and `play("start")` creates 2, each with a frequency ramp from 190 to 62 Hz; `play("clear")` is unchanged (4 sine notes). With `soundEnabled = false` the `cue` closure plays nothing for either name (extend the `"clear"` gating test).
- No state change: a run with improving and non-improving checks gives `Progress` JSON byte-identical to the same run with the feedback code switched off, and `persist` is called once per check, as before.
- After each check the `<progress>` has `aria-valuetext` and a visible label equal to 「ベスト {best} / {goal}」; at S the label is 「最高ランク」 and the value is 100.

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
- First attempt (PF4b): fresh save, 雨 with no rank entry: a valid sheet scoring below 25 (for example a rough copy) shows 「はじめの 一枚、がんばったね！」 and fires only the `"start"` cue (2 oscillators; none with sound off); the bar still moves by the score; a second check on the same kanji does not show it again, and after a reload a kanji with a rank entry never shows it. A first check clearing D shows the celebration only.
- Progress bar (PF): after that first check, check a valid sheet scoring 25 to 49 that beats it. The bar animates (sample `progress.value` over 1 s: strictly rising, ending at `floor(100 × best / 50)`), the label reads 「ベスト {n} / 50」, the line shows 「いいぞ！」, the `"progress"` cue fires once (stubbed `AudioContext`: 4 oscillators with frequency ramps) with sound on and never with sound off, and no celebration panel shows. A second, better check shows 「その 調子！」; a worse or equal check shows no line, no sound and no bar movement. After a reload the bar is static at the same value and the line is gone.
- Clear check: the bar fills to 100, then the row shows the next tier (「次は C」, bar 0, 「ベスト 0 / 62」) while the celebration panel is up; only the `"clear"` cue fired; no praise line.
- Cap: 土 at `{ cleared: 2, best: 0 }`, なぞり check at 95: bar dimmed with a dashed outline and 「なぞらずに 書くと 進むよ」, cap hint shown, no praise, no cue, no bar movement; `localStorage` ranks unchanged. In おてほん on a fresh sheet the label returns to 「ベスト … / 73」.
- Reduced motion: the bar jumps to the final value within one frame (sample twice, 16 ms apart), no hold before the next-tier redraw on a clear, the praise line still appears and the cue still fires.
- Layout: at 320 × 568 and 390 × 844 the progress row does not widen the page (`scrollWidth <= innerWidth`), the label wraps under the bar at 320, the header height is unchanged, the sheet does not shift when the line appears; fill against track ≥ 3:1 in light and dark.
- `write` card (step 06): the bar and line work after a scored check, and before the reveal no DOM text contains the target kanji (the row and the praise lines hold only rank letters, numbers and fixed words).
- Screenshots of the panel and of the bar (mid-animation, locked, at S) at both sizes (light and dark), saved next to the script.

## 6. Completion criteria

- [ ] A cleared tier (`AttemptResult.cleared`) shows the panel, confetti (motion allowed), the flashing framed letter and one `"clear"` cue (sound on); a capped, unscorable or no-clear check shows none of these.
- [ ] Three choices work as specified (wall with focus on the cell, keep practising with no state change, つぎへ / おけいこに もどる ›); one `persist()` for wall and next, none for keep.
- [ ] Sound goes through `soundEnabled` and `speechSound` only; no new setting, key or button.
- [ ] Confetti and flash instant under `prefers-reduced-motion: reduce`; the letter is always shown; tap targets ≥ 44 px; no horizontal scroll at 320 × 568 and 390 × 844.
- [ ] Rank progress bar (PF0–PF3): `percent = practicePercent` (best since the last clear over the next tier's goal), label 「ベスト {best} / {goal}」, animates old → new over `barMs` after each check, jumps under reduced motion, locked and labelled while a traced sheet is capped, static on reload.
- [ ] First attempt (PF4b, PF5b): the first scored check on a kanji with no rank entry, not a clear, shows 「はじめの 一枚、がんばったね！」 whatever the score and plays the softer `"start"` cue once; a capped first check gets the line but the bar stays.
- [ ] Personal-best feedback (PF4–PF5, later checks only): an improving, non-clearing, non-capped check with best at least 25 shows the next rotating line and plays the `"progress"` taiko cue once through `soundEnabled`; a clear shows only the celebration and the `"clear"` cue; a non-improving or capped check shows nothing new and plays nothing.
- [ ] `rank-bar.ts` is pure; `Progress`, `Visit`, `AttemptResult` and the save are unchanged; no extra `persist()`.
- [ ] New copy marked `provisional`; no failure wording.
- [ ] `git diff --stat` for `scheduler.ts`, `ranks.ts`, `play.ts`, `visit.ts`, `learning.ts`, `progress.ts` is empty.
- [ ] All tests pass; `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` pass (runlog IDs recorded); browser check passes on Chromium and WebKit at both sizes.
- [ ] Index row 07b set to `done` with the commit hash, commit `Step 07b: 習字 clear celebration and progress feedback`.

## 7. Execution record

**Built (2026-12-03, engineer, `Step 07b: 習字 clear celebration and progress feedback`).** New: `src/rank-bar.ts` (`rankBar`, `barChange`, `isFirstAttempt`, `praiseLine`, `firstAttemptLine`, `animateValue` with injected frames, `barMs`, `holdMs`, `praiseFloor`), `src/clear-celebration.ts` and `.css` (pure `celebration`, `confettiPieces`, copy; `mountCelebration` DOM), tests for each, `src/dialogue-sound.test.ts`. Changed: `dialogue-sound.ts` (`clear` notes, `drumHits`, drum branch, `cueIfSound`, `cueNotes`), `minigames/types.ts` (`MinigameCue`, `cue?`), `main.ts` (`cue` via `cueIfSound(soundEnabled, ...)`), `minigames/shuji.ts` (`cheerLine`, `progressChange`, `celebration`, `bar`; cues fire in `check()`; wall tap on the open queue kanji makes it a focus visit), `brush-desk.ts` and `style.css` (progress row, number label, rAF bar move, locked state, panel wiring, kept-sheet line, heading focus, ladder summary span, `先生に 見せる` nowrap, `.okeiko-clear` min-height).

**Tests.** Unit tests were written before the code; red runs #630, #633, #637 (rank-bar, dialogue-sound, adapter). `clear-celebration.test.ts` had no separate red run (module absent). Green: 731 passed (#652). Node-only Vitest has no DOM, so the panel, bar animation and focus are covered by the browser script `.git/orchestrator/step07b-qa.mjs` (untracked), not unit tests.

**Verification runs.** Baseline `npm test` #628 (691 passed), `npm run check` #629. Final: `npm test` #652 (731 passed), `npm run check` #650, `npm run build` #653. `npm run sprites:check` #648 and `npm run content:check` #649 pass (no art added). Scheduling guard (`scheduler.ts ranks.ts play.ts visit.ts learning.ts progress.ts` diff) is empty.

**Browser.** `step07b-qa.mjs`: 928/928 across Pixel 7 Chromium and iPhone 13 WebKit, 390x844 and 320x568, reduced motion on/off, furigana on/off (runlog #644). Regression: `step06-qa.mjs` and `step07-qa.mjs` pass unchanged in logic (#646, #651) using copies `step06-qa-07b.mjs` / `step07-qa-07b.mjs` whose `click` first closes the celebration panel (Escape), because a cleared check now puts the panel over the desk's own つぎへ / 戻る buttons; a first step 07 run beside the step 06 run failed in WebKit only (clicks timed out) and passed alone, so it was load. Screenshots in `/private/tmp/claude-501/s/214708789849/scratchpad/step07b/`.

**Deviations.**
1. `barChange` takes a sixth argument `first` (computed by `isFirstAttempt(entry, score, welcomed)`) because `RankProgress` cannot tell "no entry" from `{0,0}` and `AttemptResult` has no score; the welcomed `Set` lives in `createOkeiko`.
2. The cue calls, `celebration` and the cheer line live in `createOkeiko.check()` (adapter), the panel DOM in `mountDesk`; `Okeiko` gained `cheerLine`, `progressChange`, `celebration`, `bar`.
3. The panel group is named with a bare-kanji `aria-label` and focus moves to its heading (the heading is not also pushed through a live region, since the inline clear line is hidden while the panel is open per CN6).
4. Panel is a fixed bottom sheet (max-width 440) rather than an in-flow block, so the sheet and meter stay visible above it where space allows.
5. No dark mode exists in the repo (`color-scheme: light`), so the light/dark requirements were met for light only; fill #4f6a48 on track #ddcdb0 is above 3:1.
6. Review 3 (wall tap on the open queue kanji) was fixed in `shuji.ts` (`open` sets `source = "focus"` on the already-open visit), not `play.ts`, to keep CN7's untouched-files rule.
7. `.okeiko-clear` now always reserves 2.6em, so the status line appearing does not move the sheet (WebKit with furigana needed more than 1.7em).
8. `MinigameCue` sits in `minigames/types.ts` and is imported by `dialogue-sound.ts`.

**Notes for later steps.** In iPhone 13 WebKit, the first mouse events after a fresh load of the 07b build were delivered at wild coordinates (for example clientX -988) until any DOM mutation or scroll; HEAD did not show it. The QA script primes the pointer after load. Not reproduced as a user-facing bug; worth a look on a real device.

**Carried items done.** 「ランクの 見方」 summary label is one span; `先生に 見せる` stays on one line at 320; kept-sheet line `この 紙を 残したよ。答えの あとで 見られるよ。` on hidden write cards; focus to `#card-heading` after opening a wall cell; wall tap on the open queue kanji opens a focus visit.

## Carried from step 05 round 3 review

- Align the 「ランクの 見方」 summary (`src/style.css:694`, flex summary puts ruby and plain text at different heights): wrap the label in a span or use `align-items: baseline`.
- Keep 「先生に 見せる」 on one line at 320 px (it wraps with 「る」 alone), in both furigana modes.

## Carried from step 07 (coordinator decision)

- After これで よし on a hidden `write` card, the status line reads 「この 紙(かみ)を 残(のこ)したよ。答(こた)えの あとで 見(み)られるよ。」 (provisional copy) instead of 「この 紙を 残したよ」, because the sheet only appears in the gallery after the answer is shown. Order cards and revealed or correct write cards keep the current line.
- Step 07 review finding 1: after opening a wall cell (mouse or Enter), move focus to `#card-heading`; focus currently falls to BODY.
- Step 07 review finding 3 (pre-existing, `src/play.ts:163`): tapping the wall cell of the kanji whose queue card is already open should open it as えらんだ 字 (focus visit), not land back on the queue card with つぎへ.

### Review round 2 (reviewer report `07b-step07b-reviewer-1.md`; found 5, fixed 5, disputed 0)

1. (blocking) `hide()` now repaints the panel from `panelContent(null)` (empty heading, no `aria-label`, empty badge and button labels), so a hidden panel holds no kanji. Unit test `panelContent`; QA probe S10 (1) is the reviewer's reproduction (focus 雨, D clear, Escape, new paper, toggle to write, DOM walk finds no 雨).
2. `mountDesk` observes `desk.hidden`; leaving the desk hides the panel, which removes the Escape listener and the confetti layer. QA probe S10 (2).
3. `check()` clears `clearLine` on every press, so the stale 「… クリア！」 never hides a praised gain's line. Unit test "drops the stale clear line at the next check"; QA probe S10 (3).
4. Removed the unused `Okeiko.bar()`; its tests read `rankBar(rankOf(...))` directly.
5. `.okeiko-clear` reserves one line (height 1.7em, overflow visible) instead of 2.6em, and the progress row's min-height is 2.6rem. Sheet top at 390x844 (idle fresh 雨 card), furigana on or off: HEAD `0135403` 433 (Pixel 7 Chromium) / 451 (iPhone 13 WebKit); round 1 547 (reviewer, WebKit); now 504 / 523. The remaining +71 px is the progress row itself (about 40 px; it moved out of the header per PF1) and the one reserved status line (31 px); no layout shift is kept.

Runs: `npm test` #663 (732 passed), `npm run check` #664, `npm run build` #665, `npm run content:check` #666; full `step07b-qa.mjs` matrix #667 (all pass, now including the S10 probes), step 06 regression copy #668, step 07 regression copy #669.
