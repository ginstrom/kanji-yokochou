# Natural play: 畑 tools, the 習字 introduction and the 手帳 that calls for attention

## 1. Purpose and status

**Feature.** `natural-play` ([feature record](../features/natural-play.md)). The user's request: a player seeing the game for the first time should know what to do, and what to do next, without many buttons to press. It has three parts:

- the 畑 played by picking up a tool and tapping the soil;
- a short first-visit scene and a one-time rank explanation in 習字;
- a 手帳 that flashes and wiggles once when something new is in it, with an explanation the first time it opens.

**Problem.**

- **The 畑 is a form, not a game.** A player picks a cell, and a row of buttons appears under the board: 穴を 掘る, 埋める, 種を まく, 土を かぶせる, 水を やる, 収穫 する, 植え替える, 飾る. The row changes height after each step, so the board needs a tap guard. The cover step exists to set up a reading test on Mugi's note, and the user does not want it.
- **習字 never says what it is for.** The desk opens straight onto a card. Ranks D to S, the trace cap at C, the daily count of new kanji and the 字の 壁 are explained only by small labels and a folded 「ランクの 見方」. The first rank-up shows confetti and 「D クリア！」 with no word on what D means or what comes next.
- **The 手帳 dot means almost nothing.** `hasNewQuest` is true whenever any entry is `new`. The daily 習字 entry is `new` all day while cards remain, so the dot is on most of the time and a new errand or notice looks like every other day. Nothing ever explains what the 手帳 is.

**Outcome.**

- The 畑 has a tool bar under the board with こて, 種 and じょうろ, plus the スプリンクラー when it is owned. Pick a tool, then tap the soil. Ripe plants are picked by tapping them. Planting is three actions: dig, sow, water. The tool the board needs next glows, and the status line says what to do.
- On the first visit to 習字, 先生 explains it in six short pages that can be skipped. The first rank-up of the game adds a 先生 note to the celebration that shows the ladder.
- The 手帳 wiggles once when an entry the player has not seen appears. It explains itself the first time it opens.

**Status: draft, ready for the user's review.** No blocking questions. Decisions D1–D8 (§8) each carry a recommendation. The design assumes the recommendations; any decision the user changes affects only the sections it names. All new copy is provisional until approved (Appendix A).

**Baseline.** Branch `natural-play` at `b58590a` (the river-fishing PR head). Save version 8.

**Inputs.**

- The feature record and its verbatim requests.
- [player-onboarding](player-onboarding.md): copy rules (Appendix A), and the save rules in §5.0 and R16–R20.
- [river-fishing](river-fishing.md): structure, and the v8 save (§5.4).
- [minigame-progression](minigame-progression.md): the desk, the ranks, the celebration and the tap guard.
- [release-plan](../release-plan.md) §4.2: save compatibility by phase.
- Code: `garden.ts`, `plot-board.ts`, `garden-view.ts`, `progress.ts`, `catalog.ts`, `rewards.ts`, `dialogue.ts`, `onboarding.ts`, `scenes.ts`, `brush-desk.ts`, `minigames/shuji.ts`, `clear-celebration.ts`, `ranks.ts`, `rank-bar.ts`, `scheduler.ts`, `quests.ts`, `neighborhood.ts`, `neighborhood.css`, `index.html`, `tap-guard.ts`, `copy-check.test.ts`, `content-check.ts` and README.

## 2. Requirements and scope

### 2.1 Functional requirements

**Part 1: 畑 tools**

| ID | Requirement |
| --- | --- |
| R1 | **Tool bar.** Once the opening packet is chosen, a tool bar sits directly under the board with こて, 種 and じょうろ. The スプリンクラー joins it when owned (§4.1). Tapping a tool picks it up. Tapping the held tool puts it down. Only one tool is held at a time. |
| R2 | **Tool use.** With a tool held, tapping a cell applies it (§4.2 table): こて digs empty soil, fills an old hole, and lifts a growing plant to move it. 種 sows the held kind into a hole. じょうろ waters. A cell the tool cannot act on changes nothing and gets a short hint. |
| R3 | **No cover step.** Sowing puts the seed in and covers it in one action. The player never covers seeds. The garden model stops producing the `seeded` stage. |
| R4 | **Harvest by tapping.** A ripe plant is picked by tapping it, with any tool or none. The opening plant keeps its rule: it cannot be picked before it is delivered. |
| R5 | **Held tool is visible on a phone.** The held tool's button is raised and pressed. The board marks every cell that tool can act on. The tool's sprite plays its action on the tapped cell. On a mouse or pen, the cursor becomes the tool (§4.3). |
| R6 | **What next.** With no tool held, the status line gives the board's next step, and the matching tool glows (§4.4). Tapping a cell with no tool shows its status and points to the tool it needs. |
| R7 | **Opening.** Planting the opening plant uses the same tools. Coach lines guide dig, sow and the note. Mugi's note, the `plant` scene's evidence, and the sprout scene and its puddle retry keep working (§4.5). |
| R8 | **Saves keep working.** A v8 save with plots in `hole`, `seeded` or `covered` loads with nothing lost. `seeded` plots become `covered`. `saveVersion` stays 8 (§5.6). |
| R9 | **Decorations and the sprinkler keep working.** Decorations are placed, moved and put away as today, from a cell tapped with no tool or from the garden's 「飾る」 button. The sprinkler waters in one tap. |

**Part 2: 習字**

| ID | Requirement |
| --- | --- |
| R10 | **First-visit scene.** The first time the desk opens on a save with no 習字 work, 先生 speaks six short pages in the dialogue-card style before the first card. They cover what the desk is for, the daily new kanji, ranks D→S, tracing up to C, どんぐり and the 字の 壁. It can be paged through or skipped with >>. It is seen once (`guide.shujiIntro`). |
| R11 | **First rank-up note.** When a check clears the first tier of the whole game, the celebration panel also shows a 先生 note and a D–S ladder with the new rank lit. This needs no flag: it is the clear that takes the save from no cleared tier to one. |
| R12 | **Replay.** 先生's scene can be watched again from the 手帳's 思い出 section, beside 「むぎとの 出会いを 見る」. |

**Part 3: 手帳**

| ID | Requirement |
| --- | --- |
| R13 | **Attention.** When an open `new` entry appears whose attention key (§4.9) the player has not yet seen in the 手帳, the visible 手帳 button flashes and wiggles once, about 1 s, after the screen settles. It does not repeat for the same keys until the page reloads. |
| R14 | **Seen.** Opening the 手帳 marks every current `new` key as seen (`guide.notebookSeen`), in one save. The dot shows unseen keys only (D6). |
| R15 | **Quiet times.** No attention plays during onboarding, the move-in, Mugi's greeting, the opening before the street opens (`isStreetOpen` false), 先生's scene, an open dialog, or under reduced motion. Under reduced motion the dot still shows. |
| R16 | **First open.** The first time the 手帳 opens, a short explanation sits at the top of the page with a 「わかった」 button. It is seen once (`guide.notebookIntro`), set on 「わかった」 or when the dialog closes. |

**All parts**

| ID | Requirement |
| --- | --- |
| R17 | **Copy.** All new player-facing copy is in Appendix A, follows the child-audience rules, passes the copy check, and is provisional until the user approves it. |
| R18 | **Accessibility.** Keyboard and screen-reader use stay complete (§4.10). Every animation is skipped under `prefers-reduced-motion: reduce`, and no state is shown only by motion. |
| R19 | **Two tabs and taps.** The two-tab save rules (`isBehind`, `storedAhead`, `saveUnlessBehind`, `refuseNewerSave`) are unchanged. Every tool tap on a cell goes through the tap guard. |

### 2.2 Quality constraints

- **Phone first.** The narrowest layout is 320 × 568 (README, `npm run android -- small`). The board and the tool bar must fit together without scrolling past the board on a 375 × 667 iPhone SE. Every target is at least 44 × 44 px.
- **Pure rules.** Tool rules sit in DOM-free modules (`plot-board.ts`, `garden.ts`, `quests.ts`), as today, so they can be unit-tested.
- **One save per action.** Each tool action that changes something persists once, then re-renders, as board actions do today.
- **Copy check.** No run of 6 or more hiragana unless allow-listed. Every new module that holds copy is added to `copyFiles` in `src/copy-check.test.ts`.

### 2.3 Non-goals

- Kentei drills (`kentei-drills`), seasons, park events and the general store (`seasons-and-events`). §6.3 lists the hooks they would need.
- New plant kinds, growth rules, prices or rates.
- Changing the sprout scene's reading test, Mugi's notes, or any scene note text.
- A full tutorial mode, arrows over the screen, or forced steps outside the opening.
- Guidance for places outside the three areas. §6.4 lists suggestions.

### 2.4 Acceptance criteria

| AC | Requirement | Check |
| --- | --- | --- |
| AC1 | R1, R2 | With こて held, tapping an empty cell makes a hole, and tapping an older hole fills it. With 種 held, tapping a hole sows and the cell shows 種 with a water badge. With じょうろ held, tapping that cell makes it growing, watered today. Each action writes one save. |
| AC2 | R3 | No player action reaches `seeded`. `cover` and the `float` outcome are gone. The 土を かぶせる button and the soil swipe are gone. |
| AC3 | R4 | Tapping a ripe plant with no tool, こて, 種 or じょうろ harvests it: +1 seed and +3 どんぐり, as today. |
| AC4 | R5 | With a tool held, its button has `aria-pressed="true"`, every cell it can act on has `data-tool-target`, and the cells' accessible names end with what the tool would do there. |
| AC5 | R6 | With no tool held and nothing selected, the status line shows the hint for the board's state (§4.4), and the matching tool has `data-suggested`. |
| AC6 | R7 | A new game can be played through to the sprout and delivery with tools only. Before it is delivered, the opening plant cannot be picked or moved. Watering the opening sprout still gives the puddle retry. |
| AC7 | R8 | A stored v8 save with `seeded`, `covered` and `hole` plots loads with `reset: false`. Its `seeded` plots are `covered`, seed and dates untouched. A save without `guide` loads. A save with an invalid `guide` loads, with the bad parts dropped. |
| AC8 | R10, R12 | A fresh save's first desk visit shows 先生's six pages, then the first card. A reload after the scene, or a second visit, goes straight to the card. A save with 習字 work never shows it unasked. The 手帳 replay shows it again and returns to the 手帳. |
| AC9 | R11 | The first clear of the game shows the note and the ladder in the celebration. Later clears do not. |
| AC10 | R13–R15 | When a new errand appears, the 手帳 button wiggles once. Opening the 手帳 clears the dot. Tomorrow's 習字 entry wiggles it again once. Nothing wiggles under reduced motion or while the opening is in progress. |
| AC11 | R16 | The first 手帳 open shows the explanation. After 「わかった」 or closing, it never shows again, including after a reload. |
| AC12 | R17 | `npm test` (the copy check included) and `npm run content:check` pass. |
| AC13 | R18 | Keyboard alone can pick a tool, act on a cell, put the tool down (Escape) and harvest. VoiceOver and TalkBack announce each result through the status line. Under reduced motion no element animates. |
| AC14 | R19 | A double tap on a cell with こて digs once (the second tap is guarded). Two tabs: a stale tab that sows is still refused by `isBehind` (`garden.sown`). |

## 3. Current system (inspected at `b58590a`)

**Garden model** ([`src/garden.ts`](../../src/garden.ts)):

- `Plot.stage` is `hole | seeded | covered | growing`.
- `dig` makes a hole, and `fill` removes it. `sow` takes a seed and moves a hole to `seeded`, raising `sown`. `cover` moves `seeded` to `covered`.
- `water` returns `float` on `seeded`, plants a `covered` plot (making it `growing` and watered), and waters a `growing` one.
- `harvest` needs growth 4 and gives a seed and +3 どんぐり.
- `move` (植え替え) requires `owns(p, "trowel")`.
- `validPlot` rejects nothing it can repair.
- `needsWater` hides the badge on the opening cell while planting, so it does not give away the note's answer.

**Board rules** ([`src/plot-board.ts`](../../src/plot-board.ts)):

- `cellActions` lists the buttons for a selected cell. `act(p, cell, action, day, seed)` is the single entry point, and returns an `Outcome`.
- While planting, the opening cell sows `openingSeed` whatever the picker says. `cellLocked` keeps the other cells inactive once the opening hole is dug.
- The `float` result on the opening cell marks the `plant` attempt `retried`.
- The trowel's move mode and the decoration rules are here too.

**Board view** ([`src/garden-view.ts`](../../src/garden-view.ts)):

- `selected` cell, `picking` (seed sheet), `moving`, decoration modes, and the status line (`#board-status`, a live region kept across refreshes).
- `animate(cell, "dig" | "water" | "bounce")` runs nothing under reduced motion.
- A tap guard (400 ms) covers board buttons, picks and the mode buttons. Cell taps are not guarded, since selecting is harmless.
- The soil swipe covers a selected `seeded` cell.

**Opening.** The sequence is choose → planting → planted → sprout → delivered.

- Mugi's greeting ([`src/dialogue.ts`](../../src/dialogue.ts)) ends with the packet choice. The `story:first-packets` grant puts both packets in もちもの.
- While planting, the `plant` scene note shows: 「土をかぶせて、水を少し。」 Its actions are `cover` and `water`, and the answer is `water`, done after cover. Watering first makes the seeds float and records `retried`.
- Watering the covered opening plot sets `planted`, and the street opens (`isStreetOpen`).
- The next day the `sprout` scene asks 水を やる or 届ける. 水 on the sprout gives the puddle, and 届ける delivers.

**The trowel.** `quest:first-harvest` grants the `trowel` tool (catalog `こて`, not sold). The shop shows an info row: 「初めて 収穫 すると もらえるよ」. Inventory lists the じょうろ always and other tools when owned.

**Save** ([`src/progress.ts`](../../src/progress.ts)):

- v8, with no migration chain (player-onboarding §5.0). An older or invalid save starts fresh.
- `validCurrent` tolerates and keeps unknown top-level keys. Only `daily` and `notes.backPayIds` may be absent. `sanitize` repairs content drift (unknown IDs, an invalid `daily`) without resetting.
- One-time flags today: `introSeen`, `street.metMugi`, `painterPreview`.

**習字** ([`src/brush-desk.ts`](../../src/brush-desk.ts), [`src/minigames/shuji.ts`](../../src/minigames/shuji.ts), [`src/ranks.ts`](../../src/ranks.ts), [`src/clear-celebration.ts`](../../src/clear-celebration.ts)):

- `goTo("brush")` opens the desk on the next card. The scheduler introduces up to 5 new kanji a day plus due reviews.
- Ranks D–S clear at scores 50/62/73/84/92. Tracing clears only D and C (`traceCap`).
- A clear shows `mountCelebration`'s panel: badge, heading 「{字} D クリア！」, 「よく 書けたね！」 and three choices.
- `firstAttemptLine` already welcomes the first attempt.

**手帳** ([`src/quests.ts`](../../src/quests.ts), [`src/neighborhood.ts`](../../src/neighborhood.ts), [`src/neighborhood.css`](../../src/neighborhood.css), `index.html`):

- Two 手帳 buttons (`[data-open-notebook]`, map and place toolbars) get `.has-new` (a red dot) when `hasNewQuest` is true. `refreshNotebook` runs after every save and render.
- The dialog lists 「今 やる こと」, more, done, 思い出 (with the move-in and Mugi replays), and the credits.

## 4. Proposed behaviour

### 4.1 The tool bar

```
┌───────────── board (4 × 3) ─────────────┐
│  ▢  ▢  ▢  ▢                              │
│  ▢  ▢  ▢  ▢     cells the held tool can  │
│  ▢  ▢  ▢  ▢     act on: dashed inset     │
└──────────────────────────────────────────┘
 [こて] [種 花×2] [じょうろ] [スプリンクラー]   ← tool bar (role=group, 「どうぐ」)
 こてで、畑に 穴を 掘ろう。                    ← status line (live region)
 [もちもの] [納屋] [飾る]  ◯ 12                ← garden tools row, unchanged
```

- **Placement.** The bar goes directly under the board and above the status line. The thumb moves from tool to soil in a short arc, and the status line sits under both.
- **Buttons.** Each is at least 56 × 56 px, with a 32 px pixel sprite above a one-word label.
  - こて uses `trowel.png`.
  - 種 uses the held packet's art and shows 「{名前}×{n}」 while held. When no seed is held it shows the generic 種 label and the art of the first owned seed.
  - じょうろ uses `watering_can.png`.
  - スプリンクラー uses `sprinkler.png`.
  - Four buttons fit 320 px: 4 × 64 px plus gaps.
- **Picking up and putting down.**
  - Tap a tool to pick it up. Tap the held tool to put it down. Picking another tool swaps.
  - Escape puts the held tool down, after the existing Escape order (move, placement, decoration sheet, seed sheet).
  - The held tool is view state only, like `moving`. Leaving the garden, a new day, or a save adopted from another tab puts it down.
- **種 with several kinds.** If more than one seed kind is owned, tapping 種 (not held) opens the existing seed sheet, retitled 「どの 種を まく？」. The player picks a kind, and the sheet's やめる cancels. With one kind it is picked up at once. With none, the sheet shows the existing no-seeds line and shop pointer. To change kind, put 種 down and pick it up again. When the held kind runs out, 種 is put down with a line.
- **スプリンクラー** is an action, not a held tool. It shows only when owned and something is waterable, as today. A tap waters everything, with one save. It puts down any held tool first, and has no `aria-pressed`.
- **When the bar shows.** It shows from `planting` on. It is hidden during `choose` (no board) and in move or placement mode, where only やめる acts. It stays in the DOM, disabled, in those modes, so the page does not shift under a double tap (the step 23 rule).

### 4.2 What each tool does

The single entry point is `useTool(p, held, cell, day, fresh)` (§5.2). Rows are the cell's state, columns the held tool.

| Cell | こて | 種 (kind *k*) | じょうろ | no tool |
| --- | --- | --- | --- | --- |
| empty soil | **dig** → hole | hint H18 「まず こてで…」 | hint H17 | select. Status, and 飾る if possible (§4.6) |
| hole, `fresh` (dug by this view's last action) | hint H11, and `fresh` cleared | **sow** *k* → covered | hint H17b | select. Status and hint |
| hole, not fresh | **fill** → empty | **sow** *k* → covered | hint H17b | select. Status and hint |
| covered (sown) | hint H19 | hint H19 | **water** → growing, watered today | select. Status and hint |
| growing < 4, not watered today | **lift** (move mode), D3 | hint H19 | **water** | select. Status and hint |
| growing < 4, watered today | **lift** | hint H19 | line H16 (already watered) | select. Status |
| ripe (growth 4) | **harvest** | **harvest** | **harvest** | **harvest** |
| decoration | hint H21 | hint H21 | hint H21 | select. 動かす, しまう (today's row) |
| locked (opening, another cell) | line 「まずは 一つ 植えてみよう」 (existing) | same | same | same |

**Notes.**

- **`fresh` hole.** A double tap with こて would dig and then fill, and a slow second tap is not caught by the 400 ms guard. So a hole dug by the view's last tool action answers the next こて tap with a hint and is then no longer fresh. A third tap fills it. `fresh` is view state: the last action's cell when it was a dig, else null.
- **Opening cell.**
  - While planting, 種 on the opening hole sows `openingSeed` whatever kind is held, as `act` does today.
  - じょうろ on the covered opening plot gives `plantedOpening`.
  - In `sprout`, じょうろ on the opening cell gives `puddle`, as the cell's 水を やる does today.
  - Before `delivered`, the opening plant cannot be lifted (hint H20b) or harvested. (It can ripen before then: the sprout's rain grows it. D13 gives the idle line for that case.)
- **Rain days.** Watering a growing plot on a rain day is allowed, as today. The badge and the suggestion follow `needsWater`, which already skips rain.
- **Wrong-tool hints** change nothing and persist nothing. The cell gives a small shake (§4.3), and the right tool glows for 2 s.
- **Taps with no tool.** Selection works as today: the cell outline, `aria-pressed`, the status line. The action row shows only the decoration buttons (飾る, 動かす, しまう). The plot buttons are gone.
  - *Changed by the user 2026-12-05 (D9).* On a cell a tool would act on (こて on empty soil, 種 on a hole while a seed is owned, じょうろ on a covered or thirsty plot), a tap with no tool still selects the cell (outline, `aria-pressed`, the decoration row's 飾る), and the status line says H29 for that tool, which is highlighted for 2 s and bounces once (no motion under reduced motion; the highlight still shows). The undelivered opening plant gives H20b. A ripe plant still harvests (D1). Cells no tool acts on (a decoration, a locked cell, a hole with no seeds, a plant watered today) select with their status line as above. Nothing is saved.
- **Harvest.** After a harvest, focus stays on the now-empty cell, and the held tool stays held. The first-harvest grant card shows as today (contents per D3).

### 4.3 Showing the held tool, and feedback

- **Held state.** The held tool's button is pressed: raised, with a 3 px ink outline and the sprite nudged up 2 px. It has `aria-pressed="true"` and `data-held`. The board gets `data-tool="trowel|seed|can"`.
- **Targets.** Cells the held tool can act on (`toolTargets`, §5.2) get `data-tool-target`. They show a dashed inset outline in the tool's colour: こて brown, 種 green, じょうろ blue. It is static, so it is the same under reduced motion. The water badge stays as today.
- **Cursor.** On `(hover: hover) and (pointer: fine)` only, `.board[data-tool] .cell` uses the tool sprite as a cursor (`cursor: url(...) 8 24, pointer`). Touch phones get the pressed button and the targets.
- **Action animations** run on the tapped cell, 300–520 ms each. None run under reduced motion, and the new state is drawn either way.

| Action | Animation |
| --- | --- |
| dig | the existing `pup_dig` two-frame overlay, plus a 4 px trowel sprite dip |
| fill | the hole tile fades to soil (200 ms) |
| sow | the packet sprite tips over the cell, `plot_seeded` shows briefly, then `plot_covered` replaces it (the cover, now automatic, 480 ms) |
| water | the existing shimmer, plus the can sprite tilting over the cell |
| harvest | the plant sprite rises 12 px and fades, then the existing どんぐり pop (`balancePop`) |
| lift / put down | the existing `bounce` |
| wrong tool | a horizontal shake of ±3 px, 2 cycles in 240 ms |

- **Sprites.** All exist in `src/assets/sprites` (`trowel`, `watering_can`, `seed_*`, `plot_seeded`, `plot_covered`, `pup_dig__a/b`). No new art is required. A dedicated sow frame is optional polish (§5.8).

### 4.4 What next: the suggestion and the idle hint

`suggestion(p, day)` (pure, §5.2) returns the board's next step and the tool for it. Order, first match wins:

| # | Board state | Tool that glows | Idle status line |
| --- | --- | --- | --- |
| 1 | opening `planting`, no hole | こて | H25a 「こてで、植える 場所に 穴を 掘ろう。」 |
| 2 | opening `planting`, hole | 種 | H24c 「種を 持って、穴に まこう。」 |
| 3 | opening `planting`, sown | じょうろ | H25c 「むぎの メモを 読んでみよう。」 |
| 4 | opening `sprout` | none | the existing opening line (the scene buttons ask); H25c while the opening plant is ripe (D13) |
| 5 | a ripe plant | none, the plant itself glows | H24a 「とれごろの 畑を タップして、収穫しよう！」 |
| 6 | a plot that `needsWater` | じょうろ | H24b 「じょうろで 水を やろう。」 |
| 7 | a hole and a seed owned | 種 | H24c |
| 8 | an empty undecorated cell and a seed owned | こて | H24d 「こてで 穴を 掘って、種を まこう。」 |
| 9 | no seed owned, shop open | the 納屋 button | H24e 「種は むぎの 納屋で 買えるよ。」 |
| 10 | otherwise | none | H24f 「明日 また 見に 来よう。」 |

- **Glow.** The suggested tool gets `data-suggested`. That is a soft 2-cycle pulse (1.2 s) when it first appears for a state, then a static ring. Under reduced motion it is the static ring only. A ripe plant uses the existing `bounce` once per render of a new ripe set, plus a static sparkle class.
- **When the idle line shows.** Only when no tool is held, nothing is selected, and no result line is pending. A result line (§A) replaces it until the next tap. Holding a tool shows that tool's pick line (H6–H8).
- **Opening's reading test.** The opening plot still hides its water badge while planting (`needsWater`, unchanged). The can glows after sowing, and the coach line sends the player to the note. D2 records the trade.

### 4.5 The opening, step by step

| Stage | Before | After |
| --- | --- | --- |
| choose | Mugi's greeting, then the packet choice | unchanged |
| planting, no hole | title 「どこに 植える？」, doorstep hint, tap a cell, then 穴を 掘る | same title and doorstep hint. Tool bar shows, こて glows, coach H25a. Dig with こて. |
| planting, hole | 種を まく (opening packet) | 種 glows, coach H24c. With 種 held, tap the hole: the opening packet is sown and covered. Other cells are locked, as today. |
| planting, sown | note 「土をかぶせて、水を少し。」. 土を かぶせる or swipe, then 水を やる. Watering first gives `float` and `retried`. | The note shows (the `plant` scene, unchanged text and ID). The plot is already covered. じょうろ glows, coach H25c. Water: `plantedOpening`, the scene completes, the street opens. |
| planted | teacher invite, 「次の 日に…」 | unchanged |
| sprout | scene buttons 水を やる and 届ける. The cell's 水を やる gives the puddle. | Scene buttons unchanged. じょうろ on the cell gives the puddle. |
| delivered | normal board | normal board with the tool bar |

- **Copy that stays.** Mugi's greeting and the pocket line are unchanged. The note stays as written: the sow animation shows the seed being covered, so 「土を かぶせて、水を 少し」 still describes what happened and what to do next. The `plant` scene's `actions` (`cover`, `water`) are not drawn as buttons. They stay as data, so the scene's evidence shape is unchanged.
- **Retries.** The `retried` mark from `float` can no longer happen. A player can still mark `hinted` by opening the gloss.

### 4.6 Decorations and moving plants

- **Decorations.** With no tool held, tapping a decoration cell selects it with 動かす and しまう. Tapping an empty cell offers 飾る when `canDecorate`. The garden's 「飾る」 button is unchanged. All of these work as today.
- **Moving a plant (D3).** こて on a growing plant that is not ripe lifts it. The status shows 「どこに 移す？」, targets are marked, and やめる and Escape cancel. Tapping a target puts it down. The bar is disabled meanwhile. `moveState`, `moveTargets` and `move` are reused. Only the `owns(p, "trowel")` check goes (D3).

### 4.7 習字: 先生's first-visit scene

- **When.** `goTo("brush")` while `guide.shujiIntro` is not set and the save has no 習字 work (`srs.done === 0` and no `ranks.shuji` entry). Existing players with 習字 work skip it, and their flag is set silently on the first desk visit.
- **Where.** In the desk, in place of the おけいこ card. The desk heading and tabs stay visible. The panel `#shuji-intro` uses the `mugi-dialogue` structure. A 先生 nameplate and the `brush_teacher` sprite sit at 2× (84 px) beside the text. One page per tap, with >> to skip.
- **Illustrations.** The ladder pages show the existing `rank-medal` markup D C B A S in a row (`aria-hidden`, since the text says it).
- **Pages.** These are the six pages S1–S6 in Appendix A:
  1. what the class is for;
  2. 5 new kanji a day, and old ones come back;
  3. good writing raises a kanji's rank, from D up to S (with the ladder);
  4. tracing counts up to C, and from B you write on your own;
  5. どんぐり come from writing, and the 字の 壁 shows every kanji;
  6. 「さあ、書いてみよう！」
- **Next labels.** 次へ on pages 1–5. 「はじめる」 on page 6, or 戻る in a replay.
- **Ending.** The last page or >> sets `guide.shujiIntro = true`. Then the desk opens the next card in the same single save as `shujiView.open` (one persist). Focus moves to the card heading.
- **Reload mid-scene.** The scene starts again from page 1 (the flag is not set yet). There is no page index in the save.
- **Replay (R12).** The 手帳's 思い出 gains 「先生の お話を 聞く」, shown once `guide.shujiIntro` is set. It closes the 手帳 and opens the desk with the scene in replay mode. The last page reads 戻る and returns to where the player was, as `greetingReplay` does for Mugi. It writes nothing.

### 4.8 習字: the first rank-up

- **Detection.** `firstClear = result.cleared !== null && before every shuji RankProgress had cleared === 0`. The adapter computes it from the ranks before the check (`rankOf` over `ranks.shuji`, already in memory) and passes it to `celebration(...)` as a new field.
- **Panel.** When `firstClear`, the panel adds a `.clear-teacher` block between the heading and the choices:
  - a 32 px 先生 sprite;
  - three lines R1–R3 (Appendix A);
  - a ladder strip of the five medals, with the cleared one filled and the rest outlined.
- **Accessibility.** The strip is `role="img"` with the label 「ランク D、C、B、A、S。今は D」. The panel's accessible name is unchanged. The block is read in order after the heading.
- **What does not change.** The panel's three choices are unchanged, and nothing more is saved. Confetti follows the existing reduced-motion rule. If the player reloads before reading it, the note is not shown again. That is accepted, since the desk's 「ランクの 見方」 fold keeps the legend.

### 4.9 手帳: attention and the first open

**Attention keys.** `attentionKeys(p, day): string[]` in `quests.ts` returns one stable key per open `new` entry. A key changes only when the entry is news again:

| Entry | Key | Why |
| --- | --- | --- |
| mugi, plant, paint, studio, shop | `id` | one-time story beats |
| sprout | `sprout` | one-time |
| park | `park:1` before `parkClosed`, `park:2` after | the second notice is news |
| brush | `brush@{day}` | each day's practice is news once a day |
| garden | `garden@{day}:{water or ripe}` | one alert per day per kind, not per count |
| memo | `memo@{day}` | a memo that day |
| trial | `trial:{runs}` | the first offer, then each retry |
| homework | `homework@{errand.createdOn}` | each new errand |
| river | `river:{buy-rod or try}` | each river step |

**Unseen.** `unseen = attentionKeys(p, day) − (p.guide?.notebookSeen ?? [])`.

- **Dot (D6).** `.has-new` follows `unseen.length > 0`, not `hasNewQuest`. The dot's aria label is unchanged. `hasNewQuest` stays exported for anything else that uses it.
- **Wiggle.**
  - **When.** `refreshNotebook` adds `.attention` to the visible 手帳 button when all of these hold: `unseen` has a key not in the page's in-memory `wiggled` set, R15 allows it, and the button is visible.
  - **Delay and once.** It plays 600 ms after the render, once. The keys then go into `wiggled`.
  - **Animation.** A 900 ms keyframe: background flash to the dot colour and back, twice, and a rotate of ±8° for 3 cycles, ending at rest. `.attention` is removed on `animationend`.
  - **Reduced motion.** `@media (prefers-reduced-motion: reduce)` disables it. The dot still shows.
- **Opening the 手帳.**
  - **Seen.** `guide.notebookSeen` becomes the current `attentionKeys`, which also prunes old keys, so the list stays at most about 15 entries. It is saved with one persist. The dot clears.
  - **First open.** When `guide.notebookIntro` is not set, a `.notebook-intro` block sits above 「今 やる こと」 with lines N1–N3 and a 「わかった」 button. 「わかった」 hides it, sets the flag and persists. Closing the dialog also sets the flag. Focus goes to the intro's first line (`tabindex="-1"`) when shown, else as today.
  - **Speaker.** The block is narration with no speaker: the 手帳 is the pup's own. No pup line is added, so `pup-voice.test.ts` needs nothing.

### 4.10 Accessibility

- **Tool bar.** `<div role="group" aria-label="どうぐ">`, made of `<button aria-pressed>`. The スプリンクラー is a plain button.
- **Picking a tool** announces the pick line (H6–H8) through the status line.
- **Cells.**
  - **Name.** Each cell keeps its status name (`cellName`). With a tool held, a cell it can act on gets a suffix: 「、穴を 掘れる」, 「、種を まける」, 「、水を やれる」, 「、収穫 できる」, or the existing 「、ここに 移せる」.
  - **Not disabled.** Cells the tool cannot act on are not `aria-disabled`, since a tap gives a hint.
  - **Locked cells** stay `aria-disabled`.
- **Focus.** After a tool action, focus stays on the acted cell, so a keyboard user can Tab on and repeat. After a lift it goes to やめる, as today. After a harvest it stays on the cell.
- **Screen readers.** Every result goes to `#board-status`, which is kept across refreshes, as today. Glow, targets and wiggle are visual extras. Each has a text or name equivalent: the idle line, the cell suffixes, and the dot's aria label.
- **Dialogue.** 先生's pages use the `mugi-dialogue` pattern: one button per page, and the >> skip labelled 「会話を スキップ」. The 手帳 intro is plain text plus a button.
- **Reduced motion.** `reducedMotion()` gates every new animation in TypeScript, and `@media (prefers-reduced-motion: reduce)` gates the CSS ones. No state is shown by motion alone.

## 5. Technical design

### 5.1 Files (all proposed)

| File | Change |
| --- | --- |
| `src/garden.ts` | `sow` goes hole → `covered`. `cover` is removed, and so is the `float` result of `water`. `move` drops `owns(p, "trowel")` (D3). `Plot.stage` becomes `hole \| covered \| growing`. `validPlot` still accepts `seeded` (stored v8) and `normalizePlots` converts it (§5.6). `needsWater` is unchanged. |
| `src/plot-board.ts` | Removes `cellActions`, `act`, the plot `BoardAction`s, `harvestLabels` and `labels.cover` and `labels.sow`. Keeps the decoration and move rules. Adds `Tool`, `Held`, `useTool`, `toolTargets`, `toolSuffix`, `suggestion`, `toolCopy` (§5.2). `cellButtons` returns decoration buttons only. |
| `src/garden-view.ts` | The tool bar, `held` and `fresh` view state, cell taps routed to `useTool` under the tap guard, target and suggestion attributes, the new animations, and the idle line. Removes the plot action row, `picking` for sow (the seed sheet now picks a kind to hold), and the soil swipe. |
| `src/catalog.ts` | `quest:first-harvest` contents per D3 (§5.5). |
| `src/shop-view.ts` | Removes the `trowelHint` info row (D3). |
| `src/inventory-view.ts` | Lists こて always, beside じょうろ. A stored `trowel` is not listed twice. |
| `src/progress.ts` | The `guide?` field, `sanitizeGuide`, and `normalizePlots` called from `sanitize` (§5.6). |
| `src/dialogue.ts` | Generalised to `dialogueCard(script, index, opts)` with speakers `mugi`, `pup` and `teacher`. `greetingCard` becomes a thin wrapper, so its output is unchanged. Adds `teacherIntro` (S1–S6). |
| `src/brush-desk.ts`, `src/minigames/shuji.ts` | The `#shuji-intro` panel and its flag and save. `firstClear` passed to the celebration. |
| `src/clear-celebration.ts` | `ClearCelebration.firstClear: boolean`. `panelContent` adds the teacher block. The copy goes in `celebrationCopy`. |
| `src/quests.ts` | `attentionKeys`. `unseenKeys(p, day)`. |
| `src/neighborhood.ts`, `src/neighborhood.css` | The dot from `unseenKeys`, the `.attention` animation and its gating, seen-marking on open, the intro block, and the 先生 replay button. `neighborhood` gets a `persist` dependency if it lacks one. |
| `src/main.ts` | `goTo("brush")` and the replay route for 先生's scene. Wiggle gating (onboarding, replays, cutscene). The `activeScene` `seeded` branch simplified. |
| `index.html` | The `.notebook-intro` slot, and the 「先生の お話を 聞く」 button beside `#replay-mugi`. |
| `src/style.css` | Tool bar, held, target, suggested, cursor, and the animation keyframes, each with a reduced-motion override. |
| `src/copy-check.test.ts` | Adds `src/brush-desk.ts`, `src/clear-celebration.ts` and `src/minigames/shuji.ts` if they hold new copy, plus any new module, to `copyFiles`. |
| `README.md` | Rewrites the garden bullets ("Pick a cell, then dig…") and the opening walk-through for tools. Mentions 先生's scene and the 手帳 attention. |

### 5.2 Tool rules (in `plot-board.ts`, DOM-free)

```ts
export type Tool = "trowel" | "seed" | "can";
export type Held = { tool: "trowel" } | { tool: "seed"; seed: SeedId } | { tool: "can" } | null;

export type ToolOutcome =
  | "dug" | "filled" | "sown" | "planted" | "plantedOpening" | "watered" | "puddle" | "harvested" | "lifted"
  | { hint: Hint };   // nothing changed
export type Hint = "needHole" | "needSeed" | "freshHole" | "alreadyWatered" | "planted" | "decorated" | "locked"
  | "openingLocked" | "full" | "noTool";

/** Applies `held` to `cell`. Mutates `p` only for non-hint outcomes. `fresh` is the cell dug by the view's last action. */
export function useTool(p: Progress, held: Held, cell: number, day: number, fresh: number | null): ToolOutcome;

/** The cells `held` would change (no hints): drives data-tool-target and the aria suffix. */
export function toolTargets(p: Progress, held: Exclude<Held, null>, day: number): number[];

/** The accessible-name suffix for `cell` under `held`, or "". */
export function toolSuffix(p: Progress, held: Held, cell: number, day: number): string;

/** The board's next step (§4.4): the thing to glow (a tool, the 納屋 button or the ripe plants) and the idle line key. */
export function suggestion(p: Progress, day: number): { glow: Tool | "shop" | "ripe" | null; line: IdleKey };
```

**Invariants.**

- `useTool` goes only through `dig`, `fill`, `sow`, `water`, `harvest` and `move`'s pick-up check (`moveState`).
- `lifted` changes nothing in `p`: the view enters move mode, and `move` saves on put-down, as today.
- Ripe means harvest for every `held`, `null` included.
- On a locked cell, every `held` gives `{ hint: "locked" }`.
- While planting, sowing the opening cell uses `openingSeed`, and digging the first hole sets `openingCell` (as in `act`).
- In `sprout`, watering the opening cell marks `sprout` `retried` and returns `puddle` (as in `act`).
- **No tool.** `useTool(p, null, …)` returns `harvested` for a ripe cell, and `{ hint: "noTool" }` otherwise. The view turns `noTool` into a selection.

### 5.3 View flow (in `garden-view.ts`)

```
tap tool ─▶ held = tool (or null when it was held) ─▶ refresh() ─▶ status = pick line
tap cell ─▶ held === null && not ripe ─▶ select(cell)                      (unguarded, as today)
         └▶ otherwise: guard.allow()? ─▶ useTool(...)
               hint      ─▶ status = hint line, shake(cell), glow the right tool 2 s   (no persist)
               lifted    ─▶ moving = cell, refresh, focus やめる                         (no persist)
               change    ─▶ persist() ─▶ adoptedElsewhere? stop ─▶ line, refresh, animate(cell), focus cell
                             fresh = (outcome === "dug" ? cell : null)
                             seed tool: count hit 0 ─▶ held = null, line H22
                             plantedOpening ─▶ deps.complete("plant", "") as today
```

- **Guarded taps.** The guard covers tool-bar taps and every cell tap that can act: a held tool, or no tool on a ripe plant. This keeps the step 17 rule (B1). The tool bar does not move under the finger, but a fast double tap on a cell must not run two actions. `adoptedElsewhere` also puts the held tool down.
- **New day.** On a new day (`selectedDay !== day`), `held` and `fresh` reset with the rest of the view state.

### 5.4 Dialogue generalisation (in `dialogue.ts`)

```ts
export type Speaker = "mugi" | "pup" | "teacher";
export interface Line { speaker: Speaker; line: string }
export const teacherIntro: readonly Line[];     // S1–S6
export function dialogueCard(script: readonly Line[], index: number, opts: { last: string; pupLabel: string; illustration?: string }): string;
export const greetingCard = (index: number, replaying: boolean, pupLabel: string): string => dialogueCard(mugiGreeting, index, …);
```

- **Nameplate.** 先生's is 「先生」 (ruby). The `dialogue-page` button keeps its `data-action="dialogue-next"`.
- **Separate actions.** The desk's panel uses its own actions, `shuji-intro-next` and `shuji-intro-skip`, so Mugi's greeting handler does not see them.
- **Sound.** `dialogue-sound.ts` maps `teacher` to the existing voice blip, or to none if it has no teacher voice. Planning should check.

### 5.5 Catalog and grants (D3)

- **New contents.** `quest:first-harvest` becomes `{ items: one("daikon"), acorns: 0, line: H27 }`. A daikon seed packet is a new kind for most players at that point, and it is otherwise a shop item.
- **Old saves.**
  - A save that already holds the grant keeps its `trowel`. It stays a known tool, so the save validates and `isBehind` rule 5a is unaffected.
  - A save that harvested but lacks the grant (none should exist after back-pay) gets the new contents through `owedGrants`, as any grant does.
- **Kept.** `trowel` stays in `toolIds` and the catalog (not sold) so stored saves stay valid. It is no longer granted.

### 5.6 Save: still v8, with two additive changes

**Plots.**

- `validPlot` keeps accepting `stage: "seeded"`.
- `sanitize` calls `normalizePlots(progress.garden)`, which rewrites each `seeded` plot to `covered` with every other field kept. A `seeded` plot is a hole with a seed, never watered, so `covered` is its exact successor.
- An older v8 tab still running pre-feature code could write `seeded` again. The next read here converts it. Nothing is lost, and `garden.sown` already counted the sow.

**Guide flags.** A new optional top-level field:

```ts
/** One-time guidance (natural-play). Not progress: `isBehind` ignores it. Absent on older saves. */
guide?: { shujiIntro?: true; notebookIntro?: true; notebookSeen?: string[] };
```

- `validCurrent` does not check it, as with `daily`.
- `sanitizeGuide` keeps only `true` flags and a string array of at most 64 entries. Anything else is dropped, never reset.
- `newProgress` leaves it absent.

**Why no version bump** (D5). Player-onboarding R20 says any change to the save's shape raises `saveVersion`, and a bump resets every save (release-plan §4.2). Both changes here are additive and survive old code:

- `validCurrent` already keeps unknown top-level keys, so an old tab writes `guide` back unchanged.
- An old tab reads `covered` plots, which it understands.
- An old tab can write `seeded`, which new code repairs on read.

So nothing is lost in either direction, which is the risk R20 guards against. A bump would wipe every beta save for a feature that changes no stored meaning. The design asks the user to accept this as a documented exception to R20 (D5).

**Two tabs** (unchanged rules, R19).

- `guide` is not progress. A stale tab can overwrite a flag. The result is one repeat of the intro or the wiggle, which is accepted.
- Sowing still raises `garden.sown`, which `isBehind` compares. Harvest still raises `garden.harvested`. A stale tab that acts is refused as today.

### 5.7 Copy placement

- Garden tool copy lives in `toolCopy` in `plot-board.ts` (H-rows) and `boardCopy` in `garden-view.ts` (coach and idle lines).
- 先生's scene is in `dialogue.ts`. The rank-up note is in `celebrationCopy`. The 手帳 intro is in `questCopy` (`quests.ts`).
- All of these files are in `copyFiles` except the 習字 ones (§5.1 adds them).

### 5.8 Art

No new sprite is required. Optional polish, through `art/*.sprite.toml` and `npm run sprites`:

- a 2-frame `plot_sow` (seeds falling, then a soil pat);
- a tilted `watering_can_pour` frame;
- a 64 px `brush_teacher` variant for the scene.

Each must pass `npm run sprites:check`.

## 6. Consequences

### 6.1 Compatibility and rollout

- **Saves.** v8 saves load unchanged (§5.6). No reset line is shown.
- **Mixed versions.** Old and new tabs interoperate. The old tab still shows its buttons, and the new tab repairs any `seeded` plot on read.
- **Rollback.** A pre-feature build reads the new saves. `guide` is kept as an unknown key, and `covered` is valid.
- **First harvest.** Old saves that already earned the trowel keep it. New saves get the daikon packet instead.

### 6.2 Design trade-offs

- **The opening's reading test gets weaker (D2).** It used to have a wrong path, watering before covering. Now the note confirms what the player sees, and the can glows. The user asked for a self-explanatory game, so guidance wins over the test. The note is still read, and its skills are still scheduled.
- **The dot changes meaning (D6).** The dot moves from "anything to do" to "something you haven't seen". 「今 やる こと」 still lists everything open.
- **A third こて tap fills a fresh hole.** This is a little hidden. The alternative was to drop 埋める entirely, which would leave stray holes that block decorations.

### 6.3 Hooks for later features

- **`kentei-drills`.**
  - `dialogueCard` with a `teacher` speaker gives a drill introduction for free.
  - A `guide.kenteiIntro` flag follows the same pattern.
  - `attentionKeys` gets a `kentei@{day}` key when a drill quest exists.
- **`seasons-and-events`.**
  - Event notices plug into `attentionKeys` with an event-scoped key (`event:{id}`).
  - The general store's new stock can use the same 手帳 attention.
  - Seasonal seeds need only `seedIds`, since the tool bar's 種 sheet lists any owned kind.
  - A seasonal tool would be one more `Tool` value with its column in the §4.2 table.

### 6.4 Out-of-scope suggestions (not designed here)

- **Map pins** for a newly opened place could wiggle once like the 手帳.
- **First visits.** The park and the paint shop could get a one-line first-visit explanation, using the same `guide` flags.
- **The river.** The first visit could show where to stand and when to pull.
- **The shop.** The first open of むぎの 納屋 could explain どんぐり.
- **Replays.** The move-in and Mugi replays could join 先生's replay in a single 「お話を 見る」 list, to keep the 思い出 section short.

## 7. Verification

**Unit tests (vitest).**

- `garden.test.ts`:
  - `sow` goes to `covered`;
  - `water` on `covered` plants it;
  - there is no `float`;
  - `move` works without the trowel;
  - `validGarden` accepts `seeded`, and `normalizePlots` converts it with the fields kept.
- `plot-board.test.ts`: the full §4.2 matrix (every cell state × every `Held`). It also covers:
  - `fresh` hole handling;
  - the opening rules (the opening seed, `openingCell` set on the first dig, locked cells, `plantedOpening`, `puddle`, no harvest or lift before delivery);
  - `toolTargets` and `toolSuffix` agree with `useTool`'s non-hint outcomes (a property test over random gardens);
  - every `suggestion` row.
- `progress.test.ts`:
  - a stored v8 save with `seeded` loads with `reset: false` and converted plots;
  - `guide` absent, valid, or invalid (dropped, no reset);
  - `isBehind` ignores `guide`.
- `quests.test.ts`: `attentionKeys` per entry and day, and the unseen difference.
- `dialogue.test.ts`: `greetingCard` output is unchanged (snapshot), and `dialogueCard` with the teacher script.
- `clear-celebration.test.ts`: the `firstClear` block shows only on the first clear, and is empty when null.
- `copy-check.test.ts` and `pup-voice.test.ts` pass, with the new files listed.

**View tests (jsdom, existing patterns in `garden-view.test.ts` and `garden-view-adopt.test.ts`).**

- Pick and put down a tool, and swap tools.
- The seed sheet with 0, 1 and 2+ kinds.
- A double tap on a cell digs once (the guard).
- A hint persists nothing.
- One persist per change.
- An adopted save puts the tool down.
- Escape order.
- Reduced motion: no `animate` call creates an overlay.
- The 習字 intro shows, skips and sets the flag in one save, and existing players skip it.
- 手帳: the dot follows unseen keys, opening marks seen, the intro flag is set, and the wiggle class is added once and never under reduced motion.

**Browser checks (`npm run dev`, Playwright WebKit and Chromium, and the emulators).**

- Play a new game through dig, sow and water to the sprout day using the test mode's date offset. On day 2, deliver.
- Then dig, sow and water two more plots, and advance to ripe and harvest.
- 320 × 568 (`npm run android -- small`) and 375 × 667 (`npm run ios -- small`): the board and the tool bar are both visible without scrolling, and no target is under 44 px.
- First 習字 visit and the first clear.
- 手帳 attention after a new errand.
- TalkBack on the Android emulator: the tool names and pressed state, the cell suffixes, and the result announcements.
- Use `.git/orchestrator/awake.sh` for headless WebKit runs (project memory).

**Commands.** `npm test`, `npm run check`, `npm run content:check`, `npm run build`.

## 8. Decisions (recommendations; assumed until the user decides)

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| D1 | How harvest works | (a) tap a ripe plant with any tool or none; (b) a かご (basket) tool | **(a).** A ripe plant has nothing else to do, so one more tool would add a button and nothing else. |
| D2 | The opening's `plant` note now that cover is automatic | (a) keep the text and ID; the sow animation shows the cover; (b) rewrite to 「種を まいたら、水を 少し」 | **(a).** It keeps the evidence shape, avoids an approved-copy change, and still teaches 土 and 水. It accepts that the note no longer has a wrong path. |
| D3 | The こて for moving plants (植え替え) | (a) こて always in the bar, moves plants from the start; first-harvest gift becomes a 大根 packet; (b) keep moving locked until first harvest (`trowel` grant kept, こて in the bar digs only until then); (c) a separate スコップ for digging, こて stays the move reward | **(a).** One tool that does everything a trowel does is the "video-game" feel the user asked for. (b) makes the same tool behave differently with no visible reason. (c) gives a child two near-identical tools. |
| D4 | Filling holes | (a) こて on an old hole fills it, and a freshly dug hole needs a second tap; (b) drop 埋める | **(a)** (§6.2). |
| D5 | Save version | (a) stay v8 with additive `guide?` and `seeded`→`covered` on read, a documented R20 exception; (b) bump to v9 and reset saves | **(a).** The user asked to avoid a reset, and nothing is lost either way (§5.6). |
| D6 | The 手帳 dot | (a) dot = unseen new keys, cleared by opening; (b) keep the dot = any `new` entry, and wiggle on unseen keys only | **(a).** A dot that is always on teaches the player to ignore it. |
| D7 | When the wiggle starts | (a) from `isStreetOpen` (after the opening plant is in); (b) from the start | **(a).** During the opening Mugi and the coach lines already guide. The first wiggle comes as the street opens, the first real "what next?" moment. |
| D8 | 先生 scene replay | (a) a 手帳 思い出 button; (b) none (the desk's 「ランクの 見方」 fold remains) | **(a).** It is cheap and mirrors Mugi's replay. |
| D9 | A tap with no tool (user decision 2026-12-05, after the simulated first-time player) | — | Decided: on a cell a tool would act on, the cell is still selected, the tool bounces (static highlight under reduced motion) and the status line says H29. Exceptions kept: a ripe plant harvests (D1); the undelivered opening plant gives H20b; cells no tool acts on still select (§4.2). |
| D10 | S4 wording (user decision 2026-12-05) | — | Decided: 「はじめは お手本を なぞろう。上手に なったら、自分の 力で 書いてね。」 (Appendix A.2). |
| D12 | The status line below the fold (user decision 2026-12-05, from the simulated first-time player at 390 × 844) | — | Decided: when a tap writes the board status line and it is off screen, it scrolls into view (`block: "nearest"`; smooth, instant under reduced motion). |
| D13 | The ripe opening plant before delivery (user decision 2026-12-05) | — | Decided: while the sprout opening's plant is ripe and undelivered, the idle line is H25c 「むぎの メモを 読んでみよう。」 (§4.4 row 4). The sprout's rain grows it, so it can ripen before delivery. |
| D11 | The PD1 suffixes 「、埋められる」 and 「、植え替えられる」 (user decision 2026-12-05) | — | Decided: approved as final (Appendix A.1, H28). |

**Assumptions.**

- The tool bar replaces the per-cell plot buttons entirely. Decoration buttons remain as a row.
- The pocket line and Mugi's greeting need no change.
- 先生 uses the existing teacher voice (neutral だよ/ね endings).
- The test mode's date offset is enough to verify multi-day flows.

## A. Copy (all provisional, for the user's approval)

The rules are those of [player-onboarding Appendix A](player-onboarding.md#a-copy-rules-for-the-child-audience-copy-approved-2026-12-04-follow-up-rows-included):

- natural Japanese with ruby on every kanji through `ruby()`;
- 分かち書き at 10級;
- kana where children's books use kana;
- half-width numerals;
- no run of 6+ hiragana. Every row below was checked with the copy check's `hiraganaRuns`.

Ruby is written 字(よみ), and `{…}` is a placeholder. No row is a pup line.

### A.1 畑 (Part 1)

| Key | Where | Copy |
| --- | --- | --- |
| H1 | tool bar group label (aria) | どうぐ |
| H2 | tool | こて |
| H3 | tool (no seed held) | 種(たね) |
| H4 | tool | じょうろ |
| H5 | tool (seed held) | {種の 名前}×{n} |
| H6 | status on picking こて | こてで、畑(はたけ)に 穴(あな)を 掘(ほ)ろう。 |
| H7 | status on picking 種 | {種の 名前}の 種(たね)。穴(あな)に まこう。 |
| H8 | status on picking じょうろ | じょうろで、畑(はたけ)に 水(みず)を やろう。 |
| H9 | seed sheet label (was 「種を まく」) | どの 種(たね)を まく？ |
| H10 | dug | 穴(あな)を 掘(ほ)ったよ。 |
| H11 | こて on a fresh hole | 穴(あな)が できたよ。種(たね)を まこう！ |
| H12 | filled | 穴(あな)を 埋(う)めたよ。 |
| H13 | sown (existing, kept) | 種(たね)を まいたよ。 |
| H14 | watered or planted | 水(みず)を やったよ。 |
| H15 | watered, and nothing else needs water today | 今日(きょう)の 水(みず)やりは 終(お)わり。明日(あした)が 楽(たの)しみ！ |
| H16 | already watered (existing, kept) | 今日(きょう)は もう 水(みず)を あげたよ |
| H17 | じょうろ on empty soil | まず こてで 穴(あな)を 掘(ほ)ろう。 |
| H17b | じょうろ on a hole | 先(さき)に 種(たね)を まこう。 |
| H18 | 種 on empty soil | まず こてで 穴(あな)を 掘(ほ)ろう。 |
| H19 | 種 or こて on a sown or growing plot | もう 植(う)えて あるよ。 |
| H20 | lift (existing moveCopy.prompt) | どこに 移(うつ)す？ |
| H20b | こて on the opening plant before delivery | むぎに 届(とど)ける 苗(なえ)だよ。 |
| H21 | any tool on a decoration | ここは 飾(かざ)りの 場所(ばしょ)だよ。 |
| H22 | held seed ran out | {種の 名前}の 種(たね)を 全部(ぜんぶ) まいたよ。 |
| H24a | idle: ripe | とれごろの 畑(はたけ)を タップして、収穫(しゅうかく)しよう！ |
| H24b | idle: needs water | じょうろで 水(みず)を やろう。 |
| H24c | idle: hole and seeds (and opening coach) | 種(たね)を 持(も)って、穴(あな)に まこう。 |
| H24d | idle: empty cell and seeds | こてで 穴(あな)を 掘(ほ)って、種(たね)を まこう。 |
| H24e | idle: no seeds, shop open | 種(たね)は むぎの 納屋(なや)で 買(か)えるよ。 |
| H24f | idle: nothing to do | 明日(あした) また 見(み)に 来(こ)よう。 |
| H25a | opening coach: no hole | こてで、植(う)える 場所(ばしょ)に 穴(あな)を 掘(ほ)ろう。 |
| H25c | opening coach: sown; also the sprout opening with the plant ripe (D13) | むぎの メモを 読(よ)んでみよう。 |
| H27 | first-harvest grant line (D3) | むぎ「初(はじ)めての 収穫(しゅうかく)、おめでとう！ 大根(だいこん)の 種(たね)を どうぞ。」 |
| H28 | cell name suffixes (aria, bare kanji) | 、穴を 掘れる ・ 、種を まける ・ 、水を やれる ・ 、収穫 できる ・ 、埋められる ・ 、植え替えられる (the last two added by the plan as PD1, approved by the user 2026-12-05, D11) |
| H29 | status, a tap with no tool on a cell a tool would act on (user decision 2026-12-05, D9) | {こて / 種(たね) / じょうろ}を タップしてね。 |
| — | removed | 土(つち)を かぶせる; 穴(あな)を 掘(ほ)る; 埋(う)める; 種(たね)を まく (button); 収穫(しゅうかく) する; 花(はな)を つむ; 植(う)え替(か)える (button); the float line; shop trowelHint 「初めて 収穫 すると もらえるよ」 |

### A.2 習字 (Part 2)

| Key | Where | Copy |
| --- | --- | --- |
| S0 | nameplate | 先生(せんせい) |
| S1 | page 1 | ようこそ、習字(しゅうじ)の 教室(きょうしつ)へ。毎日(まいにち) 少(すこ)しずつ、字(じ)を 書(か)いて 覚(おぼ)えようね。 |
| S2 | page 2 | 新(あたら)しい 字(じ)は 1日(にち) 5つ。前(まえ)に 書(か)いた 字(じ)も、また 出(で)てくるよ。 |
| S3 | page 3 (ladder shown) | 上手(じょうず)に 書(か)けると、字(じ)の ランクが 上(あ)がるよ。D から 始(はじ)まって、一番(いちばん) 上(うえ)は S！ |
| S4 | page 4 (reworded by the user 2026-12-05, D10) | はじめは お手本(てほん)を なぞろう。上手(じょうず)に なったら、自分(じぶん)の 力(ちから)で 書(か)いてね。 |
| S5 | page 5 | どんぐりも、書(か)くと 増(ふ)えるよ。書(か)いた 字(じ)は 「字(じ)の 壁(かべ)」で 見(み)られるよ。 |
| S6 | page 6 | さあ、書(か)いてみよう！ |
| S7 | last-page button | はじめる |
| S8 | 手帳 replay button | 先生(せんせい)の お話(はなし)を 聞(き)く |
| R1 | first rank-up note, line 1 | 先生(せんせい)「はじめての ランクアップ！」 |
| R2 | line 2 | 同(おな)じ 字(じ)を また 書(か)くと、次(つぎ)の ランクに 進(すす)めるよ。 |
| R3 | line 3 | 字(じ)の 壁(かべ)で、全部(ぜんぶ)の 字(じ)の ランクが 見(み)られるよ。 |
| R4 | ladder strip label (aria, bare) | ランク D、C、B、A、S。今は {R} |

### A.3 手帳 (Part 3)

| Key | Where | Copy |
| --- | --- | --- |
| N1 | first-open line 1 | この 手帳(てちょう)には、今(いま) やる ことが 書(か)いて あるよ。 |
| N2 | line 2 | タップすると、その 場所(ばしょ)へ 行(い)けるよ。 |
| N3 | line 3 | 新(あたら)しい お知(し)らせが 来(く)ると、手帳(てちょう)が 動(うご)くよ。 |
| N4 | button | わかった |
| — | dot aria (existing, kept) | 手帳(てちょう)（新(あたら)しい ことが あるよ） |
