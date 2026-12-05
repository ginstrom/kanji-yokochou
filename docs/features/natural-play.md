# Natural play: hatake tools, 習字 intro, 手帳 attention

## State

- **Status.** Phase 6 Report, from 2026-12-05. Size: medium (no architecture). Branch `natural-play` in worktree `.claude/worktrees/natural-play`, based on `b58590a`, which is in main since PR #1 merged (`bd1e1b5`, 2026-12-05, user said merge without waiting for CRISP); no rebase needed.
- **Request (user, `docs/feedback.md`, 2026-12-05, verbatim excerpts):**
  - "In the hatake, rather than clicking buttons I'd like to: click a trowel then dig a hole; click a seed packet and put seeds in the hole; watering the seeds; (don't worry about covering seeds with dirt). The point is to do more video-game like actions rather than clicking buttons."
  - "In the shuuji kyoushitsu, the progression and point should be more obvious. Maybe a quick cutscene on entering for the first time, and the first time you get a level up on a kanji, some type of explanation."
  - "The main idea is for the game to be natural to play and self explanatory, so a player seeing the game for the first time will intuitively know what to do, and what to do next, but without too many buttons to click."
  - "One example of guidance is to make the techou flash and maybe wiggle once to call attention to itself. Maybe some sort of explanation on first opening."
  - "the android and iphone dev emulators Android Studio and X-Code are installed; they can be used for testing." (`npm run android` / `npm run ios`)
- **Program order (user, 2026-12-05):** A natural-play (this) → B kentei drills (`kentei-drills`) → C seasons and park events, with the paint shop becoming the general store (`seasons-and-events`). Seasons follow the real calendar.
- **Design.** `docs/designs/natural-play.md`.
- **Design approved** by the user 2026-12-05 ("Approve all"): D1–D8 as recommended, Appendix A copy as written, including the R20 save-version exception (D5).
- **Plan.** `docs/implementation-plans/natural-play/` (`9b35534`), 11 steps. Tiers engineer/reviewer: 01 opus/opus, 02 sonnet/opus, 03 opus/opus, 04 opus/opus, 05 sonnet/sonnet, 06 sonnet/sonnet, 07 opus/opus (reviewer raised to match), 08 sonnet/sonnet, 09 sonnet/sonnet, 10 opus/opus, 11 sonnet/opus. Overall review opus.
- **Approved 2026-12-05 (D11):** PD1 aria suffixes 「、埋められる」「、植え替えられる」. **Also decided 2026-12-05:** D9 (a tap with no tool points at the tool, H29) and D10 (S4 reworded).
- **Progress.** Steps 01–12 done (12 = verification fixes incl. user decisions D9–D13). Head `c952ddb`.
- **Verification.** Overall review (opus) clean after 2 rounds: #2407 npm test 1881, #2408 check, #2409 content:check, #2410 build at `c952ddb`; full browser QA (Chromium+WebKit, 3 phone sizes) #2411/#2412 all passing. Simulated first-time player (sonnet) run; findings fixed or decided (D9–D13). Android emulator AX tree checked; iOS Simulator boot only.
- **Gaps.** Spoken TalkBack/VoiceOver not verified; WebKit image-set cursor not visually confirmed; iOS taps not driven.
- **Follow-ups (pre-existing, not this feature).** isBehind equal-count overwrite between stale tabs; src/brush-desk.ts not in copyFiles; 習字 新しい紙 on a failed sheet advances and gives an acorn; 手帳 lists several new tasks at once and its entries don't highlight targets. Nits: misplaced tapCell doc comment (garden-view.ts ~800); revealStatus after plantedOpening may scroll the title out on short screens.
- **Next action.** User go-ahead for PR → pr-reviewer then pr-creator. Then next feature `kentei-drills`.
- **Coming up for the user:** push/PR go-ahead at the end.
- **Status thread.** `C0CMCLX2G8G`, ts `"1796431970.590729"`, https://recursiveai.slack.com/archives/C0CMCLX2G8G/p1796431970590729
- **Notes.** Never use port 4173. No attribution trailers. Leave the user's uncommitted `docs/feedback.md` alone in the main checkout.

## Decision log

| Decision | By | Alternatives | Reason |
|---|---|---|---|
| Order A→B→C | user 2026-12-05 | B first; A,C,B; one feature | First impressions touch every new player and are smallest |
| Paint shop → general store (in C) | user 2026-12-05 | minigame; both; drop | Gives it content at every level, room for seasonal stock |
| Seasons follow real calendar (in C) | user 2026-12-05 | in-game days | Reason to come back; real-date events |
| Design D1–D8 and Appendix A approved as recommended | user 2026-12-05 | per-decision changes | Recommendations accepted |
| D9–D13 (no-tool tap nudge, S4 reword, PD1 suffixes final, status scroll, H25c on ripe opening plant) | user 2026-12-05 | as listed in design §8 | Simulated-player friction |
