# 10級 first route: ledger, pilot content and town trial

## 1. Purpose and status

**Feature.** This feature covers next-steps steps 2 and 3 of the [project-bootstrap plan](../implementation-plans/project-bootstrap/next-steps.md), plus code-visible step 1 issues that would block a short phone session. It does three things:

- It adds a 10級 curriculum ledger covering all 80 characters.
- It adds a small set of provisional practice and trial items around 雨・土・水.
- It turns 手帳 into a light **quest log**: a short list of what the pup is doing now and what is done. Each open entry taps through to the place that moves it forward.
- It adds a short, resumable **まちの おためし** (town trial), which appears in 手帳 as a quest entry. Passing it earns the 10級 collar badge, moves the map to 9級 and opens the painter's ペンキ工房, where the pup repaints their front door.

**Problem.** The game promises 漢検 preparation, but nothing in the current build yet links the 80 official characters or the four 10級 tasks to play. The workshop also opens only through the playtest preview toggle.

**Outcome.** A player on a phone can take an 8-item trial in short sittings, stopping and resuming anywhere. They see a friendly result for each task and get a specific errand when they need more practice. Passing earns the collar and opens the workshop exactly once. The game records evidence by kanji and task, which step 4 builds on.

**Status: ready for planning.** The user has resolved the review blocker: the pilot ships as `provisional` content in the playtest build, and review is required before wider release. The remaining open questions in §8 have recommended defaults and do not block implementation. The baseline is commit `1c40465` on branch `feature/kanken10-first-route`.

The [content appendix](kanken10-first-route-content.md) holds the full 80-row ledger, the drafted pilot items and all new player-facing copy.

## 2. Requirements and scope

### Functional requirements

| ID | Requirement |
| --- | --- |
| R1 | A bundled ledger lists all 80 official 10級 characters, each with stroke count, draft readings and a source. A build-time check proves the set equals the official list. |
| R2 | Coverage is computed from the content, not maintained by hand. It shows, for each character and each task (reading, writing from a prompt, stroke order, stroke count), whether the character is only seen in exposure, has practice items, or has trial items. Gaps are visible in a playtest page and in a script report. |
| R3 | Every item and authored scene variant has a stable ID and provenance: `source`, `author`, `basis`, `reviewer`, `reviewStatus` (`provisional` \| `approved` \| `changes-requested` \| `retired`), and `reviewedOn`. |
| R4 | Practice, trial and the future mock are distinct item pools. No item ID appears in more than one pool, and no two items across pools share the same sentence. |
| R5 | Learning evidence is keyed by kanji and task. Exposure, hinted practice, unaided answers in a fresh context, and misses are counted separately. Existing scene evidence, review dates and brush ranks are preserved. |
| R6 | The 10級 trial is a 手帳 quest entry once the street is open (after planting). The trial runs one item at a time and saves its order, its responses and the current item, so the player can leave at any point and resume at the same item. |
| R7 | Reading items are answered with kana tiles. Stroke-order and stroke-count items are answered with number buttons. Writing items are answered on blank paper using the brush desk's ordered-ink input, without a model, guide or coaching. |
| R8 | The writing scorer returns either `correct` or `uncertain`. When the result is uncertain, the player can retry on fresh paper (up to 2 retries) or defer the item to the end of the run (once). A writing item that is still uncertain is recorded as `unclear`. |
| R9 | At the end of a run the player sees a result for each task. A run passes with **at least 6 of 8 correct, including at least one correct reading, one correct writing, and one correct stroke-order or stroke-count item**. |
| R10 | Every run ends with a specific next-practice suggestion: a named kanji and task leading to a playable errand. After a run that does not pass, the next run unlocks when the errand is done or on the next local day, whichever comes first. A new run uses fresh variants where the bank allows. |
| R11 | A pass grants the `collar-10` badge, sets `chapter` to 9, and closes the run, all in one saved state change. Retrying, reloading, a second tab or a repeated tap can never grant the badge twice. The playtest preview toggle and the study grade can never grant it. |
| R12 | After a pass, the ペンキ工房 pin appears through the existing `canVisit` gate. It carries a "new" cue until the front door is painted. The cue is derived from `homeDoor`, so no new field is needed. The painter's first line invites the player to repaint the front door, and the color shows on the garden scene. The pup wears the collar. |
| R13 | The save moves to version 3 under both existing keys. Legacy v1 and v2 saves migrate and keep garden dates, dialogue, reviews, rewards, paintings, brush ranks, drafts, sheets and discoveries. The furigana and sound keys are untouched. |
| R14 | On a reading item, the assessed term never has ruby, whatever the global setting. Writing items never show the target kanji anywhere on screen. Surrounding text keeps optional ruby under the global setting, and the setting itself never changes. |
| R15 | Provisional items are served in this playtest build. A release check lists every served item that is not `approved` and fails a release build. |
| R16 | 手帳 is a quest log. Entries are derived from existing progress and the day, with no stored quest state. Each entry has one of four states: `new`, `doing`, `tomorrow`, `done`. At most 4 open entries are shown, plus a fold for the rest and a fold for done entries. Every `new` or `doing` entry taps through to its place or activity. A dot on both 手帳 buttons appears while any entry is `new`. The quest log takes over from the separate due-memo button and the trial section, and keeps the promise, rank line, discoveries and replays. |

### Quality constraints

- All UI, accessibility labels and errors are in Japanese, and every player-facing kanji carries ruby.
- Tap targets are at least 44 px. The layout fits 320 × 568. Decorative animation honors `prefers-reduced-motion`.
- A run takes about 3–4 minutes. There is a natural stop after item 4, and leaving is always free.
- There are no harsh failure states. A result never uses the word 不合格, and no item shows correct or incorrect until the result screen.

### Non-goals

These belong to step 4 or later: filling the 77 remaining characters, the study-grade selector UI and placement check, 手帳 suggestions driven by review due dates, a retake after passing, the mock exam (step 6), the card game (step 5), and a character recognizer that does not need a known target.

### Acceptance criteria

| AC | Covers | Criterion |
| --- | --- | --- |
| AC1 | R1, R2 | A regression script asserts that the ledger has 80 unique characters equal to the official set and that the stroke-count totals match §5.1. It prints a coverage table identical to the appendix's coverage summary. The playtest 手帳 page shows 80 cells, each with four task marks. |
| AC2 | R3, R4, R15 | The script asserts that every item has provenance and a valid status, and that pools are disjoint. `npm run content:release-check` (proposed) exits non-zero while any provisional item exists. |
| AC3 | R6, R7, R14 | On mobile Chromium and WebKit at 320 × 568, a player completes a run. Reloading on item 3 returns to item 3 with the tiles in the same order. Reloading during a writing item keeps the ink. A reading item with furigana on shows no `<rt>` inside the assessed term. A writing item's DOM does not contain the target kanji. |
| AC4 | R8 | Ink that scores below the threshold, or has the wrong stroke count, shows the uncertain card. Retry clears the paper. Defer moves the item to the end exactly once. |
| AC5 | R9, R10 | A scripted run with 5 correct shows four task rows and "not passed". The 手帳 errand targets the expected kanji and task. Retry is locked until the errand is done or the clock advances one day. |
| AC6 | R11, R12 | A passing run grants the badge, `chapter: 9` and the ribboned studio pin in normal play (with no `?rank=9` parameter). Double-tapping the final answer, reloading on the result screen, and finishing the same run in two tabs each leave exactly one badge. Toggling the preview in `?playtest` never changes `progress.chapter` or `badges`. Painting the door clears the ribbon. |
| AC8 | R16 | For each fixture state, `quests(progress, day)` returns the entries, states and order listed in §4.5: fresh, met Mugi, planted the same day, planted and the next day, park first notice done the same day, run active, run not passed and locked, errand done, passed with the door unpainted, and everything done. At 320 × 568 the log shows the promise, rank and up to 4 open entries without horizontal scroll. Each tap lands on the right place, brush character, trial item or errand. The 手帳 dot appears and clears with `new` entries. The save JSON gains no quest fields. |
| AC7 | R13 | Fixtures for v1 (each stage), v2 (fresh, mid-greeting, planted, delivered with brush sheets and ranks, chapter 9 preview) and v3 load. Save, reload and compare preserve every listed field. An unreadable save is backed up before anything overwrites it. |

## 3. Current system (inspected)

- **Progress.** [`src/progress.ts`](../../src/progress.ts) has `Progress` version 2 with `chapter: Chapter` (`10 | 9` from [`src/street.ts`](../../src/street.ts)). `readProgress` upgrades v1 to v2, and validates and normalizes v2. Any failure throws, and `main.ts` then keeps a `newProgress()` in memory and shows「きろくを よめなかったよ。」. **The next `persist()` overwrites the unreadable save** (see §6).
  - There are two save keys: `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save`. Furigana, sound and the playtest clock have their own keys.
- **Scenes and reviews.** [`src/scenes.ts`](../../src/scenes.ts) gives every scene a `variant`, `skills`, `decisive` phrase, `rank`, `source` and `review` (`design-copy` or `local-editorial`). [`src/reading.ts`](../../src/reading.ts) defines the skills `soil water rain break paint-colors` and `scheduleReview`: a hint or retry makes the item due the next day, and unaided answers stretch the interval to 1, then 3, then 7 days. `finishScene` writes `evidence[sceneId]` and `reviews[skill]`.
- **Brush.** [`src/brush.ts`](../../src/brush.ts) is pure. It has ordered `Ink` on a 400-unit plane, hand-authored ordered `guide`s for 雨・土・水 only, and `brushScore(character, ink)`. That function returns `null` when the stroke count differs from the model, when the ink is too small, when the worst stroke error exceeds 0.36, or, for 雨, when `confidentRain` fails. Otherwise it returns 0–100. Rank goals are D50, C62, B73, A84 and S92.
  - [`src/brush-desk.ts`](../../src/brush-desk.ts) owns the desk UI, including pointer capture (`pointerdown/move/up/cancel`, `setPointerCapture`), `drawInk` and `paintInk`.
- **Map and gates.** `canVisit("studio")` returns `chapter <= 9`. [`src/neighborhood.ts`](../../src/neighborhood.ts) hides each pin whose place fails `canVisit` and already has a `studio` pin labeled ペンキ工房. `main.ts` has `chapter = () => previewRank ? 9 : progress.chapter`, where the preview applies only under `?playtest`, which uses a separate save. The studio scene uses `renderStudioDoor(homeDoor)`, and the garden scene draws `.scene-door` when `homeDoor` is set.
- **手帳.** The `<dialog id="notebook">` in `index.html` contains the promise, the teacher's letter, the current rank, an optional due-memo button, the replays and the discoveries. `mountNeighborhood` fills it when it opens.
- **Tests.** There is no unit runner. The regressions are Node scripts that load TS through Vite `ssrLoadModule` with `node:assert` (`.git/orchestrator/model-regressions.mjs`), together with Playwright-style browser QA scripts for mobile Chromium and WebKit. `npm run check` runs `tsc`.

## 4. Proposed behavior

### 4.1 Player flow

```
map ─ 手帳 ─「まちの おためし 10級」─ intro card ─ items 1–4 ─ rest card ─ items 5–8 ─ result
        ▲                                   │ (‹ 地図へ at any time: run saved)            │
        └──── つづきから (n/8) ◄─────────────┘                                             │
 pass: collar stamp → 「くびわを つける」→ map: ペンキ工房 pin with 「あたらしい」 ribbon → studio: repaint door
 not passed: suggestion card → 「しゅくだいを する」→ practice card(s) → retry unlocked
```

**Entry (手帳).** The trial and the しゅくだい errand are quest entries in the 手帳 quest log (§4.5). Tapping the trial entry starts a run or resumes it (「つづきから（3/8）」). There is no retake after a pass (non-goal).

The trial opens a new place, `trial`. That screen has the teacher sprite, progress pips (●●○○○○○○) and the shared toolbar. The toolbar's「‹ 地図へ」 works as pause.

**Intro card.** The teacher says「まちの おためしだよ。8もん あるけど、とちゅうで やめても だいじょうぶ。」 The player taps「はじめる」.

**Answering an item.**

- **Reading.** The sentence appears with the assessed term underlined and without ruby. Below it are a row of answer cells that grows as the player taps, the kana tiles,「けす」, and「これで こたえる」 (disabled while empty).
- **Stroke order.** A 200 px canvas draws the guide strokes in grey with one stroke thick and red. Number buttons 1…N are laid out in a grid.
- **Stroke count.** The character appears at about 120 px with four number buttons.
- **Writing.** The sentence shows a □ with small kana beside it. Below is a blank square sheet with a faint center cross only, and the buttons「ひとつ もどす」「かきなおす」「これで こたえる」. Recall-mode desk chrome (lesson tabs, model, ladder) is not shown.

Submitting plays a soft stamp ("ぽん") and advances. Correctness is not shown until the result screen, which keeps the trial from turning into answer-hunting.

**Writing that the scorer cannot read.** The teacher says「うーん、よく 見えなかったよ。」 and offers two choices:

- 「もういちど かく」 gives fresh paper. A player gets at most 2 retries per item.
- 「あとで かく」 moves the item to the end of the run. Each item can be deferred once.

When neither choice remains, the card offers only「つぎへ」, and the item is recorded as `unclear`. No model is ever shown during the trial, because it would give the answer away.

**Rest card after the 4th distinct item.**「ここで ひとやすみ できるよ。」 offers「つづける」 or「地図へ もどる」.

**Result screen.** The teacher gives a 花丸 or an encouraging line (appendix copy). Four rows each show a stamp:

| Task | Stamp |
| --- | --- |
| よみ | ◎ all correct · ○ some correct · △ none correct |
| かく | Same stamps. An unclear item counts as △ with the note「見えなかった」. |
| かきじゅん | Same stamps |
| かくすう | Same stamps |

Tapping a row reveals the items in that row with the correct answers. On writing rows, the player's own ink is drawn beside the model, as a small reward and a learning moment. Below the rows sits the suggestion card with its errand button. The button is labeled「しゅくだいを する」, or「やってみる」 after a pass.

**Pass.** A collar animation plays (static when reduced motion is on) and the teacher says「はなまる！ 10級の しるしだよ。」. The button「くびわを つける」 returns to the map. The rank label reads 9級, and the ペンキ工房 pin appears with a small「あたらしい」 ribbon. The ribbon bobs gently when motion is allowed, and the pin's label text never changes.

On the first studio visit, the painter says the appendix line inviting the player to repaint their door, and the existing door palette follows. Visiting clears the ribbon. The paint stall's「となりの おみせを みる」 preview button is hidden once `chapter <= 9`, and that screen instead reads「となりの おみせが ひらいたよ。地図から いってみよう。」. The pup sprite gains a small collar tag in every scene.

**Not passed.** The existing places stay as they are. The errand appears as a new 「せんせいの しゅくだい」 quest, which lights the 手帳 dot, and the trial entry waits as 「あしたね」 until it unlocks.

### 4.2 Pass and retry rules (pilot values, to tune after playtest)

| Rule | Value | Why |
| --- | --- | --- |
| Items per run | 8: 3 reading, 2 writing, 2 order, 1 count | Short enough for one phone sitting. It roughly follows the official weighting: reading ≈ 52%, writing ≈ 40%, order or count ≈ 8% of 150 points. |
| Pass | ≥ 6 correct, with ≥ 1 reading, ≥ 1 writing and ≥ 1 order-or-count correct | 75% sits near the official 80% benchmark. One slip on an 8-item set costs 12.5%, so 7/8 would feel harsh. The domain floor stops a pass without any writing. |
| Writing accept score | `brushScore(target, ink) ≥ 40`. Below 40 or `null` counts as uncertain. | Identity rather than beauty, so it sits below practice D (50). Calibrate it with handwriting samples (§7). |
| Writing retries | 2 retries + 1 deferral per item | Tolerates finger slips and does not penalize scorer doubt. |
| Retry after a run that did not pass | Unlimited runs. Each unlocks when the errand is done or the local day changes. | Never blocks progress for long, and nudges toward practice. |
| Run freshness | Each slot alternates variants a/b. From run 3, each slot takes its least-recently-answered variant. | Variants are fresh across runs 1 and 2. A repeat after that counts toward the pass but not toward `unaided` evidence. |
| Abandoned run | Stays saved indefinitely, with no expiry and no penalty | Pocket-safe |

### 4.3 Next-practice suggestion

When the run finishes, `suggest(run)` picks one target:

1. Collect the items whose outcome is `incorrect` or `unclear`.
2. If there are none, suggest nothing for a pass ("はなまる"). For a run that did not pass, the domain floor must be the cause, so target that domain's first item.
3. Otherwise rank by task priority (`write` > `read` > `order` > `count`), then by slot order, and take the first.
4. The errand covers that kanji and task. Its practice items are all practice items for the same kanji and task. When none exist, it uses up to 2 practice items for the same task on the nearest pilot kanji, in the order 雨, 土, 水, then others.
5. Stroke-order errands also show a「習字で なぞる」 link. It opens the 習字 desk with that character selected in `trace` mode when the character has a brush lesson.
6. The line comes from the appendix table. The「{字}は 読めたね。」 variant is used when the same kanji's reading was correct in this run or has `unaided > 0`.

**Errand play.** Practice items open on the same `trial` screen with a 「しゅくだい」 header and hints available:

- Reading items offer the existing word gloss on surrounding words. The assessed term has a「ヒント」 button that reveals one tile and marks the answer hinted.
- Writing items offer「おてほんを ちらっと 見る」, which shows the model for 1.5 s and marks the answer hinted.

A wrong answer gets「もういちど 見てみよう。」. After the second miss, the item reveals the answer and moves on. The errand is done when every one of its items has been answered. A practice item never shows its result stamp in the trial history.

### 4.4 Edge cases

| Case | Behavior |
| --- | --- |
| Reload mid-item | Resumes at `order[current]` with the saved tiles, chosen number, or writing draft, and with the uncertain card if it was showing. |
| Repeated tap or submit | `answerItem` ignores a submission whose `itemId !== order[current]` or that already has a final response. |
| Two tabs | The existing `storage` listener reloads progress. Granting the badge is idempotent (§5.5). |
| Storage write fails | Play continues in memory, and the existing「きろく できなかったよ。」 message shows. On reload the player resumes from the last saved item, and replaying deterministically gives the same result. |
| Content update removes an item ID | `readProgress` keeps learning records for known IDs and drops unknown ones. An active run containing an unknown ID is discarded and the player sees「おためしを はじめから にしたよ。」. Runs already finished are kept. |
| Playtest preview (`?playtest&rank=9`) | The map shows 9級 as today. The trial still reads `progress.chapter` and `badges`, so the preview neither earns nor hides anything. |
| Garden not yet planted | The trial section is hidden and `canVisit("trial")` is false. |
| Player already passed (loaded save) | The section shows the stamp. `canVisit("trial")` is false unless an errand is open. |

### 4.5 手帳 as a quest log

The notebook stays a small pocket book, not a task manager. It answers "what can I do now?" at a glance. Tapping an entry closes the dialog and takes the pup there.

**Page layout, top to bottom** (dialog width `min(100vw - 16px, 420px)`):

1. **Header.** 漢検手帳 and「閉じる」 (as today).
2. **Promise and rank on one compact block.** The promise「いつか、漢検１級に合格する。」, then「いまの修行 10級」 with the collar stamp beside it once earned. The teacher's letter moves into the memories fold (6).
3. **「いま やること」.** Up to 4 open entries.
4. **「ほかにも ◯こ」.** A `<details>` holding any further open entries. It is hidden when there are none.
5. **「できたこと（◯）」.** A `<details>` of done entries, newest story beat first, closed by default.
6. **「おもいで」.** A `<details>` holding the teacher's letter, 「引っ越しを見る」, 「むぎとの出会いを見る」 and「みつけた もの」 (discoveries, as today). It is closed by default.

**Entry row.** Each row is a full-width button, at least 52 px tall, laid out as a grid of a 24 px pixel icon and a text block.

- The icon is the existing map pin art scaled down with nearest-neighbor. The trial and homework entries use the teacher sprite.
- The text block has a state chip and title on the first line (0.95rem). The status line (0.82rem) is clamped to 2 lines.
- A `›` marks open entries that can be tapped.
- `tomorrow` and `done` rows are not buttons. They are plain list items, so a tap does nothing and nothing looks broken.
- At 320 px, a promise block of about 70 px plus 4 rows of about 60 px fits inside 568 px with the header. The folds scroll inside the dialog.

**States** are derived on every render from `progress` and `day`. No quest state is stored.

| State | Chip | Meaning | Tappable |
| --- | --- | --- | --- |
| `new` | 「あたらしい」 (warm) | Unlocked and not started, or freshly ready again (a new notice, a retry unlocked) | yes |
| `doing` | 「とちゅう」 | Started and resumable | yes |
| `tomorrow` | 「あしたね」 (dimmed, small moon icon) | Waiting for a later local day. The status line says what happens tomorrow. | no |
| `done` | 「できた」 (花丸 stamp) | Finished. Shown only in the done fold. | no |

**Come back tomorrow.** A `tomorrow` entry stays in the open list, sorted last, so the player can see the walk will continue. The playtest「つぎの ひ」 button changes `day`, and the entry flips to `new` on the next render.

**Entries.** The quest IDs are stable. All copy lives in the [appendix](kanken10-first-route-content.md#手帳-quest-log-copy-provisional).

| ID | Visible when | State rules (first match wins) | Tap goes to |
| --- | --- | --- | --- |
| `mugi` | always | done: `street.metMugi` · doing: `greetingLine !== null` · new | `garden` |
| `plant` | `metMugi` | done: stage ∉ {choose, seeds, covered} · doing: seeds/covered · new: choose | `garden` |
| `sprout` | stage ∈ {planted, sprout, delivered} | done: delivered · tomorrow: planted and `day <= plantedOn` · doing: `attempts.sprout` · new | `garden` |
| `park` | `isStreetOpen` | done: `raincoat.earned` · tomorrow: `evidence.parkClosed` and no `parkInside` and `day <= parkClosed.day` · doing: an attempt exists on the current park scene · new | `park` |
| `paint` | `isStreetOpen` | done: `evidence.paint` · doing: any `progress.paint` field is set or `attempts.paint` exists · new | `paint` |
| `brush` | `isStreetOpen` | done: all three characters at S · doing: any practice or sheet · new | `brush`. The row has three small chips, 雨・土・水, each showing the next tier (「つぎは C」) and each its own 44 px tap target that opens the desk on that character. The row body opens the desk on the lowest-ranked character. |
| `memo` | some review group is unlocked | new: `nextReview(progress, day)` is not null · tomorrow: `lastReviewDay === day` · otherwise hidden (it is a daily drop, not a chore) | `review` |
| `trial` | `isStreetOpen` and `trialReady()` | done: `badges["collar-10"]` · doing: an active run of kind `trial` (status「つづきから（n/8）」) · tomorrow: last run not passed and `!retryUnlocked` · new: never run, or retry unlocked (「もういちど うけられるよ」) | start or resume the run |
| `homework` | `errand !== null` | done: `errand.done` · doing: an active run of kind `practice` · new | the errand practice. Its status line is the errand's suggestion line, for example「雨は 読めたね。こんどは 書いてみよう。」 |
| `studio` | `progress.chapter <= 9` and the badge is held | done: `homeDoor !== null` · new | `studio` |

- The quest log reads `progress.chapter`, not the preview `chapter()`, so the playtest preview adds no workshop quest.
- When the errand is done, the `homework` entry moves to the done fold. It disappears when the next trial run starts, because `startRun` clears `errand`.

**Ordering.** Open entries sort by state (`doing`, then `new`, then `tomorrow`) and then by a fixed story priority: `mugi`, `plant`, `sprout`, `homework`, `trial`, `studio`, `park`, `paint`, `memo`, `brush`. The fixed priority puts the current errand and the trial ahead of free practice. It also means the trial entry is visible in the top 4 as soon as the street opens. Done entries list in reverse story priority, so the newest beat comes first.

**手帳 dot.** Both 手帳 buttons (map header and place toolbar) show the existing `.has-letter`-style dot while any entry is `new`. Their `aria-label` becomes「手帳（あたらしい ことが あるよ）」. The dot is derived, so it clears as soon as the player starts the thing. It never nags about `tomorrow` entries.

**Step 4 compatibility.** `quests()` takes its practice row from a single provider, `practiceQuest(progress, day)`. In this feature that provider returns the `homework` errand. Step 4 extends the same provider to choose a due `KanjiSkill` (by `learning.skills[*].review.due`) when no errand is open, and returns a `homework`-shaped entry such as「水を 書いてみよう」 that opens the matching practice item or 習字 character. The quest log's layout, states and ordering do not change.

The playtest-only「80字の ちず」 coverage page is the last row of the memories fold, shown only under `?playtest`.

## 5. Technical design

### 5.1 Files (all proposed)

| File | Responsibility |
| --- | --- |
| `src/curriculum.ts` (new) | The `kanji10` tuple of the 80 characters, `Kanji10` type, `Task = "read" \| "write" \| "order" \| "count"`, `KanjiSkill = \`${Kanji10}:${Task}\``, the `ledger` (strokes, draft readings, source), `sceneKanji: Record<SceneId, Kanji10[]>`, `Provenance`, and `coverage()`. Pure. |
| `src/curriculum-items.ts` (new) | The pilot item bank from the appendix, the `trialSlots` for `trial-k10-town`, and the suggestion copy. Pure data. |
| `src/learning.ts` (new) | `LearningState`, plus `recordExposure`, `recordAnswer` and `migrateLearning`. Pure. Uses `scheduleReview` from `reading.ts`. |
| `src/trial.ts` (new) | Pure trial rules: `startRun`, `currentItem`, `answerItem`, `markUncertain`, `deferItem`, `finishRun`, `grantCollar`, `suggest`, `retryUnlocked`, `trialReady`, `validTrialState`. It owns assessment state and chapter changes, as the next-steps contract requires. |
| `src/ink-pad.ts` (new) | Extracted from `brush-desk.ts`: `drawInk` and `attachInkInput(canvas, { canDraw, onStroke, onRedraw })`. It owns pointer capture and the plane mapping. `brush-desk.ts` is refactored to use it, with no change in behavior. |
| `src/trial-view.ts` (new) | DOM for the `trial` place: the intro card, the four item renderers, the uncertain card, the rest card, the result screen, and practice mode. It receives `current()`, `persist()`, `leave()` and `day()`, matching the `mountBrush` style. |
| `src/progress.ts` | v3 type, `newProgress`, migrations, validators, `places` adds `"trial"`, and the unreadable-save backup helper. |
| `src/quests.ts` (new) | Pure `quests(progress, day): QuestEntry[]` and `practiceQuest()` (§4.5). `QuestEntry = { id: QuestId; state: "new" \| "doing" \| "tomorrow" \| "done"; title: string; status: string; icon: string; target: QuestTarget \| null; chips?: { character: BrushCharacter; next: PracticeRank \| "S" }[] }`. `QuestTarget = { place: Place } \| { brush: BrushCharacter } \| { trial: "run" } \| { trial: "errand" }`. |
| `src/street.ts` | `canVisit("trial")`. |
| `src/neighborhood.ts` | Renders the 手帳 quest log from `quests()` and dispatches each `QuestTarget` through a new `follow(target)` callback from `main.ts`. Also owns the 手帳 dot, the folds, the derived 「あたらしい」 ribbon on the studio pin, the collar class on `.scene-pup`, and the playtest-only 「80字の ちず」 page. The `notebook-practice` button is removed and the `memo` quest replaces it. |
| `src/main.ts` | Routes `trial`, records exposures in `complete()` through `sceneKanji`, sends brush scored attempts to `order` practice, implements `follow(target)` (`goTo`, brush character select, `startRun` or resume, errand start), refreshes the 手帳 dot after every `persist()`, shows the painter's door line while `homeDoor === null`, and hides the paint-stall preview once the chapter is ≤ 9. |
| `src/brush-desk.ts` | Uses `ink-pad.ts`. Adds an `onScored(character)` callback and the step 1 messages (§5.9). |
| `index.html`, `src/style.css`, `src/neighborhood.css` | A `<section id="trial-view">`, the 手帳 quest-log markup (list, folds, memories), tiles, number grid, stamps, ribbon and collar styles. |
| `art/` + sprites | `collar_10.png` (a small tag overlay for the pup, 2 frames for a glint) and a `stamp_hanamaru.png` stamp. Exported with the existing sprite-tool and checked with `npm run sprites:check`. |
| `package.json` | `content:check` and `content:release-check` scripts (Node + Vite `ssrLoadModule`, like the existing regressions). |

### 5.2 Content and provenance types

```ts
type ReviewStatus = "provisional" | "approved" | "changes-requested" | "retired";
interface Provenance {
  source: "original" | "opening-story" | "first-chapter" | "local-variant";
  author: string;              // "designer-draft"
  basis: string;               // e.g. "kanken-10-sample-section-1" (format only)
  reviewer: string | null;     // null until reviewed
  reviewStatus: ReviewStatus;
  reviewedOn: string | null;   // ISO date
}
type Pool = "practice" | "trial" | "mock";
interface ItemBase { id: ItemId; pool: Pool; kanji: Kanji10; task: Task; rank: 10; provenance: Provenance }
interface ReadItem  extends ItemBase { task: "read";  before: string; term: string; after: string; answer: string; accepted: string[]; tiles: string[] }
interface WriteItem extends ItemBase { task: "write"; before: string; kana: string; after: string; answer: BrushCharacter }
interface OrderItem extends ItemBase { task: "order"; kanji: BrushCharacter; stroke: number; answer: number }   // buttons 1..guide.length
interface CountItem extends ItemBase { task: "count"; choices: [number, number, number, number]; answer: number }
interface TrialSlot { id: string; task: Task; variants: [ItemId, ItemId] }
```

- `before` and `after` hold HTML built with `ruby()`. `term` and `kana` are plain text and never wrapped in ruby, which is how R14 is enforced structurally. Changing the global furigana setting does nothing to them.
- `served(item)` returns true when `reviewStatus` is `provisional` or `approved`, per the user's decision. `content:release-check` fails if any served item is `provisional`.
- Existing scenes keep their `source` and `review` fields. Mapping `design-copy` and `local-editorial` onto `ReviewStatus` waits until those scenes are reviewed. For now the coverage report shows them as provisional.
- **Content checks** (`content:check`, also run inside the regressions):
  - 80 unique ledger characters, equal to the official string recorded in the appendix.
  - Pools are disjoint.
  - Every trial slot has 2 served variants of its task.
  - `tiles ⊇ answer kana` and `accepted` includes `answer`.
  - The `term` kanji does not appear in `before`/`after`.
  - The writing `answer` does not appear anywhere in the item text.
  - `order.stroke ≤ guide length`.
  - `count.answer === ledger strokes` and lies in `choices`.
  - The trial prompt strings contain no kanji.

### 5.3 Save v3

```ts
interface ProgressV3 extends Omit<ProgressV2, "version"> {
  version: 3;
  place: Place;                       // places += "trial"
  studyGrade: 10;                     // stored separately; no UI until step 4; never read by grants
  learning: LearningState;
  trial: TrialRun | null;             // active run or errand session
  trials: Partial<Record<"trial-k10-town", TrialRecord>>;
  badges: Partial<Record<"collar-10", { day: number; run: number }>>;
  errand: Errand | null;
}
interface SkillRecord { exposures: number; firstSeen: number | null; lastSeen: number | null;
  hinted: number; unaided: number; missed: number; review: Review | null }
interface LearningState {
  skills: Partial<Record<KanjiSkill, SkillRecord>>;
  items: Partial<Record<ItemId, { day: number; outcome: Outcome; hinted: boolean }>>;   // latest per item
}
type Outcome = "correct" | "incorrect" | "unclear";
interface TrialRun {
  kind: "trial" | "practice";
  trial: "trial-k10-town";
  run: number;                        // 1-based attempt number; 0 for practice
  order: ItemId[];                    // ordered; a deferred id is appended once
  current: number;                    // index into order
  responses: Partial<Record<ItemId, { outcome: Outcome; answer: string; score: number | null; ink?: Ink; day: number }>>;
  pending: { tries: number; deferred: boolean; uncertain: boolean; draft: Ink; tiles: string[]; choice: number | null };
  restSeen: boolean;
  startedOn: number;
}
interface TrialRecord { runs: number; lastFinishedOn: number | null; passedOn: number | null;
  last: Record<Task, { correct: number; total: number; unclear: number }> | null;
  variantsSeen: Partial<Record<string /* slot */, Partial<Record<ItemId, number /* run */>>>>;
  lastRun: Pick<TrialRun, "order" | "responses"> | null }          // for the result screen
interface Errand { kanji: Kanji10; task: Task; items: ItemId[]; line: string; createdOn: number; done: boolean; brushLink: boolean }
```

- The quest log adds **no** save fields. Everything in §4.5 is derived from these fields plus `day`, and the studio ribbon is derived from `homeDoor`.
- `pending` is reset at each item and keeps the in-progress answer, so a reload restores it exactly (R6).
- The ink caps (32 strokes × 161 points) and `validInk` are reused from `brush.ts`, and `validInk` is exported. Two stored writing inks per run keep the save well under 100 KB.

### 5.4 Evidence rules (`learning.ts`)

| Event | Effect on `skills[kanji:task]` | Review |
| --- | --- | --- |
| A scene finishes (`complete()`) | `exposures++` and `lastSeen` for each `sceneKanji[id]` on the `read` task only | none |
| Brush「せんせいに みせる」 with a non-null score | `hinted++` on `{char}:order`, because the model is available on the desk | none |
| Practice item answered | `hinted++` if a hint was used or it took more than one try, otherwise `unaided++` only when the item was never answered before. A second miss adds `missed++`. | `scheduleReview(review, {hinted, retried}, day)` |
| Trial item `correct` | `unaided++` if the item ID had never been answered before | `scheduleReview(review, {hinted:false, retried:false}, day)` |
| Trial item `incorrect` | `missed++` | `scheduleReview(review, {hinted:false, retried:true}, day)`, due the next day |
| Trial item `unclear` | `exposures++` only. Scorer doubt is not evidence. | none |

Old `reviews` (soil, water and so on) and `evidence[sceneId]` are left untouched. Step 4 reads both.

### 5.5 Trial transitions (`trial.ts`)

- **`startRun(p, day)`** requires that `trialReady()` holds (every slot has served variants), that `canVisit("trial")` holds, that there is no badge, that `p.trial` is null or a practice session, and that `retryUnlocked(p, day)`.
  - It builds `order` from `trialSlots`, picking each slot's variant per §4.2.
  - It clears `p.errand`, because the homework belongs to the previous run.
  - It sets `p.trial` and `p.place = "trial"`.
- **`retryUnlocked(p, day)`** is true when `trials.runs === 0`, or `errand?.done`, or `day > lastFinishedOn`.
- **`answerItem(p, itemId, answer, day)`** is a no-op unless `p.trial.order[p.trial.current] === itemId` and that item has no response yet.
  - **Read** is `correct` when the answer is in `accepted`.
  - **Order and count** are `correct` when `answer === item.answer`.
  - **Write**: when `brushScore(target, ink) ≥ 40`, the item is `correct`. Otherwise it sets `pending.uncertain = true` and returns without advancing.
  - On success it stores the response, records evidence, sets `current++` and resets `pending`.
  - If the run is a trial and `current === order.length`, it calls `finishRun`.
- **`retryWriting`** clears the draft and increments `tries` (max 2).
- **`deferItem`** appends the item ID to `order` and advances `current` past the first occurrence, once per item. The ID therefore appears twice in `order`, and only the later occurrence is ever answered. An item counts as already deferred when its ID occurs twice in `order`, so the flag can't be lost across a reload.
- **`giveUpUnclear`** records `unclear` and advances.
- **`finishRun(p, day)`** runs in a single mutation:
  1. It computes `last` per task and decides `passed`.
  2. It updates `trials` (`runs++`, `lastFinishedOn`, `variantsSeen`).
  3. On a pass it calls `grantCollar(p, day, run)`.
  4. It sets `p.errand` from `suggest()` (optional after a pass).
  5. It keeps the run's responses for the result screen as `trials.lastRun = { order, responses }`.
  6. It sets `p.trial = null`.

  The caller then calls `persist()` once. Because `writeProgress` is a single `localStorage.setItem` of the whole object, the badge, chapter, pin and closed run are saved together or not at all.
- **`grantCollar(p, day, run)`** does nothing if `p.badges["collar-10"]` already exists. Otherwise it sets `badges["collar-10"]`, and sets `chapter = 9` (never lowering a chapter already ≥ 9).
  - Grants are only possible through `finishRun` on a `kind: "trial"` run.
  - It never reads `previewRank`, `chapter()` or `studyGrade`.
- **Errand practice** uses `p.trial` with `kind: "practice"`, built from `errand.items`. When it finishes, it sets `errand.done = true` and `p.trial = null`. Starting an errand while a trial run is active is not offered: the errand button is hidden during a run.

### 5.6 Writing input reuse

`ink-pad.ts` exports `attachInkInput` and `drawInk`, extracted verbatim from `brush-desk.ts`: the pointer events, the `addPoint` thinning, the 2-unit move threshold and `touch-action: none`.

The trial writing sheet is an 800 × 800 canvas on the same 400-unit plane, so `brushScore` works unchanged. It draws only the faint center cross, and no guide, no numbers, no coaching box and no red mark. The trial never calls `recordBrushAttempt`, so 習字 D–S ranks and meters are untouched. Desk drafts (`brush.draft`, `brush.drafts`) are separate from `trial.pending.draft`.

### 5.7 Map, pin and front door

- `canVisit` adds `case "trial": return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand)`.
- `studio` stays `chapter <= 9`, which is the existing gate.
- `renderMap` adds `data-new` to the studio pin while `badges["collar-10"]` is held and `homeDoor === null`. CSS draws a pixel ribbon reading 「あたらしい」 above the illustration, outside the label, so the label keeps its position. A 1.2 s bob runs under `prefers-reduced-motion: no-preference` only.
- The studio scene shows the painter's door line while `homeDoor === null`. Choosing a color clears the ribbon and moves the `studio` quest to done. The door palette and garden `.scene-door` are unchanged.
- The pup's `.scene-pup` gains a `has-collar` class that overlays `collar_10.png`, and the 手帳 shows the collar stamp.

### 5.8 Migration (`progress.ts`)

`readProgress` runs in this order:

1. **v1.** Run the existing v1 → v2 builder.
2. **v2.** Validate with the existing `validProgress` and apply the existing normalization.
3. **Upgrade to v3.** `upgradeToV3` adds `studyGrade: 10`, `trial: null`, `trials: {}`, `badges: {}`, `errand: null`, and `learning: migrateLearning(p)`. That function:
   - adds `exposures` and `firstSeen`/`lastSeen` on `read` for each `sceneKanji[id]` of every `evidence[id]`, using `evidence.day`;
   - sets `hinted = brush.practice[c].cleared` on `{c}:order` for 雨・土・水.

   It maps nothing to unaided reading or writing, because none of the existing actions support that claim.
4. **v3.** Validate the v2-shaped fields with the same checks and the v3 fields with `validLearning`, `validTrialState` and `validErrand`. Sanitize unknown item IDs (§4.4).

| Case | Rule |
| --- | --- |
| A v2 save with `chapter: 9` (only possible by hand or from old test data) | `chapter` is preserved and `badges` stays empty. The map never regresses, and the next-steps contract only forbids *earning* chapter 9 without a badge. This is assumption A4. |
| `readProgress` fails | Before `main.ts` lets anything overwrite the save, it copies the raw string once to `${key}:unreadable` (only when that key is absent) and shows「きろくを よめなかったよ。まえの きろくは のこして あるよ。」. |

The backup case protects against the v3 → older-build rollback case (§6). Both `saveKey` and `playtestSaveKey` go through the same function, and the sessionStorage preview migration in `main.ts` is unchanged.

### 5.9 Step 1 issues visible in code that could block a short first session

These are **inferred from code only**. No playtest result is assumed. The phone retest decides whether each one is real.

| # | Issue | Evidence | Proposed fix (small, same files) |
| --- | --- | --- | --- |
| S1 | When the number of strokes is wrong, the D meter never moves, and the only message is「うすい せんが おてほんだよ。かたちを くらべてみよう。」. A beginner who writes 雨's ㇇ as two strokes (9 instead of 8) cannot clear D and is not told why. The same thing makes trial writing `uncertain`. | `brushScore` returns `null` when `ink.length !== guide.length`. `lowConfidence` text in `brush-desk.ts`. | In **practice only**, when the stroke count differs, show「せんの かずが ちがうみたい。おてほんは {n}かくだよ。」 and number the overlay. The trial keeps its neutral uncertain card, because it assesses stroke count. |
| S2 | After「せんせいに みせる」 the sheet ignores touches until「かきつづける」 is pressed, with no message. It can feel frozen. | `pointerdown` returns early when `checked`. | When a touch arrives on a checked sheet, set the status to「かきつづける を おすと、また かけるよ。」. |
| S3 | `今日はここまで` appears only after a tier clears. A player who stops before clearing D uses「‹ 地図へ」 instead. The draft still saves, so this is not a blocker, but the step 1 retest should look for it. | `finish.hidden = !brush.passedRank`. | No change. Record it in the step 1 retest. |
| S4 | An unreadable save is silently overwritten on the first action. | the `main.ts` catch, then `persist()` | The backup in §5.8. This matters more once v3 ships. |

## 6. Consequences

- **Compatibility and rollback.** v3 is one-way. An older cached build that opens a v3 save fails validation, and today it would overwrite that save. With S4's backup in place, a rollback keeps the player's v3 data under `:unreadable`. The backup must ship together with v3.
- **Fairness and trust.** Writing assessment relies on a target-matching shape scorer, not on recognition. It can accept a lookalike, such as 士 for 土, and it marks unusual but legible handwriting `uncertain` rather than wrong. The design makes these errors cheap with retry, defer and `unclear` instead of incorrect, and they are calibrated in §7.
- **Content risk.** The pilot is provisional, unreviewed Japanese, served in the playtest build per the user. `content:release-check` stops wider release until review.
- **Privacy.** Everything stays in local storage. No new network calls are made.
- **Performance.** The bank is bundled, small static data (< 10 KB). Canvases are reused.
- **Scope after this.** Step 4 scales content and needs ordered stroke data for 77 more characters. See Q4.

## 7. Verification

**Pure regressions** go in a new script, `trial-regressions.mjs`, beside the existing ones, using Vite `ssrLoadModule` and `node:assert`.

- **Ledger and content.**
  - The 80 characters equal the official set.
  - The stroke-count distribution is {1:1, 2:8, 3:13, 4:14, 5:13, 6:12, 7:9, 8:6, 9:2, 10:1, 12:1}.
  - Every content check in §5.2 passes.
  - Coverage output matches the appendix.
- **Trial rules.**
  - Runs 1, 2 and 3 pick variants a, b, a.
  - A stale or duplicate `answerItem` is a no-op.
  - Defer appends exactly once. The retry cap is 2.
  - Pass boundary cases: 6 correct with all domains passes. 7 correct with writing 0 fails. 5 correct fails.
  - `suggest` priority and fallback.
  - `retryUnlocked` responds to errand completion and to the day changing.
- **Grant.**
  - `finishRun` twice on the same state leaves one badge and `chapter` 9.
  - `grantCollar` with a badge present does nothing.
  - Changing `previewRank` and `studyGrade` changes no grant fields.
- **Quest log.** `quests()` against the AC8 fixture table: states, visibility, order, targets, brush chips, and the `memo` daily behavior. Run it once with `previewRank` on and confirm the output is unchanged.
- **Evidence.** Each row of the §5.4 table holds. A repeat item does not raise `unaided`. Existing `reviews` and `evidence` are byte-identical after a trial.
- **Migration.** v1 fixtures for each stage, v2 fixtures (listed in AC7) and v3 round-trip. Unknown item IDs are sanitized. The unreadable-save backup is written once.
- **Writing scorer.** Guide ink is `correct` for each of 雨・土・水. A reversed-order 水 is `uncertain`. Wrong stroke counts are `uncertain`.

**Browser QA** (mobile Chromium and WebKit, 320 × 568 and 390 × 844, reduced motion on and off):

- AC3–AC6 end to end in normal play, with no `?rank`.
- AC8: open 手帳 at each fixture state at 320 × 568 and 390 × 844. Check the entry order and chips. Tap each open entry and confirm the landing place. The dot appears and clears. Furigana on and off keeps the rows within 2 status lines. The fold toggles work with the keyboard and a screen reader (each row is a `button` with its title and status as its name; `tomorrow` rows are not focusable).
- Furigana on and off on reading and writing items (R14).
- Reload on every item type, and on the uncertain card.
- The studio ribbon clears on visit.
- Paint stall and 習字 regressions (D–S meters unchanged after a trial).
- Separate normal and playtest saves.
- Run `npm run check`, `npm run build` and `npm run sprites:check`.

**Handwriting calibration, which must happen before trusting promotion.**

- Collect finger-written samples on phones: at least 3 writers × 5 attempts each of 雨・土・水, plus deliberate lookalikes and wrong characters (士 for 土, 氷 for 水, wrong stroke counts).
- Report the acceptance rate for legible writing at thresholds 30, 40 and 50, and the false-accept rate.
- The target is that at least 85% of legible samples are accepted within 3 tries and no more than 10% of wrong characters are accepted.
- Adjust `writeAcceptScore` and record the result in the feature record.

**Phone playtest of step 3.** On a physical phone, a player finishes the pilot run with one reload between items and earns the workshop in normal play. Record:

- the time per run;
- where the player paused;
- how many writing items were uncertain;
- whether the suggestion made sense to the player, in their own words.

## 8. Open questions and assumptions

**Resolved by the user.**

- **Review.** The pilot ships as `provisional` and is usable in the trial, with review before wider release.
- **Baseline.** Commit `1c40465`, branch `feature/kanken10-first-route`. Nothing is committed by this design.
- **Pass rule.** 6/8 with the domain floors is approved as written.
- **Writing.** Writing stays required to pass. The unclear, retry and defer handling stays as designed, and there is no "scorer doubt pass".
- **手帳.** The user asked for 手帳 to work as a quest log; §4.5 is the design for it.

**Assumptions.**

- **A1.** One trial screen serves both the trial and errand practice. It is a new place, not a map pin, entered only from 手帳.
- **A2.** Writing and stroke-order items are limited to 雨・土・水, the only characters with ordered stroke models. Count items work for any character.
- **A3.** `studyGrade` is stored as `10` without UI. Step 4 adds the selector.
- **A4.** A legacy v2 `chapter: 9` is preserved without a badge.
- **A5.** There is no retake after passing in this feature.
- **A6.** The collar and ribbon art are new small sprites in the existing pipeline.
- **A7.** Quest entries are derived only. The 手帳 dot marks `new` entries, not "unseen" changes, so no seen-state is stored. If playtesters find a long-ignored `new` dot naggy, a later change can store a seen set.
- **A8.** The `memo` quest appears only on days a memo is due, and for the rest of the day after one is done. It is not a permanent chore.

**Open questions (none blocking).**

| Q | Question | Recommendation |
| --- | --- | --- |
| Q1 | Is the retry unlock (errand done or next day) right? The pass rule itself is approved. | Ship it for the playtest and retune from the data before step 4. |
| Q2 | Writing stays required to pass, so what happens if calibration shows the scorer rejects legible handwriting? | Tune `writeAcceptScore` and the S1 practice message. Don't relax the rule unless the user decides to. |
| Q3 | Should reading use kana tiles or a 2-choice format like official section 4? | Tiles. They are closer to supplying the reading, which the vision calls stronger evidence. Add a 2-choice reading format in step 4 for compound words. |
| Q4 | Where will ordered stroke data for the other 77 characters come from? KanjiVG is CC BY-SA 3.0, which brings attribution and share-alike obligations for derived data. | Decide before step 4. Either hand-author original guides like the existing three, or adopt KanjiVG with attribution and accept share-alike for the stroke data file. This needs the user's call on licensing. |
| Q5 | Exam time for the step 6 mock | The overview page does not give it. Confirm it from the official schedule pages in step 6. |
