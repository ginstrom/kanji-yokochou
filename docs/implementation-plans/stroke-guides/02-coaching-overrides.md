# Step 02: Coaching overrides and the stroke-index check

[Plan index](index.md) · [Feature record](../../features/stroke-guides.md) (State, Part A) · Background: [minigame-progression step 10](../minigame-progression/10-guide-registry-scorer.md) (C9), [step 11](../minigame-progression/11-kanjivg-import.md) (C10, type coaching)

**Intricate:** no. It is a small data move with a regression guard, and scores do not change.

## 1. Identity and objective

**Step 02: Coaching overrides and the stroke-index check** (Part A, 2 of 4). Turn `src/strokes/hand.ts` into the home of a per-kanji **coaching-override table** (`coachingOverrides`), keyed by kanji and indexed by the stroke index of the **KanjiVG** guide. Each entry records the KanjiVG stroke type it was written for. Prove that KanjiVG's stroke order for 雨・土・水 (vendored and converted in step 01) matches the hand guides' stroke indices, so the override lines land on the right strokes after step 03's switch. Remove `StrokeGuide.coaching`. `coachBrush` reads `overrideFor` for 土・水. 雨 still routes to `coachRain` until step 03.

Nothing a player sees changes. The hand guides still run the game (PD2), and every coaching string for every pinned ink stays byte-identical (`src/brush-pins.test.ts` stays green, unedited).

## 2. Requirements and context

- **Feature record (A2):** "`src/strokes/hand.ts` becomes a coaching-override table keyed by kanji; `coachBrush` uses it before `typeCoaching`. Check that KanjiVG stroke order matches the hand coaching's stroke indices for 土 and 水." The hand-written coaching lines for 土 and 水 stay, as a per-kanji content override, not as a separate guide source (user decision, 2026-12-04).
- **Feature record (A3, part):** the special cases go in step 03. This step only moves the coaching out of the guide type.
- **Planner defaults (from the index, unchanged):**
  - **PD2** Whether hand guides keep running the game between steps 01 and 03: yes. The hand-wins rule stays until step 03, so 01 and 02 change nothing a player sees, and the pins stay green until the one step that is allowed to change them.
  - **PD3** What happens to 雨's hand coaching (`coachRain`). Feature record: "fold anything still useful into the general scorer or the override table". `coachRain`'s four static lines (strokes 1–4) go into the override table. The dots (5–8) use the ㇔ type line. The ink-dependent hints (line length, direction, dot left or right) are not kept. They are listed as input for Part C "better hints".
- **Shared constraints that apply (from the index):**
  - **Licence boundary.** `src/strokes/kanjivg-k10.json` is the only KanjiVG-derived artifact in `src/`. It is never edited by hand. The override table is project-owned: it holds only our own Japanese lines and the expected type characters, never KanjiVG coordinates or paths.
  - **No per-kanji tuning.** Nothing in this step changes the scorer or the conversion.
  - **Copy.** The override lines are the existing approved lines, byte-identical, built with `ruby()` from `src/scenes.ts` (never a hand-written `<rt>`). No new copy.
  - **Pure modules.** `src/strokes/*` and `src/brush.ts` scoring import no DOM and no `main.ts`. `hand.ts` already imports `ruby` from `../scenes`, as today.
  - **Tests.** Test-first with Vitest (`npm test`, environment `node`), beside the code, explicit inputs, deterministic PRNGs. Record a red run before green. Tests read the committed JSON only, never the network. Tests must pass `npm run check`.
  - **Verbose commands** go through runlog (section 5).
  - **Branch and commits.** Work in `/Users/ryan/personal/kanji-yokochou-strokes` on `feature/stroke-guides` only; never touch `/Users/ryan/personal/kanji-yokochou`. One commit, `Stroke guides 02: Coaching overrides and the stroke-index check`. Do not push or merge.

## 3. Dependencies and prerequisites

- **Step 01 done.** It produces contract C1. `src/strokes/kanjivg-k10.json` holds **80** guides in ledger order, including 雨 (`096e8`), 土 (`0571f`) and 水 (`06c34`), each `reviewStatus: "provisional"`. `readKanjivg(kanjivgData, approvedGuides)` (existing, `src/strokes/kanjivg.ts`) therefore returns KanjiVG guides for all 80. The registry still keeps the hand guides for 雨・土・水, because `mergeGuides`' hand-wins rule is unchanged, so `guideFor("土").source === "hand"`. `node scripts/kanjivg-import.mjs --check` passes.
- **Existing (inspected at `bf8523c`):**
  - `src/strokes/hand.ts` exports `handGuides: Record<"雨" | "土" | "水", StrokeGuide>` built by `hand(...)`, which sets `numbers: null, types: null, source: "hand", reviewStatus: "approved"`. 土 and 水 carry `coaching` arrays (3 and 4 ruby lines); 雨 has `coaching: []`.
  - `src/strokes/types.ts`: `StrokeGuide` has `strokes`, `numbers: Point[] | null`, `types: string[] | null`, `turns`, `coaching: readonly string[] | null`, `source: "hand" | "kanjivg"`, `reviewStatus`.
  - `src/strokes/kanjivg.ts` `readKanjivg` sets `coaching: null` on every derived guide.
  - `src/brush.ts` `coachBrush`: `if (character === "雨") return coachRain(ink);` then `message = coaching?.[index] ?? typeCoaching(types?.[index] ?? "", index + 1)`. `coachRain` holds 雨's four static lines (index 0–3), built from the module's ruby constants: `この ${sen}は、${yoko}に ${kakou}。`, `ここから、まっすぐ ${shita}へ おろそう。`, `${yoko}に ${ruby("進", "すす")}んで、${ruby("右", "みぎ")}で ${bent}がって ${shita}へ。`, `${mannaka}の ${sen}を、まっすぐ ${shita}へ。`.
  - `src/strokes/coaching.ts` `typeCoaching(type, n)` (unchanged here).
  - Test literals that set `coaching:` include `src/strokes/strokes.test.ts` (`testGuide`, and the hand-guide assertions on `.coaching`), `src/strokes/kanjivg.test.ts`, `src/brush.test.ts` and `src/content-check.test.ts`. Re-grep `coaching` before editing.
  - `src/brush-pins.test.ts` pins 87 rows for 雨・土・水: `brushScore`, `shapeScore`, the worst-stroke index from `coachBrush`, a hash of its message, and `strokeCountMismatch`.
- **Produces for later steps:** contract C3, and C2 without `coaching`. Step 03 deletes `handGuides` and the `"hand"` source, routes 雨 through `overrideFor`, and adds `overrideProblems(guideFor)` to `guideProblems()`.

## 4. Scope and implementation guidance

### Contracts (copied from the index; do not change)

#### C2. `StrokeGuide` (steps 02, 03; extended by 05 and 06) — `src/strokes/types.ts`

After step 02, `coaching` is removed. After step 03:

```ts
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order (the scoring polyline, ≤ 8 points per stroke)
  numbers: Point[];                              // stroke-number label positions (from KanjiVG)
  types: string[];                               // KanjiVG kvg:type per stroke, verbatim
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point in `strokes[i]`
  reviewStatus: ReviewStatus;
}
```

Removed by step 03: `source`, the `null` cases of `numbers` and `types`. Step 05 adds `components: readonly GuideComponent[]` (C6). Step 06 adds `demo: Ink` (C7). `src/test-support/guides.ts` (new in step 03) exports `makeGuide(strokes: Ink, extra?: Partial<StrokeGuide>): StrokeGuide`. It fills `numbers` from stroke starts, `types` with `""`, `turns: {}`, `reviewStatus: "provisional"`, and from steps 05 and 06 `components: []` and `demo: strokes`. Tests build synthetic guides only through it, so later fields touch one helper.

**In this step** only `coaching` is removed. `source`, `numbers: Point[] | null` and `types: string[] | null` stay as they are until step 03.

#### C3. Coaching overrides (step 02) — `src/strokes/hand.ts` (project-owned)

```ts
/** One stroke's hand-written line. `type` is the first character of the KanjiVG kvg:type it was written for. */
export interface CoachingOverride { readonly type: string; readonly line: string }
/** Index = 0-based stroke in the KanjiVG guide; null = that stroke uses typeCoaching. Length = the guide's stroke count. */
export const coachingOverrides: Partial<Record<Kanji10, readonly (CoachingOverride | null)[]>>;   // keys 雨 土 水
export function overrideFor(kanji: Kanji10, stroke: number): string | null;
/** Each override against a guide lookup: guide exists, length equals its stroke count, each non-null entry's type equals
 *  the first character of types[stroke]. Messages "override <kanji>: …". */
export function overrideProblems(guideOf: (kanji: Kanji10) => StrokeGuide | undefined): string[];
```

Contents (lines byte-identical to today's; the expected types are confirmed against the KanjiVG data in step 02):

- 土: 3 entries, the three `handGuides.土.coaching` lines, types ㇐ ㇑ ㇐.
- 水: 4 entries, the four `handGuides.水.coaching` lines, types ㇚ ㇇ ㇒ ㇏.
- 雨: 8 entries: strokes 1–4 take `coachRain`'s four static lines (「この 線は、横に 書こう。」, 「ここから、まっすぐ 下へ おろそう。」, 「横に 進んで、右で 曲がって 下へ。」, 「真ん中の 線を、まっすぐ 下へ。」, with their ruby as today); strokes 5–8 are `null` (dots use the ㇔ type line) (PD3).

`handGuides` stays registered in step 02. It is deleted in step 03 along with the `"hand"` source.

### Changes (proposed)

1. **Confirm the expected types first.** Read the `types` arrays of 雨・土・水 in the committed `kanjivg-k10.json`. Only the first character of each type matters. If 土 is not ㇐ ㇑ ㇐, 水 is not ㇚ ㇇ ㇒ ㇏, or 雨's strokes 1–4 do not match the shapes of the four 雨 lines (horizontal, vertical, the turning 冂 stroke, vertical), stop and report a blocker; do not reorder anything. 雨 stroke 3 is expected to be a turn type such as ㇆ or ㇕. Record the four actual first characters, and use them as the `type` values for 雨.
2. **`src/strokes/hand.ts`.**
   - Add `CoachingOverride`, `coachingOverrides`, `overrideFor` and `overrideProblems` exactly as in C3. Build the 土・水 lines from the same ruby constants used today, and move the 雨 static lines out of `brush.ts`'s `coachRain`, so each string is byte-identical. `overrideFor` returns `coachingOverrides[kanji]?.[stroke]?.line ?? null`.
   - `overrideProblems(guideOf)`: for each kanji in `coachingOverrides`, report `override <kanji>: no guide` when `guideOf` returns undefined, `override <kanji>: has N entries, the guide has M strokes` on a length mismatch, and `override <kanji>: stroke <n> expects <type>, the guide has <types[i]>` when a non-null entry's `type` differs from the first character (`[...types[i]][0]`) of the guide's type. A guide whose `types` is `null` (a hand guide, until step 03) is reported as `override <kanji>: the guide has no stroke types`. That is why this step checks against the KanjiVG data, not the registry.
   - `handGuides` loses its `coaching` fields (the `hand(...)` helper no longer sets them). Strokes, turns, `numbers: null`, `types: null`, `source: "hand"` and `reviewStatus: "approved"` are unchanged.
3. **`src/strokes/types.ts`.** Remove `coaching` from `StrokeGuide`. Nothing else changes.
4. **`src/strokes/kanjivg.ts`.** Stop setting `coaching: null`.
5. **`src/brush.ts`.** `coachBrush`: keep `if (character === "雨") return coachRain(ink);` (step 03 removes it). For the others, set `message = overrideFor(character, index) ?? typeCoaching(types?.[index] ?? "", index + 1)`. `coachRain` reads its four static lines from `coachingOverrides.雨` (via `overrideFor("雨", i)`), or keeps its own copies until step 03. Choose the one that keeps strings byte-identical with the least churn, and record it. The dynamic 雨 hints (direction, length, dot position) stay inside `coachRain` until step 03.
6. **Tests that set `coaching`** drop the field. The hand-guide assertions in `strokes.test.ts` that read `guideFor("土")!.coaching` move to assertions on `coachingOverrides`.

### Exclusions

- No change to the registry (`mergeGuides`, the hand-wins rule), `source`, `rainGuide`, `rainModel`, `confidentRain`, `coachRain`'s dynamic logic, scorer thresholds or `content-check.ts` wiring. Those are step 03's. `overrideProblems` is **not** added to `guideProblems()` here, because the registry's hand guides have `types: null`.
- No change to `scripts/kanjivg-import.mjs`, the vendored files or the JSON.
- No copy changes.

## 5. Verification

### Unit tests (write first; record the red run)

New `src/strokes/hand.test.ts` (or additions to `strokes.test.ts`):

1. **Override shape.** `coachingOverrides` has exactly the keys 雨, 土, 水. The lengths are 8, 3 and 4. 雨's entries 4–7 are `null`. `overrideFor("土", 0)` equals the pre-step 土 line 1 (capture the three 土 and four 水 strings from `handGuides.*.coaching`, and 雨's four lines from `coachBrush("雨", …)` messages, **before** changing code, as literal expected strings in the test). `overrideFor("雨", 4)` and `overrideFor("森", 0)` are `null`.
2. **Stroke-index check against the KanjiVG data.** `const { guides } = readKanjivg(kanjivgData, [], { strict: true })` (import the JSON as `src/strokes/index.ts` does). `overrideProblems((k) => guides[k])` is `[]`.
3. **`overrideProblems` detects each fault** on doctored lookups: a missing guide, a guide with one stroke too many, a guide whose `types[1]` is changed to ㇒, and a guide with `types: null`. Each yields the matching message.
4. **Order correspondence (geometry).** For each of 雨, 土, 水 and each stroke index `i`, compare `handGuides[k].strokes[i]` with the KanjiVG guide's `strokes[i]`. Both are on the 400-unit plane. Use an order-strict per-stroke error: normalise both inks by their own bounding boxes (the same per-axis normalisation as `brush.ts`), then take the mean of the start-point distance and the end-point distance. Assert every stroke's error is below a threshold. Pick the threshold from the measured values, with headroom (expect well under 0.15). Also assert that pairing stroke `i` with any other stroke `j ≠ i` of a different type gives a clearly larger error, so the check would fail on a reordering. Record every measured error and the threshold in the execution record. **If any stroke of 雨・土・水 fails (KanjiVG order differs from the hand guide), stop and report a blocker** with the table. Do not reorder the overrides or edit data.
5. **`coachBrush` reads the table.** With `registerGuidesForTest` (existing), register a copy of `guideFor("土")` (still the hand guide); `coachBrush("土", ink)` for an ink whose worst stroke is stroke 2 returns `overrideFor("土", 1)`. A KanjiVG-only kanji (森) still gets `typeCoaching`.
6. **Regression.** `src/brush-pins.test.ts` passes **unedited** (the coaching hash column covers every pinned ink for 雨・土・水).

### Commands

```sh
RL=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$RL run --label "stroke-guides 02 engineer" --timeout 120 -- npm test              # red first, then green
$RL run --label "stroke-guides 02 engineer" --timeout 240 -- npm run check
$RL run --label "stroke-guides 02 engineer" --timeout 300 -- npm run build
$RL run --label "stroke-guides 02 engineer" --timeout 240 -- npm run content:check
$RL run --label "stroke-guides 02 engineer" --timeout 120 -- node scripts/kanjivg-import.mjs --check
```

Expected: all pass. The test count rises by the new cases (baseline after step 01: record it). `content:check` output is unchanged from step 01.

### Browser QA

None. Players see no change in this step: the hand guides still score and draw, and every coaching string is byte-identical, which the pins prove. Step 03 runs the desk check once the switch happens.

## 6. Completion criteria

- [ ] The 雨・土・水 KanjiVG type first characters are recorded, and they match C3 (or a blocker is reported).
- [ ] C3 is implemented exactly in `src/strokes/hand.ts`, with byte-identical lines. `StrokeGuide.coaching` is removed (C2, step 02 part).
- [ ] `coachBrush` uses `overrideFor` ahead of `typeCoaching`. 雨 still routes to `coachRain`.
- [ ] `overrideProblems` is empty against the KanjiVG data. The geometric order-correspondence test is green, and its errors and threshold are recorded.
- [ ] A red run is recorded, then `npm test`, `npm run check`, `npm run build`, `npm run content:check` and `--check` are green (runlog IDs recorded). `src/brush-pins.test.ts` passes unedited.
- [ ] Commit `Stroke guides 02: Coaching overrides and the stroke-index check` on `feature/stroke-guides` (not pushed).
- [ ] Index row 02 is set to `done` with the commit hash. A line is added to [log.md](log.md) with the order-correspondence table.

## 7. Execution record

Engineer, 2026-12-04. Baseline 1326 tests (runlog #1658, step 01).

- **Types confirmed** (first characters, KanjiVG): 土 ㇐ ㇑ ㇐; 水 ㇚ ㇇ ㇒ ㇏; 雨 ㇐ ㇑ ㇆ ㇑ then ㇔ x4. All match C3 (雨 stroke 3 is ㇆a). No blocker.
- **Red:** #1666 (6 failed, 4 passed; the geometry and type checks already held). **Green:** #1667 (1336 passed, +10), #1669 after removing now-unused ruby constants from brush.ts. `npm run check` #1670, `npm run build` #1671, `npm run content:check` #1672, `kanjivg-import.mjs --check` #1673, all exit 0. `brush-pins.test.ts` untouched and green.
- **Order correspondence** (mean start/end distance, bbox-normalised, hand vs KanjiVG, threshold 0.15): 雨 0.045 0.019 0.041 0.051 0.034 0.035 0.025 0.042; 土 0.051 0.036 0.012; 水 0.013 0.028 0.050 0.033. Each stroke also beats every different-type pairing by 1.5x. No index mismatch.
- **Choices:** the 雨 static lines now live only in `coachingOverrides` (`coachRain` reads `overrideFor("雨", index)`); `brush.ts` lost its `shita`, `bent`, `mannaka` constants. `overrideProblems` is not in `guideProblems()` (step 03). `overrideProblems` checks length before types, so a `types: null` guide of the right length reports "no stroke types".
- **For step 03:** drop `handGuides`, add `overrideProblems(guideFor)` to `guideProblems()`, and route 雨 through `overrideFor`; the dynamic 雨 hints (direction, length, dot side) are Part C input.
