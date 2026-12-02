# 10級 first route: ledger, pilot content and town trial

## State

- Request. "Continue with [next-steps.md](../implementation-plans/project-bootstrap/next-steps.md), taking into account all the project docs. Goal: a fun, casual mobile game that prepares the player for the 漢字検定 in an approachable way."
- Slug. `kanken10-first-route`. Scope: next-steps steps 2 (10級 ledger + reviewed pilot set) and 3 (town trial → collar badge → painter's 9級 workshop), plus phone-blocking fixes from step 1. Steps 4–6 follow as later features.
- Phase. 6 Done (pending user actions). HEAD `a528a17` on `feature/kanken10-first-route`, not pushed. Gates: overall review round 2 clean (runlog #267–271, 322 tests); QA pass (report qa-1.md); simulated user completed route (simuser-1.md); browser QA 1,638 checks pass in Chromium+WebKit, 390/320, motion on/off (runlog #266).
- Open for user. Physical playtest (Pixel 8, iPhone Safari; real finger input untested in WebKit here). Japanese review of 31 provisional items + new copy in the content appendix (`content:release-check` fails until done). Handwriting calibration: lookalikes 士→土 and 上→土 are accepted by the writing scorer (overall-reviewer-2.md N1). Go-ahead to push/PR. KanjiVG licence before step 4 of next-steps.
- Next feature. [minigame-progression](minigame-progression.md) (queued).
- Checkout. `/Users/ryan/personal/kanjimura`, branch `feature/kanken10-first-route` from baseline `1c40465` on `main`.
- Status thread. `C0CMCLX2G8G`, ts `"1796200501.811499"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796200501811499
- Watches. None open.
- Open questions. Step 1 physical playtest is the user's (Pixel 8 / iPhone); blocks nothing in design.
- Tiers. Designer opus. Planner opus. Engineer/reviewer per step: 01–04 sonnet/sonnet; 05–06 opus/opus (migration, assessment state); 07–09, 11, 13–14 sonnet/sonnet; 10 and 12 raised to opus/opus (cross-tab save guard + trial/result UI state). Overall review opus. Escalations: none.
- Gates. Design approved by user 2026-12-02.
- Prior feature. [project-bootstrap](project-bootstrap.md).

## Decision log

| Decision | By | Alternatives | Reason |
| --- | --- | --- | --- |
| Treat next-steps steps 2+3 as one large feature; skip a separate architecture brief and use next-steps "Shared contracts" plus [architecture/project-bootstrap.md](../architecture/project-bootstrap.md) as the architecture constraint for the designer (opus). | Orchestrator | Separate architect phase | The contracts already fix module ownership, save migration and evidence keys; a second brief would restate them. |
| Step 1's physical-device playtest stays with the user; automated mobile-browser checks run in verification. | Orchestrator | — | Needs a human beginner and real phones. |
| Pilot prompts ship as provisional (unreviewed) for the playtest build; review before any wider release. | User | User reviews; other reviewer | User choice 2026-12-02. |
| Baseline commit on `main`, work on `feature/kanken10-first-route`. | User | Worktree; main | User choice 2026-12-02. |
| Trial pass rule: ≥6/8 with ≥1 correct each in reading, writing, order-or-count; retry after errand or next day. | User | 7/8; retry anytime | Playtest values, tune later. |
| Writing remains required to pass; unclear after 2 retries + 1 deferral counts as not correct. | User | Exclude unclear | 10級 assesses writing. |
| 手帳 becomes a quest log (trial and しゅくだい are entries). | User | Separate trial section | User request at design gate. |
| Accept planner defaults Q1–Q16 (e.g. studio ribbon clears on painting; release check stays a separate script). | Orchestrator | — | Consistent with the approved design; none changes player-facing scope. |
| Legacy v1 saves at sprout/delivered stay unloadable (v1 demo ended at planting). | Orchestrator | Extend v1 builder | No real saves exist at those steps. |
| Save-size test: 3 realistic inks < 100 KB, 3 max-size inks < 300 KB. | Orchestrator | Plan's 100 KB for max inks | Plan's bound was arithmetically impossible (~92 KB per max ink); localStorage allows ~5 MB. |
| `unclear` is not a prior answer for the first-unaided rule. | Orchestrator | Literal 'absent before' rule | Scorer doubt is not evidence (design). |
| A deferred writing item gets 2 fresh retries when it comes back at the end of the run (max 4 retries + 1 deferral total). | Orchestrator | Strict 2 per item (needs stored count) | Gentler for a casual playtest; no extra save field. |
| Adopting a newer save from another tab stays silent (no message). | Orchestrator | Status line | Avoids unreviewed copy; rare case. |
| Keep the 「ペンキやさん」 speaker tag in the studio; hide the old studio intro line while the painter's invitation shows. | Orchestrator | Drop tag | Tag matches existing naming; avoids repeated line and 320 px orphan. |
| Add one-line legends for 習字 ranks (D→S) and ◎○△ result stamps (provisional copy). | User | Leave as is | Simulated learner didn't understand them. |
| Keep retry rule; add hint 「しゅくだいを したら、また うけられるよ。」 and offer もういちど うける when the errand finishes. | User | Retry anytime; keep as designed | Learner looked for a retry button. |
| Trial writing scores shape only, regardless of stroke order; stroke order stays assessed by its own items and 習字 stays order-strict. | User | Decide at calibration; strict everywhere | Matches 漢検 writing questions. |
