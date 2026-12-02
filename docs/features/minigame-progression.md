# Minigame-first progression, achievements and name side quests

## State

- Request (user, 2026-12-02, verbatim). "Another focus I would like for the game. The minigames like shuuji, "bug / bird invaders in the hatake", etc. should get achievements like decoratives that we can use in the neighborhood. The interactions in the neighborhood should reinforce what we've learned in the minigames -- which as a whole should cover all the parts of the kanji kentei, including later jukugo. But the minigames should be the main focus, and we get achievements there like "S" rank on kanji, in addition to rackingup rewards/points. Also, an optional part of the game should be names (people/places), which are not part of the kanji kentei in general, but very useful for foreign learners. It might be a series of side quests that we can do when we want, and don't impact progression in the kyu, but can give us some uniques."
- Slug. `minigame-progression`. Size: large/structural (new minigame framework, achievement and decoration inventory, points, side-quest track, save changes). Path: architecture → design → plan → implement.
- Phase. 0 Intake, queued. Starts after [kanken10-first-route](kanken10-first-route.md) finishes verification (user decision).
- Next action. Brief an architect with this request, the existing docs (vision, game-design, the 10級 design) and the code as built by kanken10-first-route.

## Decision log

| Decision | By | Alternatives | Reason |
| --- | --- | --- | --- |
| Finish kanken10-first-route (steps 13–14 + verification) before starting this feature. | User | Design in parallel; pause and redesign | Its save, evidence and trial are the foundation. |
| The town trial stays the gate to the next 級; minigames are the main play and give ranks, points and decorations, and strong minigame evidence may suggest readiness. | User | Minigame achievements count toward the gate | Keeps 級 progress an honest 漢検-style check. |
| Name side quests (people/places) are optional, never affect 級 progress, and give unique rewards. | User | — | Useful for foreign learners; outside 漢検 scope. |
