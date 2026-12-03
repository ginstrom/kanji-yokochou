# Step 13: Kana-prompt write items for 77 kanji

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §2.1 (R13), §4.1 (`write` card), §5.5 "Write prompts", §8 A2

## 1. Identity and objective

**Step 13.** Add one provisional kana-prompt practice writing item (`p10-write-{romaji}-01`) for each of the 77 10級 kanji other than 雨・土・水, which already have one. Widen `WriteItem.answer` to `Kanji10`. After this step every kanji has a prompt, so every **served** kanji (step 10's `servedKanji`: 一 右 雨 円 王 音 下 火 花 貝 土 水) has a playable `write` card as soon as step 06 builds the card UI. Prompts for unserved kanji wait, unused, until the served list widens. No UI code changes: the `write` card (step 06) and the adapter's `content()` check (contract C6) pick the new items up.

**Re-sequenced (2026-12-03).** This step now runs after step 11 and before step 06 (coordinator decision A), so step 06 builds and tests `write` cards for all 12 served kanji. It needs only step 10 (`WriteItem.answer: Kanji10`) and may run in parallel with step 11 (both edit `src/content-check.ts`: land 11 first or rebase).

## 2. Requirements and context

- **R13.** Each kanji has one kana-prompt practice writing item (`p10-write-…`), drafted as provisional content. A kanji's `write` card is playable only when it has both a guide and a prompt.
- **Design §5.5, "Write prompts".** One practice writing item per kanji, `p10-write-{romaji}-01`, in the existing `WriteItem` shape. The kana phrase must make the target unambiguous among 10級 homophones (ひ: 日 or 火; き: 木 or 気; also check others such as め 目, て 手, ひと 人 or 一, つき 月, た 田, かい 貝, ち 千, しろ 白). The existing content checks apply: no kanji of the answer in the text, IDs unique across pools, no sentence shared with the trial. Drafted as `provisional`.
- **Assumption A2.** One prompt per kanji is enough for this slice; more variants come later.
- **Learning honesty (design §6).** `write` visits use this one fixed prompt per kanji, so `unaided` counts once per kanji by the first-answer rule. Do not add a second variant.
- **§4.1 `write` card.** The card shows `before`, the boxed `kana` and `after` (for example 「［あめ］の 中を あるく。」). The target kanji never appears in the DOM. Every other kanji in `before`/`after` carries ruby and must be a 10級 kanji (existing check). Prefer kana for any word you are unsure of.
- **Copy style (index "Copy", exception 1).** The rest of the game's copy moved to natural kanji with furigana on 2026-12-03, but prompts deliberately keep the 10級 exam's format: kanji only from the study 級 (10級) with ruby, everything else in kana, with 分かち書き spaces, as in the existing 雨・土・水 prompts. Reasons: the trial and mock items use this format, so practice matches the exam; and an above-級 kanji next to the box would be one more thing to read before the child can answer. Use 10級 kanji where a lower-grade textbook would (for example 「[あめ]の 中(なか)を あるく。」 keeps 中), not only where you are sure.
- **Planner default PD14.** The step engineer drafts the prompts under these rules. Provenance on each new item: `source "original"`, `author "engineer-draft"`, `basis "kanken-10-sample-section-7"` (the existing write basis), `reviewer null`, `reviewStatus "provisional"`, `reviewedOn null`. Copy review belongs to the user. The three existing `p10-write-ame-01`, `p10-write-tsuchi-01` and `p10-write-mizu-01` items are unchanged (keep `author "designer-draft"`).
- **Copy style.** Hiragana with spaces between phrases, as in the existing items. Short (one clause), concrete, friendly, and set in the game's neighbourhood or a child's day where possible. No harsh or negative content.

## 3. Dependencies and prerequisites

- **Step 10 (contract C9, done before this):**

```ts
// src/brush.ts
export type BrushCharacter = Kanji10;           // widened; handCharacters = ["雨", "土", "水"] replaces brushCharacters
export function hasGuide(kanji: Kanji10): boolean;   // isServed(kanji) && guideFor(kanji) !== undefined: the minigames' playable check
// src/strokes/index.ts
export function guideFor(kanji: Kanji10): StrokeGuide | undefined;
export function guidedKanji(): Kanji10[];       // ledger order
```

  If step 10 already made `WriteItem.answer` a `Kanji10` through the `BrushCharacter` alias, confirm it and change the declaration to `Kanji10` explicitly.
- **Step 04 (contract C5):** `src/curriculum-items.ts` exports `practiceWriteItem(kanji: Kanji10): WriteItem | undefined` (the served practice write item for that kanji). It must return the new items without change; if it was written for the three hand kanji only, generalise it.
- **Step 05/C6:** `shuji.content(kanji, "write")` is `hasGuide(k) && !!practiceWriteItem(k)`, and `hasGuide(k)` is `isServed(k) && guideFor(k) !== undefined` (step 10). So a prompt is playable only for a served kanji with a guide; after step 11 that is the 12 served kanji. The `write` card UI arrives in step 06, after this step; until then the queue filter's `tasks` is `["order"]` and no `write` card is offered.
- **Existing code (inspected at `e01fb12`):**
  - `src/curriculum-items.ts`: `writing(id, before, kana, after, answer)` builds a `WriteItem` with `provenance("write")` (author `designer-draft`). The practice items sit in the bank after the trial items (lines ~71–73). `ItemId` is `${"p"|"t"|"m"}10-${Task}-${string}`.
  - `src/content-check.ts` `itemProblems` for `write`: answer not in `before + kana + after`; no ruby in `kana`; `kanji === answer`; every kanji in `before + after` has ruby and the ruby bases are 10級 kanji. `contentProblems` also checks unique IDs, the pool prefix and that no practice sentence equals a trial sentence (`sentence()` = `before□after` with ruby stripped). `unapprovedServedItems()` drives `content:release-check`.
  - `src/curriculum.ts`: `ledger[k]` has `kun` and `on` readings and `strokes`.

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `src/curriculum-items.ts` (existing) | `WriteItem.answer: Kanji10`. A provenance variant for engineer drafts (for example a `writing` option or a second helper) so new items get `author "engineer-draft"`. 77 new `p10-write-{romaji}-01` items in ledger order after the existing practice write items. |
| `src/content-check.ts` (existing) | Add a check: every 10級 kanji has exactly one practice write item, and its ID matches `p10-write-[a-z]+-01`. Add a homophone check: no two practice write items share the same `kana` unless `before`/`after` differ (and list them in the coverage report for the reviewer). |
| `src/curriculum-items.test.ts`, `src/content-check.test.ts` (existing) | Tests below. |

### ID romaji

Follow the existing convention: the romaji is the prompt's `kana` in lowercase Hepburn, without macrons or hyphens (`ame`, `tsuchi`, `mizu`). When two kanji have the same prompt kana (日 and 火 both `ひ`), add the kanji's first on reading in romaji as a second part: `p10-write-hi-nichi-01`, `p10-write-hi-ka-01`. Keep IDs ASCII and unique; the tests assert both.

### Writing the prompts

- One kun-reading word where the kanji has one (山 やま, 川 かわ, 木 き); for kanji used mostly on-yomi (円, 王, 音, 学, 校, 千, 百, 年, 文, 名, 町, 村, 先, 早, 正, 生, 青, 力, 気, 字 …) use a common word whose kana maps to the single kanji in 10級 writing practice (for example 「［えん］ だまを ひろう」 for 円, 「［おう］さまの かんむり」 for 王). The boxed kana must be exactly the target kanji's reading in that word; do not box a two-kanji compound.
- Numbers (一…十, 百, 千) are fine as counts: 「りんごが ［ふた］つ」 (二), 「［ここの］つの ふうせん」 (九). Avoid sentences where the digit would also be correct.
- Disambiguate homophones with context that fits only one 10級 kanji: 日 「［ひ］が のぼる」 and 火 「たきびの ［ひ］が もえる」; 木 「［き］に のぼる」. The box must hold the kanji's whole reading in its word, so 気 cannot be boxed inside げんき; choose a phrase where 気 stands alone with an unambiguous reading, or use its on reading in a word written with 気 only. Record any doubtful choice in the execution record.
- Ruby rules: any kanji outside the box must be a 10級 kanji with ruby via `ruby()`, and must not be the answer. Use kana when in doubt.
- Do not reuse a trial (`t10-`) or mock (`m10-`) sentence; the existing check catches exact matches, but also avoid near copies.
- Exclusions: no change to trial items, trial slots or the three existing practice items; no UI changes; no new tasks.

## 5. Verification

Write the tests first (Vitest, explicit data, no DOM).

**Tests:**
- Every `k` in `kanji10` has exactly one item with `pool "practice"`, `task "write"`, `answer k`; `practiceWriteItem(k)` returns it for all 80.
- All 77 new items have provenance `author "engineer-draft"`, `reviewStatus "provisional"`; the three originals are unchanged (deep-equal to fixtures copied before editing).
- IDs are unique across all pools and match `/^p10-write-[a-z]+(-[a-z]+)?-01$/`.
- `contentProblems()` is empty for the shipped bank; a fixture item containing its answer in `after`, one with an un-rubied kanji, and one duplicating a trial sentence each produce a problem.
- The homophone report lists every shared `kana` pair (日/火 and others), and each pair's `before□after` texts differ.
- `unapprovedServedItems()` includes all 77 new IDs.
- With the step 10/11 guide registry, `shuji.content(k, "write")` is true for each of the 12 served kanji and false for every unserved kanji (e.g. 森), although both have a prompt.
- The content-check coverage report lists the prompts of served kanji first (a `served` group of 9 new + 3 existing), so the user's copy review can start with what players see.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "13 engineer" -- npm test
$R run --label "13 engineer" -- npm run check
$R run --label "13 engineer" -- npm run build
$R run --label "13 engineer" -- npm run content:check
$R run --label "13 engineer" -- npm run content:release-check
```

`content:check` exits 0. `content:release-check` exits 1 and lists the 77 new prompts with the other provisional items and guides (expected).

**Manual check:** none in the browser (the `write` card UI is step 06, which runs next and browser-checks these prompts). Print each served kanji's prompt with `before`/`after` ruby stripped and check it by eye against the rules above; paste the 9 new served prompts into the execution record for the user's copy review.

## 6. Completion criteria

- [ ] 77 new practice write items, one per remaining 10級 kanji, provisional, `author "engineer-draft"`.
- [ ] `WriteItem.answer` is `Kanji10`; `practiceWriteItem` covers all 80.
- [ ] New content checks (one item per kanji, ID pattern, homophone report) in place and passing.
- [ ] `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass; `content:release-check` exits 1 listing the new items (runlog IDs recorded).
- [ ] Homophone choices and any prompts you were unsure of listed in the execution record for the user's copy review.
- [ ] Index row 13 set to `done` with the commit hash; commit `Step 13: Kana-prompt write items for 77 kanji`.

## 7. Execution record

**Engineer (2026-12-03), one commit.** Baseline `npm test` 632 passed (runlog #514). Red #515 (14 failing, expected reasons), green #517 (642 passed). `npm run check` #522 ok, `npm run build` #523 ok, `npm run content:check` #524 exit 0, `npm run content:release-check` #525 exit 1 as expected: 108 served items unapproved (31 existing + the 77 new), 77 guides unapproved (9 served, 68 unserved).

**What changed.**
- `src/curriculum-items.ts`: `WriteItem.answer: Kanji10` (it was the `BrushCharacter` alias, which step 10 had already widened); `provenance(task, author)` and a `prompt()` helper that stamps `author "engineer-draft"`; 77 `p10-write-*` items in ledger order after the practice bank. `practiceWriteItem` needed no change.
- `src/content-check.ts`: every 10級 kanji has exactly one practice write item; practice write IDs match `p10-write-{romaji}[-{on}]-01`; `writeHomophones()`; `coverageReport()` now lists the prompts, the 12 served kanji first, then the 68 waiting, then the shared-kana groups.
- Tests: `curriculum-items.test.ts`, `content-check.test.ts`, `curriculum.test.ts` (write coverage is now 80 kanji, gap 0), `minigames/shuji.test.ts` (write is playable for the 12 served kanji and not for 森, which has a prompt and a guide).

**Deviation (content check).** The trial-prompt check ("a trial prompt must not contain an assessed kanji") collected assessed kanji from every pool. 字 is now the answer of a practice write item and appears in the trial prompts (「かん字」), so the check failed. It now collects assessed kanji from trial items only, which is what the check protects. No trial copy changed.

**Homophones (same boxed kana).** ひと: 一 (「ケーキを［ひと］つ たべた。」) and 人; ひ: 火 (「ろうそくに［ひ］を つける。」) and 日 (「あさ、［ひ］が のぼる。」); き: 気 (「くるまに［き］を つけよう。」) and 木 (「ことりが［き］に とまる。」); た: 田 (「［た］んぼ」) and 立 (「［た］ちあがって」). IDs: `hito-ichi`/`hito-jin`, `hi-ka`/`hi-nichi`, `ki-ki`/`ki-moku`, `ta-den`/`ta-ritsu`. Each pair's context fits only one kanji.

**For the user's copy review.**
- Boxed readings that are not a word on their own: 学 「［がっ］校へ いく。」 (box がっ) and 校 「学［こう］に ついた。」 (学 carries the ruby がっ). Mono-ruby on a compound, kept so the box is a single kanji's reading. ID romaji for 学 is `gak` (っ written as the next consonant); likewise `mit`, `yot`, `mut`, `yat`.
- 千 「おこづかいに［せん］円を もらった。」 and 円 「百［えん］の おかしを かった。」 show a 10級 kanji with ruby next to the box. 生 shows 先 with ruby せん next to the box せい; 天 shows 気 with ruby; 年 shows 一 with ruby いち.
- 子 「［こ］ども」, 田 「［た］んぼ」, 名 「［な］まえ」, 文 「さく［ぶん］」, 夕 「［ゆう］やけ」, 小 「［ちい］さな」: box is the kanji's part of a kana word.
- 八 「たこの あしは［やっ］つ。」 is the only prompt that leans on a fact (a hint, not the answer).
- Number frames use a different noun each so no two sentences repeat (一 ケーキ, 二 みかん, 三 ボール, 四 おかし, 五 いちご, 六 たまご, 七 いろえんぴつ).

**The 12 served prompts** (ruby stripped):
一 ケーキを ［ひと］つ たべた。 / 右 ［みぎ］に まがる。 / 雨 ［あめ］の 中を あるく。 / 円 百［えん］の おかしを かった。 / 王 ［おう］さまが わらった。 / 音 どこかで ［おと］が した。 / 下 いすの ［した］に ねこが いる。 / 火 ろうそくに ［ひ］を つける。 / 花 にわに ［はな］が さいた。 / 貝 うみで ［かい］を ひろった。 / 水 ［みず］たまりを とびこえる。 / 土 ［つち］で だんごを つくる。

**For later steps.** Step 06 can build `write` cards for the 12 served kanji with no further content work. Widening `servedKanji` needs no prompt work. No browser check (no UI change).

**Review follow-ups (2026-12-03, step 06 engineer; reviewer round 1 findings 1–2).** 子 now reads 「［こ］どもが あそんで いる。」 (`after: "どもが あそんで いる。"`). The trial-prompt check collects assessed kanji from every pool except practice (`pool !== "practice"`), so mock items stay guarded; new fixture test: a trial or mock item answering 字 fails, a practice one passes. Red #532 (2 failing, expected), green: `npm test` #537 (643 passed), `npm run check` #538, `npm run build` #539, `npm run content:check` #540, all exit 0.
