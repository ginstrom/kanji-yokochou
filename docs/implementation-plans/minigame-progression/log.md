# Minigame progression: plan log

Accumulating records for the [implementation plan](index.md): run histories, measurements (save size, queue counts, calibration), review summaries and decisions taken during implementation. Newest entries last.

| Date | Step | Entry |
| --- | --- | --- |
| 2026-12-03 | plan | Plan written from design `399df9d` at `e01fb12`; 24 steps. User decision Q1 (なぞり capped at C) applied over the design. |
| 2026-12-03 | 01 | Scheduler core done (`f69dd6f`, follow-ups `Step 01: review follow-ups`). Engineer opus, reviewer opus; verdict clean after 1 review round. Deviations accepted: same-day guard only while `due > day`; non-`again` interval floor 1. |
| 2026-12-03 | 02 | Save v4, ranks with the なぞり cap done (`3937e3e`, follow-ups `Step 02: review follow-ups`). Engineer opus, reviewer opus; verdict clean after 1 review round. Coordinator decision from review note 1: a sheet with any stroke drawn under the なぞり guide counts as traced whatever the mode at check time (PD3 updated in the index and in steps 04, 05, 06 and 07b; old desk unchanged until step 05). |
| 2026-12-03 | 03 | Trial and errand items grade cards done (`0df124b`). Engineer sonnet, reviewer sonnet; verdict clean after 1 review round (report `.git/orchestrator/reports/03-reviewer-1.md`, runs #318–321, 452 tests). Manual localStorage check skipped (no UI change; covered by tests). |
| 2026-12-03 | 04 | `play.ts` visits and the minigame session done (`149ea19`, follow-ups `535b260` Step 04: introduce on commit, not open, and `Step 04: review follow-ups`). Engineer opus, reviewer opus; verdict clean after 2 review rounds (report `.git/orchestrator/reports/04-reviewer-1.md`; round 2 runs #351–354; final #355–356, 493 tests). Coordinator decision (B1), awaiting user review: a kanji is introduced (uses a daily new slot) only when a visit for it is graded, including wall and focus kanji; opening or skipping uses no slot and 雨 stays first while the save has no cards. This departs from design §4.2 "introduced now". Accepted: a `write` visit with no correct check records missed only (design §4.1); N5/N6 carried into step 05. |
