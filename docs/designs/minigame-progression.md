# Minigame progression: spaced 習字, the kanji wall, stroke data, garden plots and the shop

## 1. Purpose and status

**Feature.** This design covers delivery slices 1–4 of the [minigame-progression architecture brief](../architecture/minigame-progression.md) (§7, "Delivery slicing"). The user's requests and decisions D1–D8 are in the [feature record](../features/minigame-progression.md).

| Slice | Name | What the player gets |
| --- | --- | --- |
| 1 | `srs-shuji` | 習字 becomes an Anki-style **おけいこ**: the game picks the next kanji with spaced repetition, and a **つぎへ** button moves on. A **字の かべ** (kanji wall) shows all 80 10級 kanji, each grey until tried and then framed with its best 習字 rank (D→S). Tapping a kanji practises it, and the player can return to spaced study at any time. |
| 2 | `stroke-data-k10` | Stroke guides for all 80 kanji (KanjiVG for the 77 new ones), shown with attribution. Kana-prompt writing prompts arrive alongside. |
| 3 | `garden-plots` | Mugi's first seed packet leads to a 4×3 plot grid. The pup picks a spot, digs a hole, sows, covers with soil and waters. Plants grow over visit days. An inventory (もちもの) holds seeds and tools. |
| 4 | `rewards-shop` | どんぐり points from practice, Mugi's shed shop (むぎの なや), a sprinkler, a trowel, and decorations such as a scarecrow placed in the garden or in front of the house. Quest and rank rewards are granted directly. |

**Problem.** 習字 is a fixed picker of three characters with no reason to come back tomorrow, and the garden is a one-time scripted beat. The game promises 80 kanji but shows none of them as a goal.

**Outcome.** A short daily loop: open 習字, write the few kanji the scheduler offers, press つぎへ, watch ranks fill the wall, then spend the どんぐり on seeds and decorations for a garden that grows between visits. The town trial stays the only 級 gate.

**Status: ready for planning,** slice by slice. Nothing blocks. §8 lists three non-blocking questions with recommended defaults, which this design assumes. All new Japanese copy is `provisional`: it is served in the playtest build and must be reviewed before wider release. It was revised on 2026-12-03 to natural kanji with furigana, kept simple at 10級 (§A; every change is listed in §A.5).

**Baseline.** Branch `feature/kanken10-first-route`, commit `158336a`.

## 2. Requirements and scope

### 2.1 Functional requirements

**Slice 1: spaced 習字 and the wall**

| ID | Requirement |
| --- | --- |
| R1 | One shared scheduler holds one card per `kanji:task` (D2). 習字 plays two tasks: `order` (write with an お手本 or tracing available) and `write` (write from a kana prompt, no model, D4). |
| R2 | Entering 習字 opens **おけいこ** on the next card: due cards first, then new cards. At most **5 new kanji a day** (D6) are introduced automatically. The very first card of a save that has never studied is 雨 `order`, so the story's 「あら。雨の字に、ほんとの雨。」 invitation still lands on 雨. |
| R3 | The player stays on a card as long as they like. **つぎへ** commits one grade for the visit, taken from its best attempt, and shows the next card. Pressing つぎへ before any attempt skips the card without a grade. There are no Anki grade buttons. |
| R4 | The visit (card, best result, hints used) and the ink draft survive leaving and reloading. The session queue is rebuilt from the cards. |
| R5 | **字の かべ** shows all 80 kanji of the study grade (10級) in ledger order. Each cell is grey if the kanji has never been tried in 習字, plain ink if tried with no rank yet, or framed with its best cleared 習字 rank: iron D, bronze C, silver B, gold A, diamond S. A kanji with no stroke guide yet is shown as 「じゅんびちゅう」 and cannot be opened. |
| R6 | Tapping a playable kanji on the wall opens it in 習字 (**えらんだ 字**). From there the player can return to the wall or to おけいこ. A focused visit is graded like any visit. |
| R7 | Ranks are kept per minigame per kanji (D1). 習字 keeps its ladder: one qualifying sheet clears one tier, with goals 50/62/73/84/92. Existing 雨・土・水 ranks, drafts and sheets carry over unchanged. |
| R8 | A `write` visit records practice writing evidence (D4) through the existing practice-item rules. An `order` visit records hinted `order` evidence as today. Neither ever feeds the trial (`startRun`, `passes` and `grantCollar` read none of the new state). |
| R9 | The 手帳 `brush` quest becomes a daily entry: `new` while cards are due today, `tomorrow` once today's queue is empty. |

**Slice 2: stroke data**

| ID | Requirement |
| --- | --- |
| R10 | Every one of the 80 kanji has an ordered stroke guide on the 400-unit plane, with stroke-number positions and per-stroke coaching. 雨・土・水 keep their hand-authored guides. The other 77 are converted from a pinned KanjiVG release at development time and committed as one data file. |
| R11 | The KanjiVG-derived file carries its licence (CC BY-SA 3.0), attribution and a note of the changes. The game shows the attribution in a credits page in 手帳 and as one line under the wall. The repository README and `docs/assets.md` record the third-party data. |
| R12 | A content check proves: 80 guides; each guide's stroke count equals the ledger count; every point lies on the plane; each guide scores ≥ 96 against itself and a jittered copy still clears D. Each derived guide has a `reviewStatus`, and the release check fails while any guide is `provisional`. |
| R13 | Each kanji has one kana-prompt practice writing item (`p10-write-…`), drafted as provisional content. A kanji's `write` card is playable only when it has both a guide and a prompt. |

**Slice 3: garden plots**

| ID | Requirement |
| --- | --- |
| R14 | The garden is a fixed 4×3 grid of plots (D7). Choosing Mugi's first packet puts that seed in the inventory and the other packet in the pocket (the inventory), then shows the grid: 「どこに 植える？」. |
| R15 | Planting is: pick a spot → **あなを ほる** → **たねを まく** (choose a seed from the inventory) → **土を かぶせる** → **水を やる**. Watering before covering makes the seeds float up and offers another try, as the opening story does today. |
| R16 | The first planting is the opening `plant` scene: Mugi's note「土をかぶせて、水を少し。」, the same reading evidence, the same retry, the same completion, the teacher's 習字 invitation, and the street opening. The next-day sprout, the 「今日は雨。水やりはお休み！」 note and delivering the seedling to Mugi all still work. |
| R17 | A growing plant advances one stage (め → はっぱ → つぼみ → とれごろ) on a visit day after it was watered. Plants never wither. A ripe plant can be harvested, which empties the plot and returns a seed. |
| R18 | **もちもの** lists seeds (with counts), tools and decorations. Seeds are spent by sowing and gained from quests, harvests and the shop. |

**Slice 4: points, shop and rewards**

| ID | Requirement |
| --- | --- |
| R19 | 習字 and the garden earn **どんぐり** at the rates in §5.9. The balance shows in 習字, in the garden and in the shop. |
| R20 | **むぎの なや** (opened from the garden) sells seeds, the sprinkler and decorations at fixed prices. Buying asks for confirmation. A purchase can never be applied twice. |
| R21 | Quest and rank rewards are granted directly, once per stable grant ID (D5). This includes back pay: a save that already holds a rank or a finished quest receives its grant once, with a short note. |
| R22 | The **スプリンクラー** waters every plot that can take water today in one tap. The **こて** moves a plant to another empty plot. Decorations (the **かかし** and others) are placed in an empty plot cell or one of three spots in front of the house, and can be moved or put away freely. |

### 2.2 Quality constraints

- All UI, labels and errors are in Japanese. Every player-facing kanji carries ruby under the global furigana setting, except where it is the thing being tested (the `write` card never shows its target kanji, even inside another word). Copy is natural Japanese in kanji with furigana, kept simple at 10級 (§A rules).
- The layout works at 320 × 568 and 390 × 844, portrait, with no horizontal scroll. Tap targets are at least 44 × 44 px.
- `prefers-reduced-motion: reduce` turns every new animation (dig, water, grow, rank frame shimmer, coin pop) into an instant state change.
- No gesture is required: every swipe has a button equivalent. Colour is never the only signal; rank frames also carry their letter.
- Saving stays one `localStorage.setItem` per action through `saveUnlessBehind`. A second tab can never duplicate a grant, a purchase or a seed.
- No harsh failure states. Nothing says 不合格 or 「まちがい」; a missed write is 「また 今度」.

### 2.3 Non-goals

Invaders (はたけ / ちょうちん), card games, 熟語 content and tasks, and name side quests (§9 lists the hooks they use). A study-grade selector. Weather beyond the existing story rain. Selling items. Free placement off the grid. Notifications. FSRS. A best-of-all-minigames wall view.

### 2.4 Acceptance criteria

| AC | Covers | Criterion |
| --- | --- | --- |
| AC1 | R1–R3 | From a fresh save that has planted, the first 習字 card is 雨 `order`. Pressing つぎへ after a check that scores ≥ 50 shows 「明日 また 出るよ」 and the next card. On a day with 6 never-seen playable kanji, exactly 5 are introduced. The `write` card for a kanji appears no earlier than the day after its `order` card was first graded good or easy. |
| AC2 | R3, R4 | つぎへ with no check skips with no grade change (card JSON identical). Reloading mid-visit returns to the same card with the same ink and the same best result. A card graded `again` in a session returns after 3 other cards (or next, if fewer remain). |
| AC3 | R5, R6 | The wall shows 80 cells at 320 and 390 px with ≥ 44 px targets and no horizontal scroll. Cell states match a fixture save (grey, tried, D…S, じゅんびちゅう). Tapping 土 opens 土 in えらんだ 字; 「おけいこに 戻る」 commits the grade and returns to the queue. |
| AC4 | R7, R8 | A v3 save with 雨 at B and two sheets loads with `ranks.shuji.雨` at B, the same sheets and hanging sheet, and the wall shows 雨 silver. A `write` visit with a correct first check and no peek adds `unaided` once for that kanji's `write` skill; a peeked visit adds `hinted`. The trial fields (`trial`, `trials`, `badges`, `chapter`, `errand`) after `startRun`/`answerItem`/`finishRun` are byte-identical with and without srs, ranks and wallet state. |
| AC5 | R9 | `quests()` returns the `brush` entry as `new` with 「今日は あと 3枚」 when 3 cards are due, and `tomorrow` after the queue empties. |
| AC6 | R10–R13 | `npm run content:check` passes: 80 guides, counts equal the ledger, self-scores ≥ 96, jittered ≥ 50, every derived guide has provenance. `content:release-check` lists every `provisional` guide and prompt. The credits page shows the KanjiVG notice and links. Writing 森 (12 strokes), 一 (1 stroke) and 川 in model order clears D. |
| AC7 | R14–R16 | A fresh save plays the opening: choose はな → こまつな appears in もちもの → pick cell → dig → sow → water first (float, retry recorded) → cover → water → 「はなの たねを うえたよ」, street opens, teacher invite shows. Next day: sprout note; water → puddle; deliver → Mugi line; the plot keeps its sprout. Every pre-feature quest fixture (AC8 of the first-route design) gives the same states. |
| AC8 | R17, R18 | Watered on day P, a plant is め on P+1; unwatered on P+1, it stays め on P+2; watered on P+2, it is はっぱ on P+3. A plant left 30 days keeps its stage. A ripe plant harvests to an empty plot and +1 seed of its kind. |
| AC9 | R19–R21 | Fixture: 20 graded visits on one day pay visit points once per card; the daily bonus pays once. Buying a かかし with exactly 60 leaves 0 and the item in もちもの; a double tap buys once; the same purchase in two tabs leaves one かかし and `spent` 60. Loading a save with 雨 at B pays D, C and B rank grants once and shows the back-pay note once. |
| AC10 | R22 | With the sprinkler, one tap waters all covered and growing plots not watered today and skips the opening plot while the opening is unfinished. The trowel moves a plant with its stage and dates intact. A decoration placed in cell 3 blocks digging there until moved; one placed at the door shows in the garden scene. |
| AC11 | all | v1, v2, v3 and v4 fixtures (each garden stage, with brush ranks, sheets, a trial run, a passed badge) load into v5 without losing any listed field. Mobile Chromium and WebKit at 320 × 568 and 390 × 844, reduced motion on and off, pass the browser checks in §7. |

## 3. Current system (inspected)

- **習字 desk.** [`src/brush-desk.ts`](../../src/brush-desk.ts) renders a three-tab lesson picker (雨・土・水), a D→S ladder with meters, three modes (おてほん / じぶんで / なぞり), a 160 px model and an 800 px sheet, coaching, and controls (ひとつ もどす, せんせいに みせる, あたらしい かみ, これで よし), plus a sheet gallery. 「今日はここまで」 appears only after a tier clears. `mountBrush(desk, current, persist, leave, onScored)` calls `onScored` on a non-null score, and [`src/main.ts`](../../src/main.ts) records it as hinted `order` evidence (`recordBrushScored`).
  - "じぶんで" mode still shows the kanji in the heading, so it is not recall today.
  - On low confidence the desk draws the guide over the sheet.
- **Brush model.** [`src/brush.ts`](../../src/brush.ts) has guides for 雨・土・水 only, `brushScore` (order-strict; `null` on a stroke-count mismatch, small ink, or a stroke error > 0.36; 雨 also needs `confidentRain`), `shapeScore` (any order, for the trial), `coachBrush`, the per-character ladder `brush.practice[c] = { cleared, best }` and goals 50/62/73/84/92. Ranks can be earned in any mode, including なぞり. The size check rejects ink narrower or shorter than 28% of the plane on either axis, which would reject every 一.
- **Learning.** [`src/learning.ts`](../../src/learning.ts) `recordAnswer` gives `unaided++` only on the first unhinted correct answer to an item ID, and schedules `SkillRecord.review` (1/3/7-day streak ladder). Practice writing items `p10-write-ame-01`, `p10-write-tsuchi-01`, `p10-write-mizu-01` exist in [`src/curriculum-items.ts`](../../src/curriculum-items.ts) with kana prompts.
- **Garden.** [`src/garden.ts`](../../src/garden.ts) is one union: `choose → seeds → covered → planted(plantedOn) → sprout → delivered`, with `tendGarden` for cover and water. `main.ts` `renderGarden` shows the seed choice, then one `#plot` with cover/water buttons and a soil swipe, then the teacher invite, then the sprout scene (water → puddle retry; deliver → done). `promoteGarden` (in `progress.ts`) moves `planted` to `sprout` on a later day. `isStreetOpen` ([`src/street.ts`](../../src/street.ts)) and the `plant`/`sprout` quests ([`src/quests.ts`](../../src/quests.ts)) read the stage. The garden scene art ([`src/neighborhood.ts`](../../src/neighborhood.ts) `renderPlace`) draws one crop sprite, the door, the post and the hanging sheet.
  - The vision's line "The other packet goes into your pocket" is not implemented.
- **Seeds.** [`src/seed-packet.ts`](../../src/seed-packet.ts) has two packets, `flower` and `komatsuna`, with sprites `seed_*`, `sprout_*` and `gift_*`.
- **Quests.** `quests()` derives all entries from `Progress`. The `brush` entry has three chips (雨・土・水 next rank) and is `done` when all three are S. `QuestTarget` includes `{ brush: BrushCharacter }`.
- **Save.** v3 with `isBehind` covering badges, chapter, trial runs and errands only.
- **Tests.** Vitest (`npm test`) beside the modules, `npm run check`, `content:check` and `content:release-check`, and browser QA on mobile Chromium and WebKit.
- **Attribution.** There is no credits page. `docs/assets.md` covers art and audio only.

## 4. Proposed behaviour

### 4.1 Slice 1: おけいこ (spaced 習字)

**Entry.** The 習字教室 map pin, the planting invitation 「習字をのぞく」 and the 手帳 `brush` quest open the desk on the **おけいこ** tab. The trial errand's 「習字で なぞる」 opens えらんだ 字 on that kanji in なぞり mode.

**Desk layout at 390 × 844** (top to bottom; the sheet stays the visual centre):

```
┌──────────────────────────────────────┐
│ ‹地図へ                    手帳 ●    │  shared toolbar (unchanged)
│ 習字          [おけいこ][字の かべ]  │  heading + 2-tab switch (44 px)
│ ┌ きょう あと 4まい ・ あたらしい 1 ┐ │  queue line (role=status)
│ │ [ふくしゅう]  土   つぎは C  ▓▓░ │ │  card chip · kanji · next rank · meter
│ └───────────────────────────────────┘ │
│ (おてほん)(なぞり)                    │  modes valid for this card
│ ┌──────┐ ┌──────────────────────────┐│
│ │model │ │                          ││  model 120 px · sheet ≈ 230 px
│ └──────┘ │          sheet           ││
│          └──────────────────────────┘│
│ coaching line in 朱                   │
│ [ひとつ もどす]   [せんせいに みせる] │
│ [あたらしい かみ] [これで よし]       │
│ [            つぎへ ›              ] │  full-width primary, 52 px
│ のこした かみ …                       │
└──────────────────────────────────────┘
```

**At 320 × 568** the model sits above the sheet only in おてほん mode and shrinks to 96 px; the sheet is the full content width (288 px). The ladder collapses to the single "つぎは C ▓▓░" line on the card header (the full five-tier ladder moves into a `<details>`「ランクの 見方」). The four tool buttons are a 2×2 grid; つぎへ stays full width below them. The page scrolls; nothing overlaps.

**Card header.** A chip names the card's source: 「復習」 (due review), 「新しい 字」 (first introduction) or 「選んだ 字」 (from the wall). Then the kanji with its reading in ruby (for `order`), the next rank and its meter.

**The two card types.**

| | `order` card | `write` card |
| --- | --- | --- |
| Heading | 「お手本を 見て 書こう」 | 「言葉を 漢字で 書こう」 |
| Prompt | the kanji, with ruby | the practice item's kana phrase with the target kana boxed, e.g. 「［あめ］の 中を あるく。」. The kanji never appears in the DOM. |
| Modes shown | お手本, なぞり | none (the card is the じぶんで mode) |
| Model | visible in おてほん; overlay in なぞり | hidden. 「お手本を ちらっと 見る」 shows it for 1.5 s and marks the visit hinted. |
| On a check that cannot be scored | the existing low-confidence overlay and stroke-count message | 「うーん、よく 見えなかったよ。もう 一度 書いてみよう。」 No overlay (it would give the answer). |
| After a correct check | coaching as today | the model appears beside the sheet with 「正解！」 and the kanji's reading in ruby, so the player sees what they wrote against the お手本 |
| Scoring | `brushScore` (order-strict) for the rank and the grade | correct when `brushScore ≥ 40` (the trial's accept score); `brushScore` also feeds the rank |
| Evidence | hinted `order` (as today) | the practice item through `recordAnswer`: unaided on the first unpeeked correct answer, hinted when peeked or after a retry, missed when the visit ends with no correct check |

"Retry" on a `write` card means a second or later check in the same visit.

**Grade for the visit** (committed at つぎへ, from the best attempt; the player never sees the grade names):

| Grade | `order` card | `write` card |
| --- | --- | --- |
| skip | no check yet | no check yet |
| again | every check unscorable | no correct check, or 「答えを 見る」 used |
| hard | best < 50, or any check made in なぞり | correct only after peeking |
| good | best ≥ 50 in おてほん | correct, not on the first check, no peek |
| easy | best ≥ 84 in おてほん | correct on the first check, no peek |

`write` cards also offer 「答えを 見る」 after one unscorable or incorrect check: it shows the model and the reading, and the visit becomes `again`.

**つぎへ feedback.** The card slides left (instant with reduced motion) and a one-line toast says when it returns: 「また すぐ 出るよ」 (again), 「明日 また 出るよ」 (1 day), 「{n}日後に また 出るよ」. In slice 4 a 「+1」 どんぐり pops beside it once per card per day.

**Queue line and the rest card.** 「今日は あと {n}枚」 counts the due cards plus the new ones still allowed today; 「新しい 字 {m}」 appears when m > 0. After every 10th card in one session a rest card says 「ここで ひと休み できるよ。」 with 「続ける」 and 「地図へ 戻る」.

**Empty state.** When nothing is due and today's new kanji are used up:

```
  せんせい「今日の おけいこは おしまい！ {n}枚 書いたね。」
  きょう あがった ランク: 土 C ・ 水 D          (only if any)
  [ 字の かべを 見る ]   [ 地図へ ]
```

From the wall the player can still choose any playable kanji.

**Leaving and resuming.** 「‹ 地図へ」 leaves without committing; the open visit (card, best result, peek and trace flags, draft) is saved and resumes on return. 「今日はここまで」 is removed: つぎへ and ‹ 地図へ cover it. 「これで よし」 still saves the sheet; it does not commit the grade.

**Day change mid-visit.** The open visit stays. Its grade is committed against the new day.

### 4.2 Slice 1: 字の かべ (kanji wall)

```
390 px                                   320 px
┌──────────────────────────────────────┐ ┌────────────────────────────┐
│ 習字   [おけいこ][字の かべ]          │ │ 習字 [おけいこ][字の かべ] │
│ 10級の 字  ためした 12/80  S 1       │ │ 10級の 字  12/80  S 1      │
│ [まだ][れんしゅう][D][C][B][A][S]    │ │ legend wraps to 2 lines    │
│ ┌──┬──┬──┬──┬──┬──┬──┐             │ │ ┌──┬──┬──┬──┬──┬──┐       │
│ │一│右│雨│円│王│音│下│  7 columns   │ │ │一│右│雨│円│王│音│ 6 col │
│ ├──┼──┼──┼──┼──┼──┼──┤  ≥ 46 px     │ │ ├──┼──┼──┼──┼──┼──┤ ≥ 44px│
│ │火│花│貝│学│気│九│休│             │ │ │下│火│花│貝│学│気│       │
│ … 12 rows                            │ │ … 14 rows                  │
│ かきじゅん：KanjiVG（CC BY-SA 3.0） › │ │ かきじゅん：KanjiVG …   › │
└──────────────────────────────────────┘ └────────────────────────────┘
```

- The grid is `repeat(auto-fill, minmax(44px, 1fr))` with a 4 px gap, which gives 7 columns at 390 and 6 at 320. Cells are square. The kanji is drawn at about 26 px in the textbook font.
- Order is the ledger order (`kanji10`), the same order as the official table.
- Cell states:

| State | When | Look | Accessible name |
| --- | --- | --- | --- |
| じゅんびちゅう | no stroke guide (slice 1: 77 of 80) | very faint kanji, dashed border, `aria-disabled` | 「王、準備中」 |
| まだ | playable, never tried in 習字 | grey kanji on paper | 「火、まだ」 |
| れんしゅう | tried (graded at least once) but no tier cleared | black kanji, plain border | 「土、練習中」 |
| D…S | best cleared 習字 rank | black kanji in an iron / bronze / silver / gold / diamond frame with the letter in the corner. S sparkles once on first view when motion is allowed. | 「雨、ランク B」 |

- "Tried" means the kanji has a graded 習字 visit or a rank. A skipped card stays grey.
- Tapping a じゅんびちゅう cell sets the status line to 「この 字の お手本は まだ 準備中だよ。」 and does nothing else.
- Tapping a playable cell opens it as **えらんだ 字** on the desk. The visit opens on the kanji's `order` card. When the kanji also has a playable `write` prompt, a small toggle 「お手本で / 自分で」 (shown only in えらんだ 字) switches the visit to its `write` card; switching before any check is free, and after a check it commits the current visit first.
- In えらんだ 字, つぎへ is replaced by two buttons: 「‹ 壁に 戻る」 and 「おけいこに 戻る ›」. Both commit the visit's grade (skip if no check).
- A kanji opened from the wall that has no card yet is introduced now and counts toward today's 5 new kanji, so the queue introduces fewer automatically.
- Focused practice obeys the same-day guard (§5.2): a second good visit on the same day does not lengthen the interval again.
- The footer line links to the credits page (slice 2; hidden in slice 1).
- In `?playtest`, a line under the header shows 「due {d} ・ new {n}/5 ・ cards {c}」.

### 4.3 Slice 2: stroke data and credits

**Player-visible change.** Cells leave じゅんびちゅう as their guides land. Every new kanji gets an お手本, なぞり overlay, stroke numbers and a coaching line in 朱. `write` cards appear for kanji that also have a prompt.

**Coaching for derived guides.** The hand-written coaching for 雨・土・水 stays. For the other 77, the coaching line comes from the KanjiVG stroke type of the worst stroke:

| KanjiVG type (first character of `kvg:type`) | Line |
| --- | --- |
| ㇐ | 「{n}画目(かくめ)の 横線(よこせん)を 確(たし)かめよう。」 |
| ㇑ | 「{n}画目(かくめ)を まっすぐ 下(した)へ。」 |
| ㇒ | 「{n}画目(かくめ)は、左下(ひだりした)へ はらおう。」 |
| ㇓ (provisional, step 11 follow-up: the ㇒ line) | 「{n}画目(かくめ)は、左下(ひだりした)へ はらおう。」 |
| ㇏ | 「{n}画目(かくめ)は、右下(みぎした)へ はらおう。」 |
| ㇔ | 「{n}画目(かくめ)の 点(てん)の 場所(ばしょ)を 確(たし)かめよう。」 |
| ㇕ ㇆ ㇗ ㇙ ㇇ ㇖ ㇄ ㇅ (turns) | 「{n}画目(かくめ)は、曲(ま)がる ところを 確(たし)かめよう。」 |
| ㇈ ㇛ ㇜ (turns; provisional, step 11 follow-up: the turn line) | 「{n}画目(かくめ)は、曲(ま)がる ところを 確(たし)かめよう。」 |
| ㇀ (provisional, step 11 follow-up) | 「{n}画目(かくめ)は、右上(みぎうえ)へ はね上(あ)げよう。」 |
| ㇚ ㇟ ㇁ (hooks) | 「{n}画目(かくめ)は、終(お)わりで はねよう。」 |
| other | 「{n}画目(かくめ)を お手本(てほん)と 比(くら)べてみよう。」 |

**Credits page.** 手帳 → おもいで gets a last row 「このゲームについて」, which opens a small panel:

```
このゲームについて
かきじゅんの データ
  雨・土・水 いがいの 77字の かきじゅんは、KanjiVG を もとに しています。
  KanjiVG © Ulrich Apel  ・  CC BY-SA 3.0
  [KanjiVG のページ ›]  [ライセンス ›]
  このゲームで つかう かたちに なおしてあります（せんの ばしょ・かず を かえていません）。
```

The exact notice text is copied from the pinned release's licence file at import time (§5.5); the lines above are the layout and the Japanese framing. Links open in a new tab with `rel="noopener"`. The wall footer line opens the same panel.

### 4.4 Slice 3: garden plots

**Grid.** The garden scene art stays at the top of the lane. Below it, in the actions area, a 4×3 board of soil plots. Row 3 (cells 8–11) is nearest the house. Cells are about 80 px at 390 and 66 px at 320 (four columns over the content width with a 6 px gap), with a 40 px sprite and a one-word stage label under it.

```
390 px
┌──────────────────────────────────────┐
│  [scene: Mugi, house, post, crop…]   │
│ むぎの メモ「土をかぶせて、水を少し。」│  only during the opening scene
│ ┌──────┬──────┬──────┬──────┐        │
│ │  ・  │  ・  │  ・  │  ・  │ row 1  │
│ ├──────┼──────┼──────┼──────┤        │
│ │  ・  │ かかし│  ・  │  ・  │ row 2  │
│ ├──────┼──────┼──────┼──────┤        │
│ │ め💧 │ ・   │ [選択]│  ・  │ row 3 (doorstep)
│ └──────┴──────┴──────┴──────┘        │
│ 11ばん：あいている                    │  selected cell status (role=status)
│ [ あなを ほる ]  [ かざる ]           │  contextual actions, ≥ 48 px
│ [もちもの 3]  [むぎの なや]  ● 45    │  slice 4 adds なや and the balance
└──────────────────────────────────────┘
```

(The droplet in the sketch stands for a pixel "needs water" badge, not an emoji.)

**Interaction model.** Tap a cell to select it (a thick ink outline, `aria-pressed`). The action row shows only what that cell can do. Tapping the selected cell again does nothing. Selection is not saved.

| Cell | Label under sprite | Actions |
| --- | --- | --- |
| empty | — | 「穴を 掘る」; 「飾る」 (slice 4, when a decoration is unplaced) |
| hole | あな | 「種を まく」 (opens the seed picker); 「埋める」 (fill back) |
| seeded | たね | 「土を かぶせる」, 「水を やる」 |
| covered | つち | 「水を やる」 (「土を かぶせる」 shown disabled) |
| growing, not watered today | め / 葉っぱ / つぼみ | 「水を やる」; 「植え替える」 (with こて) |
| growing, watered today | same + a dark-soil tint | 「今日は もう 水を あげたよ」 (disabled); 「植え替える」 |
| ripe | とれごろ | 「収穫 する」 (komatsuna, daikon) or 「花を つむ」 (flowers); 「植え替える」 |
| decoration | its name | 「動かす」, 「しまう」 |

**Seed picker.** A small sheet over the action row listing seeds with packet art, name in ruby and count: 「花 ×1」. A seed with 0 is not listed. With no seeds: 「種が ないよ。収穫 すると 種が とれるよ。」 (slice 4 adds 「むぎの 納屋でも 買えるよ。」).

**Watering before covering** (any planting): the seeds float, the plot stays `seeded`, and the plot line says 「種が 浮いてきた！ むぎが 土を 寄せてくれたよ。」 This records a retry on the `plant` scene only during the opening.

**Dig and water feedback.** Dig: the pup sprite does a two-frame paw dig and the cell becomes a hole (instant with reduced motion). Water: a short droplet shimmer. Growth happens on arrival, not live: on the first garden render of a day, each plant that grew shows a one-time bounce and the line 「{n}つ 育ったよ！」.

**Growth.** Stages: たね (under soil) → め → はっぱ → つぼみ → とれごろ. A plant grows one stage on a visit day after a day on which it was watered (§5.6). Unwatered plants simply wait, with a "needs water" badge; they never wilt. Earliest harvest is four days after planting with daily watering.

**Harvest.** Empties the plot (back to empty, no hole) and gives +1 seed of the same kind. The line says 「小松菜が とれたよ！ 種も 一つ とれた。」 or 「花を つんだよ！ 種も 一つ とれた。」. Slice 4 adds 「+3」 どんぐり and, on the first harvest ever, the trowel (§4.5).

**もちもの.** A button in the garden action area opens a `<dialog>`: three sections たね (packet art, name, count), どうぐ (じょうろ always; スプリンクラー and こて when owned), かざり (owned decorations, with 「飾っている」 when placed). It is read-only; actions happen on the board. The 手帳 おもいで fold also gets 「持ち物」 so the inventory is visible from anywhere.

**The opening, step by step** (copy in §A.3; scene IDs and evidence unchanged):

1. Mugi's greeting ends with the two packets (unchanged): 「花」 / 「小松菜」.
2. Choosing one sets `opening = "planting"`, grants the chosen seed and the other packet (grant `story:first-packets`), and shows 「もう 一つの 袋は ポケットに 入れたよ。」. The title is 「むぎの種」 → 「どこに 植える？」. Mugi's note is shown from here until the opening plant is watered. The doorstep row pulses gently (static outline with reduced motion) as a suggestion; any cell can be chosen.
3. Select a cell → 「穴を 掘る」 → hole. Other cells are inert during the opening (`aria-disabled`, status 「まずは 一つ 植えてみよう」).
4. 「種を まく」 sows the chosen packet directly (the picker is skipped when only the opening seed applies) → `seeded`. The plot line is 「種を まいたよ。」.
5. 「土を かぶせる」 (button or the existing soil swipe on the cell) → `covered`; 「水を やる」 → planted. Water first → float and retry, as today. Completion is the existing `complete("plant")`: evidence, exposure, 「はなの たねを うえたよ。むぎが にっこり。」, rain starts, the teacher invite and 「つぎの ひに、はたけを のぞいてみよう。」, and the street opens.
6. The rest of the board unlocks the moment the opening plant is planted. The second packet can be planted the same day.
7. Next visit day: `promoteGarden` sets `opening = "sprout"` and the opening plot grows to め. The watering-can note 「今日は雨。水やりはお休み！」 shows with the scene choices 「水を やる」 / 「むぎに 苗を届ける」 above the board. While it shows, the opening cell's own 「水を やる」 is the scene's water (puddle retry), and the sprinkler skips it.
8. 「むぎに 苗を届ける」 completes `sprout` as today, sets `opening = "delivered"` and counts as rain watering for that day. The plant stays in its plot (Mugi takes one seedling from the cluster): 「むぎに 苗を 一つ 届けたよ。残りは きみの 畑で 育てようね。」. Slice 4 adds Mugi's thank-you seeds (§4.5).

**Review scenes.** `reviewDry`'s correct 「水を やる」 also waters every growing plot today (「はたけに みずを すこし あげたよ。」 already says so). `reviewWet`'s 「じょうろを おいておく」 counts as rain watering. No other review behaviour changes.

**Edge cases.**

| Case | Behaviour |
| --- | --- |
| All 12 cells used | No empty cell has 「穴を 掘る」; the status line says 「空いている ところが ないよ。収穫 するか、こてで 動かそう。」 when the player taps a full board's plant. |
| Hole left unused | Stays a hole indefinitely; 「埋める」 refills it. |
| Seeded or covered and left | Stays; nothing is lost. Only watering after covering plants it. |
| Watering twice in a day | Disabled button; no state change. |
| Absent for weeks | Each watered plant advances at most one stage on return; no withering. |
| Reload mid-action | Every action is one save; the board re-renders the saved stage. Selection resets. |
| Opening plot and the trowel | The opening plot cannot be moved until `opening = "delivered"`. |
| Playtest 「つぎの ひ」 | Runs the same growth on the next render. |

### 4.5 Slice 4: どんぐり, むぎの なや and rewards

**Balance.** A small acorn icon and the number, e.g. 「どんぐり 45」, in the 習字 queue line, under the garden board, and in the shop header. Earning shows a 「+n」 pop near the balance (no motion with reduced motion; the number still updates). Rates are in §5.9.

**Shop.** 「むぎの 納屋」 button under the garden board opens a full-screen sheet over the lane (back with 「‹ 畑へ」).

```
┌──────────────────────────────────────┐
│ ‹はたけへ     むぎの なや   どんぐり 45│
│ むぎ「なにか いる？ ゆっくり 見てね。」│
│ たね                                  │
│ [img] はな           10   [かう]      │
│ [img] こまつな       10   [かう]      │
│ [img] 赤い花         15   [かう]      │
│ [img] 青い花         15   [かう]      │
│ [img] だいこん       20   [かう]      │
│ どうぐ                                │
│ [img] スプリンクラー 120  あと 75     │  disabled, shows the shortfall
│ かざり                                │
│ [img] かかし          60   [かう]      │
│ [img] ちょうちん      40   [かう]      │
│ [img] たぬきの おきもの 100 [かう]     │
│ [img] こて   はじめて しゅうかく すると もらえるよ │
└──────────────────────────────────────┘
```

- Rows are at least 56 px with the price and a 44 px button. At 320 px the name wraps to two lines; the price and button keep their column.
- Seeds can be bought repeatedly. Tools and decorations are unique: once owned, the button reads 「持っている」 and is disabled.
- 「買う」 opens a confirm card: 「かかしを どんぐり 60で 買う？」 [買う] [やめる]. On confirm: balance falls, the item goes into もちもの, Mugi says 「まいど！ 畑に 飾ってみてね。」 (decorations) or 「大事に 使ってね。」 (others).
- Not enough どんぐり: the button is disabled and reads 「あと {n}」.

**Tools.**

- **スプリンクラー.** When owned and at least one covered or growing plot has not been watered today, a button 「スプリンクラーで 全部 水やり」 appears above the board. One tap waters all of them (covered plots become planted). It skips seeded plots (they would float) and the opening plot while the opening scene is unfinished. Feedback: 「{n}つの 畑に 水を あげたよ。」.
- **こて.** On a growing or ripe plot, 「植え替える」 enters move mode: the status says 「どこに 移す？」, empty cells get a dashed outline, and the action row shows 「やめる」. Tapping an empty cell moves the plant with its stage, dates and watered state. Tapping anything else does nothing. Granted, never sold.

**Decorations.** 「飾る」 on an empty cell opens a picker of unplaced decorations. Three fixed **house-front spots** sit in the garden scene: 玄関の 横, ポストの 横, 塀の 前. They appear as small dashed outlines in the scene only in placement mode, each a 44 px button. Placed there, the decoration is drawn in the garden scene art (so it is part of the house the player sees on every garden visit). 「動かす」 lets the player choose any free cell or spot; 「しまう」 returns it to もちもの. No tool is needed to move decorations.

**Direct grants** (each fires once, by stable ID; copy in §A.4):

| Grant ID | When | Gives | Line |
| --- | --- | --- | --- |
| `story:first-packets` (slice 3) | first packet chosen | the chosen seed ×1 and the other ×1 | 「もう 一つの 袋は ポケットに 入れたよ。」 |
| `quest:sprout` | seedling delivered | 花 ×1, こまつな ×1 | むぎ「お礼に、種を どうぞ。」 |
| `quest:paint` | painter's order done | 赤い花 ×1 | ペンキ屋さん「お礼に、赤い 花の 種を どうぞ。」 |
| `quest:first-harvest` | first harvest | こて | むぎ「植え替える ときは、これを 使ってね。」 |
| `badge:collar-10` | trial passed (recorded only; the badge logic is unchanged) | ちょうちん「花丸」 (unique decoration) | 先生「お祝いの ちょうちんだよ。」 |
| `quest:park` | raincoat earned (recorded only) | — | — |
| `rank:shuji:{字}:{R}` | a 習字 tier cleared | どんぐり D 3, C 5, B 8, A 12, S 20 | 「{字} {R} クリア！ +{n}」 |

Grants appear as a small card in the place where they happen. A grant that arrives while the player is elsewhere (back pay) waits as a note at the garden: 「むぎからの お手紙：これまで がんばった 分、とって おいたよ。」, listing what arrived, shown once.

**手帳.** Two new derived quests, both in the existing state model:

- `garden` 「畑の 世話」: `new` when any plot can be watered today or is ripe (status 「水が ほしい 畑が {n}つ」 or 「とれごろの 畑が あるよ」); hidden otherwise. Target: garden. Priority after `brush`.
- `shop` 「むぎの 納屋」 (slice 4): `new` once the balance reaches the cheapest unowned item and nothing has ever been bought; `done` after the first purchase.

## 5. Technical design

### 5.1 Files (all proposed)

| File | Slice | Responsibility |
| --- | --- | --- |
| `src/scheduler.ts` | 1 | `Card`, `Grade`, `SrsState`; pure `gradeCard`, `nextCard`, `dueCount`, `newAllowance`, `introduce`. No DOM. |
| `src/ranks.ts` | 1 | `ranks[minigame][kanji]`, `rankGoals` per minigame, `recordRankScore`. Moves the ladder logic out of `brush.ts`; `brush.ts` re-exports for the desk. |
| `src/play.ts` | 1 | The only writer of evidence, cards, ranks and (slice 4) wallet for minigame results: `attempt()` and `commit()` (§5.3). |
| `src/minigames/shuji.ts` | 1 | The 習字 adapter: `id`, tasks, `content(kanji, task)`, `mount(host, session)`. Wraps `brush-desk.ts`. |
| `src/kanji-wall.ts` | 1 | Pure `wallCells(p, minigame)` plus the wall DOM. |
| `src/brush.ts`, `src/brush-desk.ts` | 1, 2 | `BrushCharacter` widens to `Kanji10`; guides come from `src/strokes/` (§5.5); desk gains the tab switch, card header, `write` mode, つぎへ and えらんだ 字 buttons; loses the lesson picker and 「今日はここまで」. Size check made aspect-aware (§5.5). |
| `src/strokes/hand.ts` | 2 | The existing 雨・土・水 guides, coaching and turns, moved verbatim. Project-owned. |
| `src/strokes/kanjivg-k10.json` | 2 | Derived guides for the other 77 (CC BY-SA 3.0, §5.5). |
| `scripts/kanjivg-import.mjs` | 2 | Development-time converter from `vendor/kanjivg/*.svg` to the JSON. Not part of the build. |
| `vendor/kanjivg/` | 2 | The 77 source SVGs from the pinned release, plus its licence and README files, unchanged. |
| `src/curriculum-items.ts` | 2 | 77 new `p10-write-*` practice items (provisional). `WriteItem.answer` widens to `Kanji10`. |
| `src/garden.ts` | 3 | v5 `Garden`, `Plot`, and pure `dig`, `sow`, `fill`, `cover`, `water`, `waterAll`, `harvest`, `move`, `growPlots`, `openingPlot`. |
| `src/rewards.ts` | 3, 4 | Only writer of `wallet`, `inventory`, `grants`, `placements`: `grant`, `buy`, `earn`, `place`, `unplace`, `backPay`. |
| `src/catalog.ts` | 3, 4 | Seeds, tools, decorations, shop offers and rates (§5.8, §5.9). |
| `src/garden-view.ts` | 3, 4 | The board, action row, seed picker, もちもの dialog, shop sheet. Takes `current`, `persist`, `day`, `scene` callbacks in the `mountBrush` style, so `main.ts` shrinks. |
| `src/progress.ts` | 1, 3 | v4 and v5 types, `upgradeToV4`, `upgradeToV5`, validators, `isBehind` additions, `promoteGarden` on `opening`. |
| `src/street.ts`, `src/quests.ts` | 1, 3, 4 | `isStreetOpen(garden)` reads `opening`; quest changes (§4.1, §4.5). |
| `src/neighborhood.ts` | 2, 3, 4 | Credits and もちもの rows in おもいで; scene crop from the opening plot; front-spot decorations. |
| `art/` + sprites | 3, 4 | §5.10. |
| `README.md`, `docs/assets.md` | 2 | Third-party data section. |

### 5.2 Scheduler (`scheduler.ts`)

```ts
type Grade = "again" | "hard" | "good" | "easy";
interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
```

**Grading** `gradeCard(card | undefined, grade, day, { inSession })`. Ease starts at 2.5 and is clamped to 1.3–2.8. Interval is capped at 180 days.

| Card state | again | hard | good | easy |
| --- | --- | --- | --- | --- |
| new or relearning (`reps = 0`) | due today if `inSession`, else day + 1; interval 0 | interval 1 | interval 1 | interval 3 |
| reviewing (`reps ≥ 1`) | `lapses++`, `reps = 0`, ease −0.2, due as above | interval ⌈interval × 1.2⌉, ease −0.15 | interval max(interval + 1, round(interval × ease)) | round(interval × ease × 1.3), ease +0.15 |

- Every non-again grade sets `reps++`, `due = day + interval`, `lastDay = day`.
- **Same-day guard.** If `lastDay === day` and the new grade is not `again`, the card keeps its current interval and due (it can only shorten). This stops farming by repeated focus visits.
- **Outside callers.** Trial and errand practice items call `gradeCard` with `inSession: false`: correct unhinted → good, hinted or retried → hard, incorrect → again (due tomorrow, as `scheduleReview` does today). `unclear` changes nothing.

**Queue** `nextCard(p, day, filter, session)`:

1. A same-day relearn whose `after` counter reached 0 (an `again` from this session comes back after 3 other cards, or sooner if fewer remain).
2. Due cards (`due ≤ day`) for the filter's tasks, earliest due first, then `order` before `write`, then ledger order.
3. A new card if `newAllowance(p, day) > 0`: the first kanji not yet in `intro`/`cards`, in this order: the first-ever card is 雨; then kanji the player has met in scenes (by `learning.skills[k:read].firstSeen`); then ledger order. Only kanji with playable content. Its `order` card first.
4. A `write` card becomes eligible (as a new card that does **not** count toward the 5 new kanji) once its `order` card has `reps ≥ 1` and `lastDay < day`.
5. Otherwise null (empty state).

`session` is in memory: `{ shown: KanjiSkill[]; relearn: { skill; after }[]; count }`. A reload rebuilds it empty; due relearn cards are still due today, so nothing is lost.

`filter` for 習字 is `{ tasks: ["order", "write"], playable: (k, t) => shuji.content(k, t) }`; the study grade is `studyGrade` (10).

### 5.3 Minigame session and `play.ts`

The architecture's contract, specialised for 習字's two moments (a check can clear a rank immediately, while the grade is once per visit):

```ts
interface Visit {                       // saved in brush.study (resumes after reload)
  card: KanjiSkill; source: "queue" | "focus" | "new";
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;
}
interface Session {
  current(): Visit | null;
  next(): Visit | null;                      // commits nothing; opens the next card
  focus(kanji: Kanji10, task?: Task): Visit;  // from the wall
  attempt(r: { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }): AttemptResult;
  commit(): CommitResult | null;             // つぎへ / back buttons; null for a skip
  leave(): void;
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                         // slice 4
}
```

- `attempt` updates the visit, calls `recordRankScore` (rank clear → grant `rank:shuji:{字}:{R}` in slice 4) and records evidence: `order` → `recordBrushScored` (hinted order), as today. `write` evidence waits for commit so one visit is one answer.
- `commit` derives the grade (§4.1 table), calls `gradeCard`, records `write` evidence with the kanji's practice item (`recordAnswer(item, { outcome: correct ? "correct" : "incorrect", hinted: peeked || revealed, retried: !firstCorrect }, day)`), adds `srs.done++`, pays visit points (slice 4), clears `brush.study`, and returns `{ grade, due, points }` for the toast. The caller persists once.
- Minigames never write `Progress` directly.

### 5.4 Ranks and wall (`ranks.ts`, `kanji-wall.ts`)

```ts
interface Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }   // RankProgress = { cleared, best }
type WallState = "locked" | "untried" | "tried" | PracticeRank;
function wallCells(p: Progress): { kanji: Kanji10; state: WallState; playable: boolean }[]
```

`tried` = the kanji's 習字 cards have any `lastDay`, or a rank entry exists. `brush.passedRank` and per-kanji drafts keep their current meaning, keyed by `Kanji10`.

### 5.5 Stroke data (slice 2)

**Source.** KanjiVG, pinned to one tagged release. The importer records the release tag and commit hash in the JSON header. Only the 77 files for the 10級 kanji other than 雨・土・水 are vendored, unchanged, in `vendor/kanjivg/`, with KanjiVG's own licence and README files beside them.

**Conversion** (`scripts/kanjivg-import.mjs`, run by hand; output committed):

1. Read each `kvg:` stroke path in document order (KanjiVG's order is the stroke order).
2. Scale the 109-unit viewbox to the 400-unit plane with the same margins as the hand guides (content box about 60–340).
3. Flatten each path's Béziers and simplify to at most 8 integer points per stroke, keeping the corner points.
4. For strokes whose type is a turn or hook (§4.3 table), record `turns[i]` as the index of the sharpest corner.
5. Convert the `StrokeNumbers` text positions to the plane for the number labels.
6. Store `type` per stroke for coaching.

```json
{ "source": "KanjiVG", "release": "<tag>", "commit": "<sha>", "license": "CC BY-SA 3.0",
  "attribution": "<copied from the release's licence notice>",
  "changes": "Paths flattened to polylines on a 400-unit plane; stroke numbers repositioned; no strokes added, removed or reordered.",
  "guides": { "火": { "strokes": [[[x,y],…],…], "numbers": [[x,y],…], "types": ["㇔",…], "turns": {}, "reviewStatus": "provisional" } } }
```

**Licence.** The JSON is a derivative of KanjiVG and is licensed CC BY-SA 3.0 as a whole (share-alike, D3). It stays a separate data file, loaded as data, so the licence boundary is the file. The hand guides in `strokes/hand.ts` stay project-owned. README gains "Third-party data: KanjiVG" with the notice and links; `docs/assets.md` gets a matching line.

**Scorer changes required for 80 kanji.**

- The size check compares each axis against the model's own extent: an axis is checked only when the model spans at least 28% of the plane on that axis (so 一 is checked on width only).
- Normalisation keeps the aspect ratio (uniform scale by the larger side) when the model's aspect ratio exceeds 3:1 (一, and any similar); other kanji keep per-axis normalisation so existing 雨・土・水 scores do not change.
- `confidentRain` and the hand coaching stay specific to 雨・土・水.
- Calibration gate (content check): every guide scores ≥ 96 against itself; a copy with every point jittered ±8 units (fixed seed) scores ≥ 50; for every kanji with at least two strokes of different shape, the guide written in reverse stroke order is `null` or < 50 under `brushScore`.

**Stroke-order review.** Each derived guide starts `provisional`. A reviewer checks the order against the standard school order that 漢検 marks (e.g. 右 starts with ノ, 左 with 一; 上 starts with the vertical) and sets `approved`. `content:release-check` lists any served guide that is not approved.

**Write prompts.** One practice writing item per kanji, `p10-write-{romaji}-01`, in the existing `WriteItem` shape. The kana phrase must make the target unambiguous among 10級 homophones (ひ: 日 vs 火; き: 木 vs 気). The existing content checks apply: no kanji of the answer in the text, IDs unique across pools, no sentence shared with the trial. Drafted by the designer or content author as `provisional`.

### 5.6 Garden v5 (`garden.ts`)

```ts
type Seed = "flower" | "komatsuna" | "red-flower" | "blue-flower" | "daikon";
type Opening = "choose" | "planting" | "planted" | "sprout" | "delivered";
type Growth = 0 | 1 | 2 | 3 | 4;                     // たね, め, はっぱ, つぼみ, とれごろ
interface Plot {
  cell: number;                                      // 0–11, row-major; 8–11 nearest the house
  stage: "hole" | "seeded" | "covered" | "growing";
  seed: Seed | null;                                 // null only for "hole"
  plantedOn: number | null; wateredOn: number | null; grewOn: number | null; growth: Growth;
}
interface Garden {
  opening: Opening;
  openingSeed: Seed | null;   // the story's packet; drives the existing messages and sprites
  openingCell: number | null;
  plantedOn: number | null;   // the opening plant's day, read by promoteGarden and the rain rule
  plots: Plot[];              // at most one per cell; an absent cell is empty
  sown: number; harvested: number;   // monotonic, for two-tab safety
}
```

**Actions** are pure, return a new garden (or the same object when not allowed), and enforce: one plot per cell; no plot in a cell with a placed decoration; `sow` takes one seed from inventory (through `rewards.ts`) and `sown++`.

- `cover`: seeded → covered.
- `water(cell, day)`: covered → growing with `plantedOn = wateredOn = grewOn = day`, `growth = 0`; growing → `wateredOn = day` if not already today; seeded → unchanged (the caller shows the float line).
- `growPlots(garden, day)`, run in `resumeVisit` and on day change: for each growing plot with `growth < 4`, if `wateredOn !== null && wateredOn < day && wateredOn >= grewOn`, then `growth++` and `grewOn = day`. At most one stage per day.
- `harvest(cell)`: requires growth 4; removes the plot; `harvested++`; grants +1 seed of its kind.
- `move(from, to)`: requires こて, an empty unblocked `to`, and not the opening plot before `delivered`.

**Opening.** `isStreetOpen` = `opening ∈ {planted, sprout, delivered}`. Watering the opening plot when it becomes growing sets `opening = "planted"` and `plantedOn`, through `complete("plant")`. `promoteGarden`: if `opening === "planted"` and `day > plantedOn`, set `opening = "sprout"` and `place = "garden"`; `growPlots` makes the opening plant め in the same pass. Delivering sets `opening = "delivered"` and `wateredOn = day` on the opening plot. `activeScene()` returns `plant` while `opening === "planting"` and the opening plot is seeded or covered, and `sprout` while `opening === "sprout"`. The rainy-scene rule reads `opening` and `plantedOn` instead of `stage`.

### 5.7 Rewards, inventory and placements (`rewards.ts`)

```ts
type GrantId = `story:${string}` | `quest:${string}` | `badge:${string}` | `rank:${string}:${Kanji10}:${PracticeRank}`;
interface Wallet { earned: number; spent: number; today: { day: number; cards: KanjiSkill[]; bonus: boolean } }
interface Inventory { seeds: Partial<Record<Seed, number>>; tools: ToolId[]; decorations: DecorationId[] }
type FrontSpot = "door" | "post" | "fence";
interface Placements { garden: Partial<Record<number, DecorationId>>; front: Partial<Record<FrontSpot, DecorationId>> }
```

- `grant(p, id, day)` does nothing if `grants[id]` exists; otherwise applies the catalog entry and sets `grants[id] = day`.
- `buy(p, offerId)` checks the balance (`earned − spent`) and uniqueness, then `spent += price` and adds the item. Purchases are not grants; `spent` is the record.
- `earn(p, reason, day)` applies §5.9 caps using `wallet.today`.
- `backPay(p, day)` (on load, slice 4): for each held rank tier, story beat and badge, call `grant`; if anything was new, queue the one-time note (a derived flag: grants with `day` equal to the back-pay day and not yet seen, stored as `notes.backPay: number | null`).
- Invariant: a decoration appears at most once across `placements`, only if owned; a placed cell has no plot.

### 5.8 Catalog (`catalog.ts`, slice 3–4; names in §A.4)

| ID | Kind | Source | Price |
| --- | --- | --- | --- |
| `flower`, `komatsuna` | seed (stackable) | story, quest, harvest, shop | 10 |
| `red-flower`, `blue-flower` | seed | quest (red), shop | 15 |
| `daikon` | seed | shop | 20 |
| `watering-can` | tool | owned from the start | — |
| `sprinkler` | tool | shop | 120 |
| `trowel` | tool | `quest:first-harvest` | — |
| `scarecrow` | decoration | shop | 60 |
| `lantern` | decoration | shop | 40 |
| `tanuki` | decoration | shop | 100 |
| `lantern-hanamaru` | decoration (unique) | `badge:collar-10` | — |

All seeds share the four growth stages; each needs packet, sprout, leaf, bud and ripe sprites (§5.10).

### 5.9 Rates (one table in `catalog.ts`; tune in playtest)

| Event | どんぐり | Cap |
| --- | --- | --- |
| A committed 習字 visit (any grade, not a skip) | 1 | once per card per day |
| Today's 習字 queue emptied | 5 | once per day |
| 習字 tier cleared | D 3, C 5, B 8, A 12, S 20 | once per kanji per tier (grant) |
| Harvest | 3 | none (limited by growth) |

A typical early day (8 cards, the bonus, two tier clears, no harvest) earns about 20, so a かかし takes about three days and the sprinkler about a week.

### 5.10 Art

New sprites in the existing pipeline (`art/*.sprite.toml`, nearest-neighbour, checked by `npm run sprites:check`):

- plot tiles: soil, hole, seeded, covered (24 × 24, drawn at 2×);
- per seed: packet (new seeds only), leaf, bud, ripe (existing `sprout_*` reused for め; existing `gift_*` reused for flower and komatsuna ripe if they read well at cell size);
- tools: sprinkler, trowel, watering can icon;
- decorations: scarecrow, lantern, lantern-hanamaru, tanuki (24 × 32);
- acorn icon (12 × 12); pup dig frames (2);
- rank frames for the wall: iron, bronze, silver, gold, diamond (CSS borders plus a 1-bit corner sprite for S).

### 5.11 Save v4 and v5 (`progress.ts`)

**v4 (slice 1)** adds `srs: SrsState`, `ranks: Ranks`, `grants`, `wallet`, `inventory` (empty until used), and `brush.study: Visit | null`. `upgradeToV4(v3)`:

- `srs.cards[skill]` from each `learning.skills[skill].review`: `due` and `lastDay` kept; `interval` from `streak` (0 → 1, 1 → 1, 2 → 3, 3 → 7); `reps = streak`; `ease 2.5`; `lapses 0`. Then `review` is no longer written (left in place; dropped in v5).
- Cards for 雨・土・水 `order` where `brush.practice[c]` exists and no card exists yet: `reps 1`, `interval 1`, `due` = load day, `lastDay` = load day − 1, so they come up as reviews and the wall shows them tried.
- `ranks.shuji = brush.practice`; `brush.practice` is no longer written (dropped in v5). `brush.character`, `drafts`, `sheets`, `hanging`, `mode` unchanged.
- `grants`: `quest:park` if `raincoat.earned`; `badge:collar-10` if the badge is held. Rank grants are **not** seeded, so slice 4 back-pays them once (§5.7).
- `srs.done = 0`, `srs.intro = { day: load day, kanji: [] }`, `wallet = { earned: 0, spent: 0, today: … }`.

**v5 (slice 3)** maps `garden` and adds `placements: { garden: {}, front: {} }`:

| v4 `garden` | v5 |
| --- | --- |
| `choose` | `opening: choose`, no plots |
| `seeds` | `opening: planting`, plot in cell 8 `seeded`, `openingCell 8`; inventory gets the other seed |
| `covered` | as above with `covered` |
| `planted(plantedOn)` | `opening: planted`, `plantedOn` kept; plot 8 growing, growth 0, `wateredOn = grewOn = plantedOn`; other seed in inventory |
| `sprout` | `opening: sprout`; plot 8 growing, growth 1, `grewOn` = load day, `wateredOn null`; other seed |
| `delivered` | `opening: delivered`; plot 8 growing, growth 1, `grewOn` = load day, `wateredOn null`; other seed |

`openingSeed` = the old `seed`. `story:first-packets` is recorded as granted for every migrated save past `choose`. `sown` = 1 when a plot exists. `quest:sprout` and `quest:paint` are not seeded, so slice 4 back-pays them.

**Validation.** New validators for every field (card numbers are safe integers, ease 1.3–2.8, plot cells 0–11 and unique, growth 0–4, seeds known, counts ≥ 0, placements consistent). Unknown catalog IDs and grant IDs are dropped by `sanitize`, as unknown item IDs are today. The `:unreadable` backup path stays.

**Two tabs.** `isBehind(next, stored)` also returns true when: `stored` has a grant ID `next` lacks; `stored.wallet.earned` or `spent` is higher; `stored.srs.done` is higher; `stored.garden.sown` or `harvested` is higher. These checks run before the existing ones.

### 5.12 Quests (`quests.ts`)

- `QuestTarget` replaces `{ brush: BrushCharacter }` with `{ brush: "study" } | { brush: { focus: Kanji10; mode?: BrushMode } }`.
- `brush`: visible once the street is open; `new` while `dueCount + newAllowance > 0` (status 「今日は あと {n}枚」), `tomorrow` otherwise (「今日の おけいこは おしまい。明日も あるよ」); never `done`; no chips. The trial's errand link uses `{ brush: { focus, mode: "trace" } }`.
- `plant`: the `doing` status becomes 「畑で 種を 植えよう」 until the opening plot is seeded, then 「むぎの メモを 読んでね」. `sprout` reads `opening`.
- New `garden` and `shop` entries (§4.5). Priority: `mugi, plant, sprout, homework, trial, studio, park, paint, memo, brush, garden, shop`.
- `practiceQuest` is unchanged (errands only).

## 6. Consequences

- **Compatibility.** v4 and v5 are one-way, protected by the existing `:unreadable` backup. Every v1–v3 field survives; `brush.practice` and `review` are kept read-only for one version before being dropped. The opening story, its scenes, evidence and quests behave as before; only the planting gains the dig and sow steps.
- **Trial isolation.** `trial.ts` gains no imports from `scheduler`, `ranks`, `rewards` or `garden`. Trial and errand items additionally grade cards (write-only). A unit test asserts trial outputs are unchanged by the new state.
- **Learning honesty.** `write` visits use one fixed prompt per kanji, so `unaided` counts once per kanji (first-answer rule). Repeated visits still schedule but add no unaided evidence. Ranks earned in なぞり are kept as today (§8 Q1).
- **Licensing.** The KanjiVG-derived file is CC BY-SA 3.0; anyone redistributing the game's data must keep the notice. The game's own code and hand guides are not affected because the derived data is a separate file. Attribution is visible in-game and in the repository.
- **Performance and size.** 80 guides at ≤ 8 points per stroke are about 25 KB of JSON (loaded with the desk). About 320 cards, 12 plots and a few grants add under 30 KB to the save.
- **Main.ts.** Garden rendering moves to `garden-view.ts` and 習字 orchestration to the adapter, which reduces `main.ts`.
- **Rollback.** Each slice can be held back independently except that slice 3 depends on v4 (slice 1) and slice 4 on slice 3. Slice 2 is planned to ship after slice 1 (the wall is how its 77 kanji become reachable). If it lands first, it ships the data and checks only, and the old three-tab picker stays as it is.

## 7. Verification

**Unit tests (Vitest, beside each module).**

- Scheduler: the grade table for each state; ease clamps; interval cap; same-day guard; `inSession` false never schedules today; queue order (relearn, due, new); first card 雨; 5-kanji daily limit including focus introductions; `write` eligibility the day after `order`; deterministic results for a fixed save and day.
- `play.ts`: visit grade derivation for each table row; skip leaves the card byte-identical; one `recordAnswer` per `write` visit; rank clear on attempt; `srs.done` increments once per commit.
- Wall: `wallCells` for a fixture (locked, untried, tried, D, S).
- Stroke data (content check): §5.5 gate; ledger counts; provenance; release check output.
- Garden: every action's allowed and refused transitions; float rule; growth sequence in AC8; no growth on unwatered days; at most one stage a day; harvest; trowel; decorations block digging; opening transitions and `promoteGarden`; `reviewDry` waters plots.
- Rewards: grant idempotence; buy balance and uniqueness; visit-point cap; daily bonus once; back pay once with the note.
- Migration: v1 (each stage), v2, v3 (each garden stage, brush ranks and sheets, an active trial run, a passed badge, an errand) to v5; v4 to v5; round-trip; sanitize unknown IDs.
- `isBehind`: each new rule, and a stale-tab purchase, sow and study commit each adopt the stored save.
- Quests: the first-route AC8 fixtures plus new rows (due cards, empty queue, garden needs water, ripe plot, shop affordable, first purchase).

**Browser QA** (mobile Chromium and WebKit, 320 × 568 and 390 × 844, reduced motion on and off, furigana on and off):

- Fresh save through the opening (AC7), including water-first, the soil swipe and its button, reload at each step, the next-day sprout, and delivering.
- 習字: first card 雨; つぎへ toast; skip; reload mid-visit; `write` card has no target kanji in the DOM, peek, reveal; rest card at 10; empty state; wall tap → えらんだ 字 → both return buttons; じゅんびちゅう tap.
- Wall layout: columns, no horizontal scroll, 44 px targets, screen-reader names, focus order (row by row).
- Garden board: every cell state's actions; seed picker empty state; もちもの dialog keyboard and screen reader; trowel move mode and 「やめる」; decoration placement at a front spot visible in the scene.
- Shop: buy, unaffordable, unique items, double tap, two tabs.
- Credits panel from 手帳 and the wall footer; links have `rel="noopener"`.
- `npm run check`, `npm test`, `npm run build`, `npm run sprites:check`, `npm run content:check`.

**Playtest (phone, two to four visit days).** Record: cards per session and whether players press つぎへ or leave; how often `write` cards end `again`; whether the 5-a-day pace feels light or heavy; how long the first purchase takes; whether players return to the garden on day 2 without a prompt; what they choose to show someone (wall, garden, sheet). Also calibrate the 77 derived guides on real finger writing: at least 3 writers × 10 kanji spanning 1–12 strokes, aiming for ≥ 85% of legible attempts clearing D within 3 tries.

## 8. Open questions and assumptions

**Open questions (none blocking; the design assumes the recommendation).**

| Q | Question | Recommendation |
| --- | --- | --- |
| Q1 | Should a 習字 rank cleared in なぞり (tracing) count on the wall? Today it does. | Keep it for slice 1 (no surprise for existing saves); the grade already treats tracing as `hard`. Revisit after the playtest; if needed, cap なぞり at C. |
| Q2 | The user did not mention harvesting. This design adds it so plots free up and seeds come back. | Keep harvest. Without it the 12 plots fill permanently and seeds only come from the shop. |
| Q3 | Currency name: どんぐり (acorns), rather than "points" or 文. | どんぐり: concrete, friendly for a dog, avoids money. Copy is provisional either way. |

**Assumptions.**

- **A1.** 5 new kanji a day counts kanji, not cards; a kanji's later `write` card is not "new" (D6).
- **A2.** One kana-prompt item per kanji is enough for slice 2; more variants later.
- **A3.** The three hand guides stay hand-authored; KanjiVG supplies only the other 77.
- **A4.** Decorations are unique and placed in the garden grid or three house-front spots; other neighbourhood places come later through `placements[place]`.
- **A5.** The shop lives in the garden (no new map pin).
- **A6.** Rank grants pay どんぐり only; the trial pass gives one unique decoration and remains the only 級 gate.
- **A7.** Back pay applies to rank tiers and to `quest:sprout` / `quest:paint` for existing saves, once, with one note.
- **A8.** Migrated saves put the opening plant in cell 8 (the doorstep row).

## 9. Hooks for later slices (not designed here)

- **Invaders (はたけ / ちょうちん).** A second adapter in `src/minigames/` with tasks `["read"]`. It uses the same `nextCard` filter mechanism and `commit()`; its grade table maps "unaided direct hit → good, splash hit → hard (exposure only), miss → again". Its ranks go in `ranks.invaders`; the wall gains a minigame switch at the top (習字 / ちょうちん), defaulting to the minigame it was opened from (D1). The はたけ theme can read `garden.plots` for which crops appear.
- **Cards and 熟語.** New `Task` values and card keys (e.g. `word:{id}:read`), added to `KanjiSkill`'s sibling type; the scheduler is key-agnostic. New pools follow the existing provenance rules.
- **Name side quests.** `name:` card namespace kept out of 級 filters; uniques through `grant("side:…")`; never read by `quests`' trial rules or `trial.ts`.
- **Seed packets as reading moments.** Each catalog seed can carry a packet note (the vision's "a later packet changes the instruction"); `sow` would then open a scene the way the opening does.
- **Readiness hint.** A 手帳 line may read `learning` (not cards or ranks) to suggest the trial.

## A. Copy (all `provisional`)

**Revised 2026-12-03** (user request: "use real Japanese with furigana rather than all hiragana (but kept simple for elementary kids at lower levels)"). Every string is still `provisional` and needs the user's copy review before wider release. §A.5 lists every change, old → new. Quoted strings elsewhere in this design follow §A; the layout sketches in §4 still show the earlier wording and are not copy.

Ruby is shown here as 字(よみ); the build uses `ruby()` from `src/scenes.ts`, under the global furigana setting. 〔{n}日〕 is a day count with the whole of 「{n}日」 under one ruby with its counting reading (2日 ふつか, 3日 みっか, 4日 よっか, 5日 いつか, 6日 むいか, 7日 なのか, 8日 ようか, 9日 ここのか, 10日 とおか, 14日 じゅうよっか, 20日 はつか, 24日 にじゅうよっか; any other n keeps the digits bare with にち over 日). {字} in visible text is the kanji with its reading in ruby (`ruby(k, kanjiReading(k))`); in an `aria-label` it is the bare kanji.

**Rules for player-facing Japanese.**

- **Natural Japanese, not all hiragana.** Write words in the kanji an adult would use, with ruby on every kanji, including kanji the child has not learned yet; furigana is there so they can read them.
- **Simple for the study 級, rising with it.** At 10級 (and 9級): words from a lower-elementary child's day; short, plain, friendly sentences (～よ, ～ね, ～よう); spaces between phrases (分かち書き) as in lower-grade textbooks and the existing first-route copy. From 8級 on, drop the spaces and allow longer sentences and compounds (no copy at those levels yet).
- **Kana where children's books use kana.** Particles and endings, auxiliary verbs (～てみる, ～ておく, ～てくれる), formal nouns (こと, ところ, とき), onomatopoeia and interjections (ちらっと, うーん), and words whose kanji are rare or 熟字訓 in children's writing: どんぐり, ちょうちん, かかし, じょうろ, こて, つぼみ, とれごろ, なぞる/なぞり, おけいこ, おしまい, まいど, きれい, まく (蒔く), つむ (摘む), はねる, はらう. Names stay as they are (むぎ, KanjiVG). Loanwords in katakana.
- **Exceptions, kept on purpose.**
  1. **The `write` prompt follows the 10級 exam's format.** The boxed reading is kana (showing the kanji would give the answer). The rest of the sentence uses only kanji of the study 級 and below, with ruby, and kana otherwise, with 分かち書き spaces; this matches how the exam writes its questions (`p10-write-*` items, §5.5).
  2. **While a `write` card's answer is hidden, the target kanji appears nowhere on screen.** Any string containing it (for example 今日 on the 日 card, お手本 on the 手 card, 一度 on the 一 card) shows that word in kana instead. The plan implements this as one masking step over the desk's strings.
  3. **Wall cells** show the bare kanji with no ruby (the kanji is what the cell shows, and ruby does not fit 44 px).
  4. **Attributes and native dialogs cannot show ruby.** `aria-label`s and `title`s use the same wording with bare kanji (screen readers read kanji). A native `window.confirm` keeps kana, so a child can read it.
  5. **Developer and test-only text** (the playtest line, content-check output) and the KanjiVG attribution (copied from the data) are not player copy.

### A.1 習字 (slice 1)

| Key | Copy |
| --- | --- |
| tabs | おけいこ ・ 字(じ)の 壁(かべ) |
| modes | お手本(てほん) ・ なぞり |
| queue | 今日(きょう)は あと {n}枚(まい) ・ 新(あたら)しい 字(じ) {m} |
| chips | 復習(ふくしゅう) ・ 新(あたら)しい 字(じ) ・ 選(えら)んだ 字(じ) |
| order heading | お手本(てほん)を 見(み)て 書(か)こう |
| write heading | 言葉(ことば)を 漢字(かんじ)で 書(か)こう |
| peek | お手本(てほん)を ちらっと 見(み)る |
| reveal | 答(こた)えを 見(み)る |
| write unclear | うーん、よく 見(み)えなかったよ。もう 一度(いちど) 書(か)いてみよう。 |
| write correct | 正解(せいかい)！ |
| next | 次(つぎ)へ |
| focus buttons | ‹ 壁(かべ)に 戻(もど)る ・ おけいこに 戻(もど)る › |
| focus toggle | お手本(てほん)で ・ 自分(じぶん)で |
| toasts | また すぐ 出(で)るよ ・ 明日(あした) また 出(で)るよ ・ 〔{n}日〕後(ご)に また 出(で)るよ |
| rest | ここで ひと休(やす)み できるよ。 ・ 続(つづ)ける ・ 地図(ちず)へ 戻(もど)る |
| empty | 先生(せんせい)「今日(きょう)の おけいこは おしまい！ {n}枚(まい) 書(か)いたね。」 (when n is 0: 先生(せんせい)「今日(きょう)の おけいこは おしまい！」) ・ 今日(きょう) 上(あ)がった ランク ・ 字(じ)の 壁(かべ)を 見(み)る ・ 地図(ちず)へ |
| quest brush | 習字(しゅうじ)の おけいこ ・ 今日(きょう)は あと {n}枚(まい) ・ 今日(きょう)の おけいこは おしまい。明日(あした)も あるよ |

### A.2 Wall and credits (slices 1–2)

| Key | Copy |
| --- | --- |
| header | 10級(きゅう)の 字(じ) ・ 試(ため)した {n}/80 ・ S {s} |
| legend | まだ ・ 練習(れんしゅう) ・ D ・ C ・ B ・ A ・ S |
| locked tap | この 字(じ)の お手本(てほん)は まだ 準備中(じゅんびちゅう)だよ。 |
| cell names (`aria-label`, bare kanji) | {字}、まだ ・ {字}、練習中 ・ {字}、ランク {R} ・ {字}、準備中 |
| footer | 書(か)き順(じゅん)：KanjiVG（CC BY-SA 3.0） |
| credits row | このゲームについて |
| credits body | 書(か)き順(じゅん)の データ ・ 雨(あめ)・土(つち)・水(みず) 以外(いがい)の 77字(じ)の 書(か)き順(じゅん)は、KanjiVG を もとに しています。 ・ このゲームで 使(つか)う 形(かたち)に 直(なお)して あります（線(せん)の 数(かず)と 順番(じゅんばん)は 変(か)えて いません）。 ・ KanjiVG のページ ・ ライセンス |
| credits close (plan copy) | 閉(と)じる |
| coaching | as the §4.3 table |

### A.3 Garden (slice 3)

| Key | Copy |
| --- | --- |
| pocket | もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。 |
| pick spot | どこに 植(う)える？ |
| opening lock | まずは 一(ひと)つ 植(う)えてみよう |
| actions | 穴(あな)を 掘(ほ)る ・ 埋(う)める ・ 種(たね)を まく ・ 土(つち)を かぶせる ・ 水(みず)を やる ・ 今日(きょう)は もう 水(みず)を あげたよ ・ 収穫(しゅうかく) する ・ 花(はな)を つむ ・ 植(う)え替(か)える |
| stage labels | 穴(あな) ・ 種(たね) ・ 土(つち) ・ 芽(め) ・ 葉(は)っぱ ・ つぼみ ・ とれごろ |
| sown | 種(たね)を まいたよ。 |
| float | 種(たね)が 浮(う)いてきた！ むぎが 土(つち)を 寄(よ)せてくれたよ。 (existing first-route line, now converted) |
| grew | {n}つ 育(そだ)ったよ！ |
| harvest | 小松菜(こまつな)が とれたよ！ 種(たね)も 一(ひと)つ とれた。 ・ 花(はな)を つんだよ！ 種(たね)も 一(ひと)つ とれた。 |
| no seeds | 種(たね)が ないよ。収穫(しゅうかく) すると 種(たね)が とれるよ。 (slice 4 adds: むぎの 納屋(なや)でも 買(か)えるよ。) |
| full | 空(あ)いている ところが ないよ。収穫(しゅうかく) するか、こてで 動(うご)かそう。 |
| delivered | むぎに 苗(なえ)を 一(ひと)つ 届(とど)けたよ。残(のこ)りは きみの 畑(はたけ)で 育(そだ)てようね。 |
| inventory | 持(も)ち物(もの) ・ 種(たね) ・ 道具(どうぐ) ・ 飾(かざ)り ・ 飾(かざ)っている |
| cell name | {n}番(ばん)：{状態} (e.g. 「3番(ばん)：小松菜(こまつな)、葉(は)っぱ、水(みず)が ほしい」) |
| seed picker row | {seed} ×{n} (e.g. 「花(はな) ×1」) |
| quest garden | 畑(はたけ)の 世話(せわ) ・ 水(みず)が ほしい 畑(はたけ)が {n}つ ・ とれごろの 畑(はたけ)が あるよ |
| quest plant doing | 畑(はたけ)で 種(たね)を 植(う)えよう ・ むぎの メモを 読(よ)んでね |

### A.4 Shop and rewards (slice 4)

| Key | Copy |
| --- | --- |
| currency | どんぐり {n} |
| shop | むぎの 納屋(なや) ・ ‹ 畑(はたけ)へ ・ むぎ「何(なに)か いる？ ゆっくり 見(み)てね。」 ・ 種(たね) ・ 道具(どうぐ) ・ 飾(かざ)り |
| item names | 花(はな) ・ 小松菜(こまつな) ・ 赤(あか)い 花(はな) ・ 青(あお)い 花(はな) ・ 大根(だいこん) ・ じょうろ ・ スプリンクラー ・ こて ・ かかし ・ ちょうちん ・ たぬきの 置物(おきもの) ・ 花丸(はなまる)の ちょうちん |
| buy | 買(か)う ・ {item}を どんぐり {n}で 買(か)う？ ・ やめる ・ 持(も)っている ・ あと {n} |
| bought | まいど！ 畑(はたけ)に 飾(かざ)ってみてね。 ・ 大事(だいじ)に 使(つか)ってね。 |
| trowel hint | 初(はじ)めて 収穫(しゅうかく) すると もらえるよ |
| sprinkler | スプリンクラーで 全部(ぜんぶ) 水(みず)やり ・ {n}つの 畑(はたけ)に 水(みず)を あげたよ。 |
| trowel | どこに 移(うつ)す？ ・ やめる |
| decorate | 飾(かざ)る ・ 動(うご)かす ・ しまう ・ 玄関(げんかん)の 横(よこ) ・ ポストの 横(よこ) ・ 塀(へい)の 前(まえ) |
| grants | むぎ「お礼(れい)に、種(たね)を どうぞ。」 ・ ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」 ・ むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」 ・ 先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」 ・ {字} {R} クリア！ +{n} |
| back pay | むぎからの お手紙(てがみ)：これまで がんばった 分(ぶん)、とって おいたよ。 |
| quest shop | むぎの 納屋(なや) ・ むぎの 納屋(なや)で 買(か)い物(もの) できるよ ・ 初(はじ)めての 買(か)い物(もの) |

### A.5 Revision 2026-12-03: old → new

Every string this design or its plan specifies, in ruby notation. "—" in Old means new copy; unchanged strings are listed too, so the review covers every string. Strings that predate this design and that step 05 rebuilt (desk tools, the 土・水・雨 hand coaching) are listed in the plan's step 05 addendum, part C.

| § | Key | Old | New |
| --- | --- | --- | --- |
| A.1 | tab | おけいこ | おけいこ |
| A.1 | tab | 字(じ)の かべ | 字(じ)の 壁(かべ) |
| A.1 | queue | きょう あと {n}まい | 今日(きょう)は あと {n}枚(まい) |
| A.1 | queue | あたらしい {m} | 新(あたら)しい 字(じ) {m} |
| A.1 | chip | ふくしゅう | 復習(ふくしゅう) |
| A.1 | chip | あたらしい 字(じ) | 新(あたら)しい 字(じ) |
| A.1 | chip | えらんだ 字(じ) | 選(えら)んだ 字(じ) |
| A.1 | order heading | おてほんを 見(み)て かこう | お手本(てほん)を 見(み)て 書(か)こう |
| A.1 | write heading | ことばを かんじで かこう | 言葉(ことば)を 漢字(かんじ)で 書(か)こう |
| A.1 | peek | おてほんを ちらっと 見(み)る | お手本(てほん)を ちらっと 見(み)る |
| A.1 | reveal | こたえを 見(み)る | 答(こた)えを 見(み)る |
| A.1 | write unclear | うーん、よく 見(み)えなかったよ。もういちど かいてみよう。 | うーん、よく 見(み)えなかったよ。もう 一度(いちど) 書(か)いてみよう。 |
| A.1 | write correct | せいかい！ | 正解(せいかい)！ |
| A.1 | next | つぎへ | 次(つぎ)へ |
| A.1 | focus button | ‹ かべに もどる | ‹ 壁(かべ)に 戻(もど)る |
| A.1 | focus button | おけいこに もどる › | おけいこに 戻(もど)る › |
| A.1 | focus toggle | おてほんで | お手本(てほん)で |
| A.1 | focus toggle | じぶんで | 自分(じぶん)で |
| A.1 | toast | また すぐ でるよ | また すぐ 出(で)るよ |
| A.1 | toast | あした また | 明日(あした) また 出(で)るよ |
| A.1 | toast | {n}日(にち)ご に また | 〔{n}日〕後(ご)に また 出(で)るよ |
| A.1 | rest | ここで ひとやすみ できるよ。 | ここで ひと休(やす)み できるよ。 |
| A.1 | rest | つづける | 続(つづ)ける |
| A.1 | rest | 地図(ちず)へ もどる | 地図(ちず)へ 戻(もど)る |
| A.1 | empty | せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」 | 先生(せんせい)「今日(きょう)の おけいこは おしまい！ {n}枚(まい) 書(か)いたね。」 |
| A.1 | empty (n = 0, new) | — | 先生(せんせい)「今日(きょう)の おけいこは おしまい！」 |
| A.1 | empty | きょう あがった ランク | 今日(きょう) 上(あ)がった ランク |
| A.1 | empty | 字(じ)の かべを 見(み)る | 字(じ)の 壁(かべ)を 見(み)る |
| A.1 | empty | 地図(ちず)へ | 地図(ちず)へ |
| A.1 | quest brush | 習字(しゅうじ)の おけいこ | 習字(しゅうじ)の おけいこ |
| A.1 | quest brush | きょう あと {n}まい | 今日(きょう)は あと {n}枚(まい) |
| A.1 | quest brush | きょうの おけいこは おしまい。あしたも あるよ | 今日(きょう)の おけいこは おしまい。明日(あした)も あるよ |
| A.1 | mode | おてほん | お手本(てほん) |
| A.1 | mode | なぞり | なぞり |
| A.2 | header | 10級(きゅう)の 字(じ) ・ ためした {n}/80 ・ S {s} | 10級(きゅう)の 字(じ) ・ 試(ため)した {n}/80 ・ S {s} |
| A.2 | legend | まだ ・ れんしゅう ・ D ・ C ・ B ・ A ・ S | まだ ・ 練習(れんしゅう) ・ D ・ C ・ B ・ A ・ S |
| A.2 | locked tap | この 字(じ)の おてほんは じゅんびちゅうだよ。 | この 字(じ)の お手本(てほん)は まだ 準備中(じゅんびちゅう)だよ。 |
| A.2 | cell name (aria-label) | {字}、まだ | {字}、まだ |
| A.2 | cell name (aria-label) | {字}、れんしゅうちゅう | {字}、練習中 |
| A.2 | cell name (aria-label) | {字}、ランク {R} | {字}、ランク {R} |
| A.2 | cell name (aria-label) | {字}、じゅんびちゅう | {字}、準備中 |
| A.2 | footer | かきじゅん：KanjiVG（CC BY-SA 3.0） | 書(か)き順(じゅん)：KanjiVG（CC BY-SA 3.0） |
| A.2 | credits row | このゲームについて | このゲームについて |
| A.2 | credits body | かきじゅんの データ | 書(か)き順(じゅん)の データ |
| A.2 | credits body | 雨(あめ)・土(つち)・水(みず) いがいの 77字(じ)の かきじゅんは、KanjiVG を もとに しています。 | 雨(あめ)・土(つち)・水(みず) 以外(いがい)の 77字(じ)の 書(か)き順(じゅん)は、KanjiVG を もとに しています。 |
| A.2 | credits body | このゲームで つかう かたちに なおしてあります（せんの ばしょ・かず を かえていません）。 | このゲームで 使(つか)う 形(かたち)に 直(なお)して あります（線(せん)の 数(かず)と 順番(じゅんばん)は 変(か)えて いません）。 |
| A.2 | credits body | KanjiVG のページ | KanjiVG のページ |
| A.2 | credits body | ライセンス | ライセンス |
| A.2 | credits close (plan C15) | とじる | 閉(と)じる |
| §4.3 | coaching ㇐ | {n}かくめの よこせんを たしかめよう。 | {n}画目(かくめ)の 横線(よこせん)を 確(たし)かめよう。 |
| §4.3 | coaching ㇑ | {n}かくめを まっすぐ したへ。 | {n}画目(かくめ)を まっすぐ 下(した)へ。 |
| §4.3 | coaching ㇒ | {n}かくめは、ひだりしたへ はらおう。 | {n}画目(かくめ)は、左下(ひだりした)へ はらおう。 |
| §4.3 | coaching ㇏ | {n}かくめは、みぎしたへ はらおう。 | {n}画目(かくめ)は、右下(みぎした)へ はらおう。 |
| §4.3 | coaching ㇔ | {n}かくめの てんの ばしょを たしかめよう。 | {n}画目(かくめ)の 点(てん)の 場所(ばしょ)を 確(たし)かめよう。 |
| §4.3 | coaching turns | {n}かくめは、まがる ところを たしかめよう。 | {n}画目(かくめ)は、曲(ま)がる ところを 確(たし)かめよう。 |
| §4.3 | coaching hooks | {n}かくめは、おわりで はねよう。 | {n}画目(かくめ)は、終(お)わりで はねよう。 |
| §4.3 | coaching other | {n}かくめを おてほんと くらべてみよう。 | {n}画目(かくめ)を お手本(てほん)と 比(くら)べてみよう。 |
| A.3 | pocket | もう ひとつの ふくろは ポケットに いれたよ。 | もう 一(ひと)つの 袋(ふくろ)は ポケットに 入(い)れたよ。 |
| A.3 | pick spot | どこに うえる？ | どこに 植(う)える？ |
| A.3 | opening lock | まずは ひとつ うえてみよう | まずは 一(ひと)つ 植(う)えてみよう |
| A.3 | action | あなを ほる | 穴(あな)を 掘(ほ)る |
| A.3 | action | うめる | 埋(う)める |
| A.3 | action | たねを まく | 種(たね)を まく |
| A.3 | action | 土(つち)を かぶせる | 土(つち)を かぶせる |
| A.3 | action | 水(みず)を やる | 水(みず)を やる |
| A.3 | action | きょうは もう 水(みず)を あげたよ | 今日(きょう)は もう 水(みず)を あげたよ |
| A.3 | action | しゅうかく する | 収穫(しゅうかく) する |
| A.3 | action | 花(はな)を つむ | 花(はな)を つむ |
| A.3 | action | うえかえる | 植(う)え替(か)える |
| A.3 | stage | あな | 穴(あな) |
| A.3 | stage | たね | 種(たね) |
| A.3 | stage | つち | 土(つち) |
| A.3 | stage | め | 芽(め) |
| A.3 | stage | はっぱ | 葉(は)っぱ |
| A.3 | stage | つぼみ | つぼみ |
| A.3 | stage | とれごろ | とれごろ |
| A.3 | sown | たねを まいたよ。 | 種(たね)を まいたよ。 |
| A.3 | float (existing first-route line) | たねが ういてきた！ むぎが つちを よせてくれたよ。 | 種(たね)が 浮(う)いてきた！ むぎが 土(つち)を 寄(よ)せてくれたよ。 |
| A.3 | grew | {n}つ そだったよ！ | {n}つ 育(そだ)ったよ！ |
| A.3 | harvest | こまつなが とれたよ！ たねも ひとつ とれた。 | 小松菜(こまつな)が とれたよ！ 種(たね)も 一(ひと)つ とれた。 |
| A.3 | harvest | はなを つんだよ！ たねも ひとつ とれた。 | 花(はな)を つんだよ！ 種(たね)も 一(ひと)つ とれた。 |
| A.3 | no seeds | たねが ないよ。しゅうかく すると たねが とれるよ。 | 種(たね)が ないよ。収穫(しゅうかく) すると 種(たね)が とれるよ。 |
| A.3 | no seeds (slice 4) | むぎの なやでも かえるよ。 | むぎの 納屋(なや)でも 買(か)えるよ。 |
| A.3 | full | あいている ところが ないよ。しゅうかく するか、こてで うごかそう。 | 空(あ)いている ところが ないよ。収穫(しゅうかく) するか、こてで 動(うご)かそう。 |
| A.3 | delivered | むぎに なえを ひとつ とどけたよ。のこりは きみの はたけで そだてようね。 | むぎに 苗(なえ)を 一(ひと)つ 届(とど)けたよ。残(のこ)りは きみの 畑(はたけ)で 育(そだ)てようね。 |
| A.3 | inventory | もちもの | 持(も)ち物(もの) |
| A.3 | inventory | どうぐ | 道具(どうぐ) |
| A.3 | inventory | かざり | 飾(かざ)り |
| A.3 | inventory | かざっている | 飾(かざ)っている |
| A.3 | cell name | {n}ばん：{状態} | {n}番(ばん)：{状態} |
| A.3 | cell name example | 3ばん：こまつな、はっぱ、水が ほしい | 3番(ばん)：小松菜(こまつな)、葉(は)っぱ、水(みず)が ほしい |
| A.3 | quest garden | はたけの せわ | 畑(はたけ)の 世話(せわ) |
| A.3 | quest garden | 水(みず)が ほしい はたけが {n}つ | 水(みず)が ほしい 畑(はたけ)が {n}つ |
| A.3 | quest garden | とれごろが あるよ | とれごろの 畑(はたけ)が あるよ |
| A.3 | quest plant doing | はたけで たねを うえよう | 畑(はたけ)で 種(たね)を 植(う)えよう |
| §5.12 | quest plant doing (after sowing) | むぎの メモを よんでね | むぎの メモを 読(よ)んでね |
| §4.4 | seed picker row | はな ×1 | 花(はな) ×1 |
| §2.2 | missed write | また こんど | また 今度(こんど) |
| A.4 | currency | どんぐり {n} | どんぐり {n} |
| A.4 | shop | むぎの なや | むぎの 納屋(なや) |
| A.4 | shop | ‹ はたけへ | ‹ 畑(はたけ)へ |
| A.4 | shop | むぎ「なにか いる？ ゆっくり 見(み)てね。」 | むぎ「何(なに)か いる？ ゆっくり 見(み)てね。」 |
| A.4 | item | はな | 花(はな) |
| A.4 | item | こまつな | 小松菜(こまつな) |
| A.4 | item | 赤(あか)い花(はな) | 赤(あか)い 花(はな) |
| A.4 | item | 青(あお)い花(はな) | 青(あお)い 花(はな) |
| A.4 | item | だいこん | 大根(だいこん) |
| A.4 | item | じょうろ | じょうろ |
| A.4 | item | スプリンクラー | スプリンクラー |
| A.4 | item | こて | こて |
| A.4 | item | かかし | かかし |
| A.4 | item | ちょうちん | ちょうちん |
| A.4 | item | たぬきの おきもの | たぬきの 置物(おきもの) |
| A.4 | item | はなまるの ちょうちん | 花丸(はなまる)の ちょうちん |
| A.4 | buy | かう | 買(か)う |
| A.4 | buy | {item}を どんぐり {n}で かう？ | {item}を どんぐり {n}で 買(か)う？ |
| A.4 | buy | やめる | やめる |
| A.4 | buy | もっている | 持(も)っている |
| A.4 | buy | あと {n} | あと {n} |
| A.4 | bought | まいど！ はたけに かざってみてね。 | まいど！ 畑(はたけ)に 飾(かざ)ってみてね。 |
| A.4 | bought | だいじに つかってね。 | 大事(だいじ)に 使(つか)ってね。 |
| A.4 | trowel hint | はじめて しゅうかく すると もらえるよ | 初(はじ)めて 収穫(しゅうかく) すると もらえるよ |
| A.4 | sprinkler | スプリンクラーで ぜんぶ 水(みず)やり | スプリンクラーで 全部(ぜんぶ) 水(みず)やり |
| A.4 | sprinkler | {n}つの はたけに 水(みず)を あげたよ。 | {n}つの 畑(はたけ)に 水(みず)を あげたよ。 |
| A.4 | trowel | どこに うつす？ | どこに 移(うつ)す？ |
| A.4 | decorate | かざる | 飾(かざ)る |
| A.4 | decorate | うごかす | 動(うご)かす |
| A.4 | decorate | しまう | しまう |
| A.4 | decorate | げんかんの よこ | 玄関(げんかん)の 横(よこ) |
| A.4 | decorate | ポストの よこ | ポストの 横(よこ) |
| A.4 | decorate | へいの まえ | 塀(へい)の 前(まえ) |
| A.4 | grant | むぎ「おれいに、たねを どうぞ。」 | むぎ「お礼(れい)に、種(たね)を どうぞ。」 |
| A.4 | grant | ペンキやさん「おれいに、赤(あか)い花(はな)の たねを どうぞ。」 | ペンキ屋(や)さん「お礼(れい)に、赤(あか)い 花(はな)の 種(たね)を どうぞ。」 |
| A.4 | grant | むぎ「うえかえる ときは、これを つかってね。」 | むぎ「植(う)え替(か)える ときは、これを 使(つか)ってね。」 |
| A.4 | grant | せんせい「おいわいの ちょうちんだよ。」 | 先生(せんせい)「お祝(いわ)いの ちょうちんだよ。」 |
| A.4 | grant | {字} {R} クリア！ +{n} | {字} {R} クリア！ +{n} |
| A.4 | back pay | むぎからの おてがみ：これまでの がんばりの ぶん、とっておいたよ。 | むぎからの お手紙(てがみ)：これまで がんばった 分(ぶん)、とって おいたよ。 |
| A.4 | quest shop | むぎの なやで かいもの できるよ | むぎの 納屋(なや)で 買(か)い物(もの) できるよ |
| A.4 | quest shop | はじめての かいもの | 初(はじ)めての 買(か)い物(もの) |
| C15 | なぞり cap hint | B からは、なぞらずに かいてみよう。 | B からは、なぞらずに 書(か)いてみよう。 |
| C15 | rank clear | {字} {R} クリア！ | {字} {R} クリア！ |
| C15 | trowel move, empty cell name suffix (aria-label) | 、ここに うつせる | 、ここに 移せる |
| 07b | subline | よく かけたね！ | よく 書(か)けたね！ |
| 07b | keep practising | もうすこし れんしゅう | もう 少(すこ)し 練習(れんしゅう) |
| 07b | panel aria-label | {字} {R} クリア！ よく かけたね！ | {字} {R} クリア！ よく 書けたね！ |
