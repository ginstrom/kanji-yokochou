# Minigame-first progression: scheduler, ranks, rewards and garden plots

Status: **recommended, awaiting user decisions** (§8). Requests and decision log: [feature record](../features/minigame-progression.md).

## 1. Context and forces

Minigames become the main play. 習字 comes first, then はたけ invaders, cards and others. Together they should cover every 漢検 domain, including 熟語 later. They award per-kanji ranks (D→S), points, and decorations or tools for the neighbourhood. All minigames share an Anki-style spaced-repetition scheduler with a **つぎへ** control. A wall shows every kanji in the current 級. A garden of plots replaces the single scripted planting. The town trial remains the only gate to the next 級. Name side quests are optional and never affect 級 progress.

Forces:

- **Honest 級 gate.** Minigame play must never decide a trial pass.
- **One schedule.** Every minigame shares one scheduler.
- **Stable saves.** The project rule is to migrate existing v1–v3 saves explicitly and lose nothing, including garden dates, brush ranks and evidence.
- **Two-tab safety.** `saveUnlessBehind` and `isBehind` must also protect new rewards.
- **Small phone sessions.** The day-granular clock (`src/clock.ts`) and `?playtest` must stay separate.
- **Content limit.** 習字 has stroke guides for only 雨・土・水 (`brushCharacters` in `src/brush.ts`), while the wall needs all 80.

## 2. Current architecture (inspected)

- **Save.** `src/progress.ts` stores the v3 `Progress`. Its reader chain is v1→v2→`upgradeToV3`, with validation, `sanitize` and `isBehind`. A stale tab adopts the stored save when that save holds a badge, a later chapter, more trial runs or more errand work.
- **Evidence.** `src/learning.ts` keeps `learning.skills[kanji:task]`, recording exposures, hinted, unaided and missed answers, and `review`. It also keeps `learning.items` for first-answer rules. `review` uses `scheduleReview` in `src/reading.ts`, a 1/3/7-day streak ladder. A practice item and a trial item both reschedule it.
- **Legacy reviews.** `progress.reviews` (soil, water and so on) and `evidence[sceneId]` are the older scene reviews.
- **習字.** `src/brush.ts` owns ink, scoring (`brushScore`), rank ladders (`brush.practice[char] = {cleared, best}`, with goals 50/62/73/84/92 for D..S), drafts and sheets. `src/brush-desk.ts` provides `mountBrush(desk, current, persist, leave, onScored)`. `src/main.ts` records `recordBrushScored`, which adds a hinted `order` answer.
- **Trial.** `src/trial.ts` holds the trial and errands. `trialReady()` checks only content. A pass depends only on a trial run (`passes`, `grantCollar`).
- **Garden.** `src/garden.ts` is one state machine: `choose → seeds → covered → planted(plantedOn) → sprout → delivered`. `promoteGarden` in `progress.ts`, `isStreetOpen` in `src/street.ts` and the plant and sprout quests in `src/quests.ts` read it. `src/main.ts` renders it.
- **Quests.** `quests.ts` derives every entry from `Progress`, so quests have no saved state of their own. `practiceQuest` is the documented extension point.
- **Integration.** `main.ts` (35 KB) wires every screen. It has no minigame abstraction, inventory, points or placement model.

## 3. Options

**A. Grow each minigame's own state (as 習字 does now).** Each minigame would own its schedule, ranks and rewards. This needs the least work now, but it contradicts the request for one shared scheduler and duplicates reward and double-grant logic.

**B. Shared core services with minigames as plug-ins (recommended).** Small pure modules would each own one concern: scheduling, evidence, ranks, wallet and rewards, and garden. A minigame receives a session context and reports results. It never writes `Progress` directly. This fits the existing pure-function-over-`Progress` style.

**C. Event log as the source of truth.** The save would keep an append-only log of play events, and ranks, points and schedule would be derived from it. This is good for audits and for changing algorithms. It is also heavy for `localStorage`, and it would change how every existing save works. Rejected for now. B keeps a compact per-card state, which leaves this possible later.

## 4. Decision

**B.** It meets the shared-scheduler and multi-minigame requirements with the least new structure, and it keeps the trial path untouched. It rules out minigames writing evidence, points or inventory directly, and it rules out per-minigame schedulers.

## 5. Structure (all proposed)

```
 minigame (習字, invaders, cards…) ──mount(host, session)──▶ session context
        ▲ next card / content                         │ report(result)
        │                                             ▼
   scheduler.ts ◀───────────── play.ts (orchestrates one result) ──▶ learning.ts (evidence)
   (srs cards)                       │                    └──▶ ranks.ts (per-minigame ladders)
                                     ▼
                          rewards.ts (wallet, grants, inventory) ──▶ garden.ts (plots) / placements
 trial.ts ── reads learning only for suggestions; never reads srs, ranks or wallet
```

### 5.1 Scheduler (`src/scheduler.ts`)

- **Cards and ownership.** One card per `KanjiSkill` (`kanji:task`), shared by every minigame. `Progress.srs` owns the cards.
- **Card state.** Each card holds `{ due, interval, ease, reps, lapses, lastDay }`, using SM-2-lite with day granularity: again / hard / good / easy, with ease clamped to 1.3–2.8. Do not add a dependency. The scheduler is a pure function with the `(card, grade, day)` shape used by `scheduleReview`. FSRS (`ts-fsrs`) can replace it later, because cards keep enough state to re-seed it.
- **Queue.** `nextCard(p, day, filter)` returns due cards first, then new cards up to a daily limit. `filter` covers the minigame's tasks, the kanji with playable content and the study grade. New cards follow the 級 ledger order, starting with kanji already met in scenes.
- **Same-day relearning.** A failed card returns after N other cards, using a counter in the session. Do not use a wall clock: the clock is a day number, and the session queue is not saved. A reload rebuilds the queue from due cards, so nothing is lost.
- **つぎへ.** The player stays on a card for as long as they like. Pressing つぎへ commits **one** grade for the visit, taken from its best attempt, and asks for the next card. The grade comes from the minigame result (§5.3); there are no Anki buttons.
- **Writers.** Minigame results and trial and practice items update cards. Trial misses already reschedule reviews today, and that stays. The trial never reads cards.

### 5.2 Evidence (`learning.ts`, unchanged ownership)

- **What it records.** `learning.skills` stays the record of what the player demonstrated: exposures, hinted, unaided and missed answers. Minigames report outcomes through `play.ts`, which applies the existing honesty rules. Scorer doubt counts as an exposure only. A hint, model, trace or splash hit counts as hinted. An answer counts as unaided only when the player recalls it in a fresh clue without help.
- **Splitting the review field.** `SkillRecord.review` is superseded by `srs` cards. Migrate it, then stop writing it (§7). Evidence keeps no schedule.
- **Readiness.** A notebook hint such as "ready to try the trial?" may read `learning` (for example, unaided answers per domain). It is advice only. `startRun` and `passes` stay unchanged and read none of the new state.

### 5.3 Minigame plug-in contract (`src/minigames/<id>.ts`)

Each minigame declares the following:

- `id`
- its place
- the tasks it exercises (習字: `write` in recall mode and `order` with a model; invaders: `read`)
- a `content(kanji, task)` availability check
- a `mount(host, session)` function that returns `{ show(card), unmount() }`

The session context provides:

- `next()`: the next card for this minigame
- `focus(kanji)`: practise one kanji from the wall
- `report({ kanji, task, outcome, hinted, rankScore? })`
- `leave()`
- read-only rank and points views

`play.ts` turns a report into four updates: the evidence update, the card grade, the rank update (`rankScore` against the minigame's ladder goals) and the points earned. It then calls `persist` once. Each minigame keeps its own transient UI state. Only saved state that belongs to that minigame (習字 drafts and sheets in `brush`) stays in its own save field.

`mountBrush` becomes the first adapter. Its `onScored` callback becomes `report`. Its fixed three-character picker becomes `show(card)` plus the wall. `BrushCharacter` widens to `Kanji10` wherever a stroke guide exists.

### 5.4 Ranks and wall (`src/ranks.ts`, `src/kanji-wall.ts`)

- **Storage.** `Progress.ranks[minigameId][kanji] = { cleared, best }` uses the existing `RankProgress` shape. `brush.practice` migrates to `ranks.shuji`. Ladders and goals belong to each minigame, and 習字 keeps 50…92.
- **Wall.** The wall is a view, not saved state. It shows `ledger` kanji for `studyGrade`. A kanji is grey when its card was never shown and it has no rank. Otherwise it shows the best cleared rank, using the iron, bronze, silver, gold and diamond frames. A kanji without content for that minigame looks locked. Tapping a kanji calls `session.focus`. Focused practice grades the card like any visit, and the existing "no lengthening twice on the same day" guard stops farming.

### 5.5 Rewards, wallet and inventory (`src/rewards.ts`)

- **Ownership.** `rewards.ts` is the only writer of `wallet`, `inventory`, `grants` and `placements`. Quests, ranks and minigames ask it to `grant(p, grantId)`. Each grant ID is stable and fires once, for example `rank:shuji:雨:S`, `quest:plant` or `side:name-station`.
- **Points.** `wallet = { earned, spent }`, both only rising; the balance is `earned − spent`. Points come from finished rounds and rank clears, at rates kept in one table. Spending (`buy(p, offerId)`) adds to `spent` and grants the item.
- **Catalog.** One catalog lists every seed, tool (sprinkler, trowel), decoration (scarecrow, lanterns, prints) and unique item. Each entry has a stable ID, its art, a kind, `stackable` and a source (grant, shop price or side quest).
- **Two-tab safety.** `isBehind` gains these checks: a grant ID in the stored save that is missing here, a higher `earned`, or a higher `spent`.
- **Separation.** Rewards never feed evidence or the trial. Side-quest uniques are ordinary grants with a `side:` prefix, and they appear nowhere in 級 logic.

### 5.6 Garden plots and placements (`src/garden.ts`)

- **Two concerns.** The model separates the story beat from the plots: `garden = { opening, plots }`.
  - `opening` is the existing story stage (`choose | planting | planted | sprout | delivered`). `isStreetOpen`, quests and `promoteGarden` read it.
  - Each plot is `{ cell, seed, stage: "hole" | "seeded" | "covered" | "growing", wateredOn, plantedOn, growth }`. Plots sit on a fixed grid (for example 4×3 cells). A grid gives large tap targets and simple validation.
- **Pure actions.** `dig(cell)`, `sow(cell, seed)` (takes one seed from inventory), `cover(cell)`, `water(cell | "all")` (the `"all"` form needs the sprinkler) and `move(from, to)` (needs the trowel). Growth advances on a visit day after watering. Plants never wither, which follows the vision's "keep their progress during absences".
- **First packet.** The first seed packet leads to the garden. Choosing a seed grants it into inventory and sets `opening = "planting"`. The opening completes when that seed's plot is watered, so the opening becomes the general dig → sow → cover → water flow.
- **Placements.** `placements[place][cell] = catalogId` covers decorations. It starts with the garden and extends to the house front.

### 5.7 Name side quests (later)

Name side quests use a separate `sideQuests` record keyed by quest ID, with their own content pool tagged `domain: "names"`. They may use the scheduler on `name:` cards outside `KanjiSkill`, kept in a separate card namespace so they never enter 級 filters. They grant uniques through `rewards.ts`.

## 6. Cross-cutting concerns

- **Trust boundary for the trial.** Trial pools stay held out. Minigames serve only practice items or their own content, and `content-check` should assert that no minigame references a `t10-` or `m10-` item.
- **Failure.** Each `report` writes once through `saveUnlessBehind`. A lost session queue is rebuilt from cards. A grant that fails validation on load is dropped by `sanitize`, the same way unknown item IDs are today.
- **Size.** About 320 cards × 6 small numbers is far below `localStorage` limits.
- **Observability.** The existing debug and playtest saves cover this. Add a playtest panel listing due counts.

## 7. Evolution and migration

The reader chain gains one step per feature that changes the schema.

**v4 (feature 1)** adds `srs`, `ranks`, `wallet`, `grants` and `inventory`. Its migration builds on `upgradeToV3`:

- `srs[skill]` comes from `learning.skills[skill].review`. Map `streak` to an interval (0 → 1, 1 → 1, 2 → 3, 3 → 7), and keep `due` and `lastDay`. Ease starts at 2.5.
- Legacy `progress.reviews` (scene skills) stay as they are and keep driving review scenes until those scenes move onto cards.
- `ranks.shuji` = `brush.practice`. Leave `brush.practice` unwritten after migration, then drop it in v5.
- Seed `grants` from rewards the save already holds (`raincoat`, `badge:collar-10`), so that no reward is granted twice. Whether existing 習字 rank clears pay their rank grants once on first load is a design choice.

**v5 (feature 3)** maps the old `garden` union to `{ opening, plots }`:

- `choose` → `opening: choose` with no plots.
- `seeds` or `covered` → `opening: planting`, with one plot in the default cell at that stage.
- `planted` keeps `plantedOn` and becomes a growing plot.
- `sprout` or `delivered` → the plot is `growing`, with growth at the sprout level.

Validate both save keys, and keep tests for v1 to v5. Rollback is not supported in place, so the v3 `:unreadable` backup path stays.

### Delivery slicing (each item is its own feature through design → plan → implement)

1. **`srs-shuji`.** Scheduler, `play.ts`, the minigame contract with 習字 as its first adapter, ranks, the wall, つぎへ and save v4, using the kanji that have guides. This is the biggest user-visible change and the riskiest design.
2. **`stroke-data-k10`.** Stroke guides for all 80 kanji, plus a content check. It can run in parallel with feature 1. The wall shows the new kanji as they land.
3. **`garden-plots`.** Plots, inventory, the first-packet flow (dig, cover, water), save v5 and points from 習字.
4. **`rewards-shop`.** A shop or vendor, the sprinkler, the trowel, the scarecrow and other decorations, and placements.
5. **`hatake-invaders`.** A reading minigame that proves the contract and the shared scheduler with a second task type.
6. Later: card games, 熟語 content and tasks (new `Task` values and new card keys), and name side quests.

## 8. Risks and decisions for the user

**Risks.**

- **Inflated readiness.** Grades from games inflate readiness if recognition by elimination is treated as unaided. To catch this early, playtest whether trial outcomes track minigame grades.
- **Overload.** Too many new cards a day overwhelms a beginner. Watch the due counts in playtest.
- **Stroke data.** If stroke data cannot be licensed, feature 2 becomes hand-authoring 77 guides.

**Decisions** (each blocks design unless noted):

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Should ranks be kept per minigame per kanji, or as one rank per kanji? | **Per minigame.** The wall shows the minigame it was opened from. A "best of all" view can come later. A 習字 S means good handwriting; it says nothing about reading. |
| D2 | Should scheduler cards be shared per `kanji:task`, or kept separately for each minigame? | **Shared per kanji:task,** as the request asks. Each minigame plays only the tasks it covers. |
| D3 | Where should stroke data for the other 77 kanji come from? | **KanjiVG,** converted at build time to the 400-unit plane. It is CC BY-SA 3.0, so it needs attribution, and the derived guide data is share-alike. The alternative is hand-authoring. |
| D4 | Does 習字 recall mode count as practice evidence that the player can write the kanji unaided? | **Yes, as practice-pool evidence only** (kana prompt, no model). Model and trace modes stay hinted `order` evidence. It never counts toward the trial. |
| D5 | Should points be spent in a shop, or unlock rewards automatically at thresholds? | **A small shop** (for example at Mugi's or a tool shed). Quest and rank uniques stay as direct grants. |
| D6 | How many new kanji should be introduced per day? | **5 a day,** adjustable in settings later. (Not blocking.) |
| D7 | Should garden spots be a fixed grid or free placement? | **A fixed grid** (about 4×3), for taps and simple saves. (Not blocking.) |
| D8 | Which branch should implementation build on? | Branch feature 1 from `feature/kanken10-first-route` after that branch merges, or stack it on top if the merge waits. (Not blocking for design.) |
