# Step 08: Daily brush quest and focus targets

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §5.12, §A.1 · [Feature record](../../features/minigame-progression.md)

## 1. Identity and objective

**Step 08.** Turn the 手帳 `brush` quest into a daily entry driven by the shared scheduler. Replace the `{ brush: BrushCharacter }` quest target with `{ brush: "study" }` and `{ brush: { focus, mode? } }`, remove the three 雨・土・水 chips, and route the trial errand's 「習字で なぞる」 link to えらんだ 字 in なぞり mode through the new target. After this step, the 手帳 shows 「今日は あと {n}枚」 while cards remain today and 「今日の おけいこは おしまい。明日も あるよ」 once the queue is empty; following it opens おけいこ.

## 2. Requirements and context

- **R9.** The 手帳 `brush` quest becomes a daily entry: `new` while cards are due today, `tomorrow` once today's queue is empty.
- **AC5.** `quests()` returns the `brush` entry as `new` with 「今日は あと 3枚」 when 3 cards are due, and `tomorrow` after the queue empties.
- **Design §5.12 (quests).**
  - `QuestTarget` replaces `{ brush: BrushCharacter }` with `{ brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }`.
  - `brush`: visible once the street is open; `new` while `dueCount + newAllowance > 0` (here: `remaining.due + remaining.fresh > 0`), status 「今日は あと {n}枚」; `tomorrow` otherwise, status 「今日の おけいこは おしまい。明日も あるよ」; never `done`; no chips. The trial's errand link uses `{ brush: { focus, mode: "trace" } }`.
  - `practiceQuest` is unchanged (errands only).
  - Priority stays `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush` in this step; steps 18 and 21 append `garden`, `shop`.
- **Design §4.1 entry.** The 習字教室 map pin, the planting invitation 「習字をのぞく」 and the 手帳 `brush` quest open the desk on おけいこ. The trial errand's 「習字で なぞる」 opens えらんだ 字 on that kanji in なぞり mode.
- **Copy (§A.1, `provisional`, copy exactly; ruby via `ruby()`):**

| Key | Copy |
| --- | --- |
| quest brush title | 習字(しゅうじ)の おけいこ |
| status new | 今日(きょう)は あと {n}枚(まい) |
| status tomorrow | 今日(きょう)の おけいこは おしまい。明日(あした)も あるよ |

  The title replaces the current 「習字の れんしゅう」 (`questCopy` / titles table in `src/quests.ts`).
- **PD8 (index).** Before this step, step 05 routes the errand's 「習字で なぞる」 to `session.focus(k)` in なぞり with つぎへ. This step switches it to the quest target `{ brush: { focus, mode: "trace" } }`, which opens えらんだ 字 with the wall's return buttons (step 07).
- **Pure logic.** `quests.ts` imports no DOM and no `main.ts`; it never reads `previewRank`, `chapter()` or `studyGrade` for quest state. `trial.ts` gains no new imports.
- **No harsh failure copy.**

## 3. Dependencies and prerequisites

- **Steps 07 and 07b (done before this; 07b adds only the clear celebration and the view-only rank progress feedback, and changes no target or return-button behaviour):** the wall and えらんだ 字 exist; `MinigameView.open({ focus, task?, mode? })` opens えらんだ 字 with 「‹ 壁に 戻る」 / 「おけいこに 戻る ›」.
- **Step 01, contract C1 (`src/scheduler.ts`), the parts used here:**

```ts
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
```

- **Step 05, contract C6 (copied unchanged):**

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

  `main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback.

- **Contract C8 (produce exactly this), `src/quests.ts`:**

```ts
export type QuestTarget = { place: Place } | { brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }
  | { trial: "run" } | { trial: "errand" };
```

  `brush` entry: visible once the street is open; `new` while `remaining.due + remaining.fresh > 0` (status 「今日は あと {n}枚」), `tomorrow` otherwise; never `done`; no chips; target `{ brush: "study" }`. `QuestEntry.chips` is removed. Steps 18 and 21 add `garden` and `shop` (`QuestId` grows; priority `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`).

**Existing code (inspected at `e01fb12`; steps 01–07 change some of it):**
- `src/quests.ts`: `QuestTarget` includes `{ brush: BrushCharacter }`; `QuestEntry.chips?: { character: BrushCharacter; next: PracticeRank | "S" }[]`; helpers `cleared`, `brushChips`, `lowestBrush`; rule `brush(p)` returns `done` when all three are S, `doing` when any practice or sheet exists, else `new`; the target for `brush` is `{ brush: lowestBrush(p) }`. `quests(progress, day)` already takes `day`. Step 02 moved ranks to `p.ranks.shuji`, so these helpers may already read `ranks`.
- `src/neighborhood.ts` (≈ lines 228–280): `brushNames` record and the `.brush-chip` buttons (`data-brush`) rendered from `entry.chips`, plus a click handler reading `active.dataset.brush` and calling `follow({ brush })`.
- `src/main.ts` `follow(target)`: `"brush" in target` → `chooseBrushCharacter` + `goTo("brush")` (step 05 may already have changed this to the adapter).
- `src/trial-view.ts`: `deps.brush(character, mode)` for the errand's 「習字で なぞる」 (when `errand.brushLink`); `main.ts` implements it (PD8 version from step 05).
- `src/quests.test.ts`: the first-route AC8 fixtures (F1–F8 and the trial status tests) assert open/done entries and order.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/quests.ts` | C8 `QuestTarget`; remove `chips`, `brushChips`, `lowestBrush`, `cleared` (if unused); new `brush` rule using `remainingToday(p, day, filter)` with the 習字 filter; title and statuses from §A.1; target `{ brush: "study" }` while `new`, `null` for `tomorrow` (as for every `tomorrow`/`done` entry). |
| `src/neighborhood.ts` | Remove the brush chip markup, `brushNames`, and the `data-brush` click branch. |
| `src/main.ts` | `follow`: `{ brush: "study" }` → `goTo("brush")` then `shujiView.open("study")`; `{ brush: { focus, mode } }` → `goTo("brush")` then `shujiView.open({ focus, mode })`. Trial view `brush(character, mode)` callback → `follow({ brush: { focus: character, mode } })` (replaces the PD8 interim). |
| `src/quests.test.ts` | Updated and new tests below. |

### Guidance and invariants

- **The filter.** Build the 習字 `QueueFilter` from the adapter, `{ tasks: shuji.tasks, playable: shuji.content }`. `shuji.content` already applies the served list (C9 `hasGuide`), so the count never includes unserved kanji; do not add a second check. `quests.ts` must stay DOM-free: if importing `src/minigames/shuji.ts` would pull in DOM or asset modules, export a pure `shujiFilter: QueueFilter` from a DOM-free module (for example `src/minigames/shuji-content.ts`, reused by the adapter) and import that. Record the choice in the execution record.
- **Visibility.** The entry is hidden (not returned) until `isStreetOpen(p.garden)`. It is never `doing` and never `done`.
- **Count.** `{n}` = `due + fresh`. A day with nothing due and no new kanji allowed or available is `tomorrow`.
- **Ordering.** Keep `quests()` sorting (open: doing → new → tomorrow then priority; done: reverse priority). `hasNewQuest` keeps counting `new` entries, so the 手帳 dot shows while cards remain today; check the existing dot tests still describe the intended behaviour and update their expectations only where the brush rule legitimately changed.
- **Fixtures.** Every first-route AC8 fixture must keep the same states for all entries except `brush`. Where a fixture's `brush` expectation changes (for example a former `doing` or `done` brush), update it to the new rule and note each changed fixture in the execution record.
- **Errand link.** The trial view stays unchanged apart from what its `brush` callback does in `main.ts`. 「習字で なぞる」 opens えらんだ 字 on the errand kanji in なぞり; its return buttons are the wall's.
- **Exclusions.** No `garden`/`shop` entries (steps 18, 21). No change to `practiceQuest`, trial or errand rules.

## 5. Verification

Write the tests first (Vitest, explicit `day`, saves built from `src/test-support/fixtures/saves.ts`).

**Tests (`src/quests.test.ts`):**
- AC5: a save with the street open and exactly 3 cards due (`srs.cards` with `due ≤ day`) and no new allowance (5 kanji in `srs.intro` for `day`) → `brush` is `new`, status contains 「今日は あと 3枚」, target `{ brush: "study" }`.
- The same save with every due card's `due` set to `day + 1` → `brush` is `tomorrow`, status 「今日の おけいこは おしまい。明日も あるよ」, target `null`.
- A fresh save that has planted (no cards) → `new`, count equals `due + fresh` from `remainingToday` (with the 12 served kanji, `fresh` is 5, the daily limit; assert the computed value, not a literal).
- Unserved kanji do not count: a save with `srs.cards["森:order"]` due today and nothing else due adds nothing for 森 (the filter's `playable` is `shuji.content`, which is false for unserved kanji).
- Street not open → no `brush` entry.
- No entry ever has `chips`; `brush` is never `done` even with every kanji at S.
- All first-route AC8 fixtures: every non-`brush` entry keeps its state and order.
- `hasNewQuest` true while brush is `new`, and false when brush is `tomorrow` and nothing else is new.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "08 engineer" -- npm test
$R run --label "08 engineer" -- npm run check
$R run --label "08 engineer" -- npm run build
```

**Browser check** (Playwright script under `$(git rev-parse --git-common-dir)/orchestrator/step08-qa.mjs`, mobile Chromium and WebKit, 390 × 844 and 320 × 568, against `npm run preview`): with a seeded save that has due cards, open 手帳 → the `brush` entry shows 「今日は あと {n}枚」 with no chips; following it opens the desk on おけいこ. With a seeded open errand whose `brushLink` is true, 「習字で なぞる」 opens えらんだ 字 on the errand kanji in なぞり, and 「‹ 壁に 戻る」 returns to the wall. With an empty queue the entry reads 「今日の おけいこは おしまい。明日も あるよ」 and has no link. No horizontal scroll; stop the server.

## 6. Completion criteria

- [ ] Contract C8 exported exactly; `QuestEntry.chips` and the neighborhood brush chips removed.
- [ ] `brush` rule, copy and targets as above; `follow` and the trial view's brush callback use the new targets.
- [ ] Tests above pass; `npm test`, `npm run check`, `npm run build` pass (runlog IDs recorded); browser check passes on both engines.
- [ ] Changed fixture expectations listed in the execution record.
- [ ] Index row 08 set to `done` with the commit hash; commit `Step 08: Daily brush quest and focus targets`.

## 7. Execution record

**Result.** The 手帳 `brush` quest is a daily entry from `remainingToday`; the chips, `brushNames` and the `data-brush` click branch are gone; the trial errand's 「習字で なぞる」 and the 手帳 row both go through `follow`.

**Changes.**
- `src/minigames/shuji-content.ts` (new, DOM-free): `tasks`, `content`, `shujiFilter`. `shuji.ts` imports them and keeps exporting `queueFilter` (same object), so `quests.ts` imports no DOM or asset module (the choice the task asked to record).
- `src/quests.ts`: C8 `QuestTarget`; `chips`, `brushChips`, `lowestBrush`, `cleared` removed; `brush(p, day)` rule; title 「習字の おけいこ」; `tomorrow` status; target `{ brush: "study" }` while `new`, `null` for `tomorrow` (the shared `entry` rule); `entry` no longer takes `p`.
- `src/neighborhood.ts`, `src/neighborhood.css`: brush chips, `.quest-chips`, `.brush-chip`, `chipKanji`/`chipOf`/`noteChips`, focus-restore of a chip removed (focus returns to the row button).
- `src/main.ts`: `follow` opens `goTo("brush", "study")` or `goTo("brush", { focus, mode })`; the trial view's `brush` callback calls `follow({ brush: { focus, mode } })` (replaces the PD8 interim, which already called `goTo` with the same target).
- `src/chrome-mask.ts` and its test: comments no longer name the 手帳 chips.

**Copy (provisional, §A.1).** Title `習字(しゅうじ)の おけいこ`; new `今日(きょう)は あと {n}枚(まい)`; tomorrow `今日(きょう)の おけいこは おしまい。明日(あした)も あるよ`.

**Changed fixture expectations (`src/quests.test.ts`).**
- F10 (every hand character at S): `brush` was `done`; it is now `new` (nothing is ever done, and a save with no cards has new kanji to introduce). Open `["brush"]`, done list loses `brush`, dot `true` (was `false`). The `brush` entry in F3-F9 keeps its place and state (`new`); every non-`brush` entry is unchanged in every fixture.
- "hasNewQuest ignores tomorrow entries": its brush is now made `tomorrow` (cards due next day, 5 introduced today) and the final open list gains `brush:tomorrow`.
- `targets` table: `brush` is `{ brush: "study" }`; copy table: the brush title and its new/tomorrow statuses replace the old `new`/`done` lines; the old chips tests are replaced by the new `brush` block (AC5, tomorrow, fresh count, unserved kanji, no street, no chips and never done/doing, no served kanji in the row's text or target, `hasNewQuest`).
- The step 06 QA script's 手帳 chip probe (section 9) is rewritten in `step06-qa-08.mjs` (no chips, brush row present and works, no 雨 in the 手帳 over a hidden 雨 write card).

**Write-target leak.** The brush row's title, status and target carry no kanji of any served write answer (unit-tested for all 12 served kanji); the old chips (`data-brush`, text) were the only quest-UI leak and are removed. The chrome mask still covers the 手帳 (the homework row's `errand.line` can name a kanji), and the QA probe S4 shows the 手帳 over a hidden 雨 write card holds no 雨.

**Verification.** Red `npx vitest run src/quests.test.ts` #676 (missing `shuji-content`); green `npm test` #682 (735 passed); `npm run check` #686, `npm run build` #687, `npm run content:check` #688. Browser, against `npm run preview` (the preview server was stopped): `step08-qa.mjs` (new) 320/320 on Pixel 7 Chromium and iPhone 13 WebKit, 390x844 and 320x568, reduced motion on/off, furigana on/off (due count with no chips, row opens おけいこ, empty queue 「今日の おけいこは おしまい。明日も あるよ」 with no link, errand 「習字で なぞる」 opens えらんだ 字 on 土 in なぞり with the wall's return buttons and 「‹ 壁に 戻る」 returns to the wall, no 雨 in the 手帳 over a hidden 雨 write card, no overflow). Regression: `step06-qa-08.mjs` (step 06 copy with section 9 rewritten for the removed chips) #689 1008/1008; `step07-qa-07b.mjs` #690 624/624; `step07b-qa.mjs` #691 504/512: the 8 failures are all iPhone 13 WebKit, where the first real-mouse stroke on the desk does not register (`#check-sheet` stays disabled). Chromium 252/256 sections pass in full. The same failure reproduces identically on an unmodified `HEAD` (900735e) build in a scratch worktree, so it is not caused by this step; it is the pointer problem noted under 07b, now also hit by the script's priming. Step 07b's own record shows a pass on WebKit earlier, so it looks environmental (WebKit build) or flaky; not investigated.

**For later steps.** Steps 18 and 21 append `garden`, `shop` to `questPriority`, `QuestId` and `rules` as before; `brush(p, day)` is the model for a daily entry. Step 12 edits `neighborhood.ts` and `main.ts`: the chip code it might have expected is gone.

