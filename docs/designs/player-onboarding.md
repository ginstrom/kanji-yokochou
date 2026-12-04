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
- The player can rename the pup at any time from 手帳.
- The save logic loses its migration chain. A save from another version starts a fresh game, and the two-tab guard stays.
- A chapter registry says which 級 exist, which can be started, and how each is accessed. The picker and the release plan both read it.
- All player-facing copy follows one set of rules. The user reviews every new or changed string, and each is marked provisional until then.

**Status: approved by the user on 2026-12-04**, with these decisions (§8 lists them in full):

1. Saves do not need to be backward-compatible yet. There is no v6 → v7 migration and no "ask existing players once" path. An older or mismatched save is discarded and the game starts fresh. Simplifying the save logic is the first slice.
2. Release: a free 10級-only beta (TestFlight and Play testing) comes first. The free 10級 + 9級 launch follows once 9級 is built ([release plan](../release-plan.md)).
3. Naming defaults are accepted: kanji names with a reading, the fallback 「こいぬ」, and the suggestions ハナ / コロ / タロウ (copy approved 2026-12-04).

**Baseline.** `main` at `87e58b5`. HEAD is now `ca4a7a9`, which only adds `docs/competitor-analysis.md`. 1139 tests pass (runlog #1413).

**Delivery slices** (each is planned and verified on its own):

| Slice | Name | What the player gets |
| --- | --- | --- |
| 1 | `save-reset` | Nothing visible, except that a save from another version starts a fresh game with a short note. The migration chain and compatibility code are removed, a version stamp is kept, and the two-tab guard is unchanged (§5.0). |
| 2 | `naming` | Name sheet at the start, name in the move-in, the nameplate and the 手帳 heading, rename from 手帳. Save v7. |
| 3 | `start-grade` | Chapter registry, `GradeId`, and the starting-級 picker, shown only when two or more 級 can be started. Today it is skipped. |
| 4 | `copy-pass` | Every pre-existing hiragana string rewritten under §A rules. Old → new table for the user's review. |
| Later | `tobikyu` | 飛び級 and "try one level down" suggestions (§4.4). Not planned in this feature. |

## 2. Requirements and scope

### 2.1 Functional requirements

**Slice 1: save reset** (requirement IDs R16–R20 were added on approval; earlier IDs keep their numbers)

| ID | Requirement |
| --- | --- |
| R16 | **One save format.** `readSave` reads only the current `saveVersion`. Every reader for an older version is removed (v1–v6 builders, `upgradeToV3`…`upgradeToV6`, legacy types and validators). So is every field kept only for old saves (§5.0 lists them). |
| R17 | **Mismatched saves start fresh.** A stored save with an older version, no version, or contents that fail validation is discarded: the page starts a fresh game and replaces the stored save on its first write. A short status line says so (§A.6). There is no backup slot. |
| R18 | **Newer saves are never overwritten.** A stored save with a higher version than the page writes (another tab running newer code) is left untouched. The page refuses to write (`refuseNewerSave`, as today) and shows the existing status message. |
| R19 | **Two-tab guard unchanged.** `isBehind`, `saveUnlessBehind` and `storedAhead` keep every rule that compares two current-version saves. `sanitize` keeps dropping item IDs that the content bank no longer has, because content can change without a format change. |
| R20 | **Version rule.** Any change to the save's shape raises `saveVersion`, and saves from the old version reset (R17). From the first public store build, this rule is replaced by lossless migrations ([release plan §4.2](../release-plan.md)). |

**Slice 2: naming**

| ID | Requirement |
| --- | --- |
| R1 | A brand-new save opens on a **name sheet** before the move-in screen: a heading, one text field, three suggested names as buttons, and **決める**. 決める is disabled until the field holds a valid name. A new player cannot skip the sheet, but a suggestion makes naming one tap. |
| R2 | **Validation** (§5.2). The name is NFKC-normalised and trimmed. It allows hiragana, katakana, ー, 々, kanji (`\p{Script=Han}`) and Latin letters A–Z and a–z. It must be 1–8 characters (code points), with no spaces, digits, symbols or emoji. Errors are shown inline in Japanese. Validation runs on submit and on `input` after composition ends; it never runs during IME composition. |
| R3 | **Kanji names need a reading.** When the normalised name contains a kanji, a second field, 読み方 (hiragana or katakana, 1–12 characters, stored as hiragana), appears and is required. The name is then shown as ruby (`ruby(name, reading)`) under the furigana setting. Kana and Latin names have no reading. |
| R4 | **Where the name appears** (slots N1–N4, §4.1). When no name is set, each slot shows the fallback in §4.1. Other copy may keep 「きみ」. |
| R5 | *Withdrawn 2026-12-04.* Existing saves are not migrated (R17), so there is no one-time ask and no あとで. |
| R6 | **Rename.** 手帳 → 思い出 has a **名前を 変える** button. It opens the same sheet, prefilled, with **やめる** below 決める. A rename changes only the name and its reading. |
| R7 | The name never leaves the device: no network request carries it, and it is not written to logs or to the playtest panel. It is escaped wherever it is rendered, even though the allowed characters cannot form markup. |

**Slice 3: starting 級**

| ID | Requirement |
| --- | --- |
| R8 | A **chapter registry** lists the twelve 級 in order (10, 9, 8, 7, 6, 5, 4, 3, 準2, 2, 準1, 1). Each entry has a status (`startable`, `street-only` or `coming`), an access rule (`free` or a product ID) and its display facts. At this revision, 10級 is `startable` and free. 9級 is `street-only` and free: the paint studio exists, but there is no 9級 kanji ledger, trial or practice. Every other 級 is `coming`. |
| R9 | After the name sheet, a brand-new player sees the **級 picker** only when two or more 級 are startable and accessible. Otherwise it is skipped and the start is 10級. Each option reads 「{n}級の 漢字」 with a second line giving the school year and the number of new kanji. A footer says that other 級 are in preparation. |
| R10 | Choosing a 級 sets `start`, `studyGrade` and `chapter` to it. It grants no badge and no reward for lower 級. The opening story (Mugi, the garden, the 習字 invitation) plays the same for every start. |
| R11 | Grades are stored as `GradeId` strings. The save validator accepts all twelve, so a later chapter does not need a new grade encoding. |

**Slice 4: copy pass**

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
| AC4 | R16–R18 | With v7 in place, a stored v6 save (any stage, including a passed collar), a save with no `version`, and a v7 save that fails validation each load as a fresh game. Each shows the name sheet and the 「はじめから」 status line, and the first write replaces the stored save. A stored v8 save is left byte-identical, and the page shows the existing newer-save status. `src/progress.ts` and the files listed in §5.0 contain no reader for an older version (no `upgradeTo*`, `Legacy*`, `migrateLearning`, `cardFromReview`, `readGarden` or `normalize`). |
| AC5 | R6 | From 手帳, 名前を 変える opens the sheet prefilled. やめる leaves the save byte-identical. 決める with 「コロ」 updates N1–N4 without a reload. |
| AC6 | R8–R10 | With the shipped registry, a new player goes name → move-in, and the save has `start: "10"`, `studyGrade: "10"`, `chapter: "10"`. With a fixture registry where 9級 is startable, the picker lists 10級 and 9級. Choosing 9級 stores `"9"` in all three fields and no badge or grant. |
| AC7 | R11, R19, R20 | Current-version fixtures (every garden stage, a passed collar with chapter `"9"`, an active trial, an open errand) built from `newProgress` and the game's own actions round-trip through write and read unchanged. Every existing `isBehind`, `storedAhead` and two-tab test still passes once rebuilt on these fixtures, including grants, wallet, memories, cards, sown and harvested counts, badges, chapter (now by `gradeIndex`), trial runs and errands. `sanitize` still drops an unknown item ID. |
| AC8 | R12–R14 | Appendix B lists every changed string, old → new. `ruby-aria.test.ts` passes, and a new check finds no hiragana-only sentence of 6 or more characters outside the allow-list in the §4.3 files. The browser pass in §7 shows no line wrapping that hides a button at 320 px, with furigana on and off. |

## 3. Current system (inspected)

- **Start of play.** [`index.html`](../../index.html) has `#move-in` with `#move-in-stage` (`role="img"`, `aria-label="はちまきをした こいぬが にもつを はこんでくる"`), the line 「こいぬ、一級をめざす。」, the promise, and 「むぎの畑へ」. [`src/main.ts`](../../src/main.ts) shows it while `!progress.introSeen || replayingMoveIn`, and the continue button sets `introSeen = true` and goes to the garden. 手帳 has 「引っ越しを見る」 to replay it. These are the only two uses of こいぬ.
- **Dialogue.** [`src/dialogue.ts`](../../src/dialogue.ts) `greetingCard` labels the pup's lines 「ぼく」. The pup's one line is 「修行です！」.
- **Other second-person copy.** 「きみの じ」 in the trial result, 「きみの 畑」 in Mugi's delivered line ([`src/garden-view.ts`](../../src/garden-view.ts)), and 「きみの いえの 戸」 in the painter's first line. The painter's line also exists as learning content in [`src/curriculum-items.ts`](../../src/curriculum-items.ts) (`studioFirstVisit`).
- **Save.** [`src/progress.ts`](../../src/progress.ts) `saveVersion = 6`. The reader chain is v1 → … → v6. `studyGrade: 10` is a literal (v3 validation requires `=== 10`), and `chapter: Chapter` is `10 | 9` ([`src/street.ts`](../../src/street.ts)). `grantCollar` sets `chapter = 9` ([`src/trial.ts`](../../src/trial.ts)). `canVisit("studio")` is `chapter <= 9`. `isBehind` compares `stored.chapter < next.chapter`. `refuseNewerSave` stops an older page from overwriting a newer save. Unknown top-level keys survive a v6 read, but a string `studyGrade` would make a v6 page reject the save. An unreadable save is copied to up to five `:unreadable` backup slots before it is replaced.
- **Compatibility code** (inspected, removed by slice 1):
  - in `progress.ts`: `newV2`, `upgradeToV3`…`upgradeToV6`, `gardenFromLegacy`, `readGarden`, `normalize`, `stripLegacyKeys`, the `ProgressV2`…`ProgressV5` and `LegacyGarden` types, the `legacy` flags on the validators, and the backup slots
  - elsewhere: `LegacyBrush` and `readBrush` (`brush.ts`), `LegacySkillRecord`, `LegacyLearningState` and `migrateLearning` (`learning.ts`), and `cardFromReview` (`scheduler.ts`)
  - in `main.ts`: the copy of the first phone preview's save and its sessionStorage clock into the playtest key
  - the migration paths in back pay (`rewards.ts`), the "migrated saves have no `plantedOn`" branch (`garden.ts`), the legacy じぶんで mode reading (`minigames/shuji.ts`), and the v1–v5 fixtures in `src/test-support/fixtures/saves.ts`
- **Grades.** No registry exists. `rankLabel(n)` renders 「{n}級」 ([`src/neighborhood.ts`](../../src/neighborhood.ts)). The curriculum is 10級-only: `kanji10`, `Kanji10` and ``KanjiSkill = `${Kanji10}:${Task}` `` in [`src/curriculum.ts`](../../src/curriculum.ts). The trial is `trial-k10-town` with badge `collar-10`. `?playtest&rank=9` previews the 9級 map.
- **Furigana.** `ruby()` in [`src/scenes.ts`](../../src/scenes.ts) emits `<rt aria-hidden="true">`. The global toggle adds `.furigana-off` (`rt { display: none }` since the verification fixes `8c28a0b`; it was `visibility: hidden`). [`src/ruby-aria.test.ts`](../../src/ruby-aria.test.ts) forbids a bare `<rt>` in any source file and in `index.html`.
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
- For a kanji name, a 「読み方（ひらがな）」 field appears below, with the question 「漢字の 名前だね。なんて 読むの？ ひらがなで 入れてね。」 above it (follow-up 2026-12-04). The block scrolls into view when it appears; focus stays in the name field, so the IME is not interrupted.
- The error line, then 決める (primary). While the name is not valid, 決める looks disabled but is only `aria-disabled`: a tap (or Enter) shows the error and focuses the field it belongs to, so a child who skipped the reading sees 「読み方も 入れてね」 instead of nothing (follow-up 2026-12-04). When renaming (R6), やめる appears below it as a quiet button. A new player has no skip button.

**Name slots.**

| Slot | Where | With a name | Fallback (no name) |
| --- | --- | --- | --- |
| N1 | move-in line | 「{名前}、いつか 一級を めざす。」 | 「こいぬ、いつか 一級を めざす。」 |
| N2 | `#move-in-stage` `aria-label` | 「はちまきを した {名前}が 荷物を 運んでくる」 (bare kanji) | 「はちまきを した 子犬が 荷物を 運んでくる」 |
| N3 | dialogue nameplate on the pup's lines | 「{名前}」 | 「こいぬ」 (replaces 「ぼく」) |
| N4 | 手帳 heading | 「{名前}の 漢字手帳」 | 「漢字手帳」 (as today) |

The fallback is defensive: no save can pass the name sheet without a name. It is kept, as the user approved, so that a future skip or a corrupted name still renders something sensible.

`{名前}` is `ruby(name, reading)` when there is a reading and the escaped name otherwise. Other copy keeps 「きみ」. The painter's line stays as it is because it is also learning content (`studioFirstVisit`). New copy may use `{名前}`, but only through the `pupName` helper (§5.2).

**Masking.** During a write card, the 手帳 heading is inside the chrome mask. A kanji name containing the target kanji is shown as its reading, just like any other ruby word. A kanji name always has a reading (R3), so the mask always has kana to show.

**Older saves.** A save from another version starts a fresh game (R17), so it goes through this same flow.

**Rename (R6).** 名前を 変える sits in the 思い出 fold of 手帳, after 持ち物, and (follow-up 2026-12-04) as 「✎ 名前を 変える」 right under the 手帳 heading, after 閉じる in tab order so 閉じる keeps the dialog's first focus. Either button closes 手帳 and opens the sheet. やめる or 決める returns focus to 手帳's opener. A saved rename writes the renamed line to the status line and also shows it for about 4 s as a note at the top of the screen (visual only, so screen readers hear it once).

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

### 5.0 Save reset (slice 1)

**Reading a save** (`readSave`, replacing the version ladder):

| Stored value | Result |
| --- | --- |
| absent | fresh game |
| not JSON, not an object, no numeric `version`, or `version < saveVersion` | fresh game; `reset: true` (status line, §A.6) |
| `version > saveVersion` | `NewerSaveError`; nothing is written (R18, the existing `refuseNewerSave` path and message) |
| `version === saveVersion` and `validCurrent` passes | the save, after `sanitize` (unknown item IDs dropped; an active run cleared, `trialReset` as today) |
| `version === saveVersion` and validation fails | fresh game; `reset: true` |

- **Signature.** `readSave(storage, key, day)` returns `{ progress, trialReset, reset }` and no longer throws on an unreadable save. The `:unreadable` backup slots and `backupUnreadableSave` are removed.
- **Fresh-game write.** `main.ts` writes nothing until the first action, as today. That first write replaces the old stored value through `saveUnlessBehind`, which now treats an unreadable or older stored value as "no stored save" and never as "ahead".
- **Removed.** Every item under "Compatibility code" in §3. Validators lose their `legacy` parameters. `newProgress` builds the current shape directly, without the upgrade chain. Before deleting each migration-only branch, the plan checks whether a fresh save can reach it. Back pay, for example, also pays the lantern after a trial pass in the same tab, so that path stays. Only branches that serve old saves are removed.
- **Kept.** `saveVersion`, `NewerSaveError` and `refuseNewerSave`, `isBehind`, `storedAhead`, `saveUnlessBehind`, `sanitize` and `sanitizeDaily`, every validator for current fields, and the separate playtest save key.
- **Tests.** Migration tests and the v1–v5 fixtures are deleted. Two-tab and validation tests are rebuilt on current-version fixtures made with `newProgress` and real actions (AC7). New tests cover each row of the table above (AC4).

### 5.1 Files (all proposed)

| File | Slice | Change |
| --- | --- | --- |
| `src/progress.ts`, `brush.ts`, `learning.ts`, `scheduler.ts`, `rewards.ts`, `garden.ts`, `minigames/shuji.ts`, `main.ts`, `test-support/fixtures/saves.ts` | 1 | save reset (§5.0) |
| `src/pup-name.ts` | 2 | `validateName`, `PupName`, `pupName(p)` (HTML for visible text), `pupNamePlain(p)` (for attributes), suggestions, fallback |
| `src/onboarding.ts` | 2–3 | `onboardingStep(p, registry, owned)`. `commitName(p, value)` and `commitStart(p, grade)` are pure mutations of `Progress`. |
| `src/onboarding-view.ts` | 2–3 | `mountOnboarding(section, deps)`: renders the sheet (new and rename modes) and the picker as HTML strings, handles IME-safe validation, and focus |
| `src/chapters.ts` | 3 | `grades`, `GradeId`, `gradeIndex`, `atLeast(a, b)`, `ChapterEntry`, `chapters` (the registry), `startableGrades`, `gradeLabel` (replaces `rankLabel`'s number argument) |
| `src/progress.ts` | 2–3 | v7 shape (§5.4) |
| `src/street.ts`, `src/trial.ts`, `src/quests.ts`, `src/neighborhood.ts`, `src/main.ts` | 3 | `Chapter` becomes `GradeId`. Comparisons go through `atLeast`/`gradeIndex`, and `grantCollar` sets `"9"`. |
| `src/dialogue.ts`, `index.html`, `src/neighborhood.ts`, `src/main.ts` | 2 | slots N1–N4, the 名前を 変える button, the `#onboarding` section |
| `src/copy-check.test.ts` | 4 | the hiragana-run check (AC8) with an explicit allow-list |
| files in §4.3 | 4 | copy changes |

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
5. A name made only of prolonged-sound or iteration marks (ー ヽ ヾ ゝ ゞ 々 〻, alone or repeated) gives `chars` (verification fixes). After a letter they stay allowed (「ハナゝ」, 「人々」).
6. More than 8 code points gives `long`.
7. If the name contains `\p{Script=Han}`, the reading is required. Reading = `rawReading.normalize("NFKC").trim()`, with katakana converted to hiragana (code point − 0x60 for ァ–ヶ; ー is kept). Empty gives `reading-needed`. Anything outside hiragana plus ー gives `reading-chars`. More than 12 gives `reading-long`. Otherwise the reading is `null` and any typed reading is ignored.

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
| `ー`, `ゝゞ`, `々` | `chars` |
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
  // … every current v6 field, except:
  chapter: GradeId;            // was 10 | 9
  studyGrade: GradeId;         // was the literal 10
  pup: PupName | null;         // new; null = not named yet
  start: GradeId | null;       // new; null = onboarding not finished
}
```

- **No migration.** A v6 save starts a fresh game (§5.0). `newProgress` returns `pup: null`, `start: null`, `chapter: "10"` and `studyGrade: "10"`.
- **Validation (`validCurrent`).**
  - The v6 rules apply, with the two grade fields checked by `grades.includes`.
  - `pup` is null, or `validateName(pup.name, pup.reading ?? "")` returns ok with the same value.
  - `start` is null or a GradeId.
  - A save that fails validation starts a fresh game.
- **`saveVersion = 7`.** The shape changes, so a v6 page must refuse to write over a v7 save (R18). Slice 1 changes only the reader and keeps v6, so current v6 saves keep working until slices 2 and 3 introduce v7 together.

### 5.5 Onboarding state

```ts
type Step = "name" | "grade" | "move-in" | null;
function onboardingStep(p: Progress, registry, owned): Step {
  if (p.introSeen) return null;
  if (p.pup === null) return "name";
  if (p.start === null) return "grade";   // only reachable when ≥ 2 are startable (see below)
  return "move-in";
}
```

- **Writing `start`.** When fewer than two 級 are startable, `commitName` also sets `start = "10"`, `studyGrade = "10"` and `chapter = "10"`, so the picker is skipped. Otherwise `commitStart` sets all three.
- **Rendering.** `main.ts` `renderView` checks `onboardingStep` before its existing `opening` logic. `"name"` and `"grade"` show `#onboarding` and hide everything else. `"move-in"` keeps today's behaviour. Rename opens the sheet as a modal `<dialog>` over the current view, with the same markup and やめる.
- **Saving.** Each commit calls `persist()` once.

### 5.6 Copy check (slice 4)

`copy-check.test.ts` scans the §4.3 source files for string literals and template text, after removing `ruby(…)` calls, tags and `${…}`; each removal ends a hiragana run, because it stands for a word, usually a kanji one. It fails on any run of 6 or more hiragana characters, ignoring spaces and punctuation, unless the run is on an allow-list. The allow-list covers §A "kana where children's books use kana" words and the kana-only exceptions: `confirm` text, write prompts, and answer choices. Each allow-list entry gives its reason. The check is a guard against regressions, not proof of good copy. The user's review is that proof.

## 6. Consequences

- **Compatibility.** None, by the user's decision. Every existing save, including playtesters' saves and the playtest key, starts fresh once v7 ships, and again after every later format change until the first public store build ([release plan §4.2](../release-plan.md)). There are no backups. The `GradeId` change touches each `chapter` comparison (`canVisit`, `isBehind`, quests, the playtest preview), and tests pin each of them (AC7).
- **Two tabs.** The name and `start` are not progress. The two-tab guard is unchanged (R19). A tab running older code cannot overwrite a newer save (R18), and a tab running newer code resets an older save only when it writes. If two tabs rename, the last write wins. A stale tab that adopts the stored save also adopts its name. Naming in one tab while another shows the move-in can leave the second tab on the sheet until it reloads or adopts the stored save, which is acceptable. `isBehind` gets no new rule. `stored.chapter < next.chapter` becomes a `gradeIndex` comparison with the same meaning.
- **Privacy.** The name is the only personal-looking data the game stores. It stays in `localStorage` (on device in the native shell), with no network calls, analytics or logs. The release plan's privacy statements depend on this staying true. Children may type their own name, and that is fine for the same reason. A profanity filter is not needed while names are never shown to anyone else. If sharing is ever added, revisit this.
- **Accessibility.** The nameplate and N1 read the bare name. N2 is an attribute, so it uses the bare kanji. The furigana decision (rt never read) extends to the name.
- **Trademark.** Onboarding copy says 「{n}級の 漢字」 and never 漢検 or 漢字検定, following [vision.md](../vision.md) "Trademark usage". The promise line is unchanged.
- **Performance.** The changes are negligible: one new view module and a 12-entry table.
- **Rollback.** Code can be reverted, but saves written after a format change cannot be read by older code (they reset or are refused). Slices 2 and 3 share v7, so ship them together or ship slice 2's v7 with `GradeId` included. Slice 4 is copy only and can be reverted on its own.

## 7. Verification

**Unit tests (Vitest, `node`).**

- `validateName`: the §5.2 table, plus katakana-to-hiragana readings, `ー` in a reading, and 8 versus 9 code points with surrogate-free kanji.
- `pupName` / `pupNamePlain`: ruby with `aria-hidden`, escaping, and fallbacks per slot.
- `onboardingStep`: every row of §5.5 with the shipped registry and a two-startable fixture registry.
- `commitName` and `commitStart`: field effects, no grants or badges, and `start` never null after commitName with the shipped registry.
- `chapters`: one entry per grade in order, `atLeast`, `startableGrades` with and without `owned`, and the content check for `startable`.
- Save reset: each row of the §5.0 table (AC4). Current-version round-trips and the rebuilt two-tab suite (AC7). A v6 page refuses a v7 save. A check that no `upgradeTo*`, `Legacy*` or `migrateLearning` symbol remains.
- View HTML: the sheet in its new and rename modes, the picker with two options, and every `<rt>` hidden (extend `ruby-aria.test.ts` to these modules).
- Copy check (slice 4).

**Browser QA** (Playwright, mobile Chromium and WebKit, 320 × 568 and 390 × 844, furigana on and off, reduced motion on). On macOS, use `.git/orchestrator/awake.sh` for WebKit.

- A fresh save: suggestion tap, then typed kana (`insertText`), a kanji name with a reading, every error message, Enter during composition (simulate `compositionstart` and `compositionend`), reload after 決める, and the move-in, nameplate and 手帳 heading.
- A seeded v6 save: the page opens on the name sheet with the 「はじめから」 status line, and after 決める the stored save is v7. Rename from 手帳, focus return, and やめる with no write. Two tabs: the existing two-tab QA scripts still pass.
- A write card for 花 with the name 花子: the 手帳 heading shows はなこ while the answer is hidden.
- The picker, through a playtest-only fixture registry (`?playtest&picker`), which lists 9級 as startable for layout only. Choosing it in that mode shows 「テスト」 and saves nothing.
- The accessibility tree: the move-in stage name and the nameplate contain the bare name, and no `rt` text is exposed.
- After slice 4: walk the opening, park, paint, pond, review, trial (intro, items, result) and 手帳 at 320 px with furigana on and off. Check that no button text wraps out of view.
- `npm run check`, `npm test`, `npm run build` and `npm run content:check`.

**Playtest (phone).** Record how long naming takes, whether children type or tap a suggestion, which input method they use (kana or kanji), and whether a parent helps. After slice 4, ask a child to read three changed lines aloud with furigana on and note any stumbles.

## 8. Open questions and assumptions

**Decisions (user, 2026-12-04).** Nothing is open.

| Q | Question | Decision | Affects |
| --- | --- | --- | --- |
| Q1 | Migrate v6 saves, or simplify the save logic and let old saves reset? | Backward compatibility is not needed yet. Drop the v6 → v7 migration and the one-time ask. Simplifying the save logic is slice 1, and older or mismatched saves start fresh. | R5 (withdrawn), R16–R20, §5.0, §5.4, AC4, AC7 |
| Q2 | Allow kanji names (with a required reading)? | Yes. | R3 |
| Q3 | Fallback name | 「こいぬ」. No skip path exists now (R1), so it is defensive only. | §4.1 slots |
| Q4 | Suggested names | 「ハナ」「コロ」「タロウ」 (approved 2026-12-04). | §A.6 |
| Q5 | Store grades as strings (`"準2"`) or numbers? | Strings (the default in the approved design). | R11, §5.3 |
| — | Release order | A free 10級-only beta first, then the free 10級 + 9級 launch once 9級 is built. | [release plan](../release-plan.md) |

**Assumptions.**

- **A1.** The name is for the pup, not the child. Copy says 「この 子犬の 名前は？」. Children may still use their own name.
- **A2.** UI chrome stays at the 10級 reading level for every start 級. Only chapter content rises with the 級 (§A.4). A grade-aware chrome style can follow when 8級 content exists.
- **A3.** The picker is not shown, and nothing hints at it, while only one 級 is startable. With the shipped registry, the 9級 studio stays a reward for the 10級 collar.
- **A4.** Choosing a start never grants lower-級 badges or rewards (R10).
- **A5.** Learning content (scene notes, items, answer choices, write prompts) is not part of the copy pass.
- **A6.** 「きみ」 remains acceptable second-person copy outside N1–N4.

## A. Copy rules for the child audience (copy approved 2026-12-04, follow-up rows included)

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
7. **The pup's voice is gender-neutral.** The game never asks the player's gender. The pup's own lines use no first-person pronoun (僕, ぼく, 私, わたし, わたくし, 俺, おれ, あたし, うち as a pronoun, or plurals such as ぼくたち, ぼくら) and no strongly gendered sentence ending (〜わ, 〜わよ, 〜のよ, 〜ぜ, 〜ぞ, 〜だぜ). Anyone addressing the pup uses its name alone, never くん, ちゃん or さん after it. NPCs keep their own voices (the frog's 「ぼくの お気に入り」 stays). Tested in `src/pup-voice.test.ts`, which reads the pup's lines from their source data; a new pup line must be added there.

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
- **Review 2026-12-04.** The user approved the §A.6 and appendix B copy ("Japanese looks good"); the B.3 choices stand as written except item 17. The follow-up round of the same day changed or added four rows in §A.6 and appendix B; the user approved them later the same day ("approve … onboarding lines").

### A.6 Onboarding copy

Ruby is written as 字(よみ). The build uses `ruby()`. Approved 2026-12-04, including the rows changed or added by that day's follow-up round.

| Key | Copy | Status |
| --- | --- | --- |
| sheet heading | はじめまして | approved |
| rename dialog heading (added in the verification fixes) | 名前(なまえ)を 変(か)える | approved |
| prompt | この 子犬(こいぬ)の 名前(なまえ)は？ | approved |
| field label | 名前(なまえ) | approved |
| field hint | ひらがな・カタカナ・漢字(かんじ)・ローマ字(じ)で 8文字(もじ)まで | approved |
| suggestions (heading, visually hidden) | 名前(なまえ)の れい | approved |
| suggestions | ハナ ・ コロ ・ タロウ | approved |
| reading label | 読(よ)み方(かた)（ひらがな） | approved |
| reading prompt (follow-up 2026-12-04: replaces the reading hint 「漢字(かんじ)の 名前(なまえ)には 読(よ)み方(かた)も 入(い)れてね」 and sits above the reading field) | 漢字(かんじ)の 名前(なまえ)だね。なんて 読(よ)むの？ ひらがなで 入(い)れてね。 | approved |
| error empty | 名前(なまえ)を 入(い)れてね | approved |
| error long | 8文字(もじ)までに してね | approved |
| error space | 空白(くうはく)は 入(い)れないでね | approved |
| error chars | 使(つか)えない 文字(もじ)が あるよ | approved |
| error reading-needed | 読(よ)み方(かた)も 入(い)れてね | approved |
| error reading-chars | 読(よ)み方(かた)は ひらがなで 入(い)れてね | approved |
| error reading-long | 読(よ)み方(かた)は 12文字(もじ)までに してね | approved |
| commit | 決(き)める | approved |
| reset status line (R17) | 前(まえ)の 記録(きろく)は 使(つか)えないので、はじめから に したよ。 | approved |
| cancel (rename) | やめる | approved |
| existing-save intro line | この 子(こ)に 名前(なまえ)を つけよう。 | approved |
| 手帳 button (in 思い出) | 名前(なまえ)を 変(か)える | approved |
| 手帳 heading button (follow-up 2026-12-04: under the pup's name in the 手帳 header; ✎ is hidden from screen readers) | ✎ 名前(なまえ)を 変(か)える | approved |
| renamed status (follow-up 2026-12-04: also shown for about 4 s as a note at the top of the screen) | 名前(なまえ)を {名前}に したよ。 | approved |
| picker heading | どの 級(きゅう)から はじめる？ | approved |
| picker option line 1 | {n}級(きゅう)の 漢字(かんじ) | approved |
| picker option line 2 | {小学(しょうがく)1年生(ねんせい)}で 習(なら)う {count}字(じ) | approved |
| picker footer | ほかの 級(きゅう)は 準備中(じゅんびちゅう)だよ。 | approved |
| N1 (follow-up 2026-12-04: いつか added; was 「{名前}、一級(いっきゅう)を めざす。」) | {名前}、いつか 一級(いっきゅう)を めざす。 | approved |
| N2 (aria) | はちまきを した {名前}が 荷物を 運んでくる | approved |
| N4 | {名前}の 漢字手帳(かんじてちょう) | approved |

## B. Copy pass: old → new (produced by the plan's copy step; approved 2026-12-04)

Written by plan step 08 (`trial-view.ts`, `main.ts`, `quests.ts`); step 09 adds the remaining files below. The user's Japanese review approved every row on 2026-12-04. Row 144, changed in the follow-up round of that day, was approved later the same day.

### B.0 Carried review items (R14)

Listed first so one review sitting covers them all.

- **minigame-progression copy.** The provisional copy in [minigame-progression §A.5](minigame-progression.md#a5-revision-2026-12-03-old--new) and that plan's contract C15, the step 23b toy lines, and the 「一日(いちにち) 一(ひと)つ」 ruby at 320 px.
- **Homophone neighbours on write cards** (minigame-progression step 13): ひと 一/人, ひ 火/日, き 気/木 and た 田/立, the 学/校 and 千 生 天 年 neighbours, and 八, which relies on a fact. The source is `npm run content:check`'s homophone report. Any reworded prompt keeps the 10級 exam format (§A.3) and its `provisional` status. This feature changes no prompt unless the review asks for it.

### B.1 Rules and notation

Ruby is written 字(よみ); the build uses `ruby()`. `aria-label` text is bare kanji. Rule codes: **K** natural kanji with ruby on every kanji (§A.1); **W** 分かち書き spaces between phrases (§A.1); **D** half-width digits (§A.2.3); **R13** attribute text uses bare kanji, never ruby (§A.2.6). ⚑ marks a line flagged for the reviewer (B.3).

Kept on purpose (not rows): the `window.confirm` text 「いまの きろくを けして、はじめから あそぶ？」 (kana, §A exception 4); the furigana and sound states あり / なし; the onboarding copy of §A.6 (reset line, renamed status, N1–N4); the names むぎ and ペンキやさん; and copy already in kanji with spaces (for example 「畑(はたけ)の 世話(せわ)」, 「今日(きょう)は あと {n}枚(まい)」). Long kana runs that remain (particles, endings, ～ておく, ～てみる, もらう, しるし, おしまい and similar) are on the allow-list of `src/copy-check.test.ts`, each with its reason.

### B.2 Step 08: `src/quests.ts`, `src/trial-view.ts`, `src/main.ts`

| # | File | Key or context | Old | New | §A rule | Status |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `src/quests.ts` | heading (今 やる こと) | いま やること | 今(いま) やる こと | K, W | approved |
| 2 | `src/quests.ts` | heading (more fold) | ほかにも {n}こ | ほかにも {n}個(こ) | K ⚑ | approved |
| 3 | `src/quests.ts` | heading (done fold) | できたこと（{n}） | できた こと（{n}） | W | approved |
| 4 | `src/quests.ts` | heading (memories fold) | おもいで | 思(おも)い出(で) | K | approved |
| 5 | `src/quests.ts` | chip new | あたらしい | 新(あたら)しい | K | approved |
| 6 | `src/quests.ts` | chip doing | とちゅう | 途中(とちゅう) | K | approved |
| 7 | `src/quests.ts` | chip tomorrow | あしたね | 明日(あした)ね | K | approved |
| 8 | `src/quests.ts` | 手帳 dot (aria-label, bare kanji) | 手帳（あたらしい ことが あるよ） | 手帳（新しい ことが あるよ） | K, R13 | approved |
| 9 | `src/quests.ts` | empty state | きょうは ここまで。また あそびに きてね。 | 今日(きょう)は ここまで。また 遊(あそ)びに 来(き)てね。 | K | approved |
| 10 | `src/quests.ts` | title plant | たねを うえよう | 種(たね)を 植(う)えよう | K | approved |
| 11 | `src/quests.ts` | title sprout | 畑(はたけ)の ようす | 畑(はたけ)の 様子(ようす) | K | approved |
| 12 | `src/quests.ts` | title paint | ペンキやさんの おねがい | ペンキやさんの お願(ねが)い | K ⚑ (ペンキやさん) | approved |
| 13 | `src/quests.ts` | title trial | まちの おためし（10級(きゅう)） | 町(まち)の おためし（10級(きゅう)） | K ⚑ (おためし) | approved |
| 14 | `src/quests.ts` | title homework | せんせいの しゅくだい | 先生(せんせい)の 宿題(しゅくだい) | K | approved |
| 15 | `src/quests.ts` | mugi new | 畑(はたけ)で むぎが まってるよ | 畑(はたけ)で むぎが 待(ま)ってるよ | K | approved |
| 16 | `src/quests.ts` | mugi doing | むぎと おはなしちゅう | むぎと お話(はな)し中(ちゅう) | K, W ⚑ | approved |
| 17 | `src/quests.ts` | mugi done | むぎと なかよく なった | むぎと 仲(なか)よく なった | K | approved |
| 18 | `src/quests.ts` | plant new | むぎの たねを えらぼう | むぎの 種(たね)を 選(えら)ぼう | K | approved |
| 19 | `src/quests.ts` | plant done | たねを うえた | 種(たね)を 植(う)えた | K | approved |
| 20 | `src/quests.ts` | sprout doing | メモを もういちど よんでみよう | メモを もう 一度(いちど) 読(よ)んでみよう | K, W | approved |
| 21 | `src/quests.ts` | sprout tomorrow | あした、畑(はたけ)を のぞいてみよう | 明日(あした)、畑(はたけ)を のぞいてみよう | K | approved |
| 22 | `src/quests.ts` | sprout done | なえを むぎに とどけた | 苗(なえ)を むぎに 届(とど)けた | K | approved |
| 23 | `src/quests.ts` | park doing | お知(し)らせを よんでみよう | お知(し)らせを 読(よ)んでみよう | K | approved |
| 24 | `src/quests.ts` | park tomorrow | あした また お知(し)らせを 見(み)に いこう | 明日(あした) また お知(し)らせを 見(み)に 行(い)こう | K | approved |
| 25 | `src/quests.ts` | park done | きいろい レインコートを もらった | 黄色(きいろ)い レインコートを もらった | K | approved |
| 26 | `src/quests.ts` | park second notice | あたらしい お知(し)らせが でたよ | 新(あたら)しい お知(し)らせが 出(で)たよ | K | approved |
| 27 | `src/quests.ts` | paint new | おねがいの メモが とどいたよ | お願(ねが)いの メモが 届(とど)いたよ | K | approved |
| 28 | `src/quests.ts` | paint doing | いろと かずを たしかめよう | 色(いろ)と 数(かず)を 確(たし)かめよう | K | approved |
| 29 | `src/quests.ts` | memo new | メモが とどいたよ | メモが 届(とど)いたよ | K | approved |
| 30 | `src/quests.ts` | memo tomorrow | きょうの メモは おしまい。あしたも とどくかな | 今日(きょう)の メモは おしまい。明日(あした)も 届(とど)くかな | K | approved |
| 31 | `src/quests.ts` | trial new | せんせいが まってるよ。8もん だよ | 先生(せんせい)が 待(ま)ってるよ。8問(もん) だよ | K, D | approved |
| 32 | `src/quests.ts` | trial doing | つづきから（{n}/8） | 続(つづ)きから（{n}/8） | K | approved |
| 33 | `src/quests.ts` | trial tomorrow | あした また うけられるよ | 明日(あした) また 受(う)けられるよ | K | approved |
| 34 | `src/quests.ts` | trial retry open | もういちど うけられるよ | もう 一度(いちど) 受(う)けられるよ | K, W | approved |
| 35 | `src/quests.ts` | trial after homework | しゅくだいを すると、すぐ うけられるよ | 宿題(しゅくだい)を すると、すぐ 受(う)けられるよ | K | approved |
| 36 | `src/quests.ts` | homework doing | しゅくだいの つづき | 宿題(しゅくだい)の 続(つづ)き | K | approved |
| 37 | `src/quests.ts` | homework done | しゅくだい できた | 宿題(しゅくだい) できた | K | approved |
| 38 | `src/quests.ts` | studio new | となりに ペンキやさんが きたよ | 隣(となり)に ペンキやさんが 来(き)たよ | K | approved |
| 39 | `src/trial-view.ts` | heading | まちの おためし（10級(きゅう)） | 町(まち)の おためし（10級(きゅう)） | K ⚑ (おためし) | approved |
| 40 | `src/trial-view.ts` | intro (teacher) | まちの おためしだよ。8もん あるけど、とちゅうで やめても だいじょうぶ。 | 町(まち)の おためしだよ。8問(もん) あるけど、途中(とちゅう)で やめても 大丈夫(だいじょうぶ)。 | K, D | approved |
| 41 | `src/trial-view.ts` | button start | はじめる | 始(はじ)める | K | approved |
| 42 | `src/trial-view.ts` | button erase | けす | 消(け)す | K | approved |
| 43 | `src/trial-view.ts` | button submit | これで こたえる | これで 答(こた)える | K | approved |
| 44 | `src/trial-view.ts` | button undo | ひとつ もどす | 一(ひと)つ 戻(もど)す | K | approved |
| 45 | `src/trial-view.ts` | button rewrite | かきなおす | 書(か)き直(なお)す | K | approved |
| 46 | `src/trial-view.ts` | button retry (unclear card) | もういちど かく | もう 一度(いちど) 書(か)く | K, W | approved |
| 47 | `src/trial-view.ts` | button defer (unclear card) | あとで かく | 後(あと)で 書(か)く | K | approved |
| 48 | `src/trial-view.ts` | button next | つぎへ | 次(つぎ)へ | K | approved |
| 49 | `src/trial-view.ts` | button resume (rest card) | つづける | 続(つづ)ける | K | approved |
| 50 | `src/trial-view.ts` | button to map (rest card) | 地図(ちず)へ もどる | 地図(ちず)へ 戻(もど)る | K | approved |
| 51 | `src/trial-view.ts` | answer row, empty | まだ えらんで いないよ | まだ 選(えら)んで いないよ | K | approved |
| 52 | `src/trial-view.ts` | result row read | よみ | 読(よ)み | K | approved |
| 53 | `src/trial-view.ts` | result row write | かく | 書(か)き | K ⚑ (noun form, like 読み) | approved |
| 54 | `src/trial-view.ts` | result row order | かきじゅん | 書(か)き順(じゅん) | K | approved |
| 55 | `src/trial-view.ts` | result row count | かくすう | 画数(かくすう) | K | approved |
| 56 | `src/trial-view.ts` | figure caption, mine | きみの じ | きみの 字(じ) | K | approved |
| 57 | `src/trial-view.ts` | figure caption, model | おてほん | お手本(てほん) | K | approved |
| 58 | `src/trial-view.ts` | reading answer | こたえ：{かな} | 答(こた)え：{かな} | K | approved |
| 59 | `src/trial-view.ts` | order answer | こたえ：{n}かくめ | 答(こた)え：{n}画目(かくめ) | K | approved |
| 60 | `src/trial-view.ts` | count answer | こたえ：{n}かく | 答(こた)え：{n}画(かく) | K | approved |
| 61 | `src/trial-view.ts` | button wear collar | くびわを つける | 首輪(くびわ)を つける | K | approved |
| 62 | `src/trial-view.ts` | button homework | しゅくだいを する | 宿題(しゅくだい)を する | K | approved |
| 63 | `src/trial-view.ts` | heading homework | しゅくだい | 宿題(しゅくだい) | K | approved |
| 64 | `src/trial-view.ts` | homework done | しゅくだい できた | 宿題(しゅくだい) できた | K | approved |
| 65 | `src/trial-view.ts` | retry hint | しゅくだいを したら、また うけられるよ。 | 宿題(しゅくだい)を したら、また 受(う)けられるよ。 | K | approved |
| 66 | `src/trial-view.ts` | button retry trial | もういちど うける | もう 一度(いちど) 受(う)ける | K, W | approved |
| 67 | `src/trial-view.ts` | stamp legend ◎ | ◎ ぜんぶ できた | ◎ 全部(ぜんぶ) できた | K | approved |
| 68 | `src/trial-view.ts` | practice say, second try | もういちど 見(み)てみよう。 | もう 一度(いちど) 見(み)てみよう。 | K, W | approved |
| 69 | `src/trial-view.ts` | practice say, reveal | こたえは これだよ。 | 答(こた)えは これだよ。 | K | approved |
| 70 | `src/trial-view.ts` | practice peek | おてほんを ちらっと 見(み)る | お手本(てほん)を ちらっと 見(み)る | K | approved |
| 71 | `src/trial-view.ts` | aria-label, write sheet | こたえを かく かみ | 答えを 書く 紙 | K, R13 | approved |
| 72 | `src/trial-view.ts` | aria-label, order canvas | ふとい あかい せんが ある かん字の え | 太い 赤い 線が ある 漢字の 絵 | K, R13 (かん字 → 漢字) | approved |
| 73 | `src/trial-view.ts` | aria-label, answer cells | こたえ | 答え | K, R13 | approved |
| 74 | `src/trial-view.ts` | aria-label, tiles | もじ | 文字 | K, R13 | approved |
| 75 | `src/trial-view.ts` | aria-label, number buttons | かず | 数 | K, R13 | approved |
| 76 | `src/trial-view.ts` | aria-label, stamp ◎ | ぜんぶ できた | 全部 できた | K, R13 | approved |
| 77 | `src/trial-view.ts` | aria-label, mine / model | きみの じ / おてほん | きみの 字 / お手本 | K, R13 | approved |
| 78 | `src/trial-view.ts` | aria-label, collar ceremony | 10級(きゅう)の くびわ (ruby markup inside the attribute) | 10級の 首輪 | K, R13 ⚑ (bug fix) | approved |
| 79 | `src/trial-view.ts` | aria-label, pips | {n}もんの うち {m}もん おわったよ | {n}問の うち {m}問 終わったよ | K, R13 | approved |
| 80 | `src/main.ts` | save status, newer save | きろくを よめなかったよ。まえの きろくは のこして あるよ。 | 記録(きろく)を 読(よ)めなかったよ。前(まえ)の 記録(きろく)は 残(のこ)して あるよ。 | K | approved |
| 81 | `src/main.ts` | save status, trial reset | おためしを はじめから にしたよ。 | おためしを はじめから に したよ。 | W ⚑ (はじめから as in §A.6) | approved |
| 82 | `src/main.ts` | save status, write failed | きろく できなかったよ。 | 記録(きろく) できなかったよ。 | K | approved |
| 83 | `src/main.ts` | save status, saved | つづきから あそべるよ。 | 続(つづ)きから 遊(あそ)べるよ。 | K | approved |
| 84 | `src/main.ts` | save status, furigana setting failed | ふりがなの せっていを きろくできなかったよ。 | ふりがなの 設定(せってい)を 記録(きろく) できなかったよ。 | K, W | approved |
| 85 | `src/main.ts` | save status, sound setting failed | おとの せっていを きろくできなかったよ。 | 音(おと)の 設定(せってい)を 記録(きろく) できなかったよ。 | K, W | approved |
| 86 | `src/main.ts` | park title, raincoat | 黄色(きいろ)いレインコート | 黄色(きいろ)い レインコート | W | approved |
| 87 | `src/main.ts` | park raincoat, wearing | レインコートを きたよ。 | レインコートを 着(き)たよ。 | K | approved |
| 88 | `src/main.ts` | park raincoat, not wearing | こうえんで レインコートを もらったよ。 | 公園(こうえん)で レインコートを もらったよ。 | K | approved |
| 89 | `src/main.ts` | park raincoat button | レインコートを ぬぐ / レインコートを きる | レインコートを 脱(ぬ)ぐ / レインコートを 着(き)る | K ⚑ (脱 is a secondary-school kanji) | approved |
| 90 | `src/main.ts` | park after-action | かごを いえに はこんだよ。つぎの ひに、また おしらせを みに こよう。 | かごを 家(いえ)に 運(はこ)んだよ。次(つぎ)の 日(ひ)に、また お知(し)らせを 見(み)に 来(こ)よう。 | K | approved |
| 91 | `src/main.ts` | paint title (mailbox) | 家(うち)のポスト | 家(うち)の ポスト | W | approved |
| 92 | `src/main.ts` | paint mailbox intro | おうちの ポストを すきな いろに ぬろう。 | おうちの ポストを 好(す)きな 色(いろ)に ぬろう。 | K | approved |
| 93 | `src/main.ts` | paint, shop opened | となりの おみせが ひらいたよ。地図(ちず)から いってみよう。 | 隣(となり)の お店(みせ)が 開(ひら)いたよ。地図(ちず)から 行(い)ってみよう。 | K | approved |
| 94 | `src/main.ts` | painter preview title | 隣(となり)のお店(みせ) | 隣(となり)の お店(みせ) | W | approved |
| 95 | `src/main.ts` | painter preview line 1 | ペンキやさんが ここに くるよ。 | ペンキやさんが ここに 来(く)るよ。 | K | approved |
| 96 | `src/main.ts` | painter preview line 2 | 10級(きゅう)の しるしを もらったら、9級(きゅう)の おみせが ひらくよ。 | 10級(きゅう)の しるしを もらったら、9級(きゅう)の お店(みせ)が 開(ひら)くよ。 | K | approved |
| 97 | `src/main.ts` | painter preview button | ポストに もどる | ポストに 戻(もど)る | K | approved |
| 98 | `src/main.ts` | mailbox preview button | となりの おみせを みる | 隣(となり)の お店(みせ)を 見(み)る | K | approved |
| 99 | `src/main.ts` | review title, none due | 言葉(ことば)のメモ | 言葉(ことば)の メモ | W | approved |
| 100 | `src/main.ts` | review, none due | きょうの メモは おしまい。また みに こよう。 | 今日(きょう)の メモは おしまい。また 見(み)に 来(こ)よう。 | K | approved |
| 101 | `src/main.ts` | greeting replay title | むぎとの出会(であ)い | むぎとの 出会(であ)い | W | approved |
| 102 | `src/main.ts` | pond title | 池(いけ)のほとり | 池(いけ)の ほとり | W | approved |
| 103 | `src/main.ts` | pond line | ちゃぷん。いけの はっぱが ゆれている。 | ちゃぷん。池(いけ)の 葉(は)っぱが ゆれている。 | K | approved |
| 104 | `src/main.ts` | studio, painter's first line | 「となりに ひっこして きたよ！ さいしょの おしごとは、きみの いえの 戸(と)だね。」 | 「隣(となり)に 引(ひ)っ越(こ)して きたよ！ 最初(さいしょ)の お仕事(しごと)は、きみの 家(いえ)の 戸(と)だね。」 | K ⚑ (越 is a secondary-school kanji) | approved |
| 105 | `src/main.ts` | Mugi recap, planting | 「たねの ふくろに メモを かいておいたよ。」 | 「種(たね)の 袋(ふくろ)に メモを 書(か)いておいたよ。」 | K | approved |
| 106 | `src/main.ts` | Mugi recap, planted | 「つぎの ひに、はたけを のぞいてね。」 | 「次(つぎ)の 日(ひ)に、畑(はたけ)を のぞいてね。」 | K | approved |
| 107 | `src/main.ts` | Mugi recap, sprout | 「じょうろに あたらしい メモを むすんでおいたよ。」 | 「じょうろに 新(あたら)しい メモを 結(むす)んでおいたよ。」 | K | approved |
| 108 | `src/main.ts` | Mugi recap, delivered | 「なえを とどけてくれて、ありがとう。」 | 「苗(なえ)を 届(とど)けてくれて、ありがとう。」 | K | approved |
| 109 | `src/main.ts` | paint order, retry | おねがいの メモを もういちど みて、いろと かずを たしかめよう。 | お願(ねが)いの メモを もう 一度(いちど) 見(み)て、色(いろ)と 数(かず)を 確(たし)かめよう。 | K, W | approved |
| 110 | `src/main.ts` | paint order, done (painter) | ぴったり！ ペンキを わけて もらったよ。 | ぴったり！ ペンキを 分(わ)けて もらったよ。 | K | approved |
| 111 | `src/main.ts` | paint order, done (review) | おねがい どおりに ぬれたよ。 | お願(ねが)い どおりに ぬれたよ。 | K | approved |
| 112 | `src/main.ts` | park note, retry | おしらせを もういちど よんでみよう。 | お知(し)らせを もう 一度(いちど) 読(よ)んでみよう。 | K, W | approved |
| 113 | `src/main.ts` | memo, retry | メモを もういちど よんでみよう。 | メモを もう 一度(いちど) 読(よ)んでみよう。 | K, W | approved |
| 114 | `src/main.ts` | park inside, done | みんなに あえたよ。きいろい レインコートを もらったよ。 | みんなに 会(あ)えたよ。黄色(きいろ)い レインコートを もらったよ。 | K | approved |
| 115 | `src/main.ts` | review reply, water | はたけに みずを すこし あげたよ。 | 畑(はたけ)に 水(みず)を 少(すこ)し あげたよ。 | K | approved |
| 116 | `src/main.ts` | review reply, leave | じょうろは おいておいたよ。 | じょうろは 置(お)いておいたよ。 | K | approved |
| 117 | `src/main.ts` | review reply, hall | みんなに あえたよ。 | みんなに 会(あ)えたよ。 | K | approved |
| 118 | `src/main.ts` | review reply, home | かごを いえに はこんだよ。 | かごを 家(いえ)に 運(はこ)んだよ。 | K | approved |

### B.2b Step 09: `index.html` and the remaining §4.3 files

Kept on purpose (not rows): the static N1/N2 placeholders in `index.html` (replaced at runtime by the §A.6 lines; removed in the verification fixes, so `main.ts` is their only source); the paint colour and count buttons and the scene action buttons in `choice-buttons.ts` (answer choices, §A.2.5); the gloss reading lines in `reading.ts`; catalog item names (こて, かかし, ちょうちん, かざぐるま, 紙ふうせん …); the trademark notice and the KanjiVG attribution in `credits.ts`; the playtest-only 「80字の ちず」 button and coverage legend; the remaining step 23b toy lines (carried in B.0) where they already follow §A; the aria-label 「むぎと話す」. `balance-view.ts`, `inventory-view.ts`, `shop-view.ts`, `play.ts`, `grant-view.ts`, `garden.ts` and `credits.ts` needed no change.

| # | File | Key or context | Old | New | §A rule | Status |
| ---: | --- | --- | --- | --- | --- | --- |
| 119 | `index.html` | move-in heading | 引(ひ)っ越(こ)しの日(ひ) | 引(ひ)っ越(こ)しの 日(ひ) | W | approved |
| 120 | `index.html` | move-in button (static; `main.ts` sets the same text from `gardenTitle`) | むぎの畑(はたけ)へ | むぎの 畑(はたけ)へ | W | approved |
| 121 | `index.html` | map heading | 町(まち)の地図(ちず) | 町(まち)の 地図(ちず) | W | approved |
| 122 | `index.html` | map pins nav (aria-label, bare kanji) | まちの いく ところ | 町で 行く ところ | K, R13 ⚑ | approved |
| 123 | `index.html` | errand heading (static; `garden-view.ts` sets the same text) | むぎの種(たね) | むぎの 種(たね) | W | approved |
| 124 | `index.html` | 手帳 promise heading | 最初(さいしょ)の約束(やくそく) | 最初(さいしょ)の 約束(やくそく) | W | approved |
| 125 | `index.html` | 手帳 level label | いまの修行(しゅぎょう) | 今(いま)の 修行(しゅぎょう) | K, W | approved |
| 126 | `index.html` | 手帳 teacher's letter | せんせいの てがみ「ふでを もって おいで。まずは ごきんじょに ごあいさつ。」 | 先生(せんせい)の 手紙(てがみ)「筆(ふで)を 持(も)って おいで。まずは ご近所(きんじょ)に ごあいさつ。」 | K ⚑ | approved |
| 127 | `index.html` | 手帳 button, replay move-in | 引(ひ)っ越(こ)しを見(み)る | 引(ひ)っ越(こ)しを 見(み)る | W | approved |
| 128 | `index.html` | 手帳 button, replay Mugi | むぎとの出会(であ)いを見(み)る | むぎとの 出会(であ)いを 見(み)る | W | approved |
| 129 | `index.html` | 手帳 finds heading | みつけた もの | 見(み)つけた もの | K | approved |
| 130 | `index.html` | 手帳 toy memories heading | おもちゃの おもいで | おもちゃの 思(おも)い出(で) | K | approved |
| 131 | `src/reading.ts` | gloss 土 (つち) | たねは つちの なかで そだつよ。 | 種(たね)は つちの 中(なか)で 育(そだ)つよ。 | K ⚑ | approved |
| 132 | `src/reading.ts` | gloss 水 (みず) | じょうろに はいっているよ。 | じょうろに 入(はい)っているよ。 | K | approved |
| 133 | `src/reading.ts` | gloss 水やり (みずやり) | じょうろで はなや やさいに みずを あげること。 | じょうろで 花(はな)や 野菜(やさい)に 水(みず)を あげる こと。 | K, W | approved |
| 134 | `src/reading.ts` | gloss 雨 (あめ) | そらから みずが ふってくるよ。 | 空(そら)から 水(みず)が ふってくるよ。 | K | approved |
| 135 | `src/reading.ts` | gloss お休み (おやすみ) | いつも することを、その ひは しないよ。 | いつも する ことを、その 日(ひ)は しないよ。 | K, W | approved |
| 136 | `src/reading.ts` | gloss 集会所 (しゅうかいじょ) | みんなで あつまる へやだよ。 | みんなで 集(あつ)まる 部屋(へや)だよ。 | K | approved |
| 137 | `src/reading.ts` | gloss 白 (しろ) | ゆきの いろ。 | 雪(ゆき)の 色(いろ)。 | K | approved |
| 138 | `src/reading.ts` | gloss 赤 (あか) | いちごの いろ。 | いちごの 色(いろ)。 | K | approved |
| 139 | `src/reading.ts` | gloss 青 (あお) | はれた そらの いろ。 | 晴(は)れた 空(そら)の 色(いろ)。 | K | approved |
| 140 | `src/reading.ts` | gloss 色 (いろ) (not rendered today) | あかや あお、しろなどの こと。 | 赤(あか)や 青(あお)、白(しろ)などの こと。 | K ⚑ | approved |
| 141 | `src/neighborhood.ts` | map pin, garden | むぎの畑(はたけ) | むぎの 畑(はたけ) | W | approved |
| 142 | `src/neighborhood.ts` | map pin, paint stall | ペンキの屋台(やたい) | ペンキの 屋台(やたい) | W | approved |
| 143 | `src/neighborhood.ts` | map pin, pond | 池(いけ)のほとり | 池(いけ)の ほとり | W | approved |
| 144 | `src/neighborhood.ts` | map pin badge (studio; follow-up 2026-12-04, was 新(あたら)しい, B.3 item 17) | あたらしい | 【新(しん)】 | K ⚑ | approved |
| 145 | `src/neighborhood.ts` | keepsake name, daikon (also its aria-label, bare: 大根) | だいこん | 大根(だいこん) | K ⚑ | approved |
| 146 | `src/neighborhood.ts` | keepsake line, daikon | 「みつかった？ これは むぎの おひるの ぶん。」 | 「見(み)つかった？ これは むぎの お昼(ひる)の 分(ぶん)。」 | K | approved |
| 147 | `src/neighborhood.ts` | keepsake name, frog (also its aria-label, bare: 池の かえる) | いけの かえる | 池(いけ)の かえる | K | approved |
| 148 | `src/neighborhood.ts` | keepsake line, frog | 「ケロッ。ここ、ぼくの おきにいり。」 | 「ケロッ。ここ、ぼくの お気(き)に入(い)り。」 | K | approved |
| 149 | `src/neighborhood.ts` | collar stamp (alt, bare kanji) | 10きゅうの しるし | 10級の しるし | K, R13 | approved |
| 150 | `src/neighborhood.ts` | hanging sheet (aria-label, bare kanji) | かざった しゅうじの かみ | かざった 習字の 紙 | K, R13 | approved |
| 151 | `src/neighborhood.ts` | park scene sign (aria-hidden art) | おしらせ | お知(し)らせ | K | approved |
| 152 | `src/paint.ts` | mailbox picture (aria-label, bare kanji) | {しろ}い ポスト、{あか}い はな | {白}い ポスト、{赤}い 花 | K, R13 | approved |
| 153 | `src/paint.ts` | legend, door colour (order and studio) | 戸(と)の いろ | 戸(と)の 色(いろ) | K | approved |
| 154 | `src/paint.ts` | legend, flower colour (order and mailbox) | 花(はな)の いろ | 花(はな)の 色(いろ) | K | approved |
| 155 | `src/paint.ts` | legend, flower count | 花(はな)の かず | 花(はな)の 数(かず) | K | approved |
| 156 | `src/paint.ts` | legend, post colour | ポストの いろ | ポストの 色(いろ) | K | approved |
| 157 | `src/paint.ts` | order submit button | とどける | 届(とど)ける | K | approved |
| 158 | `src/paint.ts` | studio door intro | おうちの 戸(と)を、すきな いろに ぬろう。 | おうちの 戸(と)を、好(す)きな 色(いろ)に ぬろう。 | K (as row 92) | approved |
| 159 | `src/toy-view.ts` | bag title (aria-label bare: おたのしみ 袋を 開ける) | おたのしみ ぶくろ | おたのしみ 袋(ぶくろ) | K | approved |
| 160 | `src/toy-view.ts` | bag open button | あける | 開(あ)ける | K | approved |
| 161 | `src/toy-view.ts` | result card note | 持(も)ち物(もの)で あそべるよ。 | 持(も)ち物(もの)で 遊(あそ)べるよ。 | K | approved |
| 162 | `src/toy-view.ts` | bag taken | また あした！ | また 明日(あした)！ | K | approved |
| 163 | `src/toy-view.ts` | play button (aria-label bare: {おもちゃ}で 遊ぶ) | あそぶ | 遊(あそ)ぶ | K | approved |
| 164 | `src/toy-view.ts` | play elsewhere note | 畑(はたけ)で あそべるよ | 畑(はたけ)で 遊(あそ)べるよ | K | approved |
| 165 | `src/toy-view.ts` | scene, sparkler (end) | …さいたよ。さいごは ぽとり。 | …さいたよ。最後(さいご)は ぽとり。 | K | approved |
| 166 | `src/toy-view.ts` | scene end line | {おもちゃ}の おもいでが 手帳(てちょう)に のこったよ。 | {おもちゃ}の 思(おも)い出(で)が 手帳(てちょう)に 残(のこ)ったよ。 | K | approved |
| 167 | `src/toy-view.ts` | 手帳 memory, balloon | 紙(かみ)ふうせんで あそんだ | 紙(かみ)ふうせんで 遊(あそ)んだ | K | approved |
| 168 | `src/toy-view.ts` | `memoriesTitle` (not rendered; matches index.html) | おもちゃの おもいで | おもちゃの 思(おも)い出(で) | K | approved |
| 169 | `src/catalog.ts` | grant line `story:first-packets` (not rendered today) | 「もう 一つの 袋は ポケットに 入れたよ。」 (bare kanji) | 「もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。」 | K | approved |
| 170 | `src/plot-board.ts` | decoration picker (aria-label, bare kanji) | 飾る ものを えらぶ | 飾る ものを 選ぶ | K, R13 | approved |
| 171 | `src/garden-view.ts` | puddle line | あっ、みずたまり！ メモの おやすみを たしかめよう。 | あっ、水(みず)たまり！ メモの お休(やす)みを 確(たし)かめよう。 | K ⚑ | approved |
| 172 | `src/garden-view.ts` | garden title (also the move-in button 「…へ」) | むぎの畑(はたけ) | むぎの 畑(はたけ) | W | approved |
| 173 | `src/garden-view.ts` | first garden title | 初(はじ)めての畑(はたけ) | 初(はじ)めての 畑(はたけ) | W | approved |
| 174 | `src/garden-view.ts` | opening line, planted | {花}の たねを うえたよ。むぎが にっこり。 | {花}の 種(たね)を 植(う)えたよ。むぎが にっこり。 | K | approved |
| 175 | `src/garden-view.ts` | opening line, sprout | {花}の めが でたよ。 | {花}の 芽(め)が 出(で)たよ。 | K | approved |
| 176 | `src/garden-view.ts` | meet Mugi intro | むぎをタップして話(はな)そう。 | むぎを タップして 話(はな)そう。 | W | approved |
| 177 | `src/garden-view.ts` | errand title | むぎの種(たね) | むぎの 種(たね) | W | approved |
| 178 | `src/garden-view.ts` | teacher invite line | せんせい「あら。雨(あめ)の字(じ)に、ほんとの雨(あめ)。」 | 先生(せんせい)「あら。雨(あめ)の 字(じ)に、ほんとの 雨(あめ)。」 | K, W ⚑ | approved |
| 179 | `src/garden-view.ts` | teacher invite button | 習字(しゅうじ)をのぞく | 習字(しゅうじ)を のぞく | W | approved |
| 180 | `src/garden-view.ts` | after planting | つぎの ひに、はたけを のぞいてみよう。 | 次(つぎ)の 日(ひ)に、畑(はたけ)を のぞいてみよう。 | K (as row 106) | approved |
| 181 | `src/dialogue.ts` | Mugi greeting, line 1 | 引(ひ)っ越(こ)してきた子(こ)？　何(なに)しに来(き)たの？ | 引(ひ)っ越(こ)して きた 子(こ)？　何(なに)しに 来(き)たの？ | W | approved |
| 182 | `src/dialogue.ts` | Mugi greeting, line 3 | そう。じゃ、この袋(ふくろ)、何(なん)の種(たね)かわかる？ | そう。じゃ、この 袋(ふくろ)、何(なん)の 種(たね)か わかる？ | W | approved |
| 183 | `src/dialogue.ts` | Mugi greeting, line 4 | 花(はな)がいい？　それとも、小松菜(こまつな)？ | 花(はな)が いい？　それとも、小松菜(こまつな)？ | W | approved |
| 184 | `src/dialogue.ts` | greeting last button | 種(たね)を選(えら)ぶ | 種(たね)を 選(えら)ぶ | W | approved |

### B.2c Verification fixes

| # | File | Key or context | Old | New | §A rule | Status |
| ---: | --- | --- | --- | --- | --- | --- |
| 185 | `src/onboarding-view.ts` | rename dialog heading (also the dialog's accessible name; §A.6 row added) | はじめまして (shared with the sheet) | 名前(なまえ)を 変(か)える | K, W | approved |
| 186 | `src/dialogue.ts` | Mugi greeting skip button 「>>」 (aria-label, bare kanji) | 会話をスキップ | 会話を スキップ | W, R13 | approved |

### B.3 Flagged for the reviewer

1. **おためし** (quests title, trial heading and intro, trial-reset status) stays in kana as the trial's name, matching the out-of-scope lines that say it (`curriculum-items.ts`, the 手帳 coverage legend). 「お試(ため)し」 is the alternative.
2. **ペンキやさん** stays as the painter's name, because the scene notes sign with it (`scenes.ts`, out of scope). 「ペンキ屋(や)さん」 is the alternative.
3. **はじめから** stays in kana in the trial-reset status to match the §A.6 reset line and the restart button.
4. **Result row 「書(か)き」** (was 「かく」): the noun form, parallel to 「読(よ)み」. Kept close to the original otherwise.
5. **「ほかにも {n}個(こ)」**: 「{n}つ」 may read more naturally to a child; 個 keeps the original counter.
6. **「お話(はな)し中(ちゅう)」** (Mugi doing): a faithful rendering of 「おはなしちゅう」; 「お話(はなし)中」 is the other spelling.
7. **Kanji above the elementary list, with ruby.** New in this pass: 脱(ぬ)ぐ, 引(ひ)っ越(こ)して, 大丈夫(だいじょうぶ) (丈), 途中(とちゅう) (途). Already used in earlier copy and reused here: 隣(となり) (the painter preview title), 戻(もど)る (the ‹ 戻る buttons and minigame-progression §A.5), 苗(なえ) and 袋(ふくろ) (minigame-progression §A.5). Kana (ぬぐ, ひっこして, だいじょうぶ, とちゅう, となり, もどる, なえ, ふくろ) is the alternative if the review prefers it.
8. **Collar ceremony `aria-label`**: it held ruby markup whose quotes broke the attribute, so screen readers heard a fragment. It is now 「10級の 首輪」 (R13 fix).
9. **Trial chrome has no write mask** (unlike the 習字 desk). The trial's read and write targets are 雨, 土, 水, 休, 赤 and 白, and no button or label on a read or write card uses them (tested in `trial-view.test.ts`). A later chapter that adds trial targets must keep that test green.
10. **Out-of-scope lines that now differ in script**: `curriculum-items.ts` 「せんせいの しゅくだい」 (result line, learning-adjacent) versus 「先生(せんせい)の 宿題(しゅくだい)」 here; `resultLines.studioFirstVisit` in `curriculum-items.ts` duplicates the painter's first line in kana but is not rendered anywhere.
11. **Particles and endings set apart by a space**: 「おためしを はじめから に したよ。」 and 「8問(もん) だよ」 put a space before に and だよ, where lower-grade textbooks keep them attached (「はじめからに したよ」, 「8問だよ」). The trial-reset line copies the spacing of the §A.6 reset line 「前(まえ)の 記録(きろく)は 使(つか)えないので、はじめから に したよ。」. The review can join both, and §A.6 with them.

12. **Glosses keep the glossed word in kana** (`reading.ts`): the 土 gloss says 「種(たね)は つちの 中(なか)で 育(そだ)つよ」, so the line does not define 土 with 土. The 色 gloss (row 140) now shows 赤(あか)・青(あお)・白(しろ) in kanji. It is **not rendered today** (no note has a 色 hint word), but if it is ever shown, its ruby would give away the readings of the paint order's colour answers; kana 「あかや あお、しろなどの こと。」 is then the safer form. 「ふってくる」 stays kana (降 is a 6th-grade kanji).
13. **Map nav `aria-label` 「町で 行く ところ」**: 「町の 行く ところ」 would follow the old line word for word but reads oddly; 「町の 行き先」 is another option and the reviewer's recommended alternative. Screen readers only.
14. **Teacher's letter**: 筆(ふで) and ご近所(きんじょ) are now kanji with ruby (3rd-grade kanji); 「ふでを もって おいで。まずは ごきんじょに ごあいさつ。」 in kana is the alternative if the letter should read as a child's-level note.
15. **「ほんとの 雨(あめ)」** keeps ほんと in kana (colloquial 本当); 先生 now carries the speaker label, as in the grant lines.
16. **大根(だいこん)** (keepsake name) now matches the catalog's seed name; だいこん in kana is the alternative.
17. **Resolved 2026-12-04 (user): the badge is 【新(しん)】**, a small tag just left of the studio art and lifted above the pin, so it touches at most the eave's corner (≤ 3% of the art; at most 48 × 30 px with furigana on, at 320 and 390 px in Chromium and WebKit). Original note: **the studio pin badge 「新(あたら)しい」** grows by one ruby line with furigana on: measured at 30–33 px tall, it covers 50–57% of the studio roof at 320 and 390 px. It stays readable and overlaps no other pin or label. Options: (a) kana 「あたらしい」 on one line, as before; (b) keep 新(あたら)しい and move the badge above the roof. Recommendation: (a) kana.
18. **No kanji above the elementary list is new in this step.** 袋 (bag title, packets line) was already listed in item 7.
19. **Script left mixed on purpose**: the toy bag's 「なにが 出(で)るかな？」 (kana なに) versus the greeting's 何(なに); 「とばす」 stays in kana. These are carried step 23b lines (B.0) and were not rewritten beyond the rows above.
20. **Row 171 「確(たし)かめよう」** uses 確, a 5th-grade kanji (with ruby, as in rows 28 and 109). First-grade books write 「たしかめよう」 in kana, which is the alternative.
21. **Row 186 「会話を スキップ」** keeps the katakana スキップ that the button had before; 「会話を とばす」 is the kana alternative for a younger listener. Screen readers only.
22. **Row 185 「名前(なまえ)を 変(か)える」** repeats the 手帳 button that opens the dialog, so the player sees where they are; 「名前(なまえ)を つけなおす」 is a softer alternative.
