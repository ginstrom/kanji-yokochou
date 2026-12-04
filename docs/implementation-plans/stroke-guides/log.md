# Stroke guides: progress log

Run histories, measurements and review summaries for the [plan](index.md). Newest last.

- Step 01: done; engineer sonnet, reviewer sonnet, clean in round 1 (#1662–1665; report stroke-guides-01-reviewer-1.md). kanjivg chunk 31.90 kB (gzip 10.16) to 33.15 kB (gzip 10.53) with 80 guides (runlog #1660). Tests 1321 to 1326.
- Step 02: done (code `41265c1`); engineer sonnet; order-correspondence max error 0.051 (雨 0.019–0.051, 土 0.012–0.051, 水 0.013–0.050), threshold 0.15; no stroke-index mismatch. Tests 1326 to 1336 (runlog #1669–1673).
- Step 02 review: clean in round 1, engineer sonnet, reviewer sonnet (#1675–1677; report stroke-guides-02-reviewer-1.md). N1 (margin skips same-type pairs) accepted: the 0.15 absolute bound covers it.
- Step 03: done (code `949bd2c`); engineer opus. 雨・土・水 switched to KanjiVG with no per-kanji tuning and no conversion or scorer change; gates met (tables below). 72 of 87 pins moved. Tests 1336 to 1359 (runlog #1685–1690, browser #1697).

### Step 03 calibration

Gate numbers from the current scorer (`brush.ts`): self score, the content check's gate jitter (±8, seed `20260307 + code point`), the lowest of 20 extra seeds (`+1 … +20`), reversed stroke order. Full before/after for all 80: `03-gates-before.json` and `03-gates-after.json` in `$(git rev-parse --git-common-dir)/orchestrator/reports/stroke-guides/`. Only 雨・土・水 changed; the other 77 are identical before and after. All 80 score 100 against themselves, every gate jitter is at least 80 (lowest 日, 80), and every guide of two or more strokes is `null` reversed (一 reversed is itself).

| Kanji | Guide | Self | Gate jitter | Lowest of 20 | Reversed |
| --- | --- | --- | --- | --- | --- |
| 雨 | hand → KanjiVG | 100 → 100 | 90 → 88 | 89 → 87 | null → null |
| 土 | hand → KanjiVG | 100 → 100 | 92 → 91 | 86 → 87 | null → null |
| 水 | hand → KanjiVG | 100 → 100 | 90 → 92 | 85 → 86 | null → null |
| 月 | KanjiVG (unchanged) | 100 | 84 | 77 | null |
| 女 | KanjiVG (unchanged) | 100 | 92 | 79 | null |
| 四 | KanjiVG (unchanged) | 100 | 87 | 80 | null |
| 日 | KanjiVG (unchanged) | 100 | 80 | 81 | null |
| 口 | KanjiVG (unchanged) | 100 | 83 | 82 | null |
| 目 | KanjiVG (unchanged) | 100 | 83 | 82 | null |
| 気 | KanjiVG (unchanged) | 100 | 91 | 82 | null |
| 山 | KanjiVG (unchanged) | 100 | 88 | 83 | null |
| 男 | KanjiVG (unchanged) | 100 | 88 | 83 | null |
| 八 | KanjiVG (unchanged) | 100 | 88 | 83 | null |

### Step 03 pins

`src/brush-pins.test.ts` re-captured; `.git/orchestrator/pins.json` re-baselined (old file kept as `pins-pre-stroke-guides.json`). Full old list: `03-pins-before.json` (same folder as above). Columns: `brushScore shapeScore coach-stroke-index message-hash mismatch`. 72 of 87 lines changed; the 15 unchanged are every `reversed`, `short` and `swapped` line, 土 `guide`/`small`/`j8-1`, and 水 `guide`/`j4-5`/`j14-4`.

Why they moved: the KanjiVG guides sit smaller on the plane than the hand guides (雨 98–300 tall against 74–337), so the pins' fixed-pixel jitters are relatively larger (scores mostly 1–10 lower), and a `wide` ink (height × 0.55) of 雨 and 土 now falls under the general size check (`null`, was 83). The coach index and message hash follow the general worst-stroke rule; on an exact guide (all errors 0) it is stroke 1, where `coachRain` used to pick a dot.

| Kanji | Ink | Before | After |
| --- | --- | --- | --- |
| 雨 | guide | 100 100 4 107831 null | 100 100 0 868802 null |
| 雨 | narrow | null null 4 107831 null | null null 2 836149 null |
| 雨 | flat | null null 4 107831 null | null null 0 868802 null |
| 雨 | small | 99 99 4 107831 null | 99 99 3 557145 null |
| 雨 | wide | 83 83 4 107831 null | null null 0 868802 null |
| 雨 | tall | 82 82 4 107831 null | 82 82 2 836149 null |
| 雨 | j4-1 | 94 94 4 107831 null | 94 94 4 580875 null |
| 雨 | j4-2 | 96 96 4 107831 null | 93 93 0 868802 null |
| 雨 | j4-3 | 96 96 4 107831 null | 93 93 5 635615 null |
| 雨 | j4-4 | 96 96 4 107831 null | 94 94 2 836149 null |
| 雨 | j4-5 | 95 95 4 107831 null | 94 94 1 801155 null |
| 雨 | j8-1 | 90 90 4 107831 null | 86 86 0 868802 null |
| 雨 | j8-2 | 90 90 4 107831 null | 90 90 5 635615 null |
| 雨 | j8-3 | 90 90 4 107831 null | 84 84 5 635615 null |
| 雨 | j8-4 | 92 92 5 107831 null | 89 89 4 580875 null |
| 雨 | j8-5 | 91 91 4 107831 null | 89 89 2 836149 null |
| 雨 | j14-1 | 84 84 4 680474 null | 82 82 5 635615 null |
| 雨 | j14-2 | 86 86 4 107831 null | 81 81 0 868802 null |
| 雨 | j14-3 | 88 88 4 107831 null | 86 86 1 801155 null |
| 雨 | j14-4 | 79 79 2 836149 null | 82 82 2 836149 null |
| 雨 | j14-5 | 87 87 6 107831 null | 79 79 0 868802 null |
| 雨 | j22-1 | 76 76 0 592631 null | 66 66 5 635615 null |
| 雨 | j22-2 | 79 79 5 680474 null | 74 74 4 580875 null |
| 雨 | j22-3 | 78 78 5 107831 null | 72 72 2 836149 null |
| 雨 | j22-4 | 74 74 2 836149 null | 68 68 5 635615 null |
| 雨 | j22-5 | 79 79 0 868802 null | 71 71 3 557145 null |
| 土 | narrow | null null 1 557145 null | null null 0 498496 null |
| 土 | flat | null null 0 498496 null | null null 2 227102 null |
| 土 | wide | 83 83 2 227102 null | null null 2 227102 null |
| 土 | tall | 83 83 0 498496 null | 82 82 0 498496 null |
| 土 | j4-1 | 97 97 0 498496 null | 96 96 0 498496 null |
| 土 | j4-2 | 95 95 0 498496 null | 94 94 0 498496 null |
| 土 | j4-3 | 95 95 1 557145 null | 95 95 0 498496 null |
| 土 | j4-4 | 96 96 0 498496 null | 95 95 1 557145 null |
| 土 | j4-5 | 96 96 0 498496 null | 94 94 0 498496 null |
| 土 | j8-2 | 90 90 0 498496 null | 89 89 0 498496 null |
| 土 | j8-3 | 91 91 0 498496 null | 93 93 1 557145 null |
| 土 | j8-4 | 93 93 0 498496 null | 91 91 1 557145 null |
| 土 | j8-5 | 93 93 0 498496 null | 90 90 0 498496 null |
| 土 | j14-1 | 87 87 0 498496 null | 84 84 1 557145 null |
| 土 | j14-2 | 83 83 0 498496 null | 80 80 0 498496 null |
| 土 | j14-3 | 85 85 0 498496 null | 83 83 0 498496 null |
| 土 | j14-4 | 85 85 0 498496 null | 84 84 1 557145 null |
| 土 | j14-5 | 85 85 0 498496 null | 82 82 0 498496 null |
| 土 | j22-1 | 71 71 0 498496 null | 81 81 1 557145 null |
| 土 | j22-2 | 81 81 0 498496 null | 74 74 1 557145 null |
| 土 | j22-3 | 81 81 0 498496 null | 74 74 0 498496 null |
| 土 | j22-4 | 77 77 0 498496 null | 81 81 0 498496 null |
| 土 | j22-5 | 76 76 0 498496 null | 69 69 0 498496 null |
| 水 | narrow | null null 1 877091 null | null null 2 96073 null |
| 水 | flat | null null 1 877091 null | null null 2 96073 null |
| 水 | small | 99 99 1 877091 null | 99 99 0 873811 null |
| 水 | wide | 82 82 3 736771 null | 82 82 2 96073 null |
| 水 | tall | 83 83 0 873811 null | 82 82 1 877091 null |
| 水 | j4-1 | 96 96 1 877091 null | 95 95 3 736771 null |
| 水 | j4-2 | 96 96 0 873811 null | 95 95 0 873811 null |
| 水 | j4-3 | 94 94 1 877091 null | 94 94 0 873811 null |
| 水 | j4-4 | 95 95 1 877091 null | 95 95 0 873811 null |
| 水 | j8-1 | 87 87 2 96073 null | 86 86 1 877091 null |
| 水 | j8-2 | 91 91 2 96073 null | 90 90 1 877091 null |
| 水 | j8-3 | 93 93 1 877091 null | 86 86 1 877091 null |
| 水 | j8-4 | 91 91 0 873811 null | 88 88 0 873811 null |
| 水 | j8-5 | 91 91 1 877091 null | 88 88 0 873811 null |
| 水 | j14-1 | 83 83 0 873811 null | 80 80 1 877091 null |
| 水 | j14-2 | 83 83 1 877091 null | 81 81 3 736771 null |
| 水 | j14-3 | 91 91 1 877091 null | 86 86 0 873811 null |
| 水 | j14-5 | 87 87 2 96073 null | 83 83 0 873811 null |
| 水 | j22-1 | 78 78 1 877091 null | 76 76 3 736771 null |
| 水 | j22-2 | 77 77 0 873811 null | 68 68 3 736771 null |
| 水 | j22-3 | 75 75 2 96073 null | 68 68 2 96073 null |
| 水 | j22-4 | 71 71 1 877091 null | 73 73 1 877091 null |
| 水 | j22-5 | 78 78 3 736771 null | 71 71 0 873811 null |
- Step 03 review: clean in round 1, engineer opus, reviewer opus (#1699–1703; report stroke-guides-03-reviewer-1.md). N1: the pins' "wide" ink is a squashed, smaller ink (111/109 units tall vs the 112-unit minimum), not large writing; large, offset and wobbly realistic inks score 95–100 / ≥69. N2 (minExtent float edge) and N3 (self-score content check now unfalsifiable) left for later; N3 comment goes with step 04.
- Step 05: done (code `de64416`); engineer sonnet. 138 components across the 80 guides (27 guides have none; 五 石 虫 年 本 have strokes outside any group). JSON 42,344 to 54,699 bytes (components 8,761 bytes compact, 1,113 gzip alone); kanjivg chunk 33.15 kB (gzip 10.53) to 43.25 kB (gzip 11.96), main chunk +1.16 kB; room left for step 06 against PD8: 36.7 kB / 13.0 kB gzip. Tests 1359 to 1378 (runlog #1708 red, #1714 green).
- Step 05 review: clean in round 1, engineer sonnet, reviewer sonnet (#1722–1726; independent SVG parse matches all 80 guides). N1 (misplaced guideProblems JSDoc in content-check.ts) to fix with step 06; N2 accepted.
- Step 06: done (code `55ca06e`); engineer sonnet. Demo polylines: 21,342 bytes compact JSON (8,008 gzip), 2,591 points, max 27 per stroke, worst deviation 1.000 plane units (limit 1.2). JSON 54,699 to 77,404 bytes; kanjivg chunk 43.25 kB (gzip 11.96) to 65.29 kB (gzip 20.19), within PD8; main chunk 249.08 to 249.91 kB. Tests 1378 to 1388 (runlog #1728 red, #1743 green). README `changes` line still lacks the demonstration clause (step 04 deferred). Step 05 review N1 fixed.

## Step 07: stroke endings for review

Mapping by the first character of `kvg:type` (Unicode CJK Strokes names checked; no row of the planned table changed):

| Ending | Characters |
| --- | --- |
| とめ | ㇐ ㇑ ㇔ ㇕ ㇄ ㇗ ㇛ ㇜ ㇅ |
| はね | ㇚ ㇟ ㇁ ㇆ ㇈ ㇖ ㇙ ㇀ ㇉ ㇌ |
| はらい | ㇒ ㇓ ㇏ ㇇ ㇋ |

KanjiVG types follow general CJK stroke shapes, and Japanese school convention may end some of these strokes differently. The user decides each stroke below before Part C checks endings. Strokes are 1-based. `七`'s bend is KanjiVG type ㇄ (not ㇟ as the plan's example said); it was added to the review set because school writing gives it a はね. ㇌ (HPWG) was first listed as はらい; its Unicode name ends in a hook (gou), so it is はね (no guide uses it).


### Review table: decide each row

Read each group, then accept the proposal or name the ending you want. Rows marked High are the ones that need a real decision. The table is checked by a test against `endingReviewList()`, so it cannot drift.

#### A. Vertical hooks (㇁): 子 学 字 手

School writes a はね at the bottom of these, and the proposal agrees. You are mostly confirming.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed | What school (書写) usually teaches | Why it is doubtful |
| --- | --- | --- | --- | --- | --- | --- |
| 子 | 2画目 | the tall middle stroke; the bottom hooks left | ㇁ | はね | はね | Low. Only because KanjiVG's hook shape is a general convention. |
| 学 | 7画目 | the 子 at the bottom: its tall stroke that hooks left | ㇁ | はね | はね | Low. Same as 子. |
| 字 | 5画目 | the 子 at the bottom: its tall stroke that hooks left | ㇁ | はね | はね | Low. Same as 子. |
| 手 | 4画目 | the long vertical stroke at the bottom (hooks left) | ㇁ | はね | はね | Low. Same as 子. |

#### B. Bottom hooks of 乚 and 儿 (㇟): 花 見 先 四

The last stroke of the 乚 or 儿 part curves up and ends in a はね in school writing. The proposal agrees.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed | What school (書写) usually teaches | Why it is doubtful |
| --- | --- | --- | --- | --- | --- | --- |
| 花 | 7画目 | the last stroke: the bottom hook of the 匕 on the right of 化 | ㇟ | はね | はね | Low. Confirm. |
| 見 | 7画目 | the last stroke: the bottom hook of 儿 (the legs) under 目 | ㇟ | はね | はね | Low. Confirm. |
| 先 | 6画目 | the last stroke: the bottom hook of 儿 (the legs) | ㇟ | はね | はね | Low. Confirm. |
| 四 | 4画目 | inside the box: the right-hand leg of 儿 that hooks up | ㇟a | はね | はね | Low. The "a" is only a KanjiVG variant mark. |

#### C. Rising strokes (㇀): 耳 虫

A long stroke at the bottom left that rises to the right. Books describe its end differently (はね上げ, a short はらい, or a stop), so this is a real check.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed | What school (書写) usually teaches | Why it is doubtful |
| --- | --- | --- | --- | --- | --- | --- |
| 耳 | 5画目 | the long stroke at the bottom left, rising to the right | ㇀ | はね | varies: はね上げ, short はらい or とめ | Medium. The data shows a rising stroke with no hook at its end. |
| 虫 | 5画目 | the bottom stroke, rising to the right | ㇀ | はね | varies: はね上げ, short はらい or とめ | Medium. Same as 耳. |

#### D. Bends that stop (㇄ and ㇄a): 七 is the one to change

In 山 and 出 the corner is a real stop and the proposal とめ is right. 七 is different: KanjiVG draws no hook, but school writes a はね at the end.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed (by KanjiVG type) | What school (書写) usually teaches | Why it is doubtful | Decided |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 七 | 2画目 | the second stroke: it goes down, bends right and ends | ㇄ | とめ | probably はね | High. KanjiVG has no hook here, but in school 七 this stroke ends with a はね. | はね (user, 2026-12-04; a per-stroke override in `src/strokes/endings.ts`) |
| 山 | 2画目 | the bottom stroke: down, then right along the base | ㇄a | とめ | とめ | Low. A real stop; accept. | pending |
| 出 | 2画目 | the upper 山's bottom stroke: down, then right | ㇄a | とめ | とめ | Low. A real stop; accept. | pending |
| 出 | 4画目 | the lower 山's bottom stroke: down, then right | ㇄a | とめ | とめ | Low. A real stop; accept. | pending |

#### E. Bends that finish short (㇛ and ㇜): 女 糸

The bend ends as a stop or a short sweep; books differ. The proposal とめ is a reasonable default.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed | What school (書写) usually teaches | Why it is doubtful |
| --- | --- | --- | --- | --- | --- | --- |
| 女 | 1画目 | the first stroke: down to the left, then a bend across to the right, spanning the full height | ㇛ | とめ | とめ or a short はらい | Medium. Books differ on how the end is finished. |
| 糸 | 1画目 | the upper bend of the 幺 at the top (the first one) | ㇜ | とめ | とめ or a short はらい | Medium. The bend ends in a point that can look like a short sweep. |
| 糸 | 2画目 | the second bend of the 幺 | ㇜ | とめ | とめ or a short はらい | Medium. Same as the first. |

#### F. Short dots and sweeps where KanjiVG is unsure (㇔/㇏, ㇔/㇒, ㇟a/㇏)

KanjiVG gives two possible shapes for these strokes. 校 村 林 森 are easy: the 4th stroke of the 木 on the left is a 点 (とめ), so the proposal is right. 六 is usually taught as a 点 too. 気 and 空 are real questions.

| Kanji | Stroke | Which stroke | KanjiVG type | Proposed | What school (書写) usually teaches | Why it is doubtful |
| --- | --- | --- | --- | --- | --- | --- |
| 校 | 4画目 | the 4th stroke of the 木 on the left: its right-hand 点 | ㇔/㇏ | とめ | とめ (it is a 点) | Low. A 点 on the left side, so とめ is right. |
| 村 | 4画目 | the 4th stroke of the 木 on the left: its right-hand 点 | ㇔/㇏ | とめ | とめ (it is a 点) | Low. Same as 校. |
| 林 | 4画目 | the 4th stroke of the left 木: its right-hand 点 | ㇔/㇏ | とめ | とめ (it is a 点) | Low. Same as 校. |
| 森 | 8画目 | the 4th stroke of the bottom-left 木: its right-hand 点 | ㇔/㇏ | とめ | とめ (it is a 点) | Low. Same as 校. |
| 六 | 4画目 | the right-hand stroke of the 八 under the top lid | ㇔/㇏ | とめ | とめ (usually taught as a 点) | Medium. Could be written as a short sweep. |
| 気 | 6画目 | the short second stroke of the メ inside, sweeping toward the lower right | ㇔/㇒ | とめ | a short はらい in many textbooks | High. A short dot or a short sweep; decide which you teach. |
| 空 | 5画目 | the right-hand stroke of the 八 inside 穴, under the lid | ㇟a/㇏ | はね | unsure: a short はね, or a sweep | High. KanjiVG cannot decide between a hook and a sweep. Check the textbook. |

Counts: 400 strokes in the 80 guides; 376 decided by type alone; 24 on the review list (by type: ㇟ 3, ㇟a 1, ㇟a/㇏ 1, ㇁ 4, ㇀ 2, ㇛ 1, ㇜ 2, ㇄ 1, ㇄a 3, ㇔/㇏ 5, ㇔/㇒ 1). No stroke has an unknown type (none is `—`).
- Step 07: done (code `afc08da`); engineer sonnet. Review round 1 fixes (`351d751`): 花7 row added, table regrouped with plain-language columns and checked by test against `endingReviewList()`, ㇌ now はね (#1768-1770).
- Step 06 review: clean in round 1, engineer sonnet, reviewer sonnet (#1746–1751; independent fidelity measure 1.0004 max). N1 (pin worst fidelity value) and N2 (format touches more files than planned) accepted; N3 README "Changes made" line goes to step 04.
- Step 07 outcome: done. Engineer sonnet, reviewer sonnet; changes needed in round 1 (B1 missing 花7 row, B2 table unreadable for the user; fixed in `351d751`), clean in round 2 (#1771–1772). Round 2 wording notes applied by the orchestrator: group C (耳5, 虫5) now Medium, 女1 and 気6 descriptions.
- Step 04: done (code `dc27827`); engineer sonnet. Part A is ready for the coordinator to merge. Credits body 「この ゲームの 書き順は、KanjiVG を もとに しています。」; 七 2画目 decided はね (override); Part A browser check 156/156 on Chromium and WebKit (#1791).
- Step 04 outcome: done. Engineer sonnet, reviewer sonnet; clean in round 1 (#1792–1795; merged tree with main 1407 tests). N1 (七 row's Proposed column now shows the decision), N2 (desk screenshots covered by the クリア sheet), N3 (README list omits turns) passed to step 08.


## Step 08: final verification

Run on `main` at `b8810e4` plus this step's docs and test edits. Command runs (runlog): `npm run check` #1804, again #1823; `npm test` #1805 (1407 tests in 64 files, the baseline on `main`), #1824 after this step's two added endings tests (1409 tests); `content:check` #1810 (`guides: 80/80 registered, 12 served`); `kanjivg-import.mjs --check` #1811; `content:release-check` #1812 (exit 1 as expected); build to a scratch outDir #1813; calibration #1822; browser Chromium #1821 and WebKit #1820. Test count: 1321 at the plan baseline, 1388 after step 06, 1407 on the merged `main` (step 07 and the other work on `main` included; this step adds 2).

### Chunk size against PD8

The kanjivg chunk is 65.29 kB minified, 20.19 kB gzip (PD8: at most 80 kB and 25 kB gzip; before the plan 31.90 kB / 10.16 kB gzip). The main chunk is 250.27 kB (94.63 kB gzip), up from 144.11 kB at minigame-progression step 11; the growth since then is other work (the trial, おけいこ, onboarding, rewards), and this plan added about 1.2 kB (step 05 and 06 records).

### Calibration table (all 80, ledger order)

Gate numbers as in step 03: self score, the content check's gate jitter (±8, seed `20260307 + code point`), the lowest of 20 extra seeds (`+1 ... +20`), reversed stroke order. Script `.git/orchestrator/strokes-step08-gates.mjs`; data `.git/orchestrator/reports/stroke-guides/08-gates.json`. The numbers are identical for every guide to step 03's `03-gates-after.json` (Part B did not touch the scoring polylines). 一 has one stroke, so reversing it changes nothing.

Summary: self 100 for all 80. Gate jitter min 80, median 89. Lowest of 20 extra seeds min 77, median 86. Reversed order scores `null` for all 79 multi-stroke guides. Every guide meets the gates (jitter at least 80, self 100, reversed null); none is a blocker. The five lowest by gate jitter: 日 80, 口 83, 目 83, 月 84, 出 85. The five lowest by extra seeds: 月 77, 女 79, 四 80, 日 81, 気 82. Against step 11's record (日 80, 口 83; 月 78 on extra seeds) the lowest are the same kanji; 月's lowest extra-seed score is 77 (step 03 already recorded 77). 雨 gate 88, lowest 87; 土 91 / 87; 水 92 / 86 (step 03's figures, unchanged).

| Kanji | Self | Gate | Low 20 | Reversed | Kanji | Self | Gate | Low 20 | Reversed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 一 | 100 | 98 | 94 | n/a (1 stroke) | 右 | 100 | 90 | 86 | null |
| 雨 | 100 | 88 | 87 | null | 円 | 100 | 87 | 85 | null |
| 王 | 100 | 90 | 87 | null | 音 | 100 | 89 | 89 | null |
| 下 | 100 | 88 | 88 | null | 火 | 100 | 92 | 85 | null |
| 花 | 100 | 88 | 86 | null | 貝 | 100 | 88 | 84 | null |
| 学 | 100 | 88 | 86 | null | 気 | 100 | 91 | 82 | null |
| 九 | 100 | 91 | 85 | null | 休 | 100 | 88 | 87 | null |
| 玉 | 100 | 87 | 85 | null | 金 | 100 | 90 | 87 | null |
| 空 | 100 | 91 | 85 | null | 月 | 100 | 84 | 77 | null |
| 犬 | 100 | 92 | 88 | null | 見 | 100 | 89 | 85 | null |
| 五 | 100 | 89 | 83 | null | 口 | 100 | 83 | 82 | null |
| 校 | 100 | 87 | 88 | null | 左 | 100 | 89 | 88 | null |
| 三 | 100 | 86 | 85 | null | 山 | 100 | 88 | 83 | null |
| 子 | 100 | 91 | 87 | null | 四 | 100 | 87 | 80 | null |
| 糸 | 100 | 87 | 85 | null | 字 | 100 | 89 | 88 | null |
| 耳 | 100 | 90 | 85 | null | 七 | 100 | 94 | 83 | null |
| 車 | 100 | 88 | 86 | null | 手 | 100 | 90 | 88 | null |
| 十 | 100 | 93 | 91 | null | 出 | 100 | 85 | 84 | null |
| 女 | 100 | 92 | 79 | null | 小 | 100 | 89 | 85 | null |
| 上 | 100 | 93 | 88 | null | 森 | 100 | 92 | 88 | null |
| 人 | 100 | 93 | 89 | null | 水 | 100 | 92 | 86 | null |
| 正 | 100 | 90 | 85 | null | 生 | 100 | 90 | 86 | null |
| 青 | 100 | 88 | 88 | null | 夕 | 100 | 89 | 83 | null |
| 石 | 100 | 89 | 85 | null | 赤 | 100 | 91 | 87 | null |
| 千 | 100 | 92 | 88 | null | 川 | 100 | 92 | 87 | null |
| 先 | 100 | 88 | 86 | null | 早 | 100 | 92 | 86 | null |
| 草 | 100 | 88 | 86 | null | 足 | 100 | 90 | 86 | null |
| 村 | 100 | 91 | 83 | null | 大 | 100 | 92 | 87 | null |
| 男 | 100 | 88 | 83 | null | 竹 | 100 | 92 | 88 | null |
| 中 | 100 | 88 | 87 | null | 虫 | 100 | 88 | 85 | null |
| 町 | 100 | 90 | 85 | null | 天 | 100 | 91 | 83 | null |
| 田 | 100 | 89 | 85 | null | 土 | 100 | 91 | 87 | null |
| 二 | 100 | 88 | 84 | null | 日 | 100 | 80 | 81 | null |
| 入 | 100 | 91 | 88 | null | 年 | 100 | 89 | 88 | null |
| 白 | 100 | 90 | 84 | null | 八 | 100 | 88 | 83 | null |
| 百 | 100 | 88 | 86 | null | 文 | 100 | 91 | 86 | null |
| 木 | 100 | 90 | 87 | null | 本 | 100 | 90 | 89 | null |
| 名 | 100 | 89 | 85 | null | 目 | 100 | 83 | 82 | null |
| 立 | 100 | 92 | 85 | null | 力 | 100 | 90 | 86 | null |
| 林 | 100 | 89 | 89 | null | 六 | 100 | 88 | 86 | null |

### Source scan

`grep -rn "handKanji\|handGuides\|handCharacters\|rainGuide\|confidentRain\|coachRain\|\"hand\"" src scripts` matches only the scan test's own pattern list (`src/strokes/strokes.test.ts` lines 129-130).

### Content check

`content:release-check` (exit 1, expected) lists 80 unapproved guides: served (12) `一 右 雨 円 王 音 下 火 花 貝 水 土`, then unserved (68), after the provisional items. Served order follows the ledger, where 水 comes before 土 (the plan's text had 土 水); the served set is the same.

### Browser regression

`.git/orchestrator/strokes-step08-qa.mjs` (cases 1-7; case 8 layout is a no-horizontal-scroll check inside every case plus 320 px screenshots). Pixel 7 Chromium (#1821) and iPhone 13 WebKit (#1820) at 390 x 844 and 320 x 568, real mouse input: 160/160 checks each, no page or console errors. Screenshots and summaries in `.git/orchestrator/reports/stroke-guides/08-qa/`. WebKit input drops: three earlier WebKit runs (#1816, #1817, #1818) each failed one check at a different place because a drawn sequence left the sheet empty (the check or submit button stayed disabled) while the preflight click had passed; the script now redraws once and logs `RETRY`. The final WebKit run needed no retry (#1819 and #1820 passed with `input retries: 0`), so no application defect was seen, but the cause is WebKit input in the harness, not proven.

### Follow-ups

- Part C (grading features: components, demonstration paths and stroke endings used to grade): after the M3 beta; needs a design and user approval.
- The user's stroke-order review of all 80 guides into `approvedGuides` (M2).
- The user's review of `endingReviewList` (the step 07 table above; only 七 is decided).
- Drawing the お手本 from `demo` (optional; not asked for).
- Size check float boundary (step 03 review N2): `minExtent` is `400*0.28` = 112.00000000000001, so an ink exactly 112 units tall is rejected for every kanji, as before this feature.
- The content check's self-score branch can no longer fail (step 03 review N3); a later scorer pass should drop or replace it.

### Housekeeping

- `.git/orchestrator/model-regressions.mjs` (untracked tooling) has failed since step 03 (`confidentRain is not a function`) because the 雨 special case it exercised is gone. Retired: moved to `.git/orchestrator/retired/model-regressions.mjs`.
- The step 07 review table for 七 now shows KanjiVG's proposal (とめ) and the decision (はね) in separate columns; `src/strokes/endings.test.ts` checks the Proposed column against `strokeEnding(type)` and that only 七 carries a decision.
- Step 08: done (code `43dcede`); engineer sonnet. Plan complete. All 80 guides meet the gates (min gate jitter 80, min extra-seed 77); kanjivg chunk 65.29 kB / 20.19 kB gzip within PD8; browser 160/160 on Chromium (#1821) and WebKit (#1820); step 04 review N1-N3 applied; `model-regressions.mjs` retired. Tests 1407 to 1409 (#1824).
- Overall review notes N1-N3 applied: code `9d8eb83` (tests 1409, #1837; check #1838; content:check #1839).
