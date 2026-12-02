# 10級 first route: plan log

Accumulating records for the [implementation plan](index.md): run histories, measurements (save size, run time), review summaries and calibration notes. Newest entries last.

| Date | Step | Entry |
| --- | --- | --- |
| 2026-12-02 | 01 | Test runner: done (28e6438). Engineer sonnet, reviewer sonnet; verdict clean, 1 review round. Reviewer reran `npm test`, `npm run check` and `npm run build`, all green. Note: the section 6 checkboxes were left unticked and are now ticked. |
| 2026-12-02 | 02 | Step 1 fixes (S1, S2, S4): done (4a42a95). Engineer sonnet, reviewer sonnet; verdict clean, 1 review round. Reviewer runlog #24-27 green. Non-blocking: S1/S2 desk behavior has no automated test; covered by the engineer's Playwright check. |
| 2026-12-02 | 03 | Curriculum ledger, pilot item bank and content checks: done (93dee26). Engineer sonnet, reviewer sonnet; verdict clean, 1 review round. Reviewer confirmed the 80-kanji ledger matches the official list and all 31 items match the appendix. Housekeeping: read-gap arithmetic corrected from 72 to 73 in the docs and the content-check note removed. |
| 2026-12-02 | 04 | Learning evidence: done (1abd4de). Engineer sonnet, reviewer sonnet; verdict clean, 1 review round (runlog #45-46). Disclosed: tests and code were written in one pass, so no separate red run was recorded. Review follow-ups (unclear is not a prior answer, extra tests, 07 caller contract) done in step 05 housekeeping. |
| 2026-12-02 | 05 | Save v3, trial state types and the trial place: done (01ee6a1). Engineer opus, reviewer opus; verdict clean, 1 review round (runlog #75-79). Decisions: legacy v1 saves at sprout/delivered stay unloadable (the v1 demo ended at planting); save-size test bounds are 3 realistic inks < 100 KB and 3 max-size inks < 300 KB. Review follow-ups (reset message only after a successful save, older-v2 defaults fixture) done in step 06 housekeeping. |
| 2026-12-02 | 06 | Trial run rules and collar grant: done (ba4fa89). Engineer opus, reviewer opus; verdict clean, 1 review round (runlog #95-97; report .git/orchestrator/reports/06-reviewer-1.md). Follow-ups N1-N3 done in step 07 housekeeping: markUncertain/retryWriting guarded, double-deferral test added, retry-after-deferral decided, stale-tab note added to step 10. |
| 2026-12-02 | 07 | Suggestion, errand and practice session rules: built (3691382); awaiting review. Engineer sonnet. |
