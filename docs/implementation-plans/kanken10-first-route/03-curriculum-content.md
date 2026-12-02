# Step 03: Curriculum ledger, pilot item bank and content checks

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) (§2 R1–R4, R14, R15; §5.1; §5.2; §7) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Objective

Add the bundled 10級 ledger (80 characters), the provisional pilot item bank (16 trial + 15 practice = **31 items**), the trial slot table, prompt and result copy, computed coverage, the §5.2 content checks, and two npm scripts (`content:check`, `content:release-check`). Everything here is pure data and pure functions; no UI and no save changes.

## 2. Requirements and context

- **R1.** A bundled ledger lists all 80 official 10級 characters, each with stroke count, draft readings and a source. A check proves the set equals the official list.
- **R2.** Coverage is computed from content, not maintained by hand: for each character and each task (`read`, `write`, `order`, `count`), whether it is only seen in exposure, has practice items, or has trial items. Gaps appear in a script report (the playtest page is step 13).
- **R3.** Every item has a stable ID and provenance: `source`, `author`, `basis`, `reviewer`, `reviewStatus` (`provisional` | `approved` | `changes-requested` | `retired`), `reviewedOn`.
- **R4.** Practice, trial and mock pools are distinct. No ID in more than one pool; no two items across pools share the same sentence.
- **R14 (structural part).** On reading items the assessed term never has ruby; writing items never contain the target kanji. Enforced by data shape: `term` and `kana` are plain strings, never passed through `ruby()`.
- **R15.** Provisional items are served in this playtest build. A release check lists every served item that is not `approved` and exits non-zero.
- **AC1 (script part).** Asserts 80 unique characters equal to the official set and the stroke-count distribution; prints a coverage table matching the appendix's coverage summary.
- **AC2.** Asserts every item has provenance and a valid status and pools are disjoint; `npm run content:release-check` exits non-zero while any provisional item exists.

### Shared item rules (from the appendix "Shared item rules")

- **IDs** are `{pool}10-{task}-{slug}-{nn}`; pool `p` = practice, `t` = trial, `m` reserved for the step 6 mock. Copy IDs exactly from the appendix. An ID never changes meaning.
- **Provenance on every pilot item:** `source: "original"`, `author: "designer-draft"`, `reviewer: null`, `reviewStatus: "provisional"`, `reviewedOn: null`, and `basis`: `"kanken-10-sample-section-1"` (read), `"kanken-10-sample-section-7"` (write), `"kanken-10-sample-section-2"` (order), `"kanken-10-overview-stroke-count"` (count).
- **Assessed kanji appears once.** On a reading or count item it never carries ruby. On a writing item it never appears at all. Every other kanji in the sentence is a 10級 character and carries ruby (via `ruby()` from `src/scenes.ts`) in `before`/`after`. The appendix's `【 】` marks the term (rendered underlined by step 10).
- **Kana tiles** contain the answer's kana plus distractors. `tileLayout(item)` shuffles them deterministically with a seed derived from `item.id` (e.g. a string hash feeding a small PRNG + Fisher–Yates), so a reload shows the same layout. No box count is shown.
- **Order items**: `kanji` is a `BrushCharacter` (雨・土・水); `stroke` is 1-based into `brushLessons[kanji].guide`; `answer === stroke`; buttons run 1..guide.length.
- **Count items**: four `choices`; `answer` equals the ledger stroke count and is one of the choices.
- **Writing items**: `before` + `□` + `kana` (small, beside the box) + `after`; `answer` is a `BrushCharacter`.

### Open questions recorded for this step (defaults apply unless the coordinator decides otherwise)

| Q | Issue | Default |
| --- | --- | --- |
| Q1 | The appendix prompt lines contain 字 (「かん字」), but §5.2 says "the trial prompt strings contain no kanji" and the appendix says instructions use hiragana only. | Keep the appendix copy verbatim. The check asserts the prompts contain no kanji **assessed by any item in the bank** (字 is not). Record in the execution record if the coordinator switches to「かんじ」. |
| Q3 | The appendix "Exposure only" coverage row (一 二 犬 花 赤 青 白) follows no stated rule. | Per-task rows must match the appendix exactly. The exposure row is computed: scene exposure with no reading item = 一 二 犬 花. The report also prints the full scene-exposure list (11 characters). Note the difference in the report output. |
| Q4 | `sceneKanji` is not enumerated in the design. | Use the C3 list below (10級 characters in each scene's `note`, 今日 excluded). It reproduces the ledger's "S" column. |
| Q10 | AC1 cites §5.1 for stroke totals; the distribution is in §7. The appendix records no separate "official string". | Use §7's distribution and the official-string constant below as an independent constant in the test. |
| Q11 | R15 says "fails a release build", but wiring the check into `npm run build` would break the playtest build. | Standalone `content:release-check` only. Do not change `build`. |

## 3. Dependencies and prerequisites

- **Step 01 (required):** Vitest with `npm test` (`vitest run`, Node environment, tests at `src/**/*.test.ts` importing from `"vitest"`). Contract C1 also provides `src/test-support/memory-storage.ts` (not needed here).
- **Existing code used:** `ruby()`, `SceneId`, `scenes` from `src/scenes.ts`; `BrushCharacter`, `brushCharacters`, `brushLessons` from `src/brush.ts`.
- **Produces for later steps:** contracts C3 and C4 below, consumed by steps 04–08, 10, 12, 13. Names and shapes must match exactly.

### Contract C3 — `src/curriculum.ts` (new)

```ts
export const kanji10 = ["一","右","雨", … ,"六"] as const;       // 80, appendix ledger order
export type Kanji10 = (typeof kanji10)[number];
export const tasks = ["read", "write", "order", "count"] as const;
export type Task = (typeof tasks)[number];
export type KanjiSkill = `${Kanji10}:${Task}`;
export type ReviewStatus = "provisional" | "approved" | "changes-requested" | "retired";
export interface Provenance {
  source: "original" | "opening-story" | "first-chapter" | "local-variant";
  author: string; basis: string; reviewer: string | null; reviewStatus: ReviewStatus; reviewedOn: string | null;
}
export interface LedgerEntry { kanji: Kanji10; strokes: number; kun: string[]; on: string[]; source: string }
export const ledger: Record<Kanji10, LedgerEntry>;
export const sceneKanji: Record<SceneId, Kanji10[]>;
export interface CellCoverage { exposure: boolean; practice: number; trial: number }   // item counts
export function coverage(): Record<Kanji10, Record<Task, CellCoverage>>;              // exposure only on "read"
export interface TaskCoverage { task: Task; practiceKanji: Kanji10[]; practiceItems: number;
  trialKanji: Kanji10[]; trialItems: number; gap: number }
export function coverageSummary(): TaskCoverage[];
```

`sceneKanji`:
`plant [土,水]` · `sprout [雨,水,休]` · `parkClosed [雨,犬,休]` · `parkInside [雨,犬]` · `paint [白,赤,花,一]` · `reviewDry [土,水]` · `reviewWet [雨,土,水,休]` · `reviewParkInside [雨,休]` · `reviewParkClosed [雨,休]` · `reviewPaint [青,白,花,二]` · `reviewPaintAgain [赤,青,花,一]`.

`curriculum-items.ts` may import only **types** from `curriculum.ts`; `curriculum.ts` imports the item values (no runtime cycle).

### Contract C4 — `src/curriculum-items.ts` (new)

```ts
export type Pool = "practice" | "trial" | "mock";
export type ItemId = `${"p" | "t" | "m"}10-${Task}-${string}`;
interface ItemBase { id: ItemId; pool: Pool; kanji: Kanji10; task: Task; rank: 10; provenance: Provenance }
export interface ReadItem  extends ItemBase { task: "read";  before: string; term: string; after: string; answer: string; accepted: string[]; tiles: string[] }
export interface WriteItem extends ItemBase { task: "write"; before: string; kana: string; after: string; answer: BrushCharacter }
export interface OrderItem extends ItemBase { task: "order"; kanji: BrushCharacter; stroke: number; answer: number }   // 1-based; buttons 1..guide.length
export interface CountItem extends ItemBase { task: "count"; choices: [number, number, number, number]; answer: number }
export type Item = ReadItem | WriteItem | OrderItem | CountItem;
export const items: Record<ItemId, Item>;                 // every appendix item, IDs exact
export function itemById(id: string): Item | undefined;
export interface TrialSlot { id: string; task: Task; variants: [ItemId, ItemId] }
export const trialSlots: readonly TrialSlot[];            // read-1, read-2, read-3, order-1, write-1, count-1, write-2, order-2
export const trialPrompts: Record<Task, string>;          // appendix prompt lines verbatim
export function served(item: Item): boolean;              // provisional | approved
export function tileLayout(item: ReadItem): string[];     // deterministic shuffle seeded by item.id
export const suggestionLines: { readThenWrite: string; write: string; read: string; order: string; count: string };   // contain "{字}"
export const resultLines: { perfect: string; passWithMisses: string; notPassed: string; uncertain: string; rest: string; studioFirstVisit: string };
```

`before`/`after` are HTML built with `ruby()`; `term` and `kana` are plain text and are never wrapped in ruby (R14).

`src/content-check.ts` exports `contentProblems(): string[]` (all §5.2 checks), `unapprovedServedItems(): ItemId[]`, `coverageReport(): string`. `scripts/content-check.mjs` loads it with Vite `ssrLoadModule`; `npm run content:check` prints the report and exits non-zero on any problem; `npm run content:release-check` additionally exits non-zero while `unapprovedServedItems()` is non-empty. Neither is wired into `npm run build`.

## 4. Scope and implementation guidance

**Files (all proposed unless noted):** `src/curriculum.ts`, `src/curriculum-items.ts`, `src/content-check.ts`, `scripts/content-check.mjs`, tests `src/curriculum.test.ts`, `src/curriculum-items.test.ts`, `src/content-check.test.ts`; `package.json` (existing, add two scripts).

**Copy from the appendix verbatim** (`docs/designs/kanken10-first-route-content.md`):

- **"Ledger snapshot (80)"** → `kanji10` (row order) and `ledger`: `strokes` = 画; `kun` / `on` = the draft 読み split at ` / ` and `・` (keep okurigana parentheses as written, e.g. `ひと(つ)`; `—` means empty array); `source` = a short string naming the 日本漢字能力検定協会 級別漢字表 2020 (page 2) for the character set and "draft core readings, provisional" for readings (see the appendix "Sources" table). Do not encode the "Seen" or "Pilot" columns; coverage is computed.
- **"Trial bank: `trial-k10-town` (8 slots × 2 variants)"** → the 16 trial items and `trialSlots` (slot IDs `read-1`, `read-2`, `read-3`, `order-1`, `write-1`, `count-1`, `write-2`, `order-2`, in that order; variant a first).
- **"Practice bank (errands; never used in a trial run)"** → the 15 practice items.
- **Prompt lines** (end of the trial bank section) → `trialPrompts` (`read`, `order`, `count`, `write`).
- **"Suggestion and result copy (provisional)"** → `suggestionLines` (`readThenWrite`「{字}は 読めたね。こんどは 書いてみよう。」, `write`, `read`, `order`, `count`) and `resultLines` (`perfect`, `passWithMisses` (contains `{suggestion}`), `notPassed`, `uncertain` (the「うーん、よく 見えなかったよ。」 line), `rest`, `studioFirstVisit`). Kanji in these strings get `ruby()` except the `{字}` / `{suggestion}` placeholders, which later steps fill. The 手帳 quest copy is **not** in this step (step 08 owns it).

Item details: for reading items `answer` is the kana reading (e.g. `"あめ"`), `accepted` is `[answer]`, `tiles` is the appendix tile list in the order written. Split the appendix sentence around `【 】` into `before` / `term` / `after`, keeping the appendix spacing. Example: `t10-read-yasu-01` → `before: "あしたは " + ruby("学校","がっこう") + "が "`, `term: "休"`, `after: "みです。"`. Writing example: `t10-write-ame-01` → `before: ""`, `kana: "あめ"`, `after: "が やんで、にじが " + ruby("出","で") + "た。"`, `answer: "雨"`. Use common readings for ruby on surrounding words (学校 がっこう, 日 び in よう日, 出 で, 入 い/はい per context, 中 なか, 見 み); the native reviewer will check them later.

**Content checks (`contentProblems()`), all from design §5.2:**

1. Ledger has 80 unique characters, equal (as a set and in count) to the official string below.
2. Pools are disjoint: every item's `pool` matches its ID prefix (`p`/`t`/`m`), no ID appears twice, and no two items share the same sentence (compare `before + term/□ + after` with ruby stripped).
3. Every trial slot has 2 served variants, both of the slot's task and both in the `trial` pool.
4. Reading items: `tiles ⊇` the answer's kana (as a multiset), and `accepted` includes `answer`.
5. Reading/count: the `term` kanji does not appear in `before`/`after` (ruby stripped and with ruby).
6. Writing: the `answer` kanji does not appear anywhere in the item text (`before`, `kana`, `after`).
7. Order: `1 ≤ stroke ≤ brushLessons[kanji].guide.length` and `answer === stroke`.
8. Count: `answer === ledger[kanji].strokes` and `choices` includes `answer`.
9. Trial prompts contain no kanji assessed by any item (Q1 default).
10. Every item has full provenance with a valid `ReviewStatus` and `rank === 10`.
11. Every `sceneKanji` key is a real `SceneId` and every value is in `kanji10`.

**Coverage.** `coverage()` counts items per character and task by pool; `exposure` is true on `read` when the character occurs in any `sceneKanji` list (false on other tasks). `coverageSummary()` returns one row per task. `coverageReport()` renders a plain-text table (task, practice kanji + item count, trial kanji + item count, gap) plus an exposure line (Q3), and the provisional-item count.

**Scripts.** `scripts/content-check.mjs` follows the existing pattern in `$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs`: `createServer({ server: { middlewareMode: true }, appType: "custom" })`, `ssrLoadModule("/src/content-check.ts")`, close the server in `finally`. Flag `--release` enables the release check, which prints each unapproved served ID. `package.json`: `"content:check": "node scripts/content-check.mjs"`, `"content:release-check": "node scripts/content-check.mjs --release"`.

**Exclusions.** No save, UI, `main.ts` or `learning.ts` changes. Do not change existing scene `source`/`review` fields. Do not change the design or appendix.

## 5. Verification

Write tests first (Vitest), then implement.

- **Ledger:** 80 entries; `kanji10.join("")` equals the official-string constant `"一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六"` (keep this constant in the test, independent of the ledger); stroke distribution equals `{1:1, 2:8, 3:13, 4:14, 5:13, 6:12, 7:9, 8:6, 9:2, 10:1, 12:1}`.
- **Items:** exactly 31 items (16 trial, 15 practice); IDs match the appendix exactly; `contentProblems()` returns `[]`; each check fails on a deliberately broken copy of an item (e.g. term kanji added to `after`, writing answer in `after`, wrong count answer, missing provenance field, duplicate sentence across pools).
- **R14 shape:** no `term` or `kana` contains `<ruby>`/`<rt>`; `term` of every reading item is a single kanji present in `kanji10`.
- **Slots:** `trialSlots` IDs and order as listed; tasks per run = 3 read, 2 write, 2 order, 1 count.
- **Coverage rows** (compare kanji as sets):
  - read: practice 雨 水 土 休 青 (6 items); trial 雨 水 土 休 赤 白 (6 items); gap 73.
  - write: practice 雨 土 水 (3 items); trial 雨 土 水 (4 items); gap 77.
  - order: practice 雨 土 水 (3 items); trial 雨 土 水 (4 items); gap 77.
  - count: practice 犬 白 雨 (3 items); trial 花 青 (2 items); gap 75.
  - Scene exposure set = 一 二 犬 花 赤 青 白 雨 土 水 休; exposure with no reading item = 一 二 犬 花.
- **`tileLayout`:** same output on repeated calls for the same item; is a permutation of `tiles`; differs across at least some items.
- **`served()`:** true for `provisional` and `approved`, false for `changes-requested` and `retired`. `unapprovedServedItems()` has length 31 today.

Commands (through runlog, e.g. `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "03 engineer" -- npm test`):

- `npm test` — passes.
- `npm run check` — passes.
- `npm run content:check` — exit 0, prints the coverage table.
- `npm run content:release-check` — exits **non-zero** and lists the 31 provisional item IDs (expected).
- `npm run build` — passes (no new runtime imports from `main.ts` yet).

## 6. Completion criteria

- [x] `src/curriculum.ts`, `src/curriculum-items.ts`, `src/content-check.ts`, `scripts/content-check.mjs` exist and match contracts C3/C4 exactly.
- [x] All 80 ledger rows and 31 items copied verbatim from the appendix; tests above pass.
- [x] `content:check` exits 0; `content:release-check` exits non-zero listing 31 IDs; `npm test`, `npm run check`, `npm run build` pass (runlog IDs recorded).
- [x] Q1, Q3, Q4, Q10, Q11 defaults applied, or coordinator decisions recorded.
- [x] Commit `Step 03: Curriculum ledger, pilot item bank and content checks`; index row updated to `done` with the hash.

## 7. Execution record


### Execution record (engineer)

- Tests first: three Vitest files written and run red (runlog #28, modules missing), then implemented (green, runlog #29, 56 tests; 38 new). Ledger rows in `src/curriculum.ts` were generated from the appendix table by a scratch script (not committed), so readings and strokes are copied, not retyped.
- Verification: `npm test` #29 exit 0 (56 passed); `npm run check` #30 exit 0; `npm run content:check` #31 exit 0; `npm run content:release-check` #32 exit 1 listing 31 IDs (expected); `npm run build` #33 exit 0; `.git/orchestrator/model-regressions.mjs` still PASS.
- Q1, Q3, Q4, Q10, Q11 defaults applied. Q1: prompts keep 字 (not assessed by any item); the check flags only assessed kanji. Q11: `build` unchanged.
- **Deviation (appendix inconsistency):** the appendix and section 5 give the read gap as 72, but read practice and trial cover 7 distinct characters (雨 水 土 休 青 赤 白), so 80 minus 7 is 73. Coverage is computed, so the code, test and report say 73; the report prints a note. Write, order and count gaps (77, 77, 75) match. The appendix itself is untouched (excluded by the task). Fixed to 73 in the design, content design and this section by the orchestrator-authorized housekeeping commit.
- Exposure line in the report uses ledger order: 一 花 犬 二 (appendix order differs, same set).
- Extra checks beyond the 11 listed (cheap, same data): every kanji outside ruby in `before`/`after` is flagged, ruby bases must be 10級 characters, count choices must be distinct, ID key matches `item.id`. `contentProblems(data?)` accepts an optional `{ items, trialSlots }` so tests can pass broken copies.
- Ruby choices for the native reviewer: 学校 がっこう, よう日 び, 日よう日 にち/び, 出 で, 入 い (入れる) / はい (入る), 中 なか. Result and suggestion copy puts ruby on 読 よ, 書 か, 見 み, 戸 と and 級 きゅう (these are not 10級 characters, but the appendix copy needs them).
- For later steps: `served()` is the only filter on status; `tileLayout` uses FNV-1a plus mulberry32 seeded from `item.id`. `src/curriculum.ts` imports `items` at runtime; `curriculum-items.ts` imports only types from it.
