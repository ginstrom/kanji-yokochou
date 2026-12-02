# かんじのさんぽ · Next implementation steps

Build the first route from Mugi’s opening errands to an earned 10級 collar badge and the painter’s 9級 workshop. Test that route with a small reviewed set before expanding to the full 80-character chapter. The current build already has the tap-to-visit map, the two garden visits, the rainy-day and paint errands, the animated greeting, and saved D–S brush practice for 雨・土・水. The latest changes passed mobile browser automation. The physical Pixel 8 playtest covered an earlier build. [Game design](../../game-design.md) · [Current build and playtest record](../../features/project-bootstrap.md) · [Chapter milestone](03-first-chapter.md)

## Build order

| Step | Deliverable | Depends on | Status |
| --- | --- | --- | --- |
| 1 | Retest the opening and brush desk on phones | Current build | Pending |
| 2 | Define the 10級 ledger and review a small content set | Current build | Pending |
| 3 | Play a short town trial and open the painter’s workshop | 2 | Pending |
| 4 | Expand to all 80 kanji and add targeted practice in 手帳 | 3 | Pending |
| 5 | Playtest Mugi’s six-card game | 2 | Pending |
| 6 | Add and validate the optional 10級 mock exam | 4 | Pending |

Run steps 1 and 2 in parallel. Once the content contract is in place, the trial and card game can each be built in their own module. The trial owns chapter changes and assessment state. The card game owns its round and print reward. Integrate shared navigation and save changes one at a time. The next phone build should include step 3 and any fixes from step 1 that would stop a player during that session.

## Shared contracts

- **Progression.** `Progress.chapter` is the chapter currently open on the map. It starts at `10`. Completing the 10級 town trial earns the collar badge and moves the player to `9`, where the existing `studio` destination becomes available. Store the chosen study grade separately. It controls practice suggestions. Brush ranks, card rewards, and mock results have their own saved state. The playtest workshop toggle remains an isolated preview.
- **Content and evidence.** Keep stable IDs for scenes, variants, skills, items, and rewards. Key new learning evidence by kanji and task, with reading, writing from a prompt, stroke order, and stroke count distinguishable. Each reviewed prompt records the target skill, context, accepted answer or scoring rule, and source and reviewer. Track exposure, hinted practice, and unaided answers in fresh contexts separately. Preserve the existing due dates and scene outcomes when introducing new evidence keys. Map existing observations to specific skills only where the action supports the claim.
- **Assessment and recovery.** Save the ordered item IDs, completed responses, and current item for an active trial. Save completion and its badge or reward together so a reload or repeat submission stays consistent. Keep practice, town-trial, and held-out mock items distinct. Preserve the global furigana setting. Hide an answer-bearing reading on the assessed term during a reading question and retain optional readings on surrounding text.
- **Phone play and saves.** Keep Japanese labels, tappable map places, and a short stopping point in each activity. Give new destinations distinct pixel art, small animations, and optional discoveries where they fit. Serve reviewed content with the build. Extend or migrate the two existing save keys in `src/progress.ts`, preserving garden dates, dialogue, reviews, rewards, paintings, brush ranks, drafts, sheets, and furigana and sound preferences. Validate both new saves and legacy versions 1 and 2. Keep `?playtest` and its clock separate from normal play.

## 1. Retest the opening and 習字 on phones

Use a fresh playtest save on Android Chrome, ideally the Pixel 8 already used, and iPhone Safari when available. Let the player tap through Mugi’s greeting, plant either seed, and return with the test clock. Watch their first action on the rainy visit. Ask which words changed it before pointing to 「水やりはお休み」. If they water, see whether they notice the puddle and recover. Record any word hint they use. [Phone setup](../../../README.md#phone-playtest)

Ask a beginner to try one character in 習字. Record the time and attempts to clear D or where they stop, the correction they can act on, whether they find **これで よし** and **今日はここまで**, and what rank they resume at. Try switching kanji and reloading mid-draft. Fix any issue that blocks a short first session before using that build for the trial playtest. Likely touchpoints are `src/main.ts`, `src/brush-desk.ts`, `src/brush.ts`, and the existing styles.

**Complete when** the record identifies the device, browser, and build, captures the changed action and the player’s own explanation, and shows whether they can finish or save a brush attempt and resume. Track missing device coverage explicitly. Preserve independent D–S progress and meters for each kanji, with D iron, C bronze, B silver, A gold, and S sparkling diamond. Use the observations to tune feedback or D difficulty.

## 2. Build the 10級 ledger and a reviewed content set

Enumerate the official 80 kanji and record coverage by task and relevant form or reading. Start with the opening garden, park, paint, and brush content. Mark gaps explicitly. Author a small set of original, short Japanese practice and trial prompts that together exercise reading, writing from a prompt, stroke order, and stroke count. Use familiar characters such as 雨・土・水 so the first trial can be tested alongside the opening walks. Give practice variants a fresh clue that can change the answer. [Official grade scope](https://www.kanken.or.jp/kanken/grades/overview/#anc11) · [Official grade character table](https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list20200217.pdf#page=2) · [Official sample formats](https://www.kanken.or.jp/kanken/grades/sample/)

Reuse scene IDs and the existing review clock in `src/scenes.ts`, `src/reading.ts`, and `src/progress.ts`. Put the new curriculum catalog in `src/curriculum.ts` or a dedicated directory if it needs multiple files. A Japanese-language reviewer checks the prompt, decisive wording, accepted forms, misleading choices, and ruby. Use official samples to check format and write original game items.

**Complete when** all 80 entries are accounted for in the ledger, covered and missing skills are visible, and a reviewed pilot set has distinct items for practice and trial. Step 4 fills the remaining gaps.

## 3. Connect a short town trial to the painter

Open the trial from 手帳 once the first neighborhood places are available. Let a player start early, stop between questions, and return to the same spot. Try one short set with a result per task and a specific next practice activity. Reuse the brush desk’s ordered-ink input for writing on blank paper. Give the writing scorer a way to flag uncertain results and let the player retry or defer the item. Check recognizable finger-written samples against varied handwriting before relying on automated scoring for promotion. Keep practice’s D–S shape targets in 習字.

Implement a dedicated trial module and integrate it with `src/main.ts` and `src/progress.ts`. Use the existing gate in `src/street.ts` and workshop pin in `src/neighborhood.ts`. On a pass, earn the 10級 collar badge, reveal the labeled workshop, and let the player repaint their front door. On an incomplete or unsuccessful result, offer a targeted errand and keep the existing places accessible. Define the in-game pass and retry rules with the pilot bank, then tune them before shipping the full chapter.

**Complete when** a player can finish a reviewed pilot set on a phone, reload between items, and earn the workshop opening in normal play without the preview toggle. Verify that retry or reload cannot grant the badge twice, neither a study-grade change nor a preview visit earns it, and existing saves still open their prior scenes. Include a short art cue for the new pin while keeping its label stable and honoring reduced motion.

## 4. Fill out the chapter and guide the next practice

Use the ledger to add reviewed encounters, later reviews, and fresh trial items for gaps across all 80 characters. Add short grouped sessions to the trial. Give 手帳 a next-practice suggestion for a specific kanji and task, using due dates and assessment evidence. Add the independent study-grade setting and a short placement check using reviewed material. Show which grades have practice ready. Keep earlier places and the opening promise available.

In `src/reading.ts` and `src/progress.ts`, verify that a word hint or retry schedules a nearer review and that a later unaided answer can lengthen the interval. Connect the suggestion to the actual scene or brush exercise through the notebook in `src/main.ts`. Keep due work available across later visits.

**Complete when** a coverage report shows all 80 characters linked to reviewed encounters and reviews for their target skills, the trial bank covers the official domains, and different skill gaps lead to different playable recommendations. Verify that changing study grade leaves the earned map and unfinished town trial intact.

## 5. Playtest Mugi’s six-card game

Add **花札めくり** to Mugi’s scene. Start with three familiar illustrated words and three short verses, one match per verse. Shuffle the cards, give matches a small pixel-art reveal, and save the first print reward. Build the round in its own module using the reviewed vocabulary from step 2. Keep card completion as game progress. Schedule any reading follow-up using a separate fresh clue on a later walk.

**Complete when** a fluent reader can finish a short round on a phone and is offered a replay without another print. Record whether they replay and what they want to try differently. Use that observation to decide whether to revise the matching mechanic or expand the deck. The card game can be tested independently of town-trial promotion.

## 6. Add the optional 10級 mock exam

Use held-out original questions reviewed against the published format, time limit, and benchmark. Record the source and date for those settings. Show raw score, results by domain, material still untested, and a link to a focused practice walk. Use fresh forms for a later attempt and for the before-and-after playtest. Store mock results separately from town-trial progress. [Official grade criteria](https://www.kanken.or.jp/kanken/grades/overview/) · [Official sample formats](https://www.kanken.or.jp/kanken/grades/sample/)

**Complete when** a player can finish an unaided mock on a phone and start the suggested practice. Verify timing, scoring and results persistence, and that the collar badge and map access are determined by the town trial. Record any held-out improvement from playtest answers and distinguish it from observations about usability.

## Verification and open decisions

- Run `npm run check` and `npm run build` before a playable handoff, and `npm run sprites:check` after art changes. On mobile Chromium and WebKit, cover the two-visit garden, furigana, audio toggle, brush drafts and rank, and earned workshop routing. Include a 320 px viewport, reduced motion, reload during an errand and during a trial, and separate normal and test saves. Repeat the key finger-writing and tap paths on physical phones. [Existing commands and phone setup](../../../README.md)
- The first pilot needs a Japanese-language reviewer and a recorded rule for passing and retrying. Physical iPhone Safari coverage remains open. Continue catalog and prototype work while arranging device and review sessions.
- After the 10級 chapter, fill out the 9級 painter chapter, then add the greengrocer at 8級 and school notices around 7級. Prototype a local station trip at 6級, then add one reviewed prefecture trip with a return ride before expanding. Those grade assignments are design targets to validate against the curriculum. [Later map and rail plan](04-street-progression.md#rail-and-prefecture-routes)

## Execution record

All six steps are pending. Record the build, device or command, result, and any unresolved gap by step in the [feature record](../../features/project-bootstrap.md).
