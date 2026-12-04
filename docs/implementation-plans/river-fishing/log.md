# River fishing: progress log

Run histories, measurements and review summaries for the [plan](index.md). Newest last.

| Date | Step | Entry |
| --- | --- | --- |
| 2026-12-04 | plan | Plan written at `7ca5f37`. Baseline: `npm test` 1409 passed, 64 files (runlog #1841). |
| 2026-12-04 | 01 | River art done: 27 sprites plus `fish`, `sign` and `river` canvases. sonnet engineer, sonnet reviewer, 2 review rounds, clean at `095577d` (commits `7c88314`, `095577d`). Engineer runs #1858-#1863, #1867-#1870; reviewer runs #1864-#1866 and #1874-#1876. `npm test` 1427 passed. |
| 2026-12-04 | 02 | River tables and the fishing shape done: `src/river.ts` data half (C2), validator, AC8 and AC10 tests. sonnet engineer, sonnet reviewer, 1 review round, clean at `8a47743` (commit `8a47743`). Engineer runs #1877-#1886; reviewer runs #1887-#1889. `npm test` 1445 passed. |
| 2026-12-04 | 03 | Catalog, rewards and save v8 done: catalog (rods, worms, gifts, `shops`, `baitCap`), `buyCheck` / shop-aware `buy` / `takeBait`, save v8 with `fishing` and `inventory.bait`, `isBehind` casts and seen rules, `canVisit("river")`. opus engineer, opus reviewer, 1 review round, clean at `0c8b664` (commit `0c8b664`). Engineer runs #1890-#1905 (red #1891, green #1894); reviewer runs #1906-#1908. `npm test` 1504 passed. Browser QA 184/184 on Chromium and WebKit. Two nits deferred (see step 03 execution record). |
| 2026-12-04 | 04 | River model done: `riverHash`, `rodTier`, `chooseSpot`, `cast` with the R5 guarantee, shadow, wait and completion grants, `creaturesToday`, `findCreature`, `boardCells`, `riverQuestState`, `riverOpen`, `tackleAvailable`; `currentSaves.angler()`; the five two-tab cases including the equal-cast race. opus engineer, opus reviewer, 1 review round, clean at `c2c8606` (commit `c2c8606`). Engineer runs #1909-#1924 (reds #1910, #1912, #1914, #1916, #1917; greens #1911, #1913, #1915, #1918); reviewer runs #1925-#1927. `npm test` 1548 passed. AC4 checked over 200 seeds × 3 spots. Three review nits handled in the step 04 execution record. |
