# Step 02: Step 1 fixes (S1, S2, S4)

[Plan index](index.md) · [Design §5.9](../../designs/kanken10-first-route.md#59-step-1-issues-visible-in-code-that-could-block-a-short-first-session) · [Design §5.8](../../designs/kanken10-first-route.md#58-migration-progressts)

## 1. Identity and objective

**Step 02 — Step 1 fixes.** Fix three code-visible issues that could stop a short phone session:

- **S1.** The 習字 practice desk tells the player when their stroke count is wrong.
- **S2.** Touching a sheet that has already been checked explains how to keep writing.
- **S4.** An unreadable save is backed up once before anything can overwrite it.

S3 needs no code change. Step 14 records it for the phone retest.

## 2. Requirements and context

- **S1 (design §5.9).** `brushScore` returns `null` when `ink.length !== guide.length`. Today the desk shows only「うすい せんが おてほんだよ。かたちを くらべてみよう。」, so a beginner who writes 雨's ㇇ as two strokes (9 instead of 8) can't clear D and isn't told why. Fix: **in practice only**, when the stroke count differs, show「せんの かずが ちがうみたい。おてほんは {n}かくだよ。」, where `{n}` is the model's stroke count, and draw the numbered guide overlay. The trial (later steps) keeps its neutral uncertain card because it assesses stroke count. This step does not touch the trial.
- **S2.** After「せんせいに みせる」, `pointerdown` returns early while `checked` is true, with no message, so the sheet can feel frozen. Fix: when a touch arrives on a checked sheet, set `#brush-status` to「かきつづける を おすと、また かけるよ。」.
- **S4 (R13, AC7, §5.8, §6).** When `readProgress` throws, `main.ts` keeps `newProgress()` in memory, and the next `persist()` overwrites the unreadable save. Fix: before anything can persist, copy the raw string once to `${key}:unreadable`, but only when that backup key is absent. Then show「きろくを よめなかったよ。まえの きろくは のこして あるよ。」. The design requires this backup to ship together with or before save v3 (step 05), because it is the rollback safety net. It applies to both `kanji-no-sanpo:save` and `kanji-no-sanpo:playtest-save`, since `main.ts` reads whichever `progressKey` is active.
- **Shared constraints.**
  - All copy is Japanese.
  - Do not touch the furigana, sound or clock keys.
  - Pure helpers stay DOM-free.
  - Tests use `memoryStorage()` and never real browser storage.

### Contract C2 (copied from the index, unchanged)

- `src/brush.ts`: `export function strokeCountMismatch(character: BrushCharacter, ink: Ink): number | null` returns the model stroke count when `ink.length > 0 && ink.length !== guide.length`, else `null`.
- `src/progress.ts`: `export const unreadableSuffix = ":unreadable"` and `export function backupUnreadableSave(storage: Storage, key: string): void`. It copies the raw string at `key` to `key + unreadableSuffix` only when the raw value is non-null and the backup key is absent. It swallows storage errors.
- Copy:
  - S1「せんの かずが ちがうみたい。おてほんは {n}かくだよ。」(practice desk only)
  - S2「かきつづける を おすと、また かけるよ。」
  - S4「きろくを よめなかったよ。まえの きろくは のこして あるよ。」

## 3. Dependencies and prerequisites

- **Step 01 (C1)** provides `npm test` (`vitest run`, Node environment, `src/**/*.test.ts`) and `src/test-support/memory-storage.ts`: `memoryStorage(initial?: Record<string, string>, options?: { failWrites?: boolean }): Storage`.
- Existing code (inspected at `73e9f7e`):
  - `src/brush.ts` exports `brushLessons` (guides: 雨 8 strokes, 土 3, 水 4) and `brushScore`.
  - `src/brush-desk.ts` `mountBrush` owns `render()`, `draw()`, the `lowConfidence` flag, `#brush-confidence`, `#brush-status` and the `pointerdown` handler (`if (active || current().checked || event.button !== 0) return;`).
  - `src/main.ts` has two `catch` blocks that set「きろくを よめなかったよ。」: the initial load (around line 86) and the `storage` event listener's `progressKey` branch (around line 731).
- No blockers.

## 4. Scope and implementation guidance

**Files:** `src/brush.ts`, `src/brush-desk.ts`, `src/progress.ts`, `src/main.ts`, and new tests `src/brush.test.ts` and `src/progress.test.ts` (or extend them if step 01 created them).

- **`src/brush.ts`.** Add `strokeCountMismatch` per C2, using `brushLessons[character].guide.length`.
- **`src/brush-desk.ts` (S1).**
  - In `render()`, compute `mismatch = brush.checked ? strokeCountMismatch(character, brush.draft) : null`.
  - When `mismatch !== null`, force the numbered guide overlay. Today `lowConfidence` is `!confidentRain` for 雨 and `score === null` for the others. Make a mismatch set it true for every character, so `draw()` calls `drawGuide`, which already numbers the strokes.
  - Show the S1 line with `{n}` = `mismatch` in place of the generic `#brush-confidence` text. Either swap that element's text or add a sibling element; keep it inside the `role="status"` feedback block.
  - When there is no mismatch, the existing low-confidence text and behavior must be unchanged.
- **`src/brush-desk.ts` (S2).** In the `pointerdown` handler, when `current().checked` is true and the event is a primary button press, set `status.textContent` to the S2 line before returning. Keep the existing early return for `active`, and leave the rest of the handler unchanged. Step 09 later moves pointer handling into `ink-pad.ts`, and its `onBlocked` option exists to carry this behavior.
- **`src/progress.ts` (S4).** Add `unreadableSuffix` and `backupUnreadableSave` per C2. Wrap the storage calls in `try/catch` so a throwing storage never escapes.
- **`src/main.ts` (S4).**
  - In both catch paths, call `backupUnreadableSave(localStorage, progressKey)` first, then set `saveStatus.textContent` to the S4 line.
  - The initial-load catch must run before the first `persist()`. It already does, because `persist()` is only called later, but confirm this.
  - In the initial-load path, the read may have failed on `saveKey` inside the playtest sessionStorage migration. Back up the key that actually failed to parse. Backing up `progressKey` is sufficient if you confirm that only `progressKey` can be overwritten; otherwise back up both keys.
- **Exclusions.**
  - No save-version changes; that is step 05.
  - No trial UI.
  - Do not change the brush scoring thresholds, rank goals or meters.
  - Do not edit the untracked `.git/orchestrator/*` scripts.

## 5. Verification

**Tests to write first (Vitest):**

- `strokeCountMismatch`:
  - 雨 with 9 strokes returns `8`.
  - 雨 with `rainGuide` (8 strokes) returns `null`.
  - 土 with 2 strokes returns `3`.
  - Empty ink returns `null`.
- `backupUnreadableSave`:
  - It writes the raw string to `key:unreadable` once.
  - A second call with a different raw value does not overwrite the existing backup.
  - It does nothing when `key` is absent (raw `null`).
  - It does not throw with `memoryStorage({...}, { failWrites: true })`.
  - It works for both `saveKey` and `playtestSaveKey`.

**Commands (through runlog):**

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "02 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "02 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "02 engineer" -- npm run build
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "02 engineer" -- node "$(git rev-parse --git-common-dir)/orchestrator/model-regressions.mjs"
```

All four are expected to exit 0.

**Browser check** (`npm run dev`, mobile viewport; Playwright per the index pattern, or manual):

1. Open `?playtest`, plant, then go to 習字.
   - Draw 雨 with 9 strokes and tap「せんせいに みせる」. The S1 line shows「…おてほんは 8かくだよ。」 and the numbered guide overlay is drawn.
   - Repeat with 土 using 2 strokes; the line says 3かく.
2. While the sheet is checked, touch it. `#brush-status` shows the S2 line and no stroke is added. Tap「かきつづける」, and drawing works again.
3. Seed `localStorage["kanji-no-sanpo:playtest-save"] = '{"version":2,"garden":{"stage":"oops"}}'` and reload.
   - The footer shows the S4 line.
   - `kanji-no-sanpo:playtest-save:unreadable` holds the original string.
   - After an action that persists, the backup is unchanged.
   - Seed a different corrupt value and reload; the backup still holds the first string.
   - Repeat once on the normal key without `?playtest`.

## 6. Completion criteria

- [x] `strokeCountMismatch`, `unreadableSuffix` and `backupUnreadableSave` are exported exactly as in C2, with passing tests.
- [x] S1 and S2 copy appear on the practice desk as described. The existing low-confidence and coaching behavior is unchanged when the stroke count is right.
- [x] Both `main.ts` catch paths back up before any persist and show the S4 line.
- [x] `npm test`, `npm run check`, `npm run build` and `model-regressions.mjs` pass. Runlog IDs are recorded below.
- [x] Browser checks for S1, S2 and S4 are done, with their notes or screenshots recorded.
- [x] Committed as `Step 02: Step 1 fixes (S1, S2, S4)`. Step 02 is marked `done` with its commit hash in [index.md](index.md).

## 7. Execution record

**Engineer (sonnet), 2026-12-02.**

- Housekeeping commit `bcb2461`: step 01 outcome line in `log.md`, step 01 section 6 boxes ticked, step 02 marked in progress.
- Test-first: `src/brush.test.ts` (4 tests) and `src/progress.test.ts` (7 tests) failed first (runlog #15, 11 failures: functions missing), then passed.
- Implemented per C2: `strokeCountMismatch`, `unreadableSuffix`, `backupUnreadableSave` (read and write both in `try/catch`). `brush-desk.ts` adds a `#brush-count` paragraph inside the status feedback block. A mismatch forces the numbered guide overlay and hides `#brush-confidence`. The S2 line shows on `pointerdown` while checked. Both `main.ts` catch paths back up `progressKey` and show the S4 line (shared `unreadableMessage` constant).
- S4 note: `persist()` and the playtest migration write only `progressKey`, and the migration only reads `saveKey`. Backing up `progressKey` is therefore sufficient. If the failing read was `saveKey`, that key is never overwritten.
- Initial-load catch runs before any `persist()` (confirmed).
- Verification: `npm test` 18 passed (runlog #20), `npm run check` exit 0 (#21), `npm run build` exit 0 (#22), `model-regressions.mjs` exit 0 (#23).
- Browser check (Playwright, Pixel 7 Chromium, `npm run dev`, script `.git/orchestrator/step02-qa.mjs`, screenshot `.git/orchestrator/reports/step02-s1.png`):
  - 雨 with 9 strokes shows「…おてほんは 8かくだよ。」, and 土 with 2 strokes shows 3かく.
  - A touch on the checked sheet shows the S2 line and adds no stroke. After「かきつづける」, drawing works.
  - A corrupt playtest save shows the S4 line. `:unreadable` holds the first string, and a second corrupt value does not overwrite it.
  - The normal key also backs up (`garbage`).
  - No page errors. WebKit was not run; not required by the task.
- No deviations. Later steps: step 09's `onBlocked` should carry the S2 line and the `#brush-count` element is the hook for S1.
