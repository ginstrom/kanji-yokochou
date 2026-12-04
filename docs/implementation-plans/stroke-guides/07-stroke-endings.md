# Step 07: Stroke endings (とめ・はね・はらい)

[Plan index](index.md) · [Feature record](../../features/stroke-guides.md) (Part B: "Stroke types are already kept; confirm they cover what Part C needs (ending: stop / flick / sweep)") · Background: [minigame-progression step 11](../minigame-progression/11-kanjivg-import.md) (`kvg:type` kept verbatim per stroke)

**Intricate:** no (a pure lookup table, a coverage test and a review list).

## 1. Identity and objective

**Step 07: Stroke endings.** Confirm that the KanjiVG stroke types already stored in every guide (`StrokeGuide.types`) are enough to tell Part C how each stroke should end: とめ (stop), はね (flick) or はらい (sweep). Add a pure module `src/strokes/endings.ts` with `strokeEnding(type)` and `endingReviewList()` (contract C8). Add a coverage test over all 80 registered guides, and write the full review list into [log.md](log.md) for the user.

This step adds no UI, no copy and no scoring change. Nothing a player sees changes. Part C (after the M3 beta, with its own design) is the consumer.

## 2. Requirements and context

- **B3 (feature record, Part B).** "Stroke types are already kept; confirm they cover what Part C needs (ending: stop / flick / sweep)." Part C's "better hints" will check stroke endings by type (とめ・はね・はらい) and name the specific fault. This step proves that every stroke of the 80 guides either has an ending decided by its type, or is listed for a human decision.
- **Japanese-school concern.** KanjiVG's `kvg:type` names a CJK stroke shape (Unicode block CJK Strokes, U+31C0–U+31EF). Those shapes follow general CJK conventions. Japanese school handwriting (教科書体, the conventions 漢検 marks) sometimes ends a stroke differently from what the shape name implies. For example, 七's second stroke is ㇟ (a vertical-bend-hook), yet Japanese textbooks write it without a はね. 「㇔/㇏」 marks a stroke that is a dot or a short sweep depending on the source. So a type alone cannot always decide, and wrong endings would teach wrong handwriting. This step therefore proposes an ending and lists every uncertain stroke for the user. Per-stroke corrections wait for the Part C design (PD9).
- **Data facts (planner's measurement over the 77 guides at `bf8523c`; step 01 adds 雨・土・水).** Distribution of first characters: ㇐ 133, ㇑ 85, ㇒ 60, ㇔ 29, ㇕ 22, ㇏ 17, ㇖ 6, ㇆ 5, ㇟ 5, ㇚ 5, ㇄ 4, ㇁ 4, ㇈ 2, ㇇ 2, ㇜ 2, ㇀ 2, ㇛ 1, ㇓ 1. Types with a `/` alternative or suffix seen: `㇔/㇏` (6), `㇐b/㇔` (1), `㇟a/㇏` (1). Suffix letters (`㇑a`, `㇕b`, `㇕c`) are shape variants. Only the first character decides the ending, as in `typeCoaching`.

### Contract C8 (produce exactly this; copied from the index)

```ts
export type StrokeEnding = "tome" | "hane" | "harai";            // とめ・はね・はらい
/** The ending a KanjiVG kvg:type implies, by its first character; null when the type does not decide it alone. */
export function strokeEnding(type: string): StrokeEnding | null;
/** Strokes of the registered guides whose ending needs a reviewer: null from strokeEnding, a "/" alternative with a
 *  different ending, or a type on the review list (PD9). Ledger order. */
export function endingReviewList(): { kanji: Kanji10; stroke: number; type: string; ending: StrokeEnding | null }[];
```

### Planner defaults that apply (copied from the index)

| PD | Issue | Default used | Steps |
| --- | --- | --- | --- |
| PD9 | Endings where KanjiVG's type and Japanese school convention can disagree (for example ㇟ in 七, ㇔/㇏, ㇀, ㇛, ㇜). | `strokeEnding` returns the type's usual ending. Those types are put on `endingReviewList` for the user. Per-stroke ending overrides wait for the Part C design. | 07 |
| PD10 | Whether Part B renders anything. | No. Part B is data only; Part C designs the demonstration and the feedback. | 05, 06 |

### Default mapping (by the first character of `kvg:type`)

| Ending | First characters |
| --- | --- |
| `"tome"` (とめ) | ㇐ ㇑ ㇔ ㇕ ㇄ ㇗ ㇛ ㇜ ㇅ |
| `"hane"` (はね) | ㇚ ㇟ ㇁ ㇆ ㇈ ㇖ ㇙ ㇀ ㇉ |
| `"harai"` (はらい) | ㇒ ㇓ ㇏ ㇇ ㇋ ㇌ |
| `null` | anything else (an empty string, an unknown character, a CJK stroke not listed) |

The engineer checks each row against the Unicode CJK Strokes character names (for example U+31D0 ㇐ CJK STROKE H, U+31DA ㇚ CJK STROKE SG, U+31CF ㇏ CJK STROKE N). Gou (G, 钩) means はね, a final pie (P) or na (N) means はらい, and otherwise とめ. Any correction to the table goes in the execution record with the Unicode name that justifies it. Do not silently change a row.

### Review list rules (PD9)

A stroke goes on `endingReviewList()` when any of these holds:

1. `strokeEnding(type)` is `null`.
2. The type has `/` alternatives whose first characters map to different endings: `㇔/㇏` (とめ vs はらい), `㇐b/㇔` (both とめ, so not listed unless another rule applies), `㇟a/㇏` (はね vs はらい). Compare `strokeEnding` of each `/`-separated part.
3. Its first character is on the fixed review set: ㇟, ㇀, ㇛, ㇜, ㇁. These are types where Japanese school convention often differs from the shape name (㇟: 七 is written without はね; ㇀: はね上げ vs a rising はらい; ㇛ and ㇜: くの字 and 糸-style bends whose end is a stop or a short sweep; ㇁: a bent hook that some textbooks end with a stop).

`ending` in each entry is `strokeEnding(type)` (the proposal), or `null` where rule 1 applies. `stroke` is 0-based in the data. The log table shows it 1-based as 「n画目」.

### Shared constraints that apply (from the index)

- **Licence boundary.** `src/strokes/kanjivg-k10.json` is the only KanjiVG-derived artifact in `src/`. The ending table and the review module are project-owned. They never copy KanjiVG data into `.ts` files, and the table is keyed by CJK stroke characters only.
- **Pure modules.** `src/strokes/endings.ts` imports no DOM and no `main.ts`. It may import `guideFor`/`guidedKanji` from `./index` and types from `../curriculum` and `./types`.
- **No per-kanji tuning.** The mapping is per stroke type. No kanji-specific branch.
- **Copy.** None in this step. The review list is developer data, not player text.
- **Tests.** Test-first with Vitest (`npm test`, environment `node`), beside the code, explicit inputs. Record a red run before green. Tests must pass `npm run check`. No network.
- **Verbose commands go through runlog:** `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "stroke-guides 07 engineer" --timeout <s> -- <command>`.
- **Branch and commits.** Work in `/Users/ryan/personal/kanji-yokochou-strokes` on `feature/stroke-guides` only; never touch `/Users/ryan/personal/kanji-yokochou`. One commit, message `Stroke guides 07: Stroke endings`. Do not push or merge.

## 3. Dependencies and prerequisites

- **Step 03 (done).** The registry holds 80 KanjiVG guides, and `StrokeGuide.types` is `string[]` (never `null`) for every guide (contract C2):

  ```ts
  export interface StrokeGuide {
    strokes: Ink; numbers: Point[]; types: string[]; turns: Partial<Record<number, number>>; reviewStatus: ReviewStatus;
  }
  ```

  The existing exports used here are `guideFor(kanji)` and `guidedKanji()` from `src/strokes/index.ts`, and `kanji10` and `Kanji10` from `src/curriculum.ts`.
- **Parallel.** This step reads only `types`, which steps 05 and 06 leave unchanged. It may run alongside 05 or 06. It must **not** edit `scripts/kanjivg-import.mjs`, `src/strokes/kanjivg-k10.json`, `src/strokes/kanjivg.ts` or `src/strokes/types.ts` (05 and 06 own them). If 05 or 06 lands first, rebase and rerun the tests; nothing here should conflict.
- **Existing to read (not change):** `src/strokes/coaching.ts` (`typeCoaching`, first-character rule; its turn and hook sets) and the importer's `turnTypes`/`hookTypes`. The ending table may disagree with the coaching sets (for example ㇆ is a coaching "turn" but its ending is はね); that is expected. Note any such pair in the execution record for Part C.

## 4. Scope and implementation guidance

### Files (proposed)

| File | Change |
| --- | --- |
| `src/strokes/endings.ts` (new) | `StrokeEnding`, `strokeEnding`, `endingReviewList` (C8). The mapping as three `Set`s built from strings of characters, the review set as one `Set`. A header comment states the Japanese-school concern and points to PD9. |
| `src/strokes/endings.test.ts` (new) | Tests in section 5. |
| `docs/implementation-plans/stroke-guides/log.md` | Append the review table (section 5, "Log output"). |

### Guidance

- `strokeEnding(type)`: take `[...type][0]` (code points, not UTF-16 units), look it up, and return `null` when it is not in a set. Ignore suffix letters and anything after `/`.
- `endingReviewList()`: loop `kanji10` in ledger order and skip kanji without a guide. For each stroke, apply the three rules above. Return plain objects in stroke order.
- Keep it cheap and side-effect free. It is called by tests and, later, by Part C tooling, never per frame.

### Exclusions

- No UI, no copy, no change to `typeCoaching` or `coachBrush`, no scoring change.
- No per-stroke ending overrides or new JSON fields (Part C design, PD9). No importer or JSON change.
- No change to `servedKanji` or `approvedGuides`.

## 5. Verification

### Unit tests (write first; record the red run)

`src/strokes/endings.test.ts`:

1. `strokeEnding` returns each row of the mapping table for every listed character, and also with a suffix (`㇑a` → tome, `㇕b` → tome) and a `/` alternative (`㇔/㇏` → tome, `㇟a/㇏` → hane, by first character).
2. `strokeEnding("")`, `strokeEnding("x")` and a CJK stroke outside the table (for example ㇣) return `null`.
3. **Coverage over all 80 registered guides:** `guidedKanji()` has 80 entries. For every stroke of every guide, either `strokeEnding(types[i])` is non-null or the stroke appears in `endingReviewList()`. No stroke has an empty type.
4. `endingReviewList()` contains every stroke whose type starts with ㇟, ㇀, ㇛, ㇜ or ㇁, every `㇔/㇏` stroke (6 among the 77, plus any in 雨・土・水) and the `㇟a/㇏` stroke. It does not contain a `㇐b/㇔` stroke on rule 2 alone. It contains no stroke of type ㇐, ㇑ or ㇒. Entries are in ledger order and then stroke order.
5. 七's ㇟ stroke is listed with `ending: "hane"` (the proposal the user is asked to check).
6. Pure: `endings.ts` source contains no `document`, `window` or `main` import (read with `?raw`, as `src/ruby-aria.test.ts` does).

### Log output

Generate the review list once (a throwaway script or a test's console output, not committed code). Append a section to [log.md](log.md):

- A heading `## Step 07: stroke endings for review`.
- The final mapping table, with any correction noted.
- A sentence stating the concern: KanjiVG types follow general CJK stroke shapes, and Japanese school convention may end some of these strokes differently. The user decides each listed stroke before Part C checks endings.
- A table `| kanji | stroke | type | proposed ending |` with stroke shown as 「n画目」 (1-based) and the ending as とめ, はね, はらい or —.
- A count line: total strokes in 80 guides, strokes decided by type, strokes on the review list.

### Commands

```sh
RL=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$RL run --label "stroke-guides 07 engineer" --timeout 120 -- npm test
$RL run --label "stroke-guides 07 engineer" --timeout 120 -- npm run check
$RL run --label "stroke-guides 07 engineer" --timeout 120 -- npm run content:check
```

Expected: all pass. The test count rises by the new cases only.

### Browser QA

None. The step adds no UI, no copy and no runtime path that a player reaches (nothing imports `endings.ts` outside tests), so there is nothing to see in a browser. Step 08's regression check covers the build.

## 6. Completion criteria

- [ ] C8 implemented exactly as written in `src/strokes/endings.ts`. The mapping matches the table, or each correction is recorded with its Unicode name.
- [ ] Coverage test green over all 80 guides. Every stroke is either decided by type or on the review list.
- [ ] Red run recorded, then `npm test`, `npm run check`, `npm run content:check` green (runlog IDs recorded).
- [ ] `log.md` has the review table, the concern sentence and the counts.
- [ ] No change to the importer, the JSON, the loader, `types.ts`, coaching or scoring.
- [ ] Commit `Stroke guides 07: Stroke endings` on `feature/stroke-guides` (not pushed).
- [ ] Index row 07 set to `done` with the commit hash.
- [ ] Execution record lists any mapping correction, the coaching-vs-ending pairs noticed (for Part C), and the review-list counts.

## 7. Execution record

### Run 1 (engineer)

- Red (runlog #1752): `npx vitest run src/strokes/endings.test.ts` failed because `./endings.ts` did not exist (ENOENT on the `?raw` import). Green after `endings.ts`: 1 test was wrong on my side (count of `㇔/㇏`), fixed below.
- Final: `npm test` 1398 passed (runlog #1761; 1388 before, +10 new); `npm run check` exit 0 (#1762); `npm run content:check` ok (#1763).
- Review list: 24 of 400 strokes (table in [log.md](log.md)); 376 decided by type alone.

**Deviations**
1. The mapping table changed in one row only (review round 1, N5): Unicode names give Gou G/WG/SG/SWG/HZG/HZWG/HG/ST/T/SZWG/HPWG = はね (㇌ HPWG ends in a hook; no guide uses it) and P/SP/N/HP/HZZP = はらい. First version wrongly put ㇌ under はらい.
2. Review set gained ㇄ (CJK STROKE SW). The task's example "㇟ in 七" does not match the data: 七's second stroke is ㇄ (no hook in KanjiVG), proposed とめ, but school 七 ends with a はね. ㇄a (山 ×1, 出 ×2) is listed too although those are real stops; the user can accept them in one pass. Test 5 was adapted to 七 ㇄ → tome.
3. `㇔/㇏` occurs 5 times (校 森 村 林 六), not 6 as the planner counted; the test asserts 5. `㇔/㇒` (気) also lists, since its parts differ (とめ vs はらい).

**For Part C**
- Coaching vs ending disagreements: coaching treats ㇆ ㇈ ㇖ ㇙ as "turns" (ending はね) and ㇇ as a turn (ending はらい); ㇛ ㇜ ㇄ ㇕ ㇅ ㇗ are turns with とめ; ㇀ is coached as 「はね上げ」 and ends はね; ㇚ ㇟ ㇁ hooks agree (はね).
- Nothing imports `endings.ts` outside tests.

### Review round 1 fixes (`351d751`)

- B1 fixed: the 花 7画目 row was missing from the log table (23 rows, 24 entries). Added, and a test now parses the table in `log.md` and compares it with `endingReviewList()` (count and each kanji, stroke, type, proposed ending).
- B2 fixed: the table is regrouped by stroke type (A-F) with, per row, the stroke in plain words, KanjiVG's type, the proposed ending, what school 書写 usually teaches, and why it is doubtful. A test checks those cells are filled.
- N3, N4 fixed: the left 木's 4th stroke is stated as a 点 (とめ, proposal right); 七's 2nd stroke is flagged High, "probably はね" at school (proposal left as とめ, the data's value).
- N5 fixed: ㇌ moved to はね in `endings.ts` and in the test lists; the justification above is corrected.
- N6 not done (optional).
- Runs (runlog): red #1768, `npm test` 1400 passed #1769, `npm run check` #1770.
