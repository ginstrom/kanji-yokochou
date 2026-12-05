# Step 09: Attention keys and the 手帳 intro copy

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R13, R14, R16), §2.4 (AC10, AC12), §4.9, §5.1, §5.7, §8 (D6, D7), Appendix A.3 · [Feature record](../../features/natural-play.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet. Why: a pure function over the existing quest rules, with one key per entry from a fixed table; no DOM, no save writes.

## 1. Identity and objective

**Step 09: Attention keys and the 手帳 intro copy.** Add to `src/quests.ts` the pure rules the 手帳's attention needs: `attentionKeys(p, day)` gives one stable key per open `new` entry, `unseenKeys(p, day)` subtracts the keys the player has already seen in the 手帳 (`p.guide?.notebookSeen`), and `questCopy.intro` holds the first-open explanation (N1–N4).

After this step nothing on screen changes: step 10 wires the dot, the wiggle, seen-marking and the intro block to these exports.

## 2. Requirements and context

Restated from the design:

- **R13 Attention.** When an open `new` entry appears whose attention key the player has not yet seen in the 手帳, the visible 手帳 button flashes and wiggles once (step 10). A key changes only when the entry is news again.
- **R14 Seen.** Opening the 手帳 marks every current `new` key as seen (`guide.notebookSeen`, step 10 through `markNotebookSeen` from step 01). The dot shows unseen keys only.
- **D6 (decided).** The dot means "unseen new keys", cleared by opening; not "any `new` entry". `hasNewQuest` stays exported and unchanged for anything else that uses it.
- **R16 First open.** The first time the 手帳 opens, a short explanation with a 「わかった」 button sits at the top (step 10 draws it; this step owns its copy).
- **AC10** (rules half). A new errand yields a new key; tomorrow's 習字 entry yields a new key once (`brush@{day}`); opening clears the dot (step 10).
- **R17 / AC12.** All new copy is Appendix A, copied exactly; `npm test` (copy check included) and `npm run content:check` pass.

**Key table (design §4.9), the contract:**

| Entry | Key | Why |
| --- | --- | --- |
| mugi, plant, paint, studio, shop | the `id` | one-time story beats |
| sprout | `sprout` | one-time |
| park | `park:1` before `evidence.parkClosed`, `park:2` after | the second notice is news |
| brush | `brush@{day}` | each day's practice is news once a day |
| garden | `garden@{day}:water` when a plot needs water, else `garden@{day}:ripe` | one alert per day per kind, not per count |
| memo | `memo@{day}` | a memo that day |
| trial | `trial:{trials[trialId]?.runs ?? 0}` | the first offer, then each retry |
| homework | `homework@{errand.createdOn}` | each new errand |
| river | `river:buy-rod` / `river:try` | each river step |

**Copy (Appendix A.3, ruby HTML through `ruby()`; copy exactly):**

| Key | Copy |
| --- | --- |
| N1 | この 手帳(てちょう)には、今(いま) やる ことが 書(か)いて あるよ。 |
| N2 | タップすると、その 場所(ばしょ)へ 行(い)けるよ。 |
| N3 | 新(あたら)しい お知(し)らせが 来(く)ると、手帳(てちょう)が 動(うご)くよ。 |
| N4 | わかった |

The block is narration with no speaker (the 手帳 is the pup's own); no pup line is added, so `pup-voice.test.ts` needs nothing.

## 3. Dependencies and prerequisites

- **Step 01 (done before this step):** `Progress.guide?: Guide` with `Guide = { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] }` in `src/progress.ts`. This step only reads `p.guide?.notebookSeen`; it writes nothing.
- **Existing code (inspected at `8a90822`):** `src/quests.ts` — `quests(p, day)` returns sorted `QuestEntry[]` (`{ id, state, title, status, icon, target }`); rules `mugi`, `plant`, `sprout`, `park` (uses `p.evidence.parkClosed`, status `parkSecondNotice` when closed), `paint`, `brush` (`remainingToday(p, day, shujiFilter)`, `new` while cards remain), `gardenCare` (`needsWater(...)` with `gardenRain(p, day)` → water status, else ripe), `memo` (`nextReview`), `trial` (`p.trials[trialId]`, `record.runs`), `studio`, `shop`, `riverQuest` (`riverQuestState(p)`: `hidden | buy-rod | try | done`), and `practiceQuest` (homework from `p.errand`; `Errand.createdOn` in `src/trial.ts`). `trialId` is imported from `./trial`. `hasNewQuest(p, day)` is the current dot rule.
- **No blockers.**

**Safe parallel note.** This step touches only `src/quests.ts` and `src/quests.test.ts`. It may run alongside steps 02–05 once step 01 is done. It must **not** edit `src/neighborhood.ts`, `index.html` or `main.ts` (step 10 owns them). Other engineers may be editing `plot-board.ts`/`garden-view.ts`; `quests.ts` imports `needsWater` from `plot-board.ts`, so if a concurrent step changes that export, rebase and rerun.

## 4. Scope and implementation guidance

**Contract C9 (copied from the index, unchanged):**

```ts
/** One stable key per open `new` entry of quests(p, day), in list order (design §4.9). */
export function attentionKeys(p: Progress, day: number): string[];
/** attentionKeys minus p.guide?.notebookSeen. */
export function unseenKeys(p: Progress, day: number): string[];
export const questCopy: { /* existing */ intro: { lines: readonly [N1, N2, N3]; ok: string /* N4 わかった */ } };
```

Keys: mugi/plant/paint/studio/shop → the id; sprout → `sprout`; park → `park:1` before `evidence.parkClosed`, `park:2` after; brush → `brush@{day}`; garden → `garden@{day}:water` when a plot needs water, else `garden@{day}:ripe`; memo → `memo@{day}`; trial → `trial:{trials[trialId]?.runs ?? 0}`; homework → `homework@{errand.createdOn}`; river → `river:buy-rod` / `river:try`. `hasNewQuest` stays exported and unchanged.

Guidance:

- Build the keys from `quests(p, day).filter((e) => e.state === "new")`, in that order, mapping each `id` to its key. Only `new` entries give keys; `doing`, `tomorrow` and `done` give none. Since `plant` is `new` only in `choose`, it yields `plant` then; that is fine (step 10's quiet gate keeps it from wiggling before the street opens).
- Derive the per-entry discriminators from the same data the rules use, not from status strings: `p.evidence.parkClosed` for park; for garden, whether any plot `needsWater(p.garden, plot, day, gardenRain(p, day))` (water) else ripe — exactly the precedence `gardenCare` uses (consider extracting a tiny shared helper so the two cannot drift); `p.trials[trialId]?.runs ?? 0`; `p.errand!.createdOn` (homework is `new` only with an open errand); `riverQuestState(p)` (`"buy-rod" | "try"` when `new`).
- `unseenKeys`: `attentionKeys(p, day).filter((k) => !seen.has(k))` with `seen = new Set(p.guide?.notebookSeen ?? [])`.
- `questCopy.intro = { lines: [N1, N2, N3], ok: "わかった" }` with ruby via `ruby()`. `quests.ts` is already in `copyFiles`.
- Leave `hasNewQuest` and its tests as they are.
- **Exclusions:** no DOM, no save writes, no changes to quest rules, titles, statuses or order.

## 5. Verification

Test-first in `src/quests.test.ts` (Vitest, environment `node`), using the existing fixtures (`currentSaves` in `src/test-support/fixtures/saves.ts`, `gardens.ts`), explicit `day` numbers and `newProgress`. Record a red run before green.

- One key per `new` entry, in list order; a save with only `tomorrow`/`done`/`doing` entries gives `[]`.
- Story beats: `mugi` (new before meeting Mugi), `plant` (opening `choose`), `sprout`, `paint`, `studio`, `shop` each give their id.
- Per-day keys: brush gives `brush@D` on day D and `brush@D+1` on D+1 (cards remaining both days); memo gives `memo@D`; garden gives `garden@D:water` with a thirsty plot, `garden@D:ripe` with only a ripe one, and `:water` when both.
- Park: `park:1` before `evidence.parkClosed`, `park:2` after (with the second notice `new`).
- Trial: `trial:0` before any run; `trial:1` once a failed run is retryable.
- Homework: `homework@{createdOn}`; a new errand with a later `createdOn` gives a different key.
- River: `river:buy-rod` with no rod, `river:try` with a rod; none once `done` or `hidden`.
- `unseenKeys` subtracts `guide.notebookSeen`; absent `guide` → equals `attentionKeys`; stale seen keys not in the current set are ignored.
- `hasNewQuest` tests unchanged and green.
- Copy: `questCopy.intro` plain text equals N1–N4 exactly; every kanji has ruby; the copy check passes.

Commands (through runlog, label `natural-play 09 engineer`):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 09 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 09 engineer" --timeout 300 -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 09 engineer" --timeout 300 -- npm run content:check
```

No browser check: nothing visible changes in this step.

**Shared constraints that apply here:** pure modules import no DOM and no `main.ts`; `saveVersion` stays 8 and this step writes no save; tests use explicit days and seeds, fixtures built from the game's own actions; no copy run of 6+ hiragana unless allow-listed; no pup lines. Work in `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play` on branch `natural-play`; never use port 4173; engineers do not push.

## 6. Completion criteria

- [ ] `attentionKeys`, `unseenKeys` and `questCopy.intro` exported from `src/quests.ts` exactly as C9.
- [ ] Every test in §5 written red first, then green.
- [ ] `npm test`, `npm run check`, `npm run content:check` green (runlog IDs recorded).
- [ ] Only `src/quests.ts` and `src/quests.test.ts` changed (plus this task file's record and the index status).
- [ ] One commit `Natural play 09: Attention keys and the 手帳 intro copy`, no attribution trailers.
- [ ] Index row 09 updated with status and commit hash; a log.md line added.

## 7. Execution record


Engineer (sonnet). Tests first in `src/quests.test.ts` ("attention keys"): red run #2327 (11 failed, exports missing). Green: `attentionKeys`, `unseenKeys`, `questCopy.intro` in `src/quests.ts`; the garden water-versus-ripe precedence is shared with `gardenCare` through `thirstyPlots` and `anyRipe`, so the key and the status cannot drift. Targeted run #2328 72 passed. Pre-commit `npm test` #2329 (1838 passed), `check` #2330, `content:check` #2331; final runs at the committed head are in the step report. No browser check (nothing visible). No deviations. Step 10: `questCopy.intro.lines` are three ruby-HTML strings and `ok` is plain "わかった"; `plant` yields a key while `new` (step 10's quiet gate must keep it from wiggling before the street opens).

Review round 1 (sonnet reviewer): clean; refactor accepted. Nit fixed: the homework key falls back to the id when no errand is open instead of printing "undefined" (invariant unreachable through `quests`).
