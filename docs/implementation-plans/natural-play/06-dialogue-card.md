# Step 06: Dialogue card with a 先生 speaker

[Plan index](index.md) · [Design](../../designs/natural-play.md) §2.1 (R10, R17), §4.7, §4.10 (Dialogue), §5.4, §5.7, Appendix A.2 (S0–S7) · [Feature record](../../features/natural-play.md)

**Intricate: no.** Suggested tier: engineer sonnet, reviewer sonnet. Pattern-following refactor of a 28-line pure module with a byte-identical characterization test.

## 1. Identity and objective

**Step 06: Dialogue card with a 先生 speaker.** Generalise Mugi's greeting card (`greetingCard` in `src/dialogue.ts`) into `dialogueCard(script, index, opts)` that draws any script of lines by `mugi`, `pup` or `teacher`, and add 先生's six-page first-visit script (`teacherIntro`, S1–S6) and its labels (`teacherCopy`). `greetingCard` becomes a thin wrapper whose output is **byte-identical** to today's. The `teacher` speaker plays no sound.

After this step nothing visible changes: Mugi's greeting renders exactly as before, and nothing draws the 先生 script yet. Step 07 mounts it in the 習字 desk.

## 2. Requirements and context

Restated from the design:

- **R10 First-visit scene** (the part this step serves). The first time the desk opens on a save with no 習字 work, 先生 speaks six short pages in the dialogue-card style before the first card. They cover what the desk is for, the daily new kanji, ranks D→S, tracing up to C, どんぐり and the 字の 壁. It can be paged through or skipped with >>. (Showing it, the flag and the save are step 07.)
- **§4.7 pages.** 1 what the class is for; 2 5 new kanji a day, and old ones come back; 3 good writing raises a kanji's rank, from D up to S (with the ladder, drawn by step 07 through `illustration`); 4 tracing counts up to C, and from B you write on your own; 5 どんぐり come from writing, and the 字の 壁 shows every kanji; 6 「さあ、書いてみよう！」. Next labels: 次へ on pages 1–5; 「はじめる」 on page 6, or 戻る in a replay.
- **§5.4 Dialogue generalisation.** Speakers `mugi`, `pup`, `teacher`. 先生's nameplate is 「先生」 (ruby). The Mugi `dialogue-page` button keeps `data-action="dialogue-next"`. The desk's panel uses its own actions, `shuji-intro-next` and `shuji-intro-skip`, so Mugi's greeting handler does not see them. `dialogue-sound.ts` maps `teacher` to the existing voice blip, or to none if it has no teacher voice.
- **§4.10 Dialogue a11y.** One button per page; the >> skip labelled 「会話を スキップ」.
- **R17 Copy.** All new copy is Appendix A, copied exactly, with ruby on every kanji through `ruby()`. Copy lives in `dialogue.ts` (§5.7), which is already in `copyFiles`.
- **PD5 (planner default).** There is no teacher voice, so the `teacher` cue plays nothing; no new notes are added.

**Appendix A.2 copy (ruby written 字(よみ); write each with `ruby()`):**

| Key | Where | Copy |
| --- | --- | --- |
| S0 | nameplate (`teacherCopy.name`) | 先生(せんせい) |
| S1 | page 1 | ようこそ、習字(しゅうじ)の 教室(きょうしつ)へ。毎日(まいにち) 少(すこ)しずつ、字(じ)を 書(か)いて 覚(おぼ)えようね。 |
| S2 | page 2 | 新(あたら)しい 字(じ)は 1日(にち) 5つ。前(まえ)に 書(か)いた 字(じ)も、また 出(で)てくるよ。 |
| S3 | page 3 (ladder shown) | 上手(じょうず)に 書(か)けると、字(じ)の ランクが 上(あ)がるよ。D から 始(はじ)まって、一番(いちばん) 上(うえ)は S！ |
| S4 | page 4 | なぞって 書(か)くのは C まで。B からは、自分(じぶん)の 力(ちから)で 書(か)いてね。 |
| S5 | page 5 | どんぐりも、書(か)くと 増(ふ)えるよ。書(か)いた 字(じ)は 「字(じ)の 壁(かべ)」で 見(み)られるよ。 |
| S6 | page 6 | さあ、書(か)いてみよう！ |
| S7 | last-page button (`teacherCopy.start`) | はじめる |
| — | replay last-page button (`teacherCopy.back`) | 戻(もど)る (the existing greeting replay label) |

S8 (the 手帳 replay button) is step 07's and lives in `index.html` (PD14); do not add it here.

## 3. Dependencies and prerequisites

- **Depends on:** step 01 only in sequence (nothing in this step reads `guide`). **Safe parallel:** this step touches only `src/dialogue.ts`, `src/dialogue-sound.ts` and their tests (`src/dialogue.test.ts`, `src/dialogue-sound.test.ts`), so it may run alongside steps 02–05 once 01 is done. Do **not** edit `garden-view.ts`, `main.ts`, `brush-desk.ts` or any other file (the one exception: a type import in `main.ts` or `garden-view.ts` that must change to compile; record it).
- **Existing code (inspected at `8a90822`):**
  - `src/dialogue.ts`: `export type Speaker = "mugi" | "pup"`; `mugiGreeting` (4 lines, `as const satisfies readonly { speaker: Speaker; line: string }[]`); `greetingCard(index, replaying, pupLabel)` returns:
    ```html
    <div class="mugi-dialogue">
        <button type="button" class="dialogue-page" data-action="dialogue-next" data-speaker="${speaker}">
          <span class="dialogue-name">${speaker === "mugi" ? "むぎ" : pupLabel}</span>
          <span class="dialogue-line">「${line}」</span>
          <span class="dialogue-next">${next} <span aria-hidden="true">›</span></span>
        </button>
        <div class="dialogue-footer"><button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;</button></div>
      </div>
    ```
    where `next` is `次(つぎ)へ` on non-last pages and, on the last page, `戻(もど)る` when replaying, else `種(たね)を 選(えら)ぶ`. (Exact whitespace is whatever the template literal holds today: the characterization test, not this excerpt, is the reference.)
  - Consumers: `src/garden-view.ts` (`greetingCard`), `src/main.ts` (`greetingCard`, `mugiGreeting[index].speaker` passed to `playSpeaker`), `src/dialogue-sound.ts` (`import type { Speaker }`; `type Cue = Speaker | "seed" | MinigameCue | ToyId | RiverCue`; `const notes: Record<NoteCue, readonly number[]>` with `mugi` and `pup` entries). Widening `Speaker` to include `teacher` makes `notes` miss a key; handle it (PD5) rather than adding a tone.
  - Tests: `src/dialogue.test.ts` (nameplate, skip button markup), `src/dialogue-sound.test.ts` (`cueNotes`, `drumHits`, `cueIfSound`, `makeDialogueSound`).

## 4. Scope and implementation guidance

**Contract C6 (copy unchanged from the index):**

```ts
export type Speaker = "mugi" | "pup" | "teacher";
export interface Line { speaker: Speaker; line: string }
export const mugiGreeting: readonly Line[];             // unchanged content
export const teacherIntro: readonly Line[];             // S1–S6, all speaker "teacher", ruby HTML
export const teacherCopy: { name: string; start: string; back: string };  // S0 先生(せんせい), S7 はじめる, 戻(もど)る
export interface DialogueOpts {
  last: string;                                  // the last page's next label
  pupLabel: string;                              // the pup's nameplate
  illustration?: string;                         // HTML inserted (aria-hidden) above the line
  actions?: { next: string; skip: string };      // data-action values; default "dialogue-next" / "dialogue-skip"
}
export function dialogueCard(script: readonly Line[], index: number, opts: DialogueOpts): string;
export function greetingCard(index: number, replaying: boolean, pupLabel: string): string;  // byte-identical output to today
```

Nameplates: mugi むぎ, pup `pupLabel`, teacher `teacherCopy.name`. Non-last pages say `次(つぎ)へ`. `data-speaker` carries the speaker. The skip button keeps `aria-label="会話を スキップ"` and `>>`. `dialogue-sound.ts`: the `teacher` cue plays nothing (PD5).

Guidance:

- `dialogueCard` produces the same structure as today's greeting card, with the `data-action` values from `opts.actions` (default `dialogue-next` / `dialogue-skip`) and, when `opts.illustration` is given, an element wrapping it with `aria-hidden="true"` placed inside the page button above `.dialogue-line` (engineer's choice of element and class, e.g. `<span class="dialogue-illustration" aria-hidden="true">`). With no illustration, no extra markup at all (this is what keeps `greetingCard` byte-identical).
- `greetingCard(index, replaying, pupLabel)` = `dialogueCard(mugiGreeting, index, { last: replaying ? 戻(もど)る : 種(たね)を 選(えら)ぶ, pupLabel })`. Keep `mugiGreeting`'s content and its `speaker` literal types usable by `main.ts` (`mugiGreeting[index].speaker` must still type as `Speaker`).
- `teacherIntro`: six `{ speaker: "teacher", line }` entries, S1–S6 exactly, ruby through `ruby()`. Half-width numerals in S2 (`1日`, `5つ`). The card wraps each line in 「」 as today.
- `teacherCopy`: `{ name: ruby("先生", "せんせい"), start: "はじめる", back: `${ruby("戻", "もど")}る` }`.
- The outer wrapper keeps the class `mugi-dialogue` for every speaker (step 07 reuses the existing CSS); do not rename it.
- `dialogue-sound.ts`: make `teacher` a valid `Cue` that plays nothing (for example, return early in `play` for `"teacher"`, and exclude it from `NoteCue`). Do not add notes. `cueNotes` keeps its current keys.
- Exclusions: no CSS, no DOM wiring, no `index.html`, no desk changes (step 07), no change to Mugi's copy.

## 5. Verification

Test-first. Record a red run before the green run.

1. **Characterization first (before touching `dialogue.ts`).** In `src/dialogue.test.ts`, capture today's `greetingCard(i, r, label)` output for every `i` in `0..3` × `r` in `{false, true}` (with a fixed pup label, plus one run with a ruby-HTML label like the existing `named("ハナ")` helper) as inline expected strings or a vitest inline snapshot, and run it green on the unchanged code. It must stay green, unedited, after the refactor.
2. **New tests (red, then green):**
   - `dialogueCard(teacherIntro, i, { last: teacherCopy.start, pupLabel })`: nameplate is `teacherCopy.name` (plain text 先生); `data-speaker="teacher"`; pages 0–4 show 次へ, page 5 shows はじめる; with `last: teacherCopy.back`, page 5 shows 戻る.
   - Custom actions: `actions: { next: "shuji-intro-next", skip: "shuji-intro-skip" }` puts those values on the page and skip buttons and no `dialogue-next`/`dialogue-skip` appears; the skip button still has `aria-label="会話を スキップ"` and `&gt;&gt;`.
   - `illustration`: the given HTML appears inside an `aria-hidden="true"` element before `.dialogue-line`; absent when not given.
   - `teacherIntro` has 6 lines, every speaker `teacher`, and the plain text (rt and tags stripped) of each equals S1–S6 exactly; no kanji appears outside `<ruby>` (use the `bare` helper pattern from `garden-view.test.ts`).
   - `dialogue-sound.test.ts`: playing `teacher` schedules no oscillator (stub `AudioContext` as the existing tests do) and `cueNotes` has no `teacher` key.
3. **Commands** (each through runlog, label `natural-play 06 engineer`):
   - `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "natural-play 06 engineer" --timeout 300 -- npm test` (copy check included: `src/dialogue.ts` is already in `copyFiles`; S1–S6 have no 6+ hiragana run)
   - `… --timeout 300 -- npm run check`
   - `… --timeout 300 -- npm run content:check`
4. **Browser check: none in this step.** Nothing new is drawn, and the greeting's unchanged markup is proven by the characterization test. Step 07 browser-checks the 先生 scene; step 11 re-checks Mugi's greeting.

Shared constraints that apply here: Vitest in environment `node`, tests beside the code, no `Math.random`; ruby through `ruby()` only (`src/ruby-aria.test.ts`); no 6+ hiragana run; no pup line is added (`pup-voice.test.ts` needs nothing); verbose commands through runlog; work in `/Users/ryan/personal/kanji-yokochou/.claude/worktrees/natural-play` on branch `natural-play`.

## 6. Completion criteria

- [ ] Characterization test of `greetingCard` (all indexes × replaying) written and green before the refactor, unchanged and green after.
- [ ] `dialogueCard`, `teacherIntro`, `teacherCopy`, `Line`, `DialogueOpts` and the widened `Speaker` exported exactly as C6.
- [ ] `teacher` cue silent; no new notes.
- [ ] `npm test`, `npm run check`, `npm run content:check` green (runlog IDs recorded below, with the red run).
- [ ] One commit `Natural play 06: Dialogue card with a 先生 speaker` on `natural-play`, no attribution trailers, touching only `src/dialogue.ts`, `src/dialogue-sound.ts`, `src/dialogue.test.ts`, `src/dialogue-sound.test.ts` (plus `src/main.ts` or `src/garden-view.ts` only if a type import must change; say so).
- [ ] Index row 06 status and commit hash updated; deviations recorded below.

## 7. Execution record

Characterization of `greetingCard` (indexes 0-3 x replaying, plain and ruby pup label) is two vitest inline snapshots written on the unchanged code (green, runlog 2281/2282) and untouched by the refactor. Red run for the new tests: runlog 2283 (6 failed). Green after implementing; one test-only fix (my "no dialogue-next" assertion matched the `dialogue-next` class; now checks `data-action`). Final test/check/content:check ids are in the step's report (clean tree at the commit).

- `dialogueCard` illustration element: `<span class="dialogue-illustration" aria-hidden="true">` inside the page button between nameplate and line; step 07 needs CSS for `.dialogue-illustration`.
- `teacher` cue returns early in `play` and is excluded from `NoteCue`; `cueNotes` unchanged.
- No deviations; only the four files named plus plan docs changed.

**Review round 1 (reviewer sonnet, clean; runlog #2291 test 1800, #2292 check, #2293 content:check at `ad8a28f`).** Found: stray blank lines before `greetingCard` in `src/dialogue.ts`. Fixed; no disputes.
