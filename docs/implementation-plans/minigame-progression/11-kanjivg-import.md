# Step 11: KanjiVG import for the other 77 kanji

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.3, §5.5, R10–R12, AC6 · [Feature record](../../features/minigame-progression.md) (D3)

## 1. Identity and objective

**Step 11.** Vendor the 77 KanjiVG stroke files for the 10級 kanji other than 雨・土・水 from one pinned release, convert them with a reproducible development-time script into `src/strokes/kanjivg-k10.json`, load that file into the step 10 guide registry, derive coaching lines from KanjiVG stroke types, and extend the content checks to all 80 guides with the calibration gate. After this step all 80 kanji have a registered guide. Minigames serve only the 12 kanji in `servedKanji` (step 10, coordinator decision A): the 9 newly guided 一 右 円 王 音 下 火 花 貝 join 雨・土・水 in the 習字 queue as `order` cards, and the other 68 stay unserved (never queued; じゅんびちゅう on the wall once step 07 builds it) until the user approves their stroke order and the list widens. `npm run content:release-check` lists the 77 derived guides as `provisional`, served ones first.

**Re-sequenced (2026-12-03).** This step now runs right after step 10, before steps 06–09. The wall (07) and `write` cards (06) do not exist yet; verify playability through the おけいこ queue.

The conversion is not part of `npm run build`. Its output is committed.

## 2. Requirements and context

- **R10.** Every one of the 80 kanji has an ordered stroke guide on the 400-unit plane, with stroke-number positions and per-stroke coaching. 雨・土・水 keep their hand-authored guides. The other 77 are converted from a pinned KanjiVG release at development time and committed as one data file.
- **R11 (data part).** The KanjiVG-derived file carries its licence (CC BY-SA 3.0), attribution and a note of the changes. (The in-game credits panel, README and `docs/assets.md` are step 12.)
- **Served kanji (decision A, PD24).** Import, convert, validate and calibrate all 77; serve only what `servedKanji` lists. `hasGuide` (step 10) already combines the registry with the served list, so the loader registers all 77 and changes nothing about serving. The loader also applies `approvedGuides` (step 10, `src/strokes/served.ts`): a listed kanji's guide gets `reviewStatus: "approved"` over the JSON's `provisional`, so approvals never require editing the generated JSON (which must stay byte-identical to the importer's output). `approvedGuides` is empty in this step.
- **R12.** A content check proves: 80 guides; each guide's stroke count equals the ledger count; every point lies on the plane; each guide scores ≥ 96 against itself and a jittered copy still clears D (≥ 50). Each derived guide has a `reviewStatus`, and the release check fails while any guide is `provisional`.
- **AC6 (this step's part).** `npm run content:check` passes: 80 guides, counts equal the ledger, self-scores ≥ 96, jittered ≥ 50, every derived guide has provenance. `content:release-check` lists every `provisional` guide. Writing 森 (12 strokes), 一 (1 stroke) and 川 in model order clears D.
- **D3 (user).** KanjiVG, CC BY-SA 3.0: attribution required, and the converted data is share-alike. The derived JSON is licensed CC BY-SA 3.0 as a whole; it stays a separate data file loaded as data, so the licence boundary is the file. `src/strokes/hand.ts` and the game code stay project-owned.
- **Design §4.3, coaching for derived guides.** The hand coaching for 雨・土・水 stays. For the other 77 the coaching line comes from the KanjiVG stroke type (first character of `kvg:type`) of the worst stroke. Copy is `provisional` and must be copied exactly:

| KanjiVG type (first character of `kvg:type`) | Line |
| --- | --- |
| ㇐ | 「{n}画目(かくめ)の 横線(よこせん)を 確(たし)かめよう。」 |
| ㇑ | 「{n}画目(かくめ)を まっすぐ 下(した)へ。」 |
| ㇒ | 「{n}画目(かくめ)は、左下(ひだりした)へ はらおう。」 |
| ㇏ | 「{n}画目(かくめ)は、右下(みぎした)へ はらおう。」 |
| ㇔ | 「{n}画目(かくめ)の 点(てん)の 場所(ばしょ)を 確(たし)かめよう。」 |
| ㇕ ㇆ ㇗ ㇙ ㇇ ㇖ ㇄ ㇅ (turns) | 「{n}画目(かくめ)は、曲(ま)がる ところを 確(たし)かめよう。」 |
| ㇚ ㇟ ㇁ (hooks) | 「{n}画目(かくめ)は、終(お)わりで はねよう。」 |
| other | 「{n}画目(かくめ)を お手本(てほん)と 比(くら)べてみよう。」 |

  `{n}` is the 1-based stroke number in ASCII digits as the design shows. Some `kvg:type` values carry a suffix (for example `㇔/㇀` or `㇐a`); only the first character decides.
- **Stroke-order review.** Each derived guide starts `reviewStatus: "provisional"`. A reviewer (the user, outside this step) checks the order against the standard school order that 漢検 marks (e.g. 右 starts with ノ, 左 with 一; 上 starts with the vertical) and sets `approved`. `content:release-check` lists every served guide that is not approved.
- **Scorer.** `confidentRain` and the hand coaching stay specific to 雨・土・水. The aspect-aware size check and aspect-preserving normalisation for models with an aspect ratio above 3:1 come from step 10; this step relies on them (一 must score).
- **Shared constraints** (index): tests with Vitest beside the code, explicit days, no wall clock; verbose commands through runlog; scratch files under `$(git rev-parse --git-common-dir)/orchestrator/`; one commit `Step 11: KanjiVG import for the other 77 kanji`; do not push. Pure modules (`src/strokes/*`, `content-check.ts`) import no DOM.
- **Network and untrusted data.** Network fetches are allowed in this step, and only through `scripts/kanjivg-import.mjs --fetch` against the pinned URLs below. Downloaded files are untrusted data: the importer parses them as XML text with string/regex parsing; nothing in `vendor/kanjivg/` is ever executed, imported as a module, or passed to a shell or interpreter. Do not run any script that ships with KanjiVG (`kanjivg.py`, `*.pl`, `*.sh`). Only the 77 SVGs, `COPYING` and `README.md` are vendored.

### Contract C10 (produce exactly this)

- **Pinned release.** KanjiVG `r20260714` (published 2026-07-14), tag commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`. Release page https://github.com/KanjiVG/kanjivg/releases/tag/r20260714. Files fetched from `https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/kanji/<5-digit lowercase hex code point>.svg` (for example 水 → `06c34.svg`), plus `COPYING` and `README.md` at the same tag. Licence: Creative Commons Attribution-Share Alike 3.0 (CC BY-SA 3.0), © Ulrich Apel, https://creativecommons.org/licenses/by-sa/3.0/.
- `vendor/kanjivg/` holds the 77 SVGs unchanged, `COPYING`, `README.md` and `SOURCE.md` (tag, commit, URLs, retrieval date and a SHA-256 per file).
- `scripts/kanjivg-import.mjs`: `--fetch` downloads the files at the pinned tag into `vendor/kanjivg/` and verifies or writes the SHA-256 list; default mode converts `vendor/kanjivg/*.svg` to `src/strokes/kanjivg-k10.json`; `--check` regenerates in memory and exits non-zero if the committed JSON differs. `npm run kanjivg:import` runs the default mode. Output is deterministic (sorted keys, ledger order).
- `src/strokes/kanjivg-k10.json` shape (design §5.5): `{ source: "KanjiVG", release: "r20260714", commit, license: "CC BY-SA 3.0", attribution, changes, guides: { [kanji]: { strokes: [[[x, y], …], …], numbers: [[x, y], …], types: [...], turns: {...}, reviewStatus: "provisional" } } }`.

## 3. Dependencies and prerequisites

- **Step 10 (contract C9, copied unchanged):**

```ts
// src/strokes/types.ts
export interface StrokeGuide {
  strokes: Ink;                                  // 400-unit plane, stroke order
  numbers: Point[] | null;                       // stroke-number label positions (null: computed from stroke starts)
  types: string[] | null;                        // KanjiVG kvg:type per stroke (null for hand guides)
  turns: Partial<Record<number, number>>;        // stroke index → index of its bend point
  coaching: readonly string[] | null;            // hand coaching per stroke (null: from types, step 11)
  source: "hand" | "kanjivg"; reviewStatus: ReviewStatus;
}
// src/strokes/hand.ts: export const handGuides: Record<"雨" | "土" | "水", StrokeGuide>;   // moved verbatim, reviewStatus "approved"
// src/strokes/served.ts (project-owned; the only place that decides what minigames serve)
export const servedKanji: readonly Kanji10[] = ["一", "右", "雨", "円", "王", "音", "下", "火", "花", "貝", "土", "水"];   // widen here
export const approvedGuides: readonly Kanji10[] = [];   // stroke-order review results (user); step 11's loader marks these "approved"
export function isServed(kanji: Kanji10): boolean;
// src/strokes/index.ts
export function guideFor(kanji: Kanji10): StrokeGuide | undefined;   // any registered guide, served or not
export function guidedKanji(): Kanji10[];       // ledger order, every registered guide
// src/brush.ts
export type BrushCharacter = Kanji10;           // widened; handCharacters = ["雨", "土", "水"] replaces brushCharacters
export function hasGuide(kanji: Kanji10): boolean;   // isServed(kanji) && guideFor(kanji) !== undefined: the minigames' playable check
// src/content-check.ts
export function guideProblems(): string[];      // every registered guide: count = ledger strokes; points on plane; self ≥ 96;
                                                // jitter ±8 (fixed seed) ≥ 50; reversed order null or < 50 where ≥ 2 differently shaped strokes
export function unapprovedGuides(): Kanji10[];  // every registered guide not approved; listed (served first) and failing by content:release-check
```

  **Served kanji (coordinator decision A, PD24).** Minigames reach kanji only through `hasGuide` (C5) and `shuji.content` (C6), so the scheduler's filter, the wall's `playable`, `write` eligibility and the quest count all follow `servedKanji` with no other change. `guideFor` stays unfiltered for the trial (雨・土・水 only), the content checks and the scorer. A save that holds a card or rank for an unserved kanji keeps it; the queue never offers that card and the wall shows the kanji as `locked`. Widening is a one-line edit of `servedKanji` (see the widening checklist in the index).

  `brushLessons` is removed; callers use `guideFor(k)!.strokes`. 雨・土・水 scores are unchanged by the scorer fixes (regression test). After step 10, `guideFor` returns only the three hand guides, and the scorer already has the aspect-aware size check (an axis is checked only when the model spans ≥ 28% of the plane on it) and uniform normalisation for models with aspect ratio > 3:1.
- **Existing (inspected at `e01fb12`):** `src/curriculum.ts` exports `kanji10` (80, ledger order), `ledger: Record<Kanji10, LedgerEntry>` with `strokes` (official stroke count), and `ReviewStatus = "provisional" | "approved" | "changes-requested" | "retired"`. `scripts/content-check.mjs` loads `src/content-check.ts` through Vite `ssrLoadModule` and, with `--release`, fails while unapproved served content exists. `package.json` has no `kanjivg:import` script yet.
- **Step 05 (and 10):** the 習字 adapter's `content(kanji, "order")` is `hasGuide(kanji)`, so the 9 newly guided served kanji become queue cards with no UI change; verify it. The wall (step 07) does not exist yet; when it lands it marks a kanji `locked` (じゅんびちゅう) exactly when `hasGuide` is false.
- **Tools.** Node (`^20.19.0 || >=22.12.0`) with global `fetch` and `node:crypto`. No new npm dependency (parse SVG with regular expressions over the known KanjiVG structure; implement Bézier flattening yourself).

**KanjiVG file structure** (verified on `06c34.svg` = 水 at the tag; 水 itself is hand-guided and not vendored):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!--
Copyright (C) 2009/2010/2011 Ulrich Apel.
This work is distributed under the conditions of the Creative Commons
Attribution-Share Alike 3.0 Licence. ...
-->
<svg ... viewBox="0 0 109 109">
<g id="kvg:StrokePaths_06c34" style="fill:none;...">
<g id="kvg:06c34" kvg:element="水" kvg:radical="general">
	<path id="kvg:06c34-s1" kvg:type="㇚" d="M52.77,15.08c1.08,1.08,1.67,2.49,1.76,5.52c0.4,14.55-0.26,62.16-0.26,67.12c0,9.78-7.52,0.03-9.02-1.22"/>
	<path id="kvg:06c34-s2" kvg:type="㇇" d="M17.5,45.75c1.75,0.62,..."/>
	...
</g>
</g>
<g id="kvg:StrokeNumbers_06c34" style="font-size:8;fill:#808080">
	<text transform="matrix(1 0 0 1 43.75 15.38)">1</text>
	...
</g>
</svg>
```

- Stroke paths are the `<path>` elements under `kvg:StrokePaths_<hex>` (possibly nested in several `<g>` element groups). Document order is stroke order; the `-sN` suffix of each `id` must equal its position (assert it).
- Path data uses absolute and relative `M/m`, `C/c`, `S/s`, and occasionally `L/l`, `Z`; numbers may be separated by commas, spaces or a leading minus sign with no separator, as above.
- Stroke-number labels are `<text transform="matrix(1 0 0 1 X Y)">N</text>` under `kvg:StrokeNumbers_<hex>`; the label position is (X, Y).

## 4. Scope and implementation guidance

### Files

| File | Change |
| --- | --- |
| `vendor/kanjivg/` (new) | 77 SVGs named `<hex>.svg`, unchanged bytes; `COPYING`; `README.md`; `SOURCE.md`. |
| `scripts/kanjivg-import.mjs` (new) | `--fetch`, default (convert), `--check` modes (C10). Pure Node, no Vite. |
| `src/strokes/kanjivg-k10.json` (new) | Generated output, committed. CC BY-SA 3.0. |
| `src/strokes/index.ts` (existing from step 10) | Import the JSON, validate it once at module load, convert to `StrokeGuide` (`source: "kanjivg"`, `coaching: null`), register for the 77. Hand guides win if both exist. Apply `approvedGuides` from `src/strokes/served.ts` (`reviewStatus: "approved"` for listed kanji). Do not filter by `servedKanji` here; `hasGuide` does that. |
| `src/strokes/coaching.ts` (new, or inside `brush.ts`) | `typeCoaching(type: string, n: number): string` from the §4.3 table. |
| `src/brush.ts` (existing) | `coachBrush` uses hand coaching when `coaching` is non-null, else `typeCoaching(types[i], i + 1)` for the worst stroke; turns from the guide. |
| `src/content-check.ts` (existing) | `guideProblems()` covers all 80 and checks provenance (JSON header fields present, every derived guide has `reviewStatus`); `unapprovedGuides()` lists the 77 provisional ones, served first. `coverageReport()` adds `guides: 80/80 registered, 12 served`. |
| `scripts/content-check.mjs` (existing) | Print `guideProblems()` as problems; with `--release`, list `unapprovedGuides()` and fail when non-empty. |
| `package.json` | `"kanjivg:import": "node scripts/kanjivg-import.mjs"`. |
| Tests | `src/strokes/kanjivg.test.ts` (or similar) and additions to `content-check.test.ts`, `brush.test.ts`. |

### `--fetch` (reproduction of the vendored files)

1. Compute the 77 targets: `kanji10` minus 雨・土・水, file name = code point as 5-digit lowercase hex (`k.codePointAt(0).toString(16).padStart(5, "0")`). Read `kanji10` without importing TypeScript: either parse `src/curriculum.ts` text for the `kanji10` array or keep a literal list in the script with a test asserting it equals `kanji10` minus the hand three. Pick one and document it at the top of the script.
2. Download each file plus `COPYING` and `README.md` from `https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/<path>` into a fresh temporary directory first, then move into `vendor/kanjivg/`. Fail on any non-200 response.
3. Compute SHA-256 of each file. If `SOURCE.md` already lists hashes, verify equality and fail on mismatch; otherwise write `SOURCE.md` with: release tag, tag commit, release page URL, raw URL pattern, licence name and URL, copyright line, retrieval date (passed as `--date YYYY-MM-DD` or today), and a table `file | kanji | sha256`.
4. Sanity-check each SVG before keeping it: starts with the XML declaration, contains `kvg:StrokePaths_<hex>` and `kvg:StrokeNumbers_<hex>`, and the copyright comment names Ulrich Apel and the CC BY-SA 3.0 licence.

### Default mode (conversion), design §5.5

1. **Read strokes in document order.** Extract every `<path ... kvg:type="T" d="D"/>` under `kvg:StrokePaths_<hex>`. Assert the count equals `ledger[k].strokes`; if not, stop with an error naming the kanji (do not drop or merge strokes).
2. **Scale to the plane.** Map the 109-unit viewBox to the 400-unit plane with the same margins as the hand guides: content box about 60–340. Use one uniform transform for every kanji (e.g. `x' = 60 + (x − 4.5) × 280 / 100`, likewise for y, then clamp to 0–400), so KanjiVG's own placement and proportions are kept. Compare against the hand guides' extents (土 spans about 62–340) and keep the constants in one place at the top of the script.
3. **Flatten and simplify.** Parse the path commands (absolute and relative `M`, `C`, `S`, `L`, `Z`), flatten cubic Béziers by fixed subdivision (e.g. 16 segments per curve), then simplify to at most 8 integer points per stroke: always keep the first and last points and the corner points (points where the direction turns by more than about 45°, including segment joins between curves), then fill remaining slots with Ramer–Douglas–Peucker until ≤ 8. Round to integers and drop consecutive duplicates; every stroke keeps at least 2 points.
4. **Turns.** For strokes whose type's first character is a turn (㇕ ㇆ ㇗ ㇙ ㇇ ㇖ ㇄ ㇅) or a hook (㇚ ㇟ ㇁), record `turns[i]` = the index (in the simplified stroke) of the sharpest corner, excluding the first and last point. Omit `i` when no interior point exists.
5. **Stroke numbers.** Convert each `StrokeNumbers` label position (X, Y from `matrix(1 0 0 1 X Y)`) with the same transform; order by the label text (1…n) and assert there are n labels.
6. **Types.** Store `kvg:type` per stroke verbatim (the coaching uses its first character).

Header fields: `source`, `release: "r20260714"`, `commit: "d95a97627fd9fe5b2c8d06ca81e38149609c0c1e"`, `license: "CC BY-SA 3.0"`, `attribution` copied from the release's notice (the SVG header comment line "Copyright (C) 2009/2010/2011 Ulrich Apel." plus the licence sentence, and the licence URL), `changes: "Paths flattened to polylines on a 400-unit plane; stroke numbers repositioned; no strokes added, removed or reordered."`. Every guide gets `reviewStatus: "provisional"`. Write with stable formatting (2-space JSON, guides in ledger order, keys in a fixed order, one trailing newline) so two runs produce byte-identical output. No timestamps in the JSON.

### `--check`

Regenerate in memory from `vendor/kanjivg/` and compare byte-for-byte with the committed JSON; also verify the vendored files' SHA-256 against `SOURCE.md`. Exit 1 with the first differing kanji on mismatch. This is the reproducibility check reviewers run.

### Loader (`src/strokes/index.ts`)

- Import the JSON statically (Vite JSON import). Validate the header (`source`, `release`, `license` exact values) and each guide (integer points 0–400, ≥ 2 points per stroke, `numbers.length === strokes.length`, `types.length === strokes.length`, turn indices in range, `reviewStatus` a valid `ReviewStatus`). Throw on invalid data in tests; at runtime an invalid guide is skipped (stays じゅんびちゅう) rather than crashing the game.
- Convert `[[x, y], …]` to `Point` objects once.

### Calibration gate and failures

`guideProblems()` (C9) must report nothing for all 80: count equals `ledger[k].strokes`; every point on the plane; `brushScore(k, guide)` ≥ 96; the guide with every point jittered ±8 units (fixed seed, shared helper with step 10) scores ≥ 50; for each kanji with at least two strokes of different shape, the guide written in reverse stroke order is `null` or < 50.

When a guide fails:

1. Record the kanji, the failing check and its score in the execution record.
2. Fix it by changing the **conversion globally** (transform constants, subdivision, corner threshold, point budget, turn detection) or the **scorer generally** within step 10's rules, never by hand-editing the JSON or special-casing one kanji in the converter. Rerun `npm run kanjivg:import` and the checks.
3. A scorer change must not change 雨・土・水 scores (step 10's regression test must stay green).
4. If a failure cannot be fixed generally (e.g. a reverse-order check on a kanji whose strokes are symmetric enough that reversal still scores ≥ 50), stop and report it as a blocker with the measurements and options, rather than weakening the gate.

### Guidance and invariants

- The JSON is the only KanjiVG-derived artifact in `src/`. Do not copy KanjiVG data into `.ts` files.
- No change to `trial.ts` logic or trial content. The trial's `OrderItem` guides keep coming from `guideFor`.
- Only the served kanji become playable, through `hasGuide`; `write` cards for them still need prompts (step 13, next in the execution order), so they stay `order`-only until then. Do not touch `servedKanji`; widening is the user's call after the stroke-order review.
- Exclusions: credits panel, README and `docs/assets.md` (step 12); write prompts (step 13); stroke-order approval (user).

## 5. Verification

Write tests first where practical (Vitest, no network in tests: tests read the committed JSON and vendored files only).

**Tests:**
- Importer determinism: running the conversion function twice on the vendored files gives identical strings; the committed JSON equals the regenerated output (or rely on `--check` and say so).
- Path parser: absolute/relative `M`, `C`, `S`, `L`, compact numbers like `1.76,5.52c0.4,14.55-0.26,62.16` parse correctly (unit test with the 水 path strings above as inline fixtures).
- Simplifier: ≤ 8 integer points, first/last kept, a right-angle corner kept.
- Loader: JSON header values; 77 guides, keys equal `kanji10` minus 雨・土・水; validation rejects an out-of-plane point and a missing `reviewStatus`.
- `guidedKanji()` returns all 80 in ledger order; `hasGuide` is true for exactly the 12 served kanji and false for the other 68 (e.g. 森, 川, 学), although `guideFor` is defined for all 80.
- `approvedGuides`: with a test-only override listing 一, the loaded 一 guide is `approved` and `unapprovedGuides()` drops it (a test-only hook or a pure `applyApprovals(guides, approved)` helper; the shipped list stays empty).
- Queue: on a fresh v4 save that has planted, repeated `next` + good commits through `createSession` with the 習字 filter introduce only served kanji (雨 first), at most 5 a day, and never 森 or any other unserved kanji.
- `typeCoaching` returns each §4.3 line for ㇐ ㇑ ㇒ ㇏ ㇔, one turn, one hook and an unknown type, with `{n}` filled; `coachBrush` uses hand coaching for 土 and type coaching for 森.
- AC6 writing: the guides of 森 (12 strokes), 一 (1 stroke) and 川, passed through `brushScore` in model order (with a small fixed jitter), clear D (≥ 50).
- `guideProblems()` is empty; `unapprovedGuides()` contains the 77 derived kanji with the 9 served ones (一 右 円 王 音 下 火 花 貝) first; hand guides are not listed.
- 雨・土・水 regression scores unchanged (step 10's test).

**Commands** (through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "11 engineer" -- node scripts/kanjivg-import.mjs --fetch --date 2026-12-03   # once; network
$R run --label "11 engineer" -- npm run kanjivg:import
$R run --label "11 engineer" -- node scripts/kanjivg-import.mjs --check
$R run --label "11 engineer" -- npm test
$R run --label "11 engineer" -- npm run check
$R run --label "11 engineer" -- npm run build
$R run --label "11 engineer" -- npm run content:check
$R run --label "11 engineer" -- npm run content:release-check    # expected exit 1, lists the 77 guides and provisional items
```

**Browser check** (Playwright, mobile Chromium and WebKit at 390 × 844 and 320 × 568, against `npm run preview`; script under `$(git rev-parse --git-common-dir)/orchestrator/step11-qa.mjs`): on a fresh save that has planted, the 習字 queue offers 雨 first and then other served kanji only; when 一 is offered (seed a save whose 雨・土・水・花 cards are not due today, so the next new kanji in ledger order is 一), the お手本 and stroke numbers draw, the なぞり overlay shows, drawing 一 in model order clears D, and a deliberately off stroke shows a §4.3 coaching line. A save with every served kanji introduced and nothing due shows the empty state (no unserved kanji is offered). The wall check moves to step 07 and step 09. 森 and 川 are checked by the AC6 unit test, since they are not served. Record the size of the built JSON chunk (expect about 25 KB).

## 6. Completion criteria

- [x] `vendor/kanjivg/` holds the 77 unchanged SVGs, `COPYING`, `README.md` and `SOURCE.md` with tag, commit, URLs, licence, retrieval date and SHA-256 per file.
- [x] `scripts/kanjivg-import.mjs` has `--fetch`, default and `--check` modes; `npm run kanjivg:import` exists; `--check` passes on a clean tree.
- [x] `src/strokes/kanjivg-k10.json` has the C10 header and 77 `provisional` guides; loaded by `guideFor`; all 80 kanji have guides; `approvedGuides` applied by the loader; only the 12 served kanji are playable.
- [x] Type-based coaching implemented with the §4.3 copy exactly.
- [x] `guideProblems()` empty for all 80; `content:release-check` lists the 77 guides (exit 1 expected); all tests, `check`, `build`, `content:check` pass (runlog IDs recorded).
- [x] Browser check passes; the queue offers served kanji only and 一 clears D.
- [x] Index row 11 set to `done` with the commit hash; commit `Step 11: KanjiVG import for the other 77 kanji`. Do not push.

## 7. Execution record

**Engineer record (2026-12-03).** Runs through runlog, label "11 engineer". Go-ahead and KanjiVG fetch authorization: coordinator brief.

- Baseline: `npm test` #454 (572 passed). Pinned tag verified with `gh api repos/KanjiVG/kanjivg/git/ref/tags/r20260714`: commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`, matching C10.
- Red: importer tests against a stub #455 (16 failed), then #456 (3 failed: two wrong expectations of mine and the missing vendored files); registry, coaching, loader, AC6 and queue tests #464 (15 failed for the expected reasons: no `./coaching`, no `./kanjivg`, 3 guides only). #465: my new tests green, 10 older tests failing because they assumed only 3 guides (fixed below).
- Fetch: #457 wrote `vendor/kanjivg/` (77 SVGs, `COPYING`, `README.md`) and `SOURCE.md`; I then reworded two SOURCE.md lines, deleted it and fetched again (#458, writes), then once more in verify mode (#459: every SHA-256 equal to SOURCE.md). Downloads go to a fresh `mkdtemp` directory first; nothing vendored is executed.
- Convert and reproduce: `npm run kanjivg:import` #461 (#460 failed before the npm script existed), `--check` #462 and final #474 (ok: hashes and byte-identical JSON).
- Final: `npm test` #470 (616 passed, `src/brush-pins.test.ts` unchanged and green: 雨・土・水 scores unchanged), `npm run check` #469 (#467 failed: the importer test used `node:fs` without Node types; switched to Vite `?raw`/`import.meta.glob`), `npm run build` #471, `npm run content:check` #472 (ok; `guides: 80/80 registered, 12 served`), `npm run content:release-check` #473 exit 1 as expected: the 31 provisional served items (unchanged) and 77 unapproved guides, served (9) 一 右 円 王 音 下 火 花 貝 first, then the 68 unserved.
- Calibration (all 80, no guide needed special handling, no conversion or scorer change after the first conversion): self score 100 for every guide; the gate's ±8 jitter scores at least 80 (lowest 日 80, 口 83); over 20 extra seeds the lowest is 78 (月); every reversed guide with 2 or more strokes scores `null`. AC6: 森 jitter 92, 一 98, 川 92.
- Browser (`.git/orchestrator/step11-qa.mjs`, Pixel 7 Chromium and iPhone 13 WebKit, real mouse input, against `npm run preview`, server stopped): with 雨・水・土 not due, the queue opens 一 as 新しい 字; with 雨 水 土 一 右 円 王 音 下 火 not due, it opens 花; for both the お手本 canvas paints, なぞり draws the overlay with the KanjiVG stroke numbers, and writing the guide in model order shows 「D クリア！」. A slanted 一 shows 「1画目の 横線を 確かめよう。」. With all 12 served kanji not due the desk shows おしまい. No horizontal scroll, no page errors. Screenshots `step11-*-{一,花}-{trace,checked}.png` beside the script.
- Bundle: the JSON is inlined in the main chunk (not a separate chunk): about 31 KB minified, 9.8 KB gzip (the plan expected about 25 KB).

**Built.** `scripts/kanjivg-import.mjs` (`--fetch`, default, `--check`; kanji list and stroke counts parsed from `src/curriculum.ts` text, pinned by a test) with `scripts/kanjivg-import.d.mts` for the tests' types. Transform `60 + (v − 4.5) × 280 / 100`, clamped; 16 segments per cubic; corners where the path turns more than 45° over 6 plane units each way (sharpest first, at least 12 units apart); RDP until 8 points or within 1 unit; turns for ㇕㇆㇗㇙㇇㇖㇄㇅ and ㇚㇟㇁ at the sharpest interior point. `src/strokes/kanjivg.ts` (`readKanjivg(data, approved, { strict })`: lenient skips an invalid guide, strict throws; applies `approvedGuides`), `src/strokes/coaching.ts` (`typeCoaching`, §4.3 copy with ruby; also replaces brush.ts's generic line), `src/strokes/index.ts` registers the 77 (hand guides win) and exports `kanjivgHeader()` and `kanjivgLoadProblems`. `coachBrush`: hand coaching when present, else `typeCoaching(types[i], i + 1)`. `guideProblems()` also reports a kanji without a guide, load problems and an invalid provenance header.

**Deviations.** (1) `attribution` also names KanjiVG and links its website (`http://kanjivg.tagaini.net`), because the SVG notice asks users to state their use of KanjiVG and link to the site; the rest is the header's copyright line, licence sentence and licence URL. Step 12 should show the same. (2) `registerGuidesForTest` now replaces hand guides too and removes a guide with `null` (all 80 are registered, so "no guide" cases need it); production registration never overrides a hand guide. (3) Older tests that assumed only 3 guides were updated as deliberate behaviour changes: `hasGuide`/`content`/`orderFilter` expectations (火 now served, 森 the unserved example), two `play.test.ts` counts (5 fresh a day; skipping all 11 other new cards), and two desk-flow describe blocks in `shuji.test.ts` drop the 9 newly served guides in `beforeEach` to keep their original 3-card queues (the 12-kanji queue is covered in `strokes.test.ts`). (4) Stroke-number labels are rounded to integers on the plane.

**For later steps.** Types outside the §4.3 table seen in the data (㇀ ㇈ ㇛ ㇜ ㇓) get the generic line. Widening `servedKanji` needs no importer change. Step 12 reads the provenance from `kanjivgHeader()` or the JSON header.

**Commit split (review N3).** The step landed in two commits rather than one: `a432afa` vendors the 77 KanjiVG SVGs, `COPYING`, `README.md` and `SOURCE.md` unchanged (third-party files only, so the licence boundary is its own commit), and `840e039` (`Step 11: KanjiVG import for the other 77 kanji`) adds the importer, the JSON, the loader, coaching and checks.

**Review follow-up (2026-12-03).** Reviewer round 1 was clean with non-blocking N1–N5 (`.git/orchestrator/reports/11-step11-reviewer-1.md`); the coordinator's decisions are in `log.md`. One commit, `Step 11: review follow-ups (coaching types, bend points, KanjiVG chunk)`. Runs through runlog, label "11 followup".

- Baseline `npm test` #483 (616 passed). Red: coaching #484 (7 failed: no ㇓ ㇈ ㇛ ㇜ ㇀ mapping), importer #486 (7 failed: tiny tail kept, hook tip taken as the bend, no turns for ㇈ ㇛ ㇜, committed data; one was my fixture's wrong expected coordinate, corrected to the transform's [187, 299]), `mergeGuides` #489 (3 failed: not exported). Green: coaching #485; importer #487 left only the two committed-data tests failing until regeneration; full suite #490 (632 passed). Build before the chunk rule #491 (no kanjivg chunk).
- Coaching: ㇓ → the ㇒ line; ㇈ ㇛ ㇜ → the turn line; ㇀ → new provisional 「{n}画目(かくめ)は、右上(みぎうえ)へ はね上(あ)げよう。」 (ruby). Rows added to design §4.3, marked provisional.
- Importer (N1, N2): `turnTypes` gains ㇈ ㇛ ㇜ (the coaching's turn set and the importer's now match; a comment in each says so). `simplify` drops, after rounding, a point closer than 3 units to the previous kept point, and a near-duplicate before the end gives way to the end. The bend is now ranked with the same arc-window angle as corner detection; for a turn type, only corners sharper than 45° with at least 30 units of stroke on each side count (so a final hook never takes a turn's bend), falling back to the sharpest point when none qualifies. Hook types (㇚ ㇟ ㇁) are unchanged in rule.
- Data changes (`npm run kanjivg:import` #488; `--check` #502 ok). Points: 七 s2 drops [286,286] (end now [221,294] → [286,287]); 学 s5 drops [296,138]. Turns (before → after): 円 s2 hook tip [284,309] → corner [288,94]; 月 s2 [252,313] → [252,88]; 青 s6 [248,324] → [249,199]; 七 s2 tail [286,286] → corner [178,284]; new turns 気 s4 [263,159], 九 s2 [232,148], 糸 s1 [135,154], 糸 s2 [139,227], 女 s1 [145,234]; adjacent-point moves of 3–5 units on the same corner: 学 s5, 空 s3, 五 s3, 字 s3, 小 s1, 石 s4, 足 s2, 中 s2, 虫 s2, 町 s2, 白 s3. No other guide changed.
- Gate (all 80 green in `content:check` #501). Changed guides, gate jitter before → after (self 100 and reversed `null` for all, unchanged): 円 87 → 87, 七 92 → 94, 学 90 → 88, 九 93 → 91, 青 89 → 88, 五 88 → 89, 小 88 → 89, the rest equal. Lowest over 20 extra seeds: 円 82 → 84, 七 86 → 82, 九 88 → 83 (lowest after), others within ±3.
- N5: `mergeGuides(current, guides, { overHand })` is the registry's pure merge point (production registration and `registerGuidesForTest` both go through it); tests cover a derived 土 arriving over the hand 土 (hand kept), derived over derived, the test-only override and removal.
- N4: new `vite.config.ts` puts `src/strokes/kanjivg-k10.json` in its own chunk (Rolldown `codeSplitting.groups`). It stays a static import, so the entry imports it (and `index.html` modulepreloads it) before any code runs: no async change, no race. `npm run build` #500: `dist/assets/kanjivg-*.js` 31.90 kB (gzip 10.16 kB), data only; main chunk 175.95 kB → 144.11 kB (gzip 65.57 → 54.72 kB). The attribution string is in the kanjivg chunk only.
- Final: `npm test` #498 (632 passed; `src/brush-pins.test.ts` green, 雨・土・水 unchanged), `npm run check` #499, `npm run build` #500, `npm run content:check` #501, `node scripts/kanjivg-import.mjs --check` #502. (#493–#497 exited 127: my shell loop passed each command as one word; rerun as #498–#502.)
- Browser (`.git/orchestrator/step11-followup-qa.mjs`, #503, against `npm run preview`, server stopped): Pixel 7 Chromium and iPhone 13 WebKit, a new context per kanji (fresh load): the kanjivg chunk is fetched, 円 and 一 open on the おけいこ desk as 新しい 字, the お手本 canvas paints, and writing each guide in model order with the mouse shows 「D クリア！」. No page errors. Screenshots `step11f-*-checked.png` beside the script.

