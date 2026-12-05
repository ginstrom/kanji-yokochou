# Step 01: Guide flags and plot repair (save stays v8)

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R8, R14, R16, R19), §2.4 (AC7), §5.6, §8 (D5) · [Feature record](../../features/natural-play.md)

**Intricate: yes** (save shape changed without a version bump; two-tab rules must stay intact). Suggested tier: engineer opus, reviewer opus.

## 1. Identity and objective

**Step 01: Guide flags and plot repair.** Add the optional `guide` field to the save, with its sanitizer and two setters, and repair stored `seeded` plots to `covered` on read. Both changes are additive: `saveVersion` stays 8, no save resets, and `isBehind` ignores `guide`. Nothing visible changes in this step; later steps (02, 07, 10) consume these functions.

## 2. Requirements and context

Restated from the design:

- **R8 Saves keep working.** A v8 save with plots in `hole`, `seeded` or `covered` loads with nothing lost. `seeded` plots become `covered`. `saveVersion` stays 8.
- **R14 Seen / R16 First open** (the save half). `guide.notebookSeen` holds the attention keys the player has seen in 手帳; `guide.notebookIntro` and `guide.shujiIntro` are one-time flags. Steps 07 and 10 set them through the setters made here.
- **R19 Two tabs.** `isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave` are unchanged. `guide` is not progress: a stale tab may overwrite a flag (accepted: at worst one repeat of an intro or a wiggle).
- **AC7.** A stored v8 save with `seeded`, `covered` and `hole` plots loads with `reset: false`. Its `seeded` plots are `covered`, seed and dates untouched. A save without `guide` loads. A save with an invalid `guide` loads, with the bad parts dropped.
- **D5 (approved R20 exception).** Stay v8. Why it is safe: `validCurrent` already keeps unknown top-level keys, so an old tab writes `guide` back unchanged; an old tab understands `covered`; an old tab may still write `seeded`, which new code repairs on the next read. A `seeded` plot is a hole with a seed, never watered, so `covered` is its exact successor (`garden.sown` already counted the sow).

## 3. Dependencies and prerequisites

- None (first step). Baseline: branch `natural-play` at `8a90822`, `npm test` 1671 passed in 67 files.
- Existing code (inspected): `src/progress.ts` — `Progress` (v8), `newProgress`, `validCurrent` (tolerates unknown keys; only `daily` and `notes.backPayIds` may be absent), `sanitize` (called from `readSave` on a valid save; repairs drift, never resets; `sanitizeDaily` is the pattern for an optional field), `isBehind`, `readSave`. `src/garden.ts` — `Plot.stage` is `"hole" | "seeded" | "covered" | "growing"`, `validPlot` accepts all four (`stages` list), `validGarden`. `src/test-support/fixtures/saves.ts` — `currentSaves` (`fresh`, `garden(opening)`, `rich`, …), built from the game's own actions.
- Note for step 02 (not this step): step 02 narrows `Plot.stage` to `"hole" | "covered" | "growing"` and stops `sow` producing `seeded`. Write `normalizePlots` so it keeps compiling after that narrowing (compare `(plot.stage as string) === "seeded"`), and keep `validPlot` accepting the stored `"seeded"` string.

## 4. Scope and implementation guidance

Contract C1 (copied unchanged from the index):

```ts
// progress.ts
/** One-time guidance (natural-play). Not progress: `isBehind` ignores it. Absent on older saves. */
export interface Guide { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }
interface Progress { /* every existing field */ guide?: Guide }   // optional; validCurrent does not check it; newProgress leaves it absent
export const guideSeenCap = 64;
/** Keeps `shujiIntro`/`notebookIntro` only when `=== true`, `notebookSeen` only when an array of strings with length ≤ guideSeenCap (else the field is dropped, PD3). Unknown keys dropped. Returns undefined when nothing is kept or `value` is not a record. Never throws. */
export function sanitizeGuide(value: unknown): Guide | undefined;
/** Sets a one-time flag. True when it changed (the caller persists once). */
export function setGuideFlag(p: Progress, flag: "shujiIntro" | "notebookIntro"): boolean;
/** Replaces `guide.notebookSeen` with `keys` (deduplicated, order kept, capped to the last guideSeenCap). True when it changed. */
export function markNotebookSeen(p: Progress, keys: readonly string[]): boolean;

// garden.ts
/** Rewrites every stored `seeded` plot to `covered`, every other field kept; the same object when there is none. */
export function normalizePlots(g: Garden): Garden;
```

`sanitize` (in `readSave`) calls `progress.garden = normalizePlots(progress.garden)` and replaces `guide` with `sanitizeGuide(guide)` (deleting the key when undefined; leaving it absent when absent). `validPlot` keeps accepting `stage: "seeded"`. `isBehind` is unchanged and has a test proving it ignores `guide`.

Concrete changes:

- `src/progress.ts`: add `Guide`, `guideSeenCap`, `guide?: Guide` on `Progress` (with the doc comment above), `sanitizeGuide`, `setGuideFlag`, `markNotebookSeen`; call the guide sanitizer and `normalizePlots` from `sanitize` (follow `sanitizeDaily`: `if (!("guide" in progress)) return;`). Update the `validCurrent` doc comment to say `guide` may also be absent. `newProgress` does not add `guide`. `saveVersion` stays 8.
- `setGuideFlag`: creates `p.guide` when absent; returns false when the flag was already `true`.
- `markNotebookSeen`: deduplicate keeping first occurrence order, then keep the last `guideSeenCap` entries; returns false (and writes nothing, not even an empty `guide`) when the result equals the current list (an absent list equals `[]`).
- `src/garden.ts`: add `normalizePlots`; returns `g` itself when no plot is `seeded` (so callers can detect "no change").
- `src/test-support/fixtures/saves.ts` (PD10): add a fixture, for example `currentSaves.storedSeeded()`, built from the game's own actions (a delivered garden plus three more plots: one hole, one sown, one sown-then-left), then set **one** plot's `stage` to `"seeded"` by hand — the only hand edit, with a comment saying why (the game cannot produce `seeded` after step 02). Use the current `act` / `sow` to build it; step 03 moves fixtures off `act`.
- Exclusions: no UI, no copy, no change to `isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave`, `validCurrent`'s checks, or `saveVersion`. Do not remove `seeded` from `Plot.stage` here (step 02).

Shared constraints that apply: pure modules import no DOM; `rewards.ts` stays the only writer of inventory/wallet/grants; save keys `kanji-no-sanpo:save` / `kanji-no-sanpo:playtest-save` only; one persist per changing action (the setters do not persist; callers do).

## 5. Verification

Test-first with Vitest (environment `node`), tests beside the code, `memoryStorage()` from `src/test-support/memory-storage.ts`, explicit days and seeds, fixtures from `saves.ts`. Record a red run before the green run.

Test cases (add to `src/progress.test.ts` and `src/garden.test.ts`):

1. **AC7 load.** Write `currentSaves.storedSeeded()` as JSON to memory storage; `readSave` returns `reset: false`; the formerly `seeded` plot is `covered` with `cell`, `seed`, `plantedOn`, `wateredOn`, `grewOn`, `growth` equal to before; the `hole` and `covered` plots and `garden.sown` are untouched.
2. **normalizePlots.** Converts every `seeded` plot, keeps all other fields and plot order; returns the same object (`toBe`) when there is none; the result passes `validGarden`.
3. **`validGarden` still accepts `seeded`** (stored v8 from an older tab).
4. **Guide absent.** A save with no `guide` key loads `reset: false` and stays without the key (`"guide" in progress` is false). `newProgress()` has no `guide`.
5. **Guide valid.** `{ shujiIntro: true, notebookIntro: true, notebookSeen: ["mugi", "brush@60"] }` round-trips unchanged.
6. **Guide invalid, no reset.** Each loads `reset: false` with the bad parts dropped: `guide: "x"` or `null` or `[]` → key deleted; `{ shujiIntro: false, notebookIntro: 1 }` → key deleted; `{ shujiIntro: true, notebookSeen: [1, "a"] }` → `{ shujiIntro: true }`; `notebookSeen` of 65 strings → field dropped (PD3); `{ shujiIntro: true, extra: 3 }` → `{ shujiIntro: true }`; exactly 64 strings kept.
7. **isBehind ignores guide.** For `next` and `stored` equal except `guide` (either side set, other absent, or different `notebookSeen`), `isBehind(next, stored)` is false both ways; `saveUnlessBehind` writes (does not adopt) when only `guide` differs.
8. **setGuideFlag.** Absent guide → true and `guide.shujiIntro === true`; second call → false; setting `notebookIntro` keeps `shujiIntro` and `notebookSeen`.
9. **markNotebookSeen.** `["a","b","a"]` → `["a","b"]`, true; same keys again → false; `[]` on an absent guide → false and `guide` still absent; 70 distinct keys → the last 64; replacing prunes keys no longer present.
10. Existing tests stay green (the old button UI still produces `seeded` until step 02; it is repaired only on read).

Commands (worktree root):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 01 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 01 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 01 engineer" --timeout 300 -- npm run content:check
```

**No browser check:** this step changes nothing visible. Say so in the execution record.

## 6. Completion criteria

- [ ] C1 exported exactly as above; `saveVersion` is still 8; `validCurrent`, `isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave` unchanged in behaviour.
- [ ] Tests 1–9 added, red run then green run recorded (runlog IDs).
- [ ] `npm test`, `npm run check`, `npm run content:check` green.
- [ ] One commit on `natural-play` in the worktree, message `Natural play 01: Guide flags and plot repair`, no attribution trailers, not pushed.
- [ ] Index row 01 updated to `done` with the commit hash; execution record filled; a line added to [log.md](log.md).

## 7. Execution record

**Outcome.** C1 exported as written: `Guide`, `guideSeenCap` (64), `guide?` on `Progress`, `sanitizeGuide`, `setGuideFlag`, `markNotebookSeen` in `src/progress.ts`; `normalizePlots` in `src/garden.ts`. `sanitize` (from `readSave`) now repairs `seeded` → `covered` and keeps only the valid parts of `guide` (deleting the key when none are left; an absent key stays absent). `saveVersion` is still 8; `validCurrent` (doc comment only), `isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave` unchanged. `validPlot` still accepts `"seeded"`. No UI, no copy: **no browser check** (nothing visible changes).

**Commands (runlog, label `natural-play-01-engineer`).** Baseline `npm test` #2193 (1671 passed). Red: `npx vitest run src/progress.test.ts src/garden.test.ts` #2194 (20 failed: functions missing, seeded not repaired; the isBehind/saveUnlessBehind guide tests passed at red, as expected, since those functions are unchanged). #2195 and #2196: existing round-trip tests failed (see deviations). Green: `npm test` #2197 (1698 passed, 67 files), `npm run check` #2198 (exit 0), `npm run content:check` #2199 (ok).

**Tests added.** `src/garden.test.ts` "normalizePlots (natural-play C1, R8)": cases 2 and 3. `src/progress.test.ts` "stored seeded plots (natural-play AC7, R8)" (case 1) and "guide (natural-play C1, D5)" (cases 4–9, plus `sanitizeGuide` never throwing on odd values).

**Fixture.** `currentSaves.storedSeeded()` (PD10): delivered garden, cell 0 hole, cell 1 sown (flower) and covered, cell 2 sown (komatsuna) and then set to `"seeded"` by hand (the one hand edit, commented). The cast is `"seeded" as string as Plot["stage"]` so it keeps compiling after step 02 narrows `Plot.stage`; the same cast is used in the garden tests.

**Deviations.**
- `currentSaves.rich()` now covers its second sowing (`act(p, 0, "cover", day)`): reading repairs a stored `seeded` plot, so the round-trip tests (`reads every current fixture back unchanged`, the pup round-trip, `storedAhead`, `saveUnlessBehind … missing a grant`) failed on its uncovered komatsuna plot. A covered plot is also what sowing leaves after step 02.
- `reads every current fixture back unchanged (AC7)` now expects `normalizePlots` of the written garden, and asserts the garden is the same object for every fixture except `garden planting` (whose opening plot the old sow leaves `seeded`). This is the deliberate behaviour change of D5, not a weakened check.

**For later steps.** Step 02: remove the `act(p, 0, "cover", day)` line in `rich()` and the `act(p, 1, "cover", day)` line in `storedSeeded()` with the cover step (the latter is written to tolerate being a no-op; `rich()`'s uses `must`, so it will fail until removed); after step 02 the `garden planting` exception in the round-trip test is no longer needed (`normalizePlots` will return the same object) and may be dropped.

**Review.** Reviewer (opus): clean after 1 round at `d84127b` (runlog #2200 `npm test` 1698 passed, #2201 `check`, #2202 `content:check`). Optional nit taken: the `guide?` field's doc comment, which repeated `Guide`'s, now says "See `Guide`" (comment only). Index row set to done with `d84127b`.
