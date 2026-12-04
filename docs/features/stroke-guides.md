# Stroke guides: one KanjiVG source, richer data, better brush coaching

## State

- **Status.** Phase 3 Plan (Part A), started 2026-12-04 by the player-onboarding coordinator on the user's go-ahead ("you can queue stroke guides now"). Branch `feature/stroke-guides` in worktree `/Users/ryan/personal/kanji-yokochou-strokes` (from `1d23cb3`); merge to `main` after each clean step under the standing authorization (merge and push when tests pass), since `player-onboarding` follow-ups run on `main` meanwhile.
- **Next action.** Steps 01–03, 05–07 done and reviewed. Step 04 engineer (sonnet), wait id `stroke-guides-04-engineer-1`: credits, README, docs, 七 override, whole Part A browser check; then review, merge Part A+B to `main`, push; then step 08. Earlier: plan committed `e7ff910` ([index](../implementation-plans/stroke-guides/index.md), 8 steps; PD1–PD11 accepted except PD6 credits wording, asked of the user). Step 01 engineer (sonnet), wait id `stroke-guides-01-engineer-1`, in the worktree. Decisions (user, 2026-12-04): Part C after the M3 beta; Part B demonstration data as a dense polyline (0.5-unit tolerance, ~21 kB JSON / 7.9 kB gzip; chunk est. 65 kB / 19 kB gzip after Part B).
- **Status thread.** `C0CMCLX2G8G`, ts `"1796349661.815919"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796349661815919
- **Tiers.** Planner opus. Engineer/reviewer: 03 opus/opus (scorer, calibration); 01, 02, 04–07 sonnet/sonnet; 08 sonnet engineer, overall review opus. Escalations: none.
- **Objective (user, 2026-12-04).** "I just want to avoid special cases for the initial three characters, and I want to make grading easier. In particular, I might want to enhance grading with things like better hints, analysis of problem areas, and teacher demonstrations of tricky areas."
- **Decisions in force (user, 2026-12-04).**
  - All 80 10級 guides come from KanjiVG. This reverses R10 / step 11's "雨・土・水 keep their hand-authored guides" (`docs/implementation-plans/minigame-progression/11-kanjivg-import.md`).
  - Hand-drawn data for all kanji was considered and rejected: tracing KanjiVG would still be CC BY-SA, clean-room authoring of 77 guides costs more than it saves, and KanjiVG carries the structure the grading features need.
  - The hand-written coaching lines for 土 and 水 stay, as a per-kanji content override, not as a separate guide source.
- **Size and path.** Medium overall, in three parts:
  - **Part A, unify** (refactor; design not needed, decisions above suffice; plan → implement).
    - Vendor 雨 (`096e8`), 土 (`0571f`), 水 (`06c34`) at the pinned release `r20260714` and drop `handKanji` from `scripts/kanjivg-import.mjs`; regenerate `src/strokes/kanjivg-k10.json` with 80 guides.
    - `src/strokes/hand.ts` becomes a coaching-override table keyed by kanji; `coachBrush` uses it before `typeCoaching`. Check that KanjiVG stroke order matches the hand coaching's stroke indices for 土 and 水.
    - Remove the special cases: `source: "hand"` and the hand-wins rule in `mergeGuides`, `rainGuide`/`rainModel` (`uniform: false`), `confidentRain` and `coachRain` in `src/brush.ts` (fold anything still useful into the general scorer or the override table), and the hand-specific tests.
    - Recalibrate 雨・土・水 with step 11's gates (self score 100, ±8 jitter ≥ 80, reversed → `null`). The old pins (`.git/orchestrator/pins.json`, scorer regression tests) are expected to change; re-baseline them, do not tune per kanji.
    - Saved brush drafts and ranks for these three may score differently; acceptable before launch (no save compatibility until M5).
    - Licence: the three guides join the CC BY-SA data file; credits text is unchanged.
  - **Part B, richer import** (plan → implement; extends contract C9/C10).
    - Keep KanjiVG's component groups (`kvg:element`, `kvg:position`, `kvg:radical`, nesting, e.g. 森 = 木 top + 林 bottom = 木 木) as stroke-index ranges per guide.
    - Keep a demonstration path per stroke: the raw curves, or a denser flattening than the scoring polyline. Size budget matters (release-plan §5.3 item 6: stroke data loads as a chunk).
    - Stroke types are already kept; confirm they cover what Part C needs (ending: stop / flick / sweep).
  - **Part C, grading features** (needs a design, user approval before planning).
    - Better hints: check stroke endings by type (とめ・はね・はらい) and name the specific fault.
    - Problem-area analysis: per-component feedback (size, balance, placement) using Part B's groups, and aggregation across attempts (which strokes/components a player keeps missing).
    - Teacher demonstrations: animate the guide, with slow-down or zoom on the tricky part of a stroke (turns, hooks) or a component.
    - Copy follows the child-audience rules (kanji with ruby, simple Japanese, screen readers skip furigana).
- **Builds on.** `minigame-progression` steps 10 (guide registry, scorer) and 11 (KanjiVG import, type coaching); `player-onboarding` copy rules.
- **Release plan.** Feeds M2: after Part A, the stroke-order review covers all 80 guides in `approvedGuides` (the three formerly hand guides included). Part C is not required for the beta unless the user says so.
- **Answered questions (user, 2026-12-04).** Part C after the M3 beta. Part B demonstrations as a dense polyline. Credits wording (PD6): replace the 77字 line with 「この ゲームの 書き順は、KanjiVG を もとに しています。」. Stroke endings (step 07 review table in the plan log): accept every proposal except 七 2画目, which is はね (school convention), as a per-stroke override over KanjiVG's ㇄.
