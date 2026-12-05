# Natural play: progress log

Run histories, measurements and review summaries for the [plan](index.md). Newest last.

## Awaiting the user's approval

- ~~PD1 provisional aria suffixes~~: `、埋められる` and `、植え替えられる` approved by the user 2026-12-05 (design D11).

| Date | Step | Entry |
| --- | --- | --- |
| 2026-12-05 | plan | Plan written at `8a90822` on branch `natural-play`. Baseline: `npm test` 1671 passed, 67 files. |
| 2026-12-05 | 01 | Engineer: guide flags and plot repair. Red #2194 (20 failed), green `npm test` #2197 1698 passed (67 files), `check` #2198, `content:check` #2199. |
| 2026-12-05 | 01 | Outcome: done. Engineer opus, reviewer opus; verdict clean; 1 review round (one optional nit, the duplicated `guide?` doc comment, fixed). Commit `d84127b`. |
| 2026-12-05 | 02 | Engineer (`84005ef`): garden model without the cover step. Red #2204 (34 failed), green `npm test` #2210 1697 passed, `check` #2211, `content:check` #2212. Browser QA 56/56 (Chromium and WebKit, 390x844 and 320x568). |
| 2026-12-05 | 02 | Outcome: done. Engineer sonnet, reviewer opus; verdict clean; 1 review round (three nits fixed). Commits `84005ef`, `d6399c7`. |
| 2026-12-05 | 03 | Engineer (`834cd47`): tool rules. Red #2223 (plot-board.test.ts fails to load), green `npm test` #2224 1730 passed, `check` #2225, `content:check` #2226. Property test: 250 seeded gardens × 7 helds × 12 cells. Fixture saves byte-identical before and after. |
| 2026-12-05 | 03 | Outcome: done. Engineer opus, reviewer opus; verdict clean; 1 review round (nit 2, the seed cast in `useTool`, fixed; nit 1, the shared `judge`, accepted). Commits `834cd47`, `9432e0a` and the review-nit commit. |
| 2026-12-05 | 04 | Engineer (`30a306e`): tool bar and tool taps. Red #2236 (38 failed), green `npm test` #2246 1769 passed (68 files), `check` #2240, `content:check` #2242, `build` #2247. Browser QA 324/324 (Chromium and WebKit, 390x844, 375x667, 320x568, furigana on/off, reduced motion on). |
| 2026-12-05 | 04 | Outcome: done. Engineer opus, reviewer opus; verdict clean; 1 review round (follow-ups: the property test made cheaper with a 30 s timeout; `tapCell` reuses `pickable` for the undelivered opening plant). Commits `30a306e`, `5bf0b5b` and the review commit. |
| 2026-12-05 | 05 | Engineer: tool feedback and motion. Red #2259 (11 failed), green `npm test` #2266 1791 passed (69 files), `check` #2265, `build` #2267. Browser QA 311/311 (Chromium and WebKit, 390x844 and 320x568, reduced motion on and off). |
| 2026-12-05 | 05 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean; 1 review round (nits accepted: `ripeSig` not reset on `leave()`, pulse dropped on a mid-pulse refresh). Commits `888b2a8`, `2bd1db4`. |
| 2026-12-05 | 06 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean; 1 review round (blank-line nit before `greetingCard` fixed). Commits `57e27fe`, `ad8a28f` and the review commit. |
| 2026-12-05 | 07 | Engineer (`fed5cef`): 先生 first-visit scene and replay. Red #2296 (14 failed), #2299 (3 failed); at `fed5cef` `npm test` #2306 1817 passed (70 files), `check` #2307, `content:check` #2308, `build` #2309. Browser QA #2304 360/360 (Chromium and WebKit, 390x844 and 320x568, furigana on/off, reduced motion on; motion on at 390). |
| 2026-12-05 | 07 | Outcome: done. Engineer opus, reviewer opus; verdict clean; 1 review round (follow-ups: disabled desk tabs dimmed; record corrected, `teacherSceneShowing` behavioural check carried to step 10; accepted nit: a player with 習字 work who reloads on the desk gets the flag on the next desk visit). Commits `fed5cef`, `9b44266` and the review commit. |
| 2026-12-05 | 08 | Engineer (`6bc5e99`): first rank-up note. Red #2315 (11 failed). Browser QA 176/176 (Chromium and WebKit, 390x844 and 320x568, furigana on/off, reduced motion on/off). Final runs in the step report. |
| 2026-12-05 | 08 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean; 1 review round (nit: R1 wrapped leaving 「プ！」 alone at 320 px; fixed with `word-break: keep-all`). |
| 2026-12-05 | 09 | Engineer: attention keys and 手帳 intro copy. Red #2327 (11 failed); pre-commit `npm test` #2329 1838 passed, `check` #2330, `content:check` #2331. No browser check. |
| 2026-12-05 | 09 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean; 1 review round (nit: homework key guards a missing errand). Commits `96e0ed1` and the review commit. |
| 2026-12-05 | 10 | Outcome: done. Engineer opus, reviewer opus; verdict clean after 2 rounds (round 1 finding: a static `tabindex="-1"` on `#notebook-title` moved plain-open focus to the heading; fixed in `d215ebf`, with a blur cleanup after round 2). Commits `ec15d8c`, `07e47ec`, `d215ebf` and the review commit. Browser 424/424 (step10-results.json). |
| 2026-12-05 | 11 | Engineer: README (`c3a4f8b`) and final verification, no verification fixes. At `c3a4f8b` (clean tree): `npm test` #2375 1871 passed (71 files), `check` #2376, `content:check` #2377 ok, `sprites:check` #2378, `build` #2379, `content:release-check` #2380 exit 1 (expected: 80 KanjiVG guides unapproved plus provisional p10 items). Browser (Chromium Pixel 7 and WebKit iPhone 13, 390x844, 375x667 and 320x568, furigana on/off, reduced motion on/off): step QA scripts rerun at the final head with three sizes: 04 324/324, 05 465/465, 07 504/504 (after a stale-expectation fix in the script, see record), 08 264/264, 10 636/636; new final cases 507/507 (stale tab, stored v8 `seeded`, harvest with each tool, move/decorations/sprinkler, 手帳 heading focus, 375 layout, WebKit cursor). Android ky-small (320 dp) Chrome: AX tree and live-region checks done; TalkBack and VoiceOver speech deferred. Still awaiting the user: provisional copy (PD1, Appendix A marks). |
