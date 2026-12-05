# River fishing, fishing shop and fish board

## State

- **Status.** Phase 4 Implementation ready, from 2026-12-04. Size: large. Work on `main`. Plan committed; all steps pending.
- **Decisions in force.** Design approved by the user 2026-12-04 ("aprove fishing and onboarding lines"): D1–D7 recommendations accepted, Appendix A copy approved. The same message approved the four player-onboarding follow-up copy rows.
- **Next action.** All 10 steps done and overall review clean. Ask the user about push/PR (needs their go-ahead). Then offer `docs/feedback.md` notes as the next feature. Never use port 4173. No attribution trailers. Leave the user's uncommitted `docs/feedback.md`, `README.md`, `package.json` and `scripts/*` alone.
- **Overall review**: round 1 (opus) found B1, the zukan predicate. Fixes: `1bc1326`, then WebKit `b8e1c54`. User decisions: show 準備中; shorter scene; slimmer header on short screens (`8acf803`, `a8e2614`). Re-review (opus) clean (#2157–2159); its should-fixes are in `144a588`, `0087449` and `4da6714`. Final matrix on `0087449`: Chromium #2170/#2175 and WebKit #2176/#2177, all 753/753; fallback check #2178; npm test #2171 1671 passed. Known minor issue: on short screens, Tab visits ふりがな first.
- **Step 10** (`bad5b67`): commands #2100–2105 green (release-check exit 1 as expected); Chromium #2107/#2108 541/541; old-page #2109 (Chromium) and #2110 (WebKit) 6/6; WebKit full matrix not run, display asleep (#2111–2114).
- **Step 09 done** (`b5742b9`, close-out `22b617d`): sonnet/sonnet, 1 review round, clean; reviewer runlog #2091–2093; final test #2096 1668; Chromium 352/352; WebKit deferred to step 10 (display asleep). The size stamp moved outside the art.
- **Step 08 done** (`9f77226`, close-out `f8bca1e`): sonnet/sonnet, 1 review round, clean; reviewer runlog #2065–2067; final test #2070 1652; browser 264/264 per engine. The アメンボ moved to (25, 55); a note for step 10 is in 10-final-verification.md.
- **Step 07 done** (`3572d07`, `7389399`, close-out `2439d0b`): opus/opus, 2 review rounds. Round 1: the river panel was drawn over another place after an adopt, and the shadow hint wasn't announced (coordinator decision: announce it). Clean: reviewer runlog #2044–2046; final test #2050 1635; browser #2038/#2039 784/784. 「とじる」 used as approved.
- **Step 06 done** (`72f4530`, `956f47a`, `983257b`, log `b355397`): 3 review rounds. Engineer sonnet, escalated to opus for round 3; reviewer sonnet, opus for round 3. Round 1: pup hidden behind signs. Round 2: labels spilled out of the signs. Clean: reviewer runlog #2006 test 1596, #2007 check, #2008 content:check; browser #1995 660/660.
- **Step 05 done** (`b09c57b`, log `2f1514c`): sonnet/sonnet, 1 review round, clean; reviewer runlog #1944 test 1570, #1945 check, #1946 content:check; browser QA 208/208. Step 06 handoff (mount, adopt refresh/close, chrome mask) is in 05's execution record.
- **Step 04 done** (`c2c8606`, log `d4ad56c`): opus/opus, 1 review round, clean; reviewer runlog #1925 test 1548, #1926 check, #1927 content:check. The `dry` comment in the design and C2 was reworded (wording only; a rolled new species still increments `dry`).
- **Step 03 done** (`0c8b664`, log `213e111`): opus/opus, 1 review round, clean; reviewer runlog #1906 test 1504, #1907 check, #1908 content:check; browser QA 184/184. Deferred nit: `sanitize` doesn't clamp bait above cap.
- **Step 02 done** (`8a47743`, log `fae4294`): sonnet/sonnet, 1 review round, clean; reviewer runlog #1887 test 1445, #1888 check, #1889 content:check. Two test-strength nits deferred (recorded in 02's execution record).
- **Step 01 done** (`7c88314`, `095577d`, log `4b9731b`): sonnet/sonnet, 2 review rounds, clean; reviewer runlog #1874 sprites:check, #1875 check, #1876 test 1427 at `095577d`. Nit carried into 08: amenbo/tree-spot pup 8×4 px margin contact at 320 px.
- **Prep refactor (user request 2026-12-04): done.** `2c88756`: exhaustive `addItem` in `rewards.ts`, explicit `canVisit` cases + never checks in `main.ts`/`neighborhood.ts`, `pins` typed over places, `placeLabel`. Engineer sonnet; review sonnet clean (runlog #1854 test 1427, #1853/#1857 check, #1855 content:check). Nit kept: no test grants seeds with count > 1. Plan steps 03 and 06 carry notes on the stubs this requires.
- **Status thread.** `C0CMCLX2G8G`, ts `"1796358567.872009"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796358567872009
- **Scope, from the notes.**
  - A fishing shop is a second way to spend どんぐり. It sells a rod and bait (worms), and どんぐり also pay for rod upgrades that unlock rarer and bigger fish.
  - A trip to the nearby river (`docs/vision.md` already names it as a walk) is where the player fishes and sees turtles, crawfish and other creatures.
  - A fish board shows the collection. Like the 字の 壁, it keeps empty spaces for fish not yet caught.
- **Builds on.** `minigame-progression`, specifically:
  - どんぐり: earn, balance and buy (steps 19 and 21);
  - the catalog and `rewards.ts` as the only writer (steps 15 and 21);
  - the 字の 壁 layout pattern (step 07);
  - the tap guard and two-tab save rules (steps 17, 20 and 21).
- **Open questions for the design phase.**
  - Is bait used up when fishing? If so, this is the second kind of item that leaves the inventory, after step 23b's toys, and the two-tab rule 5a must account for it.
  - How does fishing reinforce kanji? The vision says neighbourhood play should reinforce what the minigames teach. One option is fish names and labels written in the kanji being studied.
  - Should the river creatures be collectible, or just scenery?
- **User notes (verbatim; moved from `docs/feedback.md` on 2026-12-04):**
  - "It's important for the street to feel alive and fun. The player should care about the cosmetics and other prizes they get to improve their enviornment." (This also became a sentence in `docs/vision.md`, Rewards and authorship.)
  - "Another way to spend donguri should be a fishing shop. First the player can buy a fishing rod and some worms. They can use that to catch various fish, which also go into a collection that they can admire. Like the kanji board, there is a fish board with empty spaces for the fish that have not been caught. More donguri can upgrade the fishing rod to enable rarer or bigger fish to be caught."
  - "The player can travel to the nearby river to fish. In the river there are turtles, crawfish, and other creatures to see."
