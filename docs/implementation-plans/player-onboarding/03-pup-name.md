# Step 03: Pup name model

[Plan index](index.md) · [Design](../../designs/player-onboarding.md) §2.1 (R2, R3, R7, R13), §2.4 (AC2, AC3), §4.1 (name slots), §5.2, §7 · [Feature record](../../features/player-onboarding.md)

**Intricate:** no (pure validation and rendering helpers, no save or state logic).

## 1. Identity and objective

**Step 03: Pup name model.** Add the pure module `src/pup-name.ts`: the `PupName` type, `validateName` (the design §5.2 rules and table, exactly), the HTML and plain-text renderers `pupName` and `pupNamePlain`, `escapeHtml`, the suggestions and the fallbacks. Nothing calls it yet. Step 04 uses `validateName` to validate `pup` in save v7; steps 05 and 06 render the name sheet and the name slots N1–N4 with it.

## 2. Requirements and context

Restated from the design:

- **R2 Validation.** The name is NFKC-normalised and trimmed. It allows hiragana, katakana, ー, 々, kanji (`\p{Script=Han}`) and Latin letters A–Z and a–z. It must be 1–8 characters (code points), with no spaces, digits, symbols or emoji. (The inline Japanese error messages and the IME rule belong to the sheet in step 05; this step only returns the error code.)
- **R3 Kanji names need a reading.** When the normalised name contains a kanji, a reading (hiragana or katakana, 1–12 characters, stored as hiragana) is required. The name is then shown as ruby (`ruby(name, reading)`). Kana and Latin names have no reading.
- **R7** The name never leaves the device: no network request, no `console` output, no playtest panel line carries it. It is escaped wherever it is rendered, even though the allowed characters cannot form markup. This module must not log.
- **R13** No screen reader reads furigana. Every `<rt>` comes from `ruby()` in `src/scenes.ts` (which emits `<rt aria-hidden="true">`); never write `<rt>` by hand. `src/ruby-aria.test.ts` already scans every non-test source file for a bare `<rt>`.
- **AC2** `validateName` returns the §5.2 table exactly (the sheet's error display is step 05).
- **AC3 (this step's part)** 「花子」 with reading 「ハナコ」 gives `{ name: "花子", reading: "はなこ" }`, and `pupName` renders `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>`; `pupNamePlain` gives the bare 「花子」 for attributes (the accessible name contains 「花子が」, never 「はなこ」).
- **Name slots (design §4.1, for context).** N1 move-in line and N3 nameplate use `pupName` (fallback 「こいぬ」); N2 `#move-in-stage` `aria-label` uses `pupNamePlain(p, "子犬")`; N4 手帳 heading uses `pupName` when a name is set. Copy rule §A.2: the name is inserted only through `pupName` (visible) or `pupNamePlain` (attributes), never with くん or ちゃん.
- **Suggestions (user decision Q4, provisional):** ハナ ・ コロ ・ タロウ. **Fallback (Q3):** 「こいぬ」, defensive only.

### Contract C4 (copied unchanged from the index)

```ts
export interface PupName { name: string; reading: string | null }   // reading: hiragana, only when name has kanji
export type NameError = "empty" | "long" | "chars" | "space" | "reading-needed" | "reading-chars" | "reading-long";
export type NameResult = { ok: true; value: PupName } | { ok: false; error: NameError };
export const maxNameLength = 8;          // code points
export const maxReadingLength = 12;      // code points
export const nameSuggestions = ["ハナ", "コロ", "タロウ"] as const;
export const fallbackName = "こいぬ";      // N1, N3 (and pupName's fallback)
export const fallbackStageName = "子犬";   // N2
export function hasKanji(rawName: string): boolean;                 // NFKC + trim, then /\p{Script=Han}/u
export function validateName(rawName: string, rawReading: string): NameResult;
export function escapeHtml(text: string): string;                   // & < > " '
export function pupName(p: { pup: PupName | null }): string;       // HTML: ruby(escapeHtml(name), escapeHtml(reading)) | escapeHtml(name) | "こいぬ"
export function pupNamePlain(p: { pup: PupName | null }, fallback?: "こいぬ" | "子犬"): string;  // bare name, else the fallback (default "こいぬ")
```

Validation order (design §5.2): `name = rawName.normalize("NFKC").trim()`; empty → `empty`; any whitespace → `space`; any code point outside `[\p{Script=Hiragana}\p{Script=Katakana}ー々\p{Script=Han}A-Za-z]` → `chars` (・ is not allowed); more than 8 code points → `long`. If the name contains `\p{Script=Han}`: reading = `rawReading.normalize("NFKC").trim()` with ァ–ヶ converted to hiragana (code point − 0x60; ー kept); empty → `reading-needed`; anything outside hiragana plus ー → `reading-chars`; more than 12 → `reading-long`. Otherwise `reading` is `null` and a typed reading is ignored.

**PD10 (planner default).** `pupNamePlain` needs two fallbacks (N2 「子犬」, N3-style attributes 「こいぬ」): it takes an optional `fallback` argument, default 「こいぬ」.

### Design §5.2 table (must hold exactly)

| Input (name / reading) | Result |
| --- | --- |
| `ハナ` / – | ok, `{ハナ, null}` |
| `ｺﾛ` / – | ok, `{コロ, null}` |
| `Ｒｙａｎ` / – | ok, `{Ryan, null}` |
| `花子` / `ハナコ` | ok, `{花子, はなこ}` |
| `花子` / `` | `reading-needed` |
| ` ` / – | `empty` |
| `ポチ たろう` | `space` |
| `ポチ2`, `<b>`, `🐶`, `ポチ・タ` | `chars` |
| `アレクサンダーくん` (9) | `long` |

NFKC folds full-width Latin to ASCII and half-width katakana to full-width. Hiragana and katakana iteration marks are in their scripts.

### Extra unit cases (design §7)

- katakana-to-hiragana readings (`花子` / `ハナコ` → `はなこ`; mixed `はナこ` → `はなこ`);
- `ー` kept in a reading (e.g. `太郎` / `タロー` → `たろー`);
- 8 versus 9 code points with surrogate-free kanji (8 kanji ok with a reading; 9 → `long`);
- a reading of 12 ok, 13 → `reading-long`; a reading with kanji or Latin → `reading-chars`;
- a reading typed for a kana or Latin name is ignored (`reading: null`);
- `pupName` / `pupNamePlain`: ruby with `aria-hidden`, escaping, and the fallback per slot (`pupName({ pup: null })` is 「こいぬ」; `pupNamePlain({ pup: null }, "子犬")` is 「子犬」; default 「こいぬ」).

## 3. Dependencies and prerequisites

- **None.** This step needs no earlier step and may run in parallel with steps 01 and 02 (it touches only the new files `src/pup-name.ts` and `src/pup-name.test.ts`).
- Existing code used: `ruby(base, reading)` from `src/scenes.ts` (emits `<ruby>{base}<rt aria-hidden="true">{reading}</rt></ruby>`; it does not escape, so escape before calling).
- `pupName` and `pupNamePlain` take the structural type `{ pup: PupName | null }`, so this step does not need save v7 (step 04 adds `pup` to `Progress`).
- Consumers: step 04 (`validCurrent` checks `pup` with `validateName(pup.name, pup.reading ?? "")` round-tripping to an equal value), step 05 (`hasKanji`, `validateName`, `NameError`, suggestions, `pupName`, `pupNamePlain(p, "子犬")` for N1/N2), step 06 (N3, N4, renamed status).

## 4. Scope and implementation guidance

Proposed new files: `src/pup-name.ts`, `src/pup-name.test.ts`.

- Implement exactly the C4 exports and the §5.2 order. Count code points with `[...s].length`, not `.length`.
- `hasKanji` normalises like `validateName` (NFKC + trim) before testing `/\p{Script=Han}/u`; the sheet uses it to show the 読み方 field. Note 々 is `Script=Han`, so a name with 々 needs a reading (consistent with `hasKanji`).
- Whitespace check: after trim, any `\s` (NFKC has already turned U+3000 into U+0020) gives `space`. A name of only spaces trims to empty and gives `empty`.
- Katakana to hiragana: ァ (U+30A1)–ヶ (U+30F6) → minus 0x60; ー (U+30FC) unchanged. Then the reading must match `^[\p{Script=Hiragana}ー]+$` (u flag).
- `escapeHtml` replaces `&`, `<`, `>`, `"`, `'` (`&amp; &lt; &gt; &quot; &#39;`). `pupName` escapes both name and reading before `ruby()`; `pupNamePlain` returns the bare (unescaped) name for use via `setAttribute` (document that callers must set attributes through the DOM, not by string concatenation; if a caller builds attribute HTML it must escape).
- Pure module: no DOM, no `main.ts`, no `console`, no network.
- Exclusions: no Japanese error copy (step 05 owns the §A.6 error strings), no `Progress` changes, no UI.

## 5. Verification

Test-first: write `src/pup-name.test.ts` covering every §5.2 row and the §7 extra cases above, run it red (module missing or stubbed), then implement and run green. Record both runs.

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 03 engineer" --timeout 300 -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "player-onboarding 03 engineer" --timeout 300 -- npm run check
```

Expected: all tests pass (baseline 1139 at `1fcab01`, plus the new ones, or the count left by steps 01–02 if they landed first); `npm run check` clean; `src/ruby-aria.test.ts` still passes (no bare `<rt>`). Add one assertion in `pup-name.test.ts` that every `<rt` in `pupName` output carries `aria-hidden="true"`. No browser QA: nothing is rendered yet.

## 6. Completion criteria

- [ ] `src/pup-name.ts` exports exactly the C4 contract (additional exports allowed, none renamed).
- [ ] Tests cover every §5.2 row and the §7 extra cases; red then green recorded with runlog IDs.
- [ ] `npm test` and `npm run check` pass.
- [ ] One commit `Step 03: Pup name model` on `main`; no push.
- [ ] Index row 03 set to `done` with the commit hash; evidence in the execution record below; anything cumulative in [log.md](log.md).

## 7. Execution record

Engineer record (commit `5793501`):

- Red: `npx vitest run src/pup-name.test.ts` failed, module missing (runlog #1436). Green: 29 tests passed (#1437).
- `npm test`: 1172 passed (1143 + 29) (#1438). `npm run check` clean (#1439). `ruby-aria.test.ts` passes within the full run.
- Exports are exactly C4; no additional exports. No deviations. No browser check (nothing rendered yet).
- For later steps: `pupNamePlain` returns the unescaped name (set via `setAttribute`); `pupName` escapes before `ruby()`. A half-width katakana reading is NFKC-folded before conversion to hiragana. A reading typed for a kana or Latin name is ignored (`reading: null`).

Review round 1 (reviewer sonnet): clean, no findings. Report `.git/orchestrator/reports/03-reviewer-1.md`; reruns #1443 (`npm test`, 1172 passed) and #1444 (`npm run check`).
