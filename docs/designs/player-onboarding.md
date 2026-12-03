# Player onboarding: naming the pup, choosing the starting 級, and the child-audience copy pass

## 1. Purpose and status

**Feature.** `player-onboarding`. Requests, scope and the user's verbatim notes are in the [feature record](../features/player-onboarding.md). The release plan that this feature prepares for is a separate document: [docs/release-plan.md](../release-plan.md).

**Problem.**

- The player's character has no name. The move-in screen says 「こいぬ、一級をめざす。」, and the dialogue nameplate calls the pup 「ぼく」. That label is gendered, but the vision speaks of the pup as "they".
- Every save starts at 10級. The vision promises that players can start at any available 級 and that onboarding asks where to start. Nothing in the code describes which 級 exist, which are playable, or which are free.
- About 150 lines of player-facing Japanese from before `minigame-progression` are still written in hiragana. These include the trial screens, the 手帳 quests, the park and paint results, the save messages and the hint glosses. They do not follow the kanji-with-furigana rules that the newer copy follows.
- The release (free 10級 and 9級 on iPhone and Android, with chapters added later) has no written plan.

**Outcome.**

- A new player names the pup in the first screen, picks a starting 級 when more than one is playable, and then sees the existing move-in story with their name in it.
- A player with an existing save is asked for a name once, can postpone, and can rename at any time from 手帳.
- A chapter registry says which 級 exist, which can be started, and how each is accessed. The picker and the release plan both read it.
- All player-facing copy follows one set of rules. The user reviews every new or changed string, and each is marked provisional until then.

**Status: ready for planning.** No question blocks implementation. §8 lists the non-blocking questions with the defaults this design assumes. One new user note, in the uncommitted `docs/feedback.md` ("Save format does not need to be backward-compatible yet. Please simplify the save logic with this in mind."), affects §5.4. The design works whichever way the coordinator settles it (§8 Q1).

**Baseline.** `main` at `87e58b5`. HEAD is now `ca4a7a9`, which only adds `docs/competitor-analysis.md`. 1139 tests pass (runlog #1413).

**Delivery slices** (each is planned and verified on its own):

| Slice | Name | What the player gets |
| --- | --- | --- |
| 1 | `naming` | Name sheet at the start, name in the move-in, the nameplate and the 手帳 heading, a one-time ask for existing saves, rename from 手帳. Save v7. |
| 2 | `start-grade` | Chapter registry, `GradeId`, and the starting-級 picker, shown only when two or more 級 can be started. Today it is skipped. |
| 3 | `copy-pass` | Every pre-existing hiragana string rewritten under §A rules. Old → new table for the user's review. |
| Later | `tobikyu` | 飛び級 and "try one level down" suggestions (§4.4). Not planned in this feature. |

## 2. Requirements and scope

### 2.1 Functional requirements

**Slice 1: naming**

| ID | Requirement |
| --- | --- |
| R1 | A brand-new save opens on a **name sheet** before the move-in screen: a heading, one text field, three suggested names as buttons, and **決める**. 決める is disabled until the field holds a valid name. A new player cannot skip the sheet, but a suggestion makes naming one tap. |
| R2 | **Validation** (§5.2). The name is NFKC-normalised and trimmed. It allows hiragana, katakana, ー, 々, kanji (`\p{Script=Han}`) and Latin letters A–Z and a–z. It must be 1–8 characters (code points), with no spaces, digits, symbols or emoji. Errors are shown inline in Japanese. Validation runs on submit and on `input` after composition ends; it never runs during IME composition. |
| R3 | **Kanji names need a reading.** When the normalised name contains a kanji, a second field, 読み方 (hiragana or katakana, 1–12 characters, stored as hiragana), appears and is required. The name is then shown as ruby (`ruby(name, reading)`) under the furigana setting. Kana and Latin names have no reading. |
| R4 | **Where the name appears** (slots N1–N4, §4.1). When no name is set, each slot shows the fallback in §4.1. Other copy may keep 「きみ」. |
| R5 | **Existing saves.** A save that has passed the move-in (`introSeen`) but has no name sees the name sheet once, on its next load, with an extra **あとで** button. After 決める or あとで the sheet never opens on its own again. A save that has not passed the move-in is treated as a new player (R1). |
| R6 | **Rename.** 手帳 → 思い出 has a **名前を 変える** button. It opens the same sheet, prefilled, with **やめる** in place of あとで. A rename changes only the name and its reading. |
| R7 | The name never leaves the device: no network request carries it, and it is not written to logs or to the playtest panel. It is escaped wherever it is rendered, even though the allowed characters cannot form markup. |

**Slice 2: starting 級**

| ID | Requirement |
| --- | --- |
| R8 | A **chapter registry** lists the twelve 級 in order (10, 9, 8, 7, 6, 5, 4, 3, 準2, 2, 準1, 1). Each entry has a status (`startable`, `street-only` or `coming`), an access rule (`free` or a product ID) and its display facts. At this revision, 10級 is `startable` and free. 9級 is `street-only` and free: the paint studio exists, but there is no 9級 kanji ledger, trial or practice. Every other 級 is `coming`. |
| R9 | After the name sheet, a brand-new player sees the **級 picker** only when two or more 級 are startable and accessible. Otherwise it is skipped and the start is 10級. Each option reads 「{n}級の 漢字」 with a second line giving the school year and the number of new kanji. A footer says that other 級 are in preparation. |
| R10 | Choosing a 級 sets `start`, `studyGrade` and `chapter` to it. It grants no badge and no reward for lower 級. The opening story (Mugi, the garden, the 習字 invitation) plays the same for every start. |
| R11 | Grades are stored as `GradeId` strings. The save validator accepts all twelve, so a later chapter does not need a new grade encoding. |

**Slice 3: copy pass**

| ID | Requirement |
| --- | --- |
| R12 | Every player-facing string in the files listed in §4.3 is reviewed against §A rules and rewritten where it breaks them. The result is an old → new table (appendix B, produced by the plan's copy step), and every row is `provisional`. Learning content (scene notes, practice and trial items, answer choices) is out of scope (§A.3). |
| R13 | No screen reader reads furigana, including in new copy and in the player's name. Every `<rt>` is emitted by `ruby()` with `aria-hidden="true"`. `aria-label`, `title` and `alt` text use bare kanji. The existing `ruby-aria.test.ts` covers the new files. |
| R14 | The open review items carried over from `minigame-progression` are listed in appendix B's header for the same review sitting: the Japanese review of its provisional copy, and the homophone neighbours on write cards (§4.3). |

**Release plan**

| ID | Requirement |
| --- | --- |
| R15 | `docs/release-plan.md` covers the launch scope, packaging options with a recommendation, store and children's-policy requirements, trademark use, how chapters are added (free or paid), and which code contracts must hold for that. This design depends on it only through the registry (R8) and `GradeId` (R11). |

### 2.2 Quality constraints

- The layout works at 320 × 568 and 390 × 844, portrait, with no horizontal scroll. Tap targets are at least 44 × 44 px. The text field has a 16 px or larger font, so iOS does not zoom the page.
- The name field uses `autocomplete="off"`, `autocapitalize="off"`, `spellcheck="false"`, `enterkeyhint="done"` and `lang="ja"`. Enter submits only when 決める is enabled and composition has ended (`isComposing` false).
- The sheet's heading takes focus when it opens. Errors go in a `role="status"` line tied to the field with `aria-describedby`. Under `prefers-reduced-motion`, the sheet appears without animation.
- Saving uses the existing single `saveUnlessBehind` write per action. Naming and choosing a grade are not progress for `isBehind` (§6).
- All copy follows §A, and every new string is `provisional`.

### 2.3 Non-goals

- Changing the study 級 after onboarding, a placement test, and 飛び級. These belong to the later `tobikyu` step (§4.4).
- Any 9級 curriculum: ledger, items, trial, wall or scheduler filter. That is the `grade-9-chapter` feature in the release plan. It needs its own architecture brief, because `Kanji10` and `KanjiSkill` are 10級-only today.
- Purchases, entitlements and the native shell (release plan).
- A profanity filter. The name is local and never shared (§6).
- A text-only mode without kanji, and per-kanji ruby (ruby only on kanji the child has not yet learned). §A.4 records this as a later option.
- Rewriting learning content.

### 2.4 Acceptance criteria

| AC | Covers | Criterion |
| --- | --- | --- |
| AC1 | R1, R4 | A fresh save shows the name sheet, not the move-in. Tapping 「ハナ」 fills the field, and 決める shows the move-in with 「ハナ、一級をめざす。」. Mugi's dialogue nameplate on the pup's line reads ハナ, and the 手帳 heading reads 「ハナの 漢字手帳」. Reloading at any point after 決める resumes past the name sheet. |
| AC2 | R2 | `validateName` returns the table in §5.2 exactly. The sheet shows the matching error for each rejected input, and 決める stays disabled. |
| AC3 | R3, R13 | Entering 「花子」 reveals 読み方, and 決める stays disabled until 「はなこ」 is entered. Move-in renders `<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>、…`. With furigana off, the reading is hidden. The accessible name of the move-in stage contains 「花子が」, not 「はなこ」. |
| AC4 | R5 | A v6 fixture with `introSeen: true` loads as v7 with `pup: null`, and the sheet shows once with あとで. After あとで, reloads and day changes never show it again, and slot fallbacks show. A v6 fixture with `introSeen: false` shows the sheet without あとで. |
| AC5 | R6 | From 手帳, 名前を 変える opens the sheet prefilled. やめる leaves the save byte-identical. 決める with 「コロ」 updates N1–N4 without a reload. |
| AC6 | R8–R10 | With the shipped registry, a new player goes name → move-in, and the save has `start: "10"`, `studyGrade: "10"`, `chapter: "10"`. With a fixture registry where 9級 is startable, the picker lists 10級 and 9級. Choosing 9級 stores `"9"` in all three fields and no badge or grant. |
| AC7 | R11 | v1–v6 fixtures (every garden stage, a passed collar with chapter 9, an active trial) migrate to v7 with every listed field unchanged except `chapter` and `studyGrade`, which become strings. `isBehind` gives the same answers on the migrated fixtures as on their v6 originals. A v6 page refuses to write over a v7 save (`refuseNewerSave`). |
| AC8 | R12–R14 | Appendix B lists every changed string, old → new. `ruby-aria.test.ts` passes, and a new check finds no hiragana-only sentence of 6 or more characters outside the allow-list in the §4.3 files. The browser pass in §7 shows no line wrapping that hides a button at 320 px, with furigana on and off. |

## 3. Current system (inspected)

- **Start of play.** [`index.html`](../../index.html) has `#move-in` with `#move-in-stage` (`role="img"`, `aria-label="はちまきをした こいぬが にもつを はこんでくる"`), the line 「こいぬ、一級をめざす。」, the promise, and 「むぎの畑へ」. [`src/main.ts`](../../src/main.ts) shows it while `!progress.introSeen || replayingMoveIn`, and the continue button sets `introSeen = true` and goes to the garden. 手帳 has 「引っ越しを見る」 to replay it. These are the only two uses of こいぬ.
- **Dialogue.** [`src/dialogue.ts`](../../src/dialogue.ts) `greetingCard` labels the pup's lines 「ぼく」. The pup's one line is 「修行です！」.
- **Other second-person copy.** 「きみの じ」 in the trial result, 「きみの 畑」 in Mugi's delivered line ([`src/garden-view.ts`](../../src/garden-view.ts)), and 「きみの いえの 戸」 in the painter's first line. The painter's line also exists as learning content in [`src/curriculum-items.ts`](../../src/curriculum-items.ts) (`studioFirstVisit`).
- **Save.** [`src/progress.ts`](../../src/progress.ts) `saveVersion = 6`. The reader chain is v1 → … → v6. `studyGrade: 10` is a literal (v3 validation requires `=== 10`), and `chapter: Chapter` is `10 | 9` ([`src/street.ts`](../../src/street.ts)). `grantCollar` sets `chapter = 9` ([`src/trial.ts`](../../src/trial.ts)). `canVisit("studio")` is `chapter <= 9`. `isBehind` compares `stored.chapter < next.chapter`. `refuseNewerSave` stops an older page from overwriting a newer save. Unknown top-level keys survive a v6 read, but a string `studyGrade` would make a v6 page reject the save.
- **Grades.** No registry exists. `rankLabel(n)` renders 「{n}級」 ([`src/neighborhood.ts`](../../src/neighborhood.ts)). The curriculum is 10級-only: `kanji10`, `Kanji10` and ``KanjiSkill = `${Kanji10}:${Task}` `` in [`src/curriculum.ts`](../../src/curriculum.ts). The trial is `trial-k10-town` with badge `collar-10`. `?playtest&rank=9` previews the 9級 map.
- **Furigana.** `ruby()` in [`src/scenes.ts`](../../src/scenes.ts) emits `<rt aria-hidden="true">`. The global toggle adds `.furigana-off` (`rt { visibility: hidden }`). [`src/ruby-aria.test.ts`](../../src/ruby-aria.test.ts) forbids a bare `<rt>` in any source file and in `index.html`.
- **Write-card masking.** While a write card's answer is hidden, `createChromeMask` in `main.ts` masks the target kanji in the masthead, toolbar, 手帳 and dialogs (`maskTarget` turns a whole ruby word into its reading).
- **Copy rules.** [minigame-progression design §A](minigame-progression.md#a-copy-all-provisional) sets the rules for newer copy (natural kanji with ruby, simple at 10級, kana where children's books use kana, exceptions for write prompts, wall cells, attributes and native dialogs). Newer strings follow it. Older strings in `index.html`, `main.ts`, `quests.ts`, `trial-view.ts`, `neighborhood.ts`, `paint.ts` and `reading.ts` do not: for example 「つづきから あそべるよ。」, 「まちの おためしだよ。8もん あるけど…」 and 「たねは つちの なかで そだつよ。」.
- **Provisional marking.** UI copy is marked provisional by listing it in a design appendix (minigame-progression §A, §A.5) and in plan execution records for the user's review. Learning content carries `reviewStatus` in code, and `content:release-check` fails while any is `provisional`. UI copy has no code-level flag.
- **Tests.** Vitest runs in `node` (views are tested as HTML strings), alongside `npm run check`, `content:check`, and per-step Playwright QA scripts in `.git/orchestrator/` on Chromium and WebKit.

## 4. Proposed behaviour

### 4.1 Naming

**Flow for a new player.**

```
fresh save ─▶ name sheet ─決める─▶ [級 picker, if ≥ 2 startable] ─▶ move-in (with name) ─むぎの畑へ─▶ garden
                                                                       ▲ 手帳「引っ越しを見る」 replays it
```

**Name sheet** (`#onboarding`, a new `<section>` before `#move-in`; copy in §A.6):

- Heading 「はじめまして」 and the move-in pup art (hachimaki), small.
- Prompt 「この 子犬の 名前は？」.
- A text field labelled 「名前」, with hint text 「ひらがな・カタカナ・漢字・ローマ字で 8文字まで」.
- Three suggestion buttons: 「ハナ」「コロ」「タロウ」. A tap fills the field and moves focus to 決める.
- For a kanji name, a 「読み方（ひらがな）」 field appears below with its own hint.
- The error line, then 決める (primary). あとで (R5) or やめる (R6) appears below it as a quiet button.

**Name slots.**

| Slot | Where | With a name | Fallback (no name) |
| --- | --- | --- | --- |
| N1 | move-in line | 「{名前}、一級を めざす。」 | 「こいぬ、一級を めざす。」 |
| N2 | `#move-in-stage` `aria-label` | 「はちまきを した {名前}が 荷物を 運んでくる」 (bare kanji) | 「はちまきを した 子犬が 荷物を 運んでくる」 |
| N3 | dialogue nameplate on the pup's lines | 「{名前}」 | 「こいぬ」 (replaces 「ぼく」) |
| N4 | 手帳 heading | 「{名前}の 漢字手帳」 | 「漢字手帳」 (as today) |

`{名前}` is `ruby(name, reading)` when there is a reading and the escaped name otherwise. Other copy keeps 「きみ」. The painter's line stays as it is because it is also learning content (`studioFirstVisit`). New copy may use `{名前}`, but only through the `pupName` helper (§5.2).

**Masking.** During a write card, the 手帳 heading is inside the chrome mask. A kanji name containing the target kanji is shown as its reading, just like any other ruby word. A kanji name always has a reading (R3), so the mask always has kana to show.

**Existing saves (R5).** On load, `onboardingStep(p)` returns `"name-later"` when `introSeen && pup === null && notes.nameAsked === undefined`. The sheet opens over the current place. あとで sets `notes.nameAsked = day` and saves. 決める sets the name and `notes.nameAsked = day`.

**Rename (R6).** 名前を 変える sits in the 思い出 fold of 手帳, after 持ち物. It closes 手帳 and opens the sheet. やめる or 決める returns focus to 手帳's opener.

**はじめから (restart).** This makes a new save, so the full onboarding runs again.

### 4.2 Starting 級

**Registry** at this revision (`src/chapters.ts`, proposed):

| 級 | status | access | school year (display) | new kanji |
| --- | --- | --- | --- | --- |
| 10 | startable | free | 小学1年生 | 80 |
| 9 | street-only | free | 小学2年生 | 160 |
| 8 … 1 (incl. 準2, 準1) | coming | — | per the published table | per the published table |

`startable` means the 級 has a ledger, practice, a trial and its chapter's street content. `street-only` means its street content can be reached through the previous 級's collar, but it cannot be studied. School years and counts follow the official grade overview. The 4級 and higher entries say 「中学生」 and so on.

**Picker** (R9). It shows only when `startableGrades(registry, owned).length >= 2`:

- Heading 「どの 級から はじめる？」.
- One button per startable, accessible 級, in registry order: line 1 「{n}級の 漢字」, line 2 「{school year}で 習う {count}字」.
- Footer 「ほかの 級は 準備中だよ。」.
- No default is preselected, and a tap commits the choice.

When the picker is skipped, `start` is set to `"10"` together with the name.

**Choosing 9級 later (at launch).** `start = studyGrade = chapter = "9"`, with no `collar-10`. The street shows 9級 places from the start, and the 10級 trial stays available as optional practice. These behaviours belong to `grade-9-chapter`. This feature only stores the choice and keeps the invariant that a start grants nothing.

**Paid or unowned chapters** are not listed in the picker. The release plan adds them later as a separate "add a chapter" entry.

### 4.3 Copy pass

**Scope** (strings outside comments, test-only text and learning content; counts are lines without `ruby(` at `87e58b5`):

| File | ≈ lines | What |
| --- | ---: | --- |
| `src/trial-view.ts` | 35 | trial chrome: intro, buttons, result rows, stamps, pips label, 「かん字」 → 「漢字」. Item text excluded. |
| `src/main.ts` | 32 | save-status messages, park, paint, pond and review result lines, Mugi recap lines, raincoat, painter preview. `window.confirm` stays in kana (§A rule 4 of minigame-progression). |
| `src/quests.ts` | 29 | quest titles, chips, statuses, empty state |
| `index.html` | 27 | headings and labels in the move-in, the map, 手帳 (思い出, 見つけた もの, 先生の 手紙). The footer test buttons are excluded. |
| `src/reading.ts` | 10 | hint glosses (meaning lines) |
| `src/neighborhood.ts` | 10 | keepsake names and lines, 「あたらしい」 pin badge, collar stamp `alt`, map nav label |
| `src/paint.ts` | 7 | legends and `aria-label`s. Colour and count choice buttons stay kana (they are the answer choices of a reading task). |
| `toy-view`, `catalog`, `plot-board`, `garden-view`, `shop-view`, `inventory-view`, `balance-view`, `credits`, `play`, `grant-view`, `garden`, `choice-buttons`, `dialogue` | ≈ 70 | Check against §A. Most are names that §A keeps in kana (かかし, こて, どんぐり), so few should change. |

**Process.**

1. The copy step drafts appendix B (old → new, every row `provisional`) in this design.
2. It applies the changes and adds the hiragana-run check (AC8).
3. It updates any test that pins an old string.

**Carried review items** (R14), listed at the head of appendix B so that one review sitting covers them all:

- The provisional copy from minigame-progression §A.5 and plan C15, the step 23b toy lines, and the 「一日 一つ」 ruby at 320 px.
- The homophone neighbours on write cards, from step 13 of minigame-progression: ひと 一/人, ひ 火/日, き 気/木 and た 田/立, the 学/校 and 千 生 天 年 neighbours, and 八, which relies on a fact. The source is `content:check`'s homophone report. Any reworded prompt keeps the 10級 exam format (§A.3) and its `provisional` status.

This feature changes no prompt unless the review asks for it.

### 4.4 Later step: 飛び級 and level suggestions (separable)

This step is not built here. It is recorded so that the registry and save shapes already fit it.

- **Change study 級.** 手帳 gets 「級を 変える」, listing startable, accessible 級. Changing sets `studyGrade` only. Cards, ranks, badges and `chapter` are untouched. Kanji-keyed skills (`{kanji}:{task}`) are unique across 級 because the official table assigns each kanji to exactly one 級, so nothing needs migrating.
- **Placement check (飛び級).** When a player picks a 級 above 10 in the picker, they can take an optional short check: 5 to 8 fresh practice items drawn from the 級 below. A clear result confirms the choice. A weak result offers 「{n+1}級から はじめる？」 (one 級 easier). Practice items only, and nothing is graded toward a trial.
- **Mismatch suggestion.** The pure function `suggestGrade(p, day): { to: GradeId; why: "easy" | "hard" } | null` reads `learning` only, like the readiness hint. After about 20 graded first answers at the study 級, it suggests one 級 easier when the unaided rate is below a low threshold, or one harder when it is above a high one and the trial has been passed. The thresholds are set in playtest. The suggestion appears as a 手帳 line, never as a popup, and it never changes anything by itself.
- **Prerequisite.** At least two startable 級, which means `grade-9-chapter`.

## 5. Technical design

### 5.1 Files (all proposed)

| File | Slice | Change |
| --- | --- | --- |
| `src/pup-name.ts` | 1 | `validateName`, `validateReading`, `PupName`, `pupName(p)` (HTML for visible text), `pupNamePlain(p)` (for attributes), suggestions, fallback |
| `src/onboarding.ts` | 1–2 | `onboardingStep(p, registry, owned)`. `commitName(p, value, day)`, `postponeName(p, day)` and `commitStart(p, grade)` are pure mutations of `Progress`. |
| `src/onboarding-view.ts` | 1–2 | `mountOnboarding(section, deps)`: renders the sheet and the picker as HTML strings, handles IME-safe validation, and focus |
| `src/chapters.ts` | 2 | `grades`, `GradeId`, `gradeIndex`, `atLeast(a, b)`, `ChapterEntry`, `chapters` (the registry), `startableGrades`, `gradeLabel` (replaces `rankLabel`'s number argument) |
| `src/progress.ts` | 1–2 | v7 (§5.4) |
| `src/street.ts`, `src/trial.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts` | 2 | `Chapter` becomes `GradeId`. Comparisons go through `atLeast`/`gradeIndex`, and `grantCollar` sets `"9"`. |
| `src/dialogue.ts`, `index.html`, `src/neighborhood.ts`, `src/main.ts` | 1 | slots N1–N4, the 名前を 変える button, the `#onboarding` section |
| `src/copy-check.test.ts` | 3 | the hiragana-run check (AC8) with an explicit allow-list |
| files in §4.3 | 3 | copy changes |

### 5.2 Name model and validation

```ts
export interface PupName { name: string; reading: string | null } // reading: hiragana, only when name has kanji
export type NameResult =
  | { ok: true; value: PupName }
  | { ok: false; error: "empty" | "long" | "chars" | "space" | "reading-needed" | "reading-chars" | "reading-long" };
export function validateName(rawName: string, rawReading: string): NameResult;
```

1. `name = rawName.normalize("NFKC").trim()`. NFKC folds full-width Latin to ASCII and half-width katakana to full-width.
2. An empty name gives `empty`.
3. Any whitespace in the name gives `space`.
4. Any code point outside `[\p{Script=Hiragana}\p{Script=Katakana}ー々\p{Script=Han}A-Za-z]` gives `chars`. Hiragana and katakana iteration marks are in their scripts, and ・ is not allowed.
5. More than 8 code points gives `long`.
6. If the name contains `\p{Script=Han}`, the reading is required. Reading = `rawReading.normalize("NFKC").trim()`, with katakana converted to hiragana (code point − 0x60 for ァ–ヶ; ー is kept). Empty gives `reading-needed`. Anything outside hiragana plus ー gives `reading-chars`. More than 12 gives `reading-long`. Otherwise the reading is `null` and any typed reading is ignored.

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

`pupName(p)` returns `ruby(escape(name), escape(reading))` or `escape(name)`, or the fallback 「こいぬ」 when `p.pup` is null. `pupNamePlain(p)` returns the bare name, or 「子犬」 for N2 and 「こいぬ」 for N3 (§4.1 table). `escape` replaces `& < > " '` for defence in depth, even though rule 4 already excludes them.

### 5.3 Chapter registry

```ts
export const grades = ["10", "9", "8", "7", "6", "5", "4", "3", "準2", "2", "準1", "1"] as const;
export type GradeId = (typeof grades)[number];
export const gradeIndex = (g: GradeId) => grades.indexOf(g);         // 0 = 10級 … 11 = 1級
export const atLeast = (have: GradeId, need: GradeId) => gradeIndex(have) >= gradeIndex(need);
export interface ChapterEntry {
  grade: GradeId;
  status: "startable" | "street-only" | "coming";
  access: { kind: "free" } | { kind: "product"; productId: string };
  schoolYear: string;   // ruby HTML, e.g. 小学1年生
  newKanji: number;
}
export const chapters: readonly ChapterEntry[];
export function startableGrades(list: readonly ChapterEntry[], owned: ReadonlySet<string>): GradeId[];
```

- **Invariants.**
  - `chapters` has exactly one entry per grade, in `grades` order.
  - Every `startable` entry has content: a content check asserts that its ledger, items and trial exist. Today that is 10級 only.
  - A `free` entry's `startable` status never depends on `owned`.
- **Ownership.** `owned` is supplied by the caller. Today it is always the empty set. The release plan's entitlement store will provide it, and it is never saved in `Progress`.
- **Content loading.** The registry does not import chapter content. Content is loaded by the curriculum module for each grade, and `grade-9-chapter` decides that shape (release plan §5).

### 5.4 Save v7

```ts
interface Progress {
  version: 7;
  // … every v6 field, except:
  chapter: GradeId;            // was 10 | 9
  studyGrade: GradeId;         // was the literal 10
  pup: PupName | null;         // new; null = not named
  start: GradeId | null;       // new; null = onboarding not finished
  notes: { backPay: number | null; backPayIds?: GrantId[]; nameAsked?: number }; // nameAsked new
}
```

- **`upgradeToV7(v6)`:**
  - `version: 7`
  - `chapter: String(v6.chapter)`
  - `studyGrade: "10"`
  - `pup: null`
  - `start: v6.introSeen ? "10" : null`
  - `notes` unchanged (no `nameAsked`)
- **`newProgress`.** It ends with `upgradeToV7`, so a fresh save has `pup: null` and `start: null`.
- **Validation (`validV7`).** `validV6` with the two grade fields replaced by `grades.includes`. `pup` is null or `validateName(pup.name, pup.reading ?? "")` returns ok with the same value. `start` is null or a GradeId. `notes.nameAsked` is absent or a safe integer. A save that fails validation takes the existing `:unreadable` backup path.
- **`saveVersion = 7`.** This is required: a v6 page would reject a string `studyGrade` and back the save up as unreadable, so `refuseNewerSave` must stop it first.
- **If the user's 2026-12-04 save note leads to a simplified save chain first** (§8 Q1), v7 becomes "write v7 and treat older saves as new players". R5 and AC4 then apply only to playtest saves written before the simplification, and AC7 shrinks to v7 round-trips.

### 5.5 Onboarding state

```ts
type Step = "name" | "name-later" | "grade" | "move-in" | null;
function onboardingStep(p: Progress, registry, owned): Step {
  if (!p.introSeen) {
    if (p.pup === null) return "name";
    if (p.start === null) return startableGrades(registry, owned).length >= 2 ? "grade" : /* auto */ "move-in";
    return "move-in";
  }
  if (p.pup === null && p.notes.nameAsked === undefined) return "name-later";
  return null;
}
```

- **Writing `start`.** When the picker is skipped, `commitName` also sets `start = "10"`, `studyGrade = "10"` and `chapter = "10"`, so `start` is never null once a fresh player is past the name sheet.
- **Rendering.** `main.ts` `renderView` checks `onboardingStep` before its existing `opening` logic. `"name"` and `"grade"` show `#onboarding` and hide everything else. `"name-later"` shows the sheet as a modal `<dialog>` over the current view (the same sheet markup, with あとで). `"move-in"` keeps today's behaviour.
- **Saving.** Each commit calls `persist()` once.

### 5.6 Copy check (slice 3)

`copy-check.test.ts` scans the §4.3 source files for string literals and template text, after removing `ruby(…)` calls, tags and `${…}`. It fails on any run of 6 or more hiragana characters, ignoring spaces and punctuation, unless the run is on an allow-list. The allow-list covers §A "kana where children's books use kana" words and the kana-only exceptions: `confirm` text, write prompts, and answer choices. Each allow-list entry gives its reason. The check is a guard against regressions, not proof of good copy. The user's review is that proof.

## 6. Consequences

- **Compatibility.** v7 is one-way, as earlier versions are. The `:unreadable` backup stays. The `GradeId` change touches each `chapter` comparison (`canVisit`, `isBehind`, quests, the playtest preview), and tests pin each of them (AC7).
- **Two tabs.** The name, `start` and `nameAsked` are not progress. If two tabs rename, the last write wins. A stale tab that adopts the stored save also adopts its name. Naming in one tab while another shows the move-in can leave the second tab on the sheet until it reloads or adopts the stored save, which is acceptable. `isBehind` gets no new rule. `stored.chapter < next.chapter` becomes a `gradeIndex` comparison with the same meaning.
- **Privacy.** The name is the only personal-looking data the game stores. It stays in `localStorage` (on device in the native shell), with no network calls, analytics or logs. The release plan's privacy statements depend on this staying true. Children may type their own name, and that is fine for the same reason. A profanity filter is not needed while names are never shown to anyone else. If sharing is ever added, revisit this.
- **Accessibility.** The nameplate and N1 read the bare name. N2 is an attribute, so it uses the bare kanji. The furigana decision (rt never read) extends to the name.
- **Trademark.** Onboarding copy says 「{n}級の 漢字」 and never 漢検 or 漢字検定, following [vision.md](../vision.md) "Trademark usage". The promise line is unchanged.
- **Performance.** The changes are negligible: one new view module and a 12-entry table.
- **Rollback.** Slices 1 and 2 share v7, so ship them together or ship slice 1's v7 with `GradeId` included. Slice 3 is copy only and can be reverted on its own.

## 7. Verification

**Unit tests (Vitest, `node`).**

- `validateName`: the §5.2 table, plus katakana-to-hiragana readings, `ー` in a reading, and 8 versus 9 code points with surrogate-free kanji.
- `pupName` / `pupNamePlain`: ruby with `aria-hidden`, escaping, and fallbacks per slot.
- `onboardingStep`: every row of §5.5 with the shipped registry and a two-startable fixture registry.
- `commitName`, `postponeName` and `commitStart`: field effects, no grants or badges, and `start` never null after commitName with the shipped registry.
- `chapters`: one entry per grade in order, `atLeast`, `startableGrades` with and without `owned`, and the content check for `startable`.
- Migration: v1–v6 fixtures to v7 (AC7). `isBehind` parity on migrated fixtures. A v6 page refuses a v7 save.
- View HTML: the sheet in its new, later and rename modes, the picker with two options, and every `<rt>` hidden (extend `ruby-aria.test.ts` to these modules).
- Copy check (slice 3).

**Browser QA** (Playwright, mobile Chromium and WebKit, 320 × 568 and 390 × 844, furigana on and off, reduced motion on). On macOS, use `.git/orchestrator/awake.sh` for WebKit.

- A fresh save: suggestion tap, then typed kana (`insertText`), a kanji name with a reading, every error message, Enter during composition (simulate `compositionstart` and `compositionend`), reload after 決める, and the move-in, nameplate and 手帳 heading.
- A seeded v6 save with `introSeen`: the sheet appears once, あとで, reload, then no sheet. Rename from 手帳, focus return, and やめる with no write.
- A write card for 花 with the name 花子: the 手帳 heading shows はなこ while the answer is hidden.
- The picker, through a playtest-only fixture registry (`?playtest&picker`), which lists 9級 as startable for layout only. Choosing it in that mode shows 「テスト」 and saves nothing.
- The accessibility tree: the move-in stage name and the nameplate contain the bare name, and no `rt` text is exposed.
- After slice 3: walk the opening, park, paint, pond, review, trial (intro, items, result) and 手帳 at 320 px with furigana on and off. Check that no button text wraps out of view.
- `npm run check`, `npm test`, `npm run build` and `npm run content:check`.

**Playtest (phone).** Record how long naming takes, whether children type or tap a suggestion, which input method they use (kana or kanji), and whether a parent helps. After slice 3, ask a child to read three changed lines aloud with furigana on and note any stumbles.

## 8. Open questions and assumptions

**Open questions** (none block; the design assumes the recommendation):

| Q | Question | Recommendation | Affects |
| --- | --- | --- | --- |
| Q1 | The user's new note says backward-compatible saves are not needed yet. Should this feature still migrate v6 saves (R5, AC4, AC7), or should a separate "simplify save logic" task go first and let old saves reset? | Keep `upgradeToV7` (small, additive) unless the simplification task is scheduled first. The release plan makes compatibility mandatory from the first store build. | §5.4, AC4, AC7. Not the onboarding UI. |
| Q2 | Allow kanji names (with a required reading)? | Yes. Children often know how to type their own or a pet's kanji, and the reading keeps the ruby rule. The alternative is kana and Latin only, which is simpler but less natural. | R3 |
| Q3 | Fallback when a migrated player postpones naming: 「こいぬ」 or a suggested name? | 「こいぬ」: it is what they already know, and it is honest that no name was chosen. | §4.1 slots |
| Q4 | The suggested names 「ハナ」「コロ」「タロウ」. | Keep them as provisional copy. The user may prefer others. | §A.6 |
| Q5 | Store grades as strings (`"準2"`) or keep numbers until 準2級 exists? | Strings now. v7 is already changing these fields, and strings keep the 準 grades from forcing another encoding change later. | R11, §5.3 |

**Assumptions.**

- **A1.** The name is for the pup, not the child. Copy says 「この 子犬の 名前は？」. Children may still use their own name.
- **A2.** UI chrome stays at the 10級 reading level for every start 級. Only chapter content rises with the 級 (§A.4). A grade-aware chrome style can follow when 8級 content exists.
- **A3.** The picker is not shown, and nothing hints at it, while only one 級 is startable. With the shipped registry, the 9級 studio stays a reward for the 10級 collar.
- **A4.** Choosing a start never grants lower-級 badges or rewards (R10).
- **A5.** Learning content (scene notes, items, answer choices, write prompts) is not part of the copy pass.
- **A6.** 「きみ」 remains acceptable second-person copy outside N1–N4.

## A. Copy rules for the child audience (all new copy `provisional`)

### A.1 Base rules

The [minigame-progression §A rules](minigame-progression.md#a-copy-all-provisional) apply unchanged:

- natural Japanese in kanji, with ruby on every kanji
- simple at 10級 and 9級, with 分かち書き
- kana where children's books use kana
- the write-prompt, wall, attribute and dev-text exceptions

This appendix adds only the rules below.

### A.2 Additions

1. **The player's name** is inserted only through `pupName` (visible) or `pupNamePlain` (attributes), never by hand. Do not attach honorifics (くん, ちゃん). When a line uses the name as a subject, give it its own phrase: 「ハナが 来たよ」.
2. **Grade names.** Say 「{n}級」 and 「{n}級の 漢字」. Never use 漢検 or 漢字検定 in UI copy. The two exceptions are the promise line and the このゲームについて notice, per vision.md "Trademark usage".
3. **Digits.** Use half-width Arabic numerals in UI copy (「10級」「8問」). Quoted handwriting such as the promise keeps its written form.
4. **Exam-like screens.** The trial's chrome (buttons, result rows, stamps) follows the general rules. Trial and practice item text follows the 10級 exam format and is learning content.
5. **Answer choices are content.** Any label that is itself an answer choice in a reading task stays in the form the task needs. Examples are the colour and count buttons in the paint order and the scene action buttons that the note's words decide.
6. **No furigana for screen readers.** Every reading goes through `ruby()`. Hand-written `<rt>` is forbidden (and tested).

### A.3 Out of scope for the copy pass

Scene notes (`scenes.ts`), practice and trial items (`curriculum-items.ts`), the ledger, KanjiVG attribution, test-only and playtest text, and code comments.

### A.4 Rising with the 級

- Shared UI chrome is written once, at the 10級 level, because every player sees it.
- A chapter's own story copy (its neighbour's lines, notes and errands) is written at that chapter's level. From 8級 on, it drops 分かち書き and allows longer sentences and compounds.
- Later options, not built here:
  - a grade-aware chrome style that removes phrase spaces at 8級 and above
  - a "ruby only above my 級" furigana mode alongside the on/off toggle

### A.5 Where provisional copy is listed

- Onboarding copy is in §A.6.
- The copy pass's old → new table is appendix B, produced by the plan.
- The user's review approves rows or requests changes in place. Nothing in the code flags UI copy, as is the project's practice.

### A.6 Onboarding copy (provisional)

Ruby is written as 字(よみ). The build uses `ruby()`.

| Key | Copy |
| --- | --- |
| sheet heading | はじめまして |
| prompt | この 子犬(こいぬ)の 名前(なまえ)は？ |
| field label | 名前(なまえ) |
| field hint | ひらがな・カタカナ・漢字(かんじ)・ローマ字(じ)で 8文字(もじ)まで |
| suggestions (heading, visually hidden) | 名前(なまえ)の れい |
| suggestions | ハナ ・ コロ ・ タロウ |
| reading label | 読(よ)み方(かた)（ひらがな） |
| reading hint | 漢字(かんじ)の 名前(なまえ)には 読(よ)み方(かた)も 入(い)れてね |
| error empty | 名前(なまえ)を 入(い)れてね |
| error long | 8文字(もじ)までに してね |
| error space | 空白(くうはく)は 入(い)れないでね |
| error chars | 使(つか)えない 文字(もじ)が あるよ |
| error reading-needed | 読(よ)み方(かた)も 入(い)れてね |
| error reading-chars | 読(よ)み方(かた)は ひらがなで 入(い)れてね |
| error reading-long | 読(よ)み方(かた)は 12文字(もじ)までに してね |
| commit | 決(き)める |
| postpone (existing saves) | あとで |
| cancel (rename) | やめる |
| existing-save intro line | この 子(こ)に 名前(なまえ)を つけよう。 |
| 手帳 button | 名前(なまえ)を 変(か)える |
| renamed status | 名前(なまえ)を {名前}に したよ。 |
| picker heading | どの 級(きゅう)から はじめる？ |
| picker option line 1 | {n}級(きゅう)の 漢字(かんじ) |
| picker option line 2 | {小学(しょうがく)1年生(ねんせい)}で 習(なら)う {count}字(じ) |
| picker footer | ほかの 級(きゅう)は 準備中(じゅんびちゅう)だよ。 |
| N1 | {名前}、一級(いっきゅう)を めざす。 |
| N2 (aria) | はちまきを した {名前}が 荷物を 運んでくる |
| N4 | {名前}の 漢字手帳(かんじてちょう) |

## B. Copy pass: old → new (produced by the plan's copy step; all `provisional`)

To be filled in by slice 3. Header first: the carried review items in §4.3. Then one row per changed string: file, key or context, old, new, and the §A rule applied.
