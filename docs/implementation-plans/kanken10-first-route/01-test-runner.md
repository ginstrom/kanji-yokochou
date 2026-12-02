# Step 01: Test runner

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 01 — Test runner.** Add a minimal unit test runner (Vitest) with an `npm test` script, an in-memory `Storage` helper for tests, and two small tests that prove the runner works. Every later step writes its tests first against this setup.

## 2. Requirements and context

- The project currently has only `npm run check` (`tsc --noEmit`) and `npm run build` (check + `vite build`). There is no unit runner. Older regressions are untracked Node scripts under `.git/orchestrator/` that load TS via Vite `ssrLoadModule` with `node:assert`; they are reference only and are not changed here.
- The design's verification (§7) calls for pure tests of migrations, trial transitions, evidence rules and `quests(progress, day)`. The plan replaces the design's `.git/orchestrator/trial-regressions.mjs` with tracked Vitest tests (index Q13).
- No requirement ID is satisfied directly; this step enables test-first work for R1–R16 and AC1–AC8.

Shared constraints that apply here:

- Tests live beside the code as `src/**/*.test.ts`, import `describe`, `it`, `expect` from `"vitest"`, and must pass `npm run check` (tsconfig `include: ["src"]`, `strict`, `types: ["vite/client"]`).
- Tests never use real browser storage; they use `memoryStorage()` and pass explicit `day` numbers (no wall clock).
- Pure modules import no DOM or assets.
- Verbose commands run through runlog (section 5). One commit for the step, message `Step 01: Test runner`. Do not push.

## 3. Dependencies and prerequisites

- None. Starts from commit `73e9f7e` on `feature/kanken10-first-route`.
- Environment: Node `^20.19.0 || >=22.12.0` (`.nvmrc`), existing `vite@8.4.0`, `typescript@6.0.3`. Vitest `5.1.2` declares peer `vite: ^6.4.0 || ^7.0.0 || ^8.0.0`.

**Produces (contract C1, copied from the index):**

- `npm test` → `vitest run`. Vitest config uses the Node environment; tests are `src/**/*.test.ts` and import `describe`, `it`, `expect` from `"vitest"`.
- `src/test-support/memory-storage.ts`: `export function memoryStorage(initial?: Record<string, string>): Storage` (full `Storage` interface; `setItem` can be made to throw via an option `{ failWrites?: boolean }` passed as second arg).

So the signature is `memoryStorage(initial?: Record<string, string>, options?: { failWrites?: boolean }): Storage`.

## 4. Scope and implementation guidance

Files (all proposed unless noted):

| File | Change |
| --- | --- |
| `package.json` (existing) | Add devDependency `vitest` (`5.1.2`, or the newest 5.x whose peer range includes `vite@8.4.0`) and script `"test": "vitest run"`. Update `package-lock.json` via `npm install`. |
| `vitest.config.ts` (new, repo root) | `defineConfig` from `vitest/config`: `test: { environment: "node", include: ["src/**/*.test.ts"] }`. It sits outside `src`, so `tsc` ignores it. |
| `src/test-support/memory-storage.ts` (new) | `memoryStorage()` per C1. Implements `length`, `key(index)`, `getItem` (returns `null` when absent), `setItem` (stores `String(value)`; throws a `DOMException`-like `Error` named `QuotaExceededError` when `failWrites` is set), `removeItem`, `clear`. Insertion-ordered keys are fine. |
| `src/test-support/memory-storage.test.ts` (new) | Tests: seeded values readable; set/get/remove/clear/length/key behave like `Storage`; `getItem` of a missing key is `null`; `failWrites` makes `setItem` throw and leaves contents unchanged. |
| `src/reading.test.ts` (new) | Smoke test of the existing `scheduleReview` in `src/reading.ts`: hinted or retried → `{ due: day + 1, lastDay: day, streak: 0 }`; successive unaided days give intervals 1, 3, 7 and streak caps at 3; a same-day repeat returns the previous review unchanged. |

Guidance:

- Keep the config minimal: no jsdom/happy-dom, no coverage plugins, no globals (tests import from `"vitest"`).
- If `tsc` complains about Vitest types inside `src` test files, prefer explicit imports from `"vitest"` over adding global types; do not widen `tsconfig.json` `include`.
- Make sure `vite build` does not pick up test files (it only bundles what `index.html` imports, so no change is expected; confirm the build output).
- Excluded: no changes to source modules, no new regressions for other modules, no edits to `.git/orchestrator/` scripts.

## 5. Verification

Run from `/Users/ryan/personal/kanjimura`:

```sh
npm install
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "01 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "01 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "01 engineer" -- npm run build
```

Expected: `npm test` runs the two new test files and passes; deliberately breaking one assertion locally makes `npm test` exit non-zero (check once, then revert). `npm run check` and `npm run build` pass, and `dist/` contains no test code.

## 6. Completion criteria

- [ ] `vitest` in `devDependencies`, lockfile updated, `npm test` script present.
- [ ] `vitest.config.ts` with Node environment and `src/**/*.test.ts` include.
- [ ] `src/test-support/memory-storage.ts` matches C1 exactly, with its own passing tests.
- [ ] `src/reading.test.ts` smoke tests `scheduleReview` and passes.
- [ ] `npm test`, `npm run check`, `npm run build` pass; runlog IDs recorded below.
- [ ] One commit `Step 01: Test runner`; index row 01 set to `done` with the commit hash.

## 7. Execution record

### Execution record (engineer)

- Installed `vitest@5.1.2` (exact pin, dev); peer `vite ^6.4||^7||^8` covers `vite@8.4.0`. Added script `test` = `vitest run`, `vitest.config.ts` (node env, `src/**/*.test.ts`).
- Red: `npm test` failed on the missing `./memory-storage` module (reading tests passed, 3). Green: 2 files, 7 tests pass.
- Broke an assertion once: `npm test` exited 1; reverted.
- Final runs (runlog): `npm test` #8 exit 0; `npm run check` #9 exit 0; `npm run build` #10 exit 0. `dist/` has no test code (grep for vitest/memoryStorage found nothing).
- No deviations. `memoryStorage(initial?, options?: { failWrites?: boolean })` throws an `Error` named `QuotaExceededError`. Later steps: `import { memoryStorage } from "./test-support/memory-storage"`.
