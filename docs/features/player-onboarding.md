# Player onboarding, naming and child-audience copy

## State

- Status. Phase 2 Design, started 2026-12-04 (coordinator default; the user said "work on the next tasks"). Size: medium (save field for the name, onboarding flow, copy pass, release-plan doc; no new contracts) → design, plan, implement, verify; architecture skipped. Branch: work on `main` with standing authorization (minigame-progression, 2026-12-03: merge and push when tests pass). Source revision `87e58b5`.
- Next action. Opus planner writing `docs/implementation-plans/player-onboarding/` from the revised design `96ff532`; wait id `player-onboarding-plan-planner-1`. Then assign step tiers and implement on `main`.
- Coordinator default 2026-12-04: no skip button on the name sheet (three one-tap suggested names cover it); こいぬ stays only as a safety-net fallback. Revisit if the user asks.
- Decisions 2026-12-04 (user). Design `ebaa1ee` approved. Saves: no backward compatibility; drop the v6→v7 migration and make simplifying the save logic (strip the migration chain) the first plan step (user note moved from `docs/feedback.md`, verbatim: "Save format does not need to be backward-compatible yet. Please simplify the save logic with this in mind."). Release: a free 10級-only beta first, then the 10級+9級 launch. Naming defaults accepted: kanji names with a reading, fallback こいぬ, suggestions ハナ / コロ / タロウ (provisional).
- Status thread. `C0CMCLX2G8G`, ts `"1796329556.178409"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796329556178409
- Tiers. Designer opus. Planner opus.
- Scope (user decision, 2026-12-03):
  - Player naming in place of the fixed こいぬ.
  - Choosing the starting 級 during onboarding, with 飛び級 or a suggestion to drop a level as a stretch goal.
  - A pass over all copy for the child audience.
  - The release plan.
- Already in `docs/vision.md`, so not to be redone:
  - The audience.
  - Furigana and kanji rather than pure hiragana.
  - IP and original material.
  - The free 10級/9級 release and later chapters.
  - Starting at any 級.
- Already built in `minigame-progression`:
  - The furigana toggle and the ruby helpers.
  - The 漢検 trademark notice in このゲームについて (step 12).
- User notes, verbatim. They were moved from `docs/feedback.md` on 2026-12-03, when the file was cleared at the user's request:
  - "Instead of calling our character こいぬ, let's get a name from the player on starting."
  - "Overall, we should use kanji with furigana (toggle-able) rather than pure hiragana text. However, we should continue to use simple Japanese and gradually up the difficulty as we progress in the ranks."
  - "Main audience should be Japanese children (elementary doing prep for kanji kentei), but accessible to foreigners too. That means using natural Japanese that children might encounter, moving up in grade level as we reach higher kyuu."
  - "We need to be careful of using the terms 漢検 and 漢字検定 -- stay within IP laws. Also while we should refer to the test contents and past questions available online, we should always create original material."
  - "Overally plan is to release 10 kyuu and 9 kyuu for free at first on iphone and android. We may add paid chapters later, or more free chapters. Users should be able to add a chapter and continue in the game."
  - "Users should be able to start at any kyuu (modulo availability). At first we only have 10 kyuu, but when onboarding in the future, we should ask them when to start. Maybe a stretch would be to offer tobikyuu or suggest going down one level if content is obviously mismatched."
- Open items carried over from `minigame-progression` for the copy pass:
  - Japanese review of the provisional copy.
  - Homophone neighbours on write cards.
  - (Decided 2026-12-04, user: screen readers do not read furigana. Applied as a standalone fix on branch `fix/rt-aria-hidden`; keep it true for all new copy.)
