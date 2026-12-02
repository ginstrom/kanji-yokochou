# Minigame-first progression, achievements and name side quests

## State

- Request (user, 2026-12-02, verbatim). "Another focus I would like for the game. The minigames like shuuji, "bug / bird invaders in the hatake", etc. should get achievements like decoratives that we can use in the neighborhood. The interactions in the neighborhood should reinforce what we've learned in the minigames -- which as a whole should cover all the parts of the kanji kentei, including later jukugo. But the minigames should be the main focus, and we get achievements there like "S" rank on kanji, in addition to rackingup rewards/points. Also, an optional part of the game should be names (people/places), which are not part of the kanji kentei in general, but very useful for foreign learners. It might be a series of side quests that we can do when we want, and don't impact progression in the kyu, but can give us some uniques."
- Request 2 (user, 2026-12-03, verbatim). "OK this is looking pretty good. The first packet of seeds should take us to the garden, where we plant it. There should be an action to dig a hole (pick a spot), cover with soil, and water. Moving forward we will get more seeds, and better tools (e.g. a sprinkler to water all the plants) as rewards for completing quests and minigame points. We will also later get a trowel that will let us rearrange the plants, and decorations like a scarecrow. The shuuji classroom should take the ideas of anki, for example "next" when I want to move on, and spaced repetition to show me the next kanji. That should be used in all of the minigames. I should be able to see a wall with all of the kanji for my level, grayed out if I have never tried them, otherwise with the best rank I have achieved (D->C->...). I should be able to click on any character to practice it, or go back to anki-style study."
- Slug. `minigame-progression`. Size: large/structural (new minigame framework, achievement and decoration inventory, points, side-quest track, save changes). Path: architecture → design → plan → implement.
- Phase. 4 Implement, steps 01 (`c20d00f`, gate #284) and 02 (`3937e3e` + `0c884b1`, review clean r1 opus/opus, gate #303, 438 tests) done and merged to main. Coordinator decision after 02 review: PD3 tightened, a sheet is traced if any stroke was drawn with the なぞり guide showing (plan updated in 02 follow-ups; 07b cap test adjusted). Architecture [brief](../architecture/minigame-progression.md) (`9ece025`); [design](../designs/minigame-progression.md) (`399df9d`, approved 2026-12-03); [plan](../implementation-plans/minigame-progression/index.md) (`c6c99fe`, opus, 24 steps, defaults PD1–PD23 accepted).
- Next action. Start step 03 (sonnet engineer, sonnet reviewer) from the pushed head. After each clean step: engineer appends log, gate at clean head, ff main, push. Tiers: opus 01, 02, 04, 05, 06, 11, 16, 17, 21; rest sonnet; reviewer matches.
- Watches. None open. Stale kanken10 row needs_review, harmless.
- Decision 2026-12-03 (user). `docs/feedback.md` 習字 clear celebration → plan step 07b, planned at `83735c2` (sonnet planner; assumptions: wall button commits the visit, panel not persisted, replaces step 05's inline クリア line; adds optional `cue?` to C6 MinigameDeps and a `clear` sound cue).
- Open for user (not blocking). Phone playtest (tonight, per user); calibration and stroke-order review of the 77 KanjiVG guides; Japanese review of new provisional copy.
- Status thread. `C0CMCLX2G8G`, ts `"1796251776.220029"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796251776220029
- Branch. `feature/minigame-progression` from `bad64a8` = `origin/main` (kanken10-first-route `0c815a9` is already in main). No CI and no PR workflow in the repo.
- Authorization (user, 2026-12-03). "fine to push branches and merge everything if tests are passing -- fixing later is cheap". Applied as: after each step's review is clean and `npm test`/`npm run check` pass at head, fast-forward `main` to the step commit and push `main` and the feature branch. Phone playtest deferred to tonight (user).

## Decision log

| Decision | By | Alternatives | Reason |
| --- | --- | --- | --- |
| Finish kanken10-first-route (steps 13–14 + verification) before starting this feature. | User | Design in parallel; pause and redesign | Its save, evidence and trial are the foundation. |
| The town trial stays the gate to the next 級; minigames are the main play and give ranks, points and decorations, and strong minigame evidence may suggest readiness. | User | Minigame achievements count toward the gate | Keeps 級 progress an honest 漢検-style check. |
| Name side quests (people/places) are optional, never affect 級 progress, and give unique rewards. | User | — | Useful for foreign learners; outside 漢検 scope. |
| Garden gets plots: dig a hole at a chosen spot, cover, water; the first seed packet leads there. More seeds and tools (sprinkler waters all; trowel rearranges) and decorations (scarecrow) come from quests and minigame points. | User | — | Request 2. |
| Anki-style study (a "next" control, spaced repetition picks the next kanji) is shared by all minigames, starting with 習字. | User | Per-minigame schedulers | Request 2. |
| A kanji wall shows every kanji of the current 級: grey if never tried, else best rank (D→S); tap one to practise it, or return to spaced study. | User | — | Request 2. |
| D1 ranks per minigame per kanji. | User | One rank per kanji | Recommendation 2026-12-03. |
| D3 KanjiVG stroke data for the remaining 77 kanji (CC BY-SA 3.0: attribution, converted data share-alike). Also settles kanken10's KanjiVG licence question. | User | Hand-author; defer | Recommendation 2026-12-03. |
| D4 kana-prompt 習字 writing counts as practice writing evidence; model/trace stays hinted stroke-order. | User | No evidence | Recommendation 2026-12-03. |
| D5 small shop for points; quest and rank rewards granted directly. | User | Thresholds | Recommendation 2026-12-03. |
| D2 shared scheduler cards per kanji+task; D6 5 new kanji/day; D7 fixed ~4×3 plot grid; D8 stack on feature/kanken10-first-route. | Orchestrator | Architect alternatives | Architect recommendations; non-blocking; matches request. |
| Design covers slices 1–4 (scheduler+習字+wall, stroke data, garden plots+inventory, shop/tools/decorations); invaders, cards, 熟語, names later. | Orchestrator | Whole feature at once | Keeps the design gate reviewable. |
| Design approved for planning. | User | Read first | 2026-12-03. |
| Q1 ranks earned by tracing (なぞり) cap at C on the wall and in rank records; B/A/S need writing without tracing. Overrides the design's "keep as today". | User | Count tracing fully | 2026-12-03. |
| Q2 keep harvest (plant → seed). Q3 points are called どんぐり. | User | No harvest; ポイント/文 | Designer recommendations. |
| Accept planner defaults PD1–PD23 (e.g. PD1 new branch `feature/minigame-progression` from the current branch; PD2 keep existing above-C ranks; PD23 accepted equal-cost two-tab purchase gap, tested and recorded). | Orchestrator | — | Consistent with the approved design and user decisions; none changes player-facing scope. |
