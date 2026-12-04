# Player onboarding, naming and child-audience copy

## State

- Status. Phase 6 Done (pending user actions), 2026-12-04. All 10 plan steps plus a verification-fix round on `main`, pushed. Plan [index](../implementation-plans/player-onboarding/index.md), [log](../implementation-plans/player-onboarding/log.md).
- Next action. Waiting on the user: (1) phone check tonight 2026-12-04 (Japanese IME in name sheet and rename; on-screen keyboard over reading field / 決める; a furigana-off pass across shop, 持ち物, toys, 字の壁, 習字 desk, because hidden furigana is now `display: none` app-wide); restart the phone preview from the latest build when ready. (2) Japanese review of appendix B: user, 2026-12-04, "Japanese looks good" (rows still marked provisional; B.3 choices kept as written unless the user says otherwise). (3) UX decisions from the simulated user: kanji-name reading prompt, rename depth (手帳 → 思い出), the 「一級をめざす」 promise for a 10級 child. (4) Design changes made in the fix round: mark-only names rejected (§5.2), rename heading row (§A.6). (5) Grade metadata for unbuilt 級. Open, accepted: N1 rename silently dropped when another tab's newer save wins.
- Gates. Step 01 `d7780a1`..`4623871` clean r1 opus/opus (#1421–1425). Step 02 `0af8c35`..`53ad96a` clean r1 opus/opus (#1440–1446; N1 accepted: some pre-v5-origin v6 saves reset early). Step 03 built in worktree, cherry-picked onto main as `58c8928`..`69090cf` (index row still cites the branch hash `5793501`), clean r1 sonnet/sonnet (#1443–1444); merged head 1172 tests #1447, check #1448. Slice 1 done. Step 04 `7c25c26`..`226ed50` clean r1 opus/opus (#1456–1460, 1219 tests, browser 256/256); N1 deferred to grade-9-chapter. Unverified grade metadata for unbuilt 級 (school years, kanji counts; 準1/1級 approximate) goes to the user's review list. Step 05 `7d6e483`..`7ba8a15` clean r2 opus/opus (#1491–1495, 1250 tests, browser 424/424); coordinator stripped Co-Authored-By trailers before push. Step 06 `8f4c670`..`9771570` clean r2 sonnet/sonnet (#1526–1530, 1263 tests, browser 216/216; r1 B1 mask bug fixed). Step 07 `1fc5193`..`e022a6e` clean r1 sonnet/sonnet (#1539–1542), follow-ups (pure tap logic + tests, preview close) re-checked clean (#1548–1549, 1274 tests); pushed before the re-check (coordinator call: test/playtest-only change). Step 08 `dfea779`..`e062f90` clean r1 opus/opus (#1560–1564, 1284 tests, browser 376/376; 118 appendix B rows; no wrong furigana). Step 09 `4c9fce0`..`582f425` clean r1 opus/opus (#1576–1581, 1287 tests, browser 468/468; 66 rows; badge/label choices in B.3 17, 13, 20 for the user). Step 10 `5d19b4a`..`7a47291`: AC1–AC8 met, browser 484/484 per engine (#1588), v6 page refuses v7 (#1589). Verification: overall review r1 changes needed (B1 stale onboarding section) → fixes `8c28a0b`..`4bbf147` → overall r2 clean (#1633–1638, 1291 tests, browser 338/338 and 968/968); QA r1 pass with D1–D3 minor → r2 pass (#1631–1632); simulated user (Yui 7, Sam adult) all goals met (report player-onboarding-simuser-1.md).
- Coordinator default 2026-12-04: no skip button on the name sheet (three one-tap suggested names cover it); こいぬ stays only as a safety-net fallback. Revisit if the user asks.
- Decisions 2026-12-04 (user). Design `ebaa1ee` approved. Saves: no backward compatibility; drop the v6→v7 migration and make simplifying the save logic (strip the migration chain) the first plan step (user note moved from `docs/feedback.md`, verbatim: "Save format does not need to be backward-compatible yet. Please simplify the save logic with this in mind."). Release: a free 10級-only beta first, then the 10級+9級 launch. Naming defaults accepted: kanji names with a reading, fallback こいぬ, suggestions ハナ / コロ / タロウ (provisional).
- Next feature: stroke-guides (then river-fishing); queued 2026-12-04 by the user via another session (`f4654f7`).
- Decision (user, 2026-12-04): don't ask the player's gender. Rule: the pup's lines use no first-person pronouns (僕/ぼく/私/わたし/俺/おれ/あたし…) and no strongly gendered sentence endings (〜わ, 〜ぜ, 〜ぞ); others address it by name only (no くん/ちゃん). NPCs keep their own voice (the frog's ぼく stays). Enforced by `src/pup-voice.test.ts` (`af71bcb`; red #1642, green #1643, 1321 tests); rule in design A.2 item 7 and docs/vision.md.
- Status thread. `C0CMCLX2G8G`, ts `"1796329556.178409"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796329556178409
- Tiers. Designer opus. Planner opus. Engineer/reviewer: 01, 02, 04, 05 opus/opus (save logic, state machine); 08, 09 opus/opus (child-audience Japanese copy); 03, 06, 07 sonnet/sonnet; 10 sonnet engineer, overall review opus. Escalations: none. Verification fixes: opus engineer; overall review opus; QA and simulated user sonnet.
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
