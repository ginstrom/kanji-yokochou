# Step 08: Quest model (`quests(progress, day)`)

[Plan index](index.md) · [Design §4.5](../../designs/kanken10-first-route.md#45-手帳-as-a-quest-log) · [Appendix 手帳 copy](../../designs/kanken10-first-route-content.md#手帳-quest-log-copy-provisional)

## 1. Identity and objective

Step 08 adds `src/quests.ts`, a pure module that derives the 手帳 quest log from `progress` and `day`. It returns the entries, their states (`new`, `doing`, `tomorrow`, `done`), the display order, copy, icons, tap targets and the brush chips. It also moves `parkScene` from `main.ts` into `src/street.ts` so the quest model and `main.ts` share one park rule. This step adds no UI; step 13 renders the result.

## 2. Requirements and context

- **R16.** 手帳 is a quest log. Entries are derived from existing progress and the day, and no quest state is stored. Each entry has one of four states. At most 4 open entries are shown, plus a fold for the rest and a fold for done entries; step 13 does the folding, and this step supplies the order. Every `new` or `doing` entry has a target. A dot shows while any entry is `new`.
- **AC8 (model half).** For each fixture state, `quests(progress, day)` returns the entries, states and order listed below. The save JSON gains no quest fields. The output is the same with the playtest preview on, because `quests` takes no preview input and reads `progress.chapter`, never `chapter()`, `previewRank` or `studyGrade`.
- **Design A7/A8.** The dot marks `new` entries only, with no seen-state. `memo` appears only on days a memo is due, and for the rest of a day after one is done.
- **Purity.** `quests.ts` imports no DOM, no assets and nothing from `main.ts`. Icons are keys (`QuestIcon`), and step 13 maps them to art.

### Entries (design §4.5; first matching state rule wins)

| ID | Visible when | State rules | Target (only for `new`/`doing`) | Icon |
| --- | --- | --- | --- | --- |
| `mugi` | always | done: `street.metMugi` · doing: `street.greetingLine !== null` · new | `{ place: "garden" }` | garden |
| `plant` | `street.metMugi` | done: stage ∉ {choose, seeds, covered} · doing: stage seeds or covered · new: choose | `{ place: "garden" }` | garden |
| `sprout` | stage ∈ {planted, sprout, delivered} | done: delivered · tomorrow: stage planted and `day <= plantedOn` · doing: `attempts.sprout` exists · new | `{ place: "garden" }` | garden |
| `park` | `isStreetOpen(garden)` | done: `raincoat.earned` · tomorrow: `evidence.parkClosed` and no `evidence.parkInside` and `day <= evidence.parkClosed.day` · doing: an attempt exists on `parkScene(progress, day)` · new | `{ place: "park" }` | park |
| `paint` | `isStreetOpen` | done: `evidence.paint` · doing: any `progress.paint` field non-null or `attempts.paint` exists · new | `{ place: "paint" }` | paint |
| `brush` | `isStreetOpen` | done: 雨・土・水 all at S (`practice[c].cleared === 5`) · doing: any `brush.practice` entry or any sheet · new | `{ brush: <lowest-ranked character> }` | brush |
| `memo` | some review group is unlocked (`evidence[group.prerequisite]` exists for a group in `reviewGroups`) | new: `nextReview(progress, day) !== null` · tomorrow: `lastReviewDay === day` · otherwise **hidden** | `{ place: "review" }` | letter |
| `trial` | `isStreetOpen` and `trialReady()` | done: `badges["collar-10"]` · doing: `progress.trial?.kind === "trial"` · tomorrow: last run not passed and `!retryUnlocked(progress, day)` · new: never run, or retry unlocked | `{ trial: "run" }` | teacher |
| `homework` | `errand !== null` | done: `errand.done` · doing: `progress.trial?.kind === "practice"` · new | `{ trial: "errand" }` | teacher |
| `studio` | `progress.chapter <= 9` and `badges["collar-10"]` | done: `homeDoor !== null` · new | `{ place: "studio" }` | studio |

- `homework` comes from `practiceQuest(progress, day)`. In this feature that provider returns the errand entry or `null`. Step 4 will extend the same provider to pick a due `KanjiSkill` when no errand is open, and it will return a `homework`-shaped entry. Keep `quests()` calling the provider, not building `homework` inline.
- When the errand is done, `homework` is in the done list. It disappears when the next run starts, because `startRun` clears `errand` (step 06).
- `target` is `null` for `tomorrow` and `done` entries.
- **Brush chips** (on the `brush` entry whenever it is visible and not done): one chip per 雨・土・水 in `brushCharacters` order, `{ character, next }`, where `next = practiceRanks[cleared]`, or `"S"` when `cleared === 5`. Step 13 renders them as「つぎは C」 or「S！」, each its own 44 px target to `{ brush: c }`. The row body targets the lowest-ranked character, the one with the smallest `cleared`, with ties going to `brushCharacters` order.

### Ordering

- Open entries (`new`, `doing`, `tomorrow`) sort by state, `doing` then `new` then `tomorrow`, and then by `questPriority`: `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush`.
- Done entries follow the open ones, in **reverse** `questPriority` order (newest story beat first).
- `quests()` returns one array: the open entries, then the done entries. Step 13 shows the first 4 open entries, folds the rest under「ほかにも ◯こ」, and puts the done entries under「できたこと（◯）」.
- `hasNewQuest(progress, day)` is `quests(progress, day).some(e => e.state === "new")`. `tomorrow` entries never light the dot.

### Copy (appendix, provisional; copy exactly, with ruby on every kanji)

| Element | Copy |
| --- | --- |
| Section headings | 「いま やること」 · 「ほかにも ◯こ」 · 「できたこと（◯）」 · 「おもいで」 |
| Chips | `new`「あたらしい」 · `doing`「とちゅう」 · `tomorrow`「あしたね」 · `done`「できた」 |
| Dot label (`dotLabel`) | 「手帳（あたらしい ことが あるよ）」 |
| Empty open list (`empty`) | 「きょうは ここまで。また あそびに きてね。」 |

| Quest | Title | new | doing | tomorrow | done |
| --- | --- | --- | --- | --- | --- |
| `mugi` | むぎに あいさつ | 畑で むぎが まってるよ | むぎと おはなしちゅう | — | むぎと なかよく なった |
| `plant` | たねを うえよう | むぎの たねを えらぼう | むぎの メモを よんでね | — | たねを うえた |
| `sprout` | 畑の ようす | じょうろに メモが ついてるよ | メモを もういちど よんでみよう | あした、畑を のぞいてみよう | なえを むぎに とどけた |
| `park` | 公園の お知らせ | お知らせが はってあるよ / あたらしい お知らせが でたよ | お知らせを よんでみよう | あした また お知らせを 見に いこう | きいろい レインコートを もらった |
| `paint` | ペンキやさんの おねがい | おねがいの メモが とどいたよ | いろと かずを たしかめよう | — | ポストを ぬれるように なった |
| `brush` | 習字の れんしゅう | せんせいが 字を おしえてくれるよ | (chips, e.g. 雨「つぎは C」· 土「つぎは D」· 水「S！」) | — | 雨・土・水、ぜんぶ S！ |
| `memo` | 言葉の メモ | メモが とどいたよ | — | きょうの メモは おしまい。あしたも とどくかな | — |
| `trial` | まちの おためし（10級） | せんせいが まってるよ。8もん だよ / もういちど うけられるよ | つづきから（n/8） | あした また うけられるよ / しゅくだいを すると、すぐ うけられるよ | 10級の しるしを もらった！ |
| `homework` | せんせいの しゅくだい | `errand.line` (e.g.「雨は 読めたね。こんどは 書いてみよう。」) | しゅくだいの つづき | — | しゅくだい できた |
| `studio` | ペンキ工房で 戸を ぬろう | となりに ペンキやさんが きたよ | — | — | おうちの 戸を ぬった |

Return-case rules for the cells with `/`, where the first line is the first time and the second line is the return case:
- `park` new uses the second line when `evidence.parkClosed` exists, because that is the second notice.
- `trial` new uses the second line when `trials["trial-k10-town"].runs > 0`.
- `trial` tomorrow uses the second line while `errand` is open and not done.
- `trial` doing status is「つづきから（{answeredCount(run)+1}/8）」. Cap it at 8.
- Status lines never reveal a scene's answer.

## 3. Dependencies and prerequisites

- **Step 05** (C6, existing after it): v3 `Progress` with `trial`, `trials`, `badges`, `errand`, `learning`. `trialId = "trial-k10-town"` and `collarBadge = "collar-10"` in `src/trial.ts`.
- **Step 06** (C7): `trialReady()`, `retryUnlocked(p, day)`, `answeredCount(run)` in `src/trial.ts`.
- **Step 07** (C8): the `Errand` with `line` and `done`, and practice runs (`progress.trial.kind === "practice"`).
- **Existing code:** `isStreetOpen` (`src/street.ts`), `nextReview` (`src/progress.ts`), `reviewGroups`, `ruby` and `SceneId` (`src/scenes.ts`), and `brushCharacters`, `practiceRanks` and `PracticeRank` (`src/brush.ts`). `parkScene()` is currently a local function in `src/main.ts`. It reads the module-level `progress` and `day`:
  ```ts
  function parkScene(): SceneId | null {
    const first = progress.evidence.parkClosed;
    if (!first) return "parkClosed";
    return day > first.day && !progress.evidence.parkInside ? "parkInside" : null;
  }
  ```

### Contract produced (C9, copied from the index)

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

`title`/`status` are HTML (ruby on kanji). `target` is `null` for `tomorrow`/`done`. `parkScene(progress, day): SceneId | null` moves from `main.ts` to `src/street.ts` (exported) so both use it. Trial `doing` status is「つづきから（{answeredCount+1}/8）」.

The `questCopy` shape (`headings…`, `chips…`) is left to the implementer, but it must hold the section headings and chip labels above so step 13 needs no copy of its own. Headings that contain ◯ take a count. Expose them as functions or templates.

Consumed by step 13 (`neighborhood.ts` rendering, the `follow(target)` dispatch, the dot).

## 4. Scope and implementation guidance

**Files**
- `src/quests.ts` (new). `quests`, `practiceQuest`, `hasNewQuest`, `questPriority`, `questCopy`.
- `src/street.ts` (edit). Add `export function parkScene(progress: Progress, day: number): SceneId | null` with the same logic as above. `street.ts` already imports the `Progress` type from `progress.ts`; import `SceneId` as a type only.
- `src/main.ts` (edit). Delete the local `parkScene` and call `parkScene(progress, day)` from `street.ts` at the existing call sites (`activeScene()`, plus `renderPark` if it uses it). Behavior must not change.
- `src/quests.test.ts` (new). The fixtures and assertions below. Fixture builders can live in the test file. Start from `newProgress()` and mutate the fields; don't hand-write full JSON.

**Invariants**
- `quests` is pure and deterministic. It must not mutate `progress`. Assert this by deep-comparing a `structuredClone` taken before and after the call.
- Every `new`/`doing` entry has a non-null `target`, and every `tomorrow`/`done` entry has `target: null`.
- The function reads `progress.chapter` and `badges`. It has no parameter for preview rank, and no code path reaches `previewRank`, `chapter()` or `studyGrade`.
- No new fields on `Progress`, and `writeProgress` output is unchanged by calling `quests`.

**Exclusions.** No DOM, no 手帳 markup and no dot rendering; those belong to step 13. Don't change the trial or errand rules from steps 06–07. Don't add the step 4 due-skill logic to `practiceQuest`.

## 5. Verification

Test-first: write `src/quests.test.ts` before `quests.ts`.

**AC8 fixture table.** The planner derived this table from the rules above. Re-derive each row yourself. If your derivation disagrees, record the difference in the Execution record and flag it to the coordinator. Do not change the rules or this table silently to make the tests pass.

Base for F3 onward: `street.metMugi = true`, `garden = { stage: "planted", seed: "flower", plantedOn: D }`, `evidence.plant` with day D, and `day = D` unless the row says otherwise. "Open" lists the top 4, then the fold after `|`. Unlabelled states in a row are `new`.

| # | Fixture | Expected open (top 4 \| fold) | Expected done | Notes |
| --- | --- | --- | --- | --- |
| F1 | fresh `newProgress()` | [mugi:new] | [] | dot on |
| F2 | met Mugi, stage choose | [plant:new] | [mugi] | |
| F3 | planted same day | [trial:new, park:new, paint:new, brush:new] \| [sprout:tomorrow] | [plant, mugi] | memo hidden |
| F4 | planted, `day = D+1` | [sprout:new, trial, park, paint] \| [brush] | [plant, mugi] | |
| F5 | F3 + `evidence.parkClosed` day D | [trial, paint, brush, sprout:tomorrow] \| [park:tomorrow] | [plant, mugi] | |
| F6 | F3 + active `kind: "trial"` run with 2 responses | [trial:doing「つづきから（3/8）」, park, paint, brush] \| [sprout:tomorrow] | [plant, mugi] | |
| F7 | F3 + `trials.runs = 1`, `lastFinishedOn = D`, `passedOn = null`, errand open | [homework:new, park, paint, brush] \| [sprout:tomorrow, trial:tomorrow] | [plant, mugi] | trial status is the homework line「しゅくだいを すると、すぐ うけられるよ」; homework status = `errand.line` |
| F8 | F7 with `errand.done = true` | [trial:new「もういちど うけられるよ」, park, paint, brush] \| [sprout:tomorrow] | [homework, plant, mugi] | |
| F9 | badge held, `chapter = 9`, `homeDoor = null`, `errand = null` | [studio:new, park, paint, brush] \| [sprout:tomorrow] | [trial, plant, mugi] | |
| F10 | everything done: stage delivered, raincoat earned, `evidence.paint`, all 雨・土・水 `cleared = 5`, badge, `chapter = 9`, `homeDoor` set, no due review, `lastReviewDay ≠ day`, errand null | [] | [brush, paint, park, studio, trial, sprout, plant, mugi] | dot off; the UI shows the empty copy |

**Further cases**
- `memo`: with a review group unlocked and a review due, `memo` is `new` with target `{ place: "review" }`. With `lastReviewDay === day` and nothing active, it is `tomorrow`. Otherwise it is absent. Unlocked means `evidence.sprout`, `evidence.parkInside` or `evidence.paint` exists.
- Brush chips: with `practice` set to 雨 `cleared 1`, 土 `cleared 0` and 水 `cleared 5`, the chips are 雨 `"C"`, 土 `"D"` and 水 `"S"`, and the row target is `{ brush: "土" }`. The entry is `doing`.
- Targets: every open entry's target matches the table in §2.
- Preview independence: run every fixture through `quests` and also through a call made while a test double sets any preview flag. Since `quests` takes no preview input, assert that `quests` has arity 2, and that F3 with `chapter = 9` but no badge shows no `studio`.
- No mutation: `progress` deep-equals its clone after the call, and `JSON.stringify(progress)` is unchanged.
- `hasNewQuest` is true for F1–F9 and false for F10, and false when the only open entries are `tomorrow`.
- `parkScene` (in `street.ts`): no `parkClosed` gives `"parkClosed"`; `parkClosed` on day D with `day = D` gives `null`; with `day = D+1` and no `parkInside` it gives `"parkInside"`; after `parkInside` it gives `null`.
- The copy strings equal the appendix text after you strip `<rt>…</rt>` and tags. Add one assertion per quest for its title.

**Commands** (via runlog, from `/Users/ryan/personal/kanjimura`):
```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "08 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "08 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "08 engineer" -- npm run build
```
All three must pass. Because `parkScene` moved, also run `node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"` and confirm it still passes. If a failure comes from the v3 save change in step 05, note that instead.

## 6. Completion criteria

- [ ] `src/quests.ts` exports the C9 contract exactly. `src/street.ts` exports `parkScene(progress, day)`, and `main.ts` uses it with no behavior change.
- [ ] `src/quests.test.ts` covers F1–F10, memo, chips, targets, preview independence, no mutation, `hasNewQuest` and `parkScene`, and it passes.
- [ ] Any disagreement with the AC8 table is recorded below and flagged.
- [ ] `npm test`, `npm run check` and `npm run build` pass, with the runlog IDs recorded below.
- [ ] Index row 08 is set to `done` with the commit hash. Commit message: `Step 08: Quest model`.

## 7. Execution record

**Step 08 work.**
- Housekeeping commit a4d1cfa (step 07 outcome line in `log.md`) preceded the step.
- Red: runlog #114 (`src/quests.test.ts` failed on the missing `./quests` module). Green: #115 (37 tests). Full: `npm test` 240 passed (#124), `npm run check` exit 0 (#123), `npm run build` exit 0 (#125), `npm run content:check` exit 0 (#122); `model-regressions.mjs` PASS.
- Tests are in `src/quests.test.ts`: F1-F10 (open order, done order, dot), the F6/F7/F8 trial and homework status lines, the 8/8 cap, single-entry state rules, memo, brush chips and target, targets, no mutation, arity 2, `practiceQuest`, `parkScene`, and a title and status copy check with ruby on every kanji.
- `parkScene(progress, day)` moved to `src/street.ts`; `main.ts` calls it from `activeScene()` (the only call site). No behavior change.
- Budgets: no paid calls.

**Assumptions and deviations.**
- No disagreement with the AC8 table; all ten rows derive as written.
- A08-1: the `brush` `doing` status and the `tomorrow`/`done` statuses the table marks "—" are empty strings. For `brush` doing, step 13 renders the chips instead of text.
- A08-2: `homework` `new` status is `errand.line` (already built with ruby by `suggest`); `done`/`doing` statuses come from the table. `practiceQuest` returns the `done` entry while the errand is done, as the task says.
- A08-3: `trial` `tomorrow` requires a recorded run with `passedOn === null` and `!retryUnlocked`; its second-line status shows while an errand is open and not done. In F7 the errand is open, so it is the homework line.
- A08-4: `questCopy` is `{ headings: { now, more(n), done(n), memories }, chips: Record<QuestState, string>, dotLabel, empty }`. `dotLabel` carries ruby on 手帳; the other strings have no kanji.
- A08-5: statuses and titles are HTML with one `<ruby>` per word (for example `お<ruby>知<rt>し</rt></ruby>らせ`); the copy test strips `<rt>` and tags to compare with the appendix.

**For later steps.** Step 13 gets the order from `quests()` (open entries then done) and does the folding. The `brush` target is the lowest-ranked character; chips exist whenever `brush` is not done. `quests` reads `progress.chapter` and `badges` only.
