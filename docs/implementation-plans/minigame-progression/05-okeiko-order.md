# Step 05: 習字 adapter and おけいこ for `order` cards

[Plan index](index.md) · [Design](../../designs/minigame-progression.md) §4.1, §5.3, §A.1 · [Architecture](../../architecture/minigame-progression.md) §5.3 · [Feature record](../../features/minigame-progression.md)

## Addendum (2026-12-03): fix round, per-minigame counts and copy

**Read this first.** Step 05 and its first review round are built (`6bd8870`, `Step 05: review fixes`). This addendum is a further fix round for the step 05 engineer, from the user's request of 2026-12-03 and the coordinator's decisions (index, "User request and coordinator decisions"). Where it differs from §2–§6 below, this addendum wins. Do it on the step 05 branch as one commit, `Step 05: per-minigame counts and copy`, and record it under a new heading in §7 ("Fix round: addendum"). Steps 10 and 11 start only after this round is done and reviewed.

### B. Per-minigame daily counts (coordinator decision B)

**Requirement.** The empty state's teacher line 「…{n}まい かいたね。」 counts only visits graded **by 習字 today**. (The coordinator's note calls this "the rest card's" line; it is the empty state's 「おしまい」 line. The rest card has no count.) Cards graded by the town trial or by errands never count, even when they grade a 習字 `write` card. Each minigame keeps its own count, keyed by minigame ID, in the save, so it survives a reload and a later minigame (ちょうちん) gets its own.

**Why the current build is wrong.** After review round 1, `Okeiko.today().cards` comes from `gradedToday(p, day)` in `shuji.ts`, which counts 習字 `order`/`write` cards with `lastDay === day`. A trial or errand `write` answer graded today also sets that card's `lastDay` (C4 `recordAnswer` with `srs`), so it counts. It also undercounts: two graded visits to the same card on one day (relearn, focus) count once.

**Contract C16 (produce exactly this; also in the index).**

```ts
// src/progress.ts — Progress v4 gains one optional field (no version bump)
export interface DailyCount { day: number; graded: number }       // visits graded by one minigame on `day`
daily?: Partial<Record<MinigameId, DailyCount>>;                   // absent = no counts yet
// src/play.ts
export function gradedToday(p: Progress, game: MinigameId, day: number): number;   // p.daily?.[game]?.day === day ? graded : 0
export function noteGraded(p: Progress, game: MinigameId, day: number): void;      // { day, graded: 1 } when absent or another day; else graded + 1
// Session.commit() (C5) calls noteGraded(p, deps.game, day) after every non-null commit; a skip (null) changes nothing.
```

- **Who writes.** Only `play.ts`, inside `Session.commit()` (it knows `deps.game`). The free function `commit(p, day, session)` keeps its C5 signature. Every graded 習字 visit must go through `Session.commit()`: つぎへ, the focus-over-a-checked-visit commit, and (later) the step 07 return buttons, the toggle and the step 07b panel. If the adapter calls `commit` directly anywhere, route it through the session.
- **What counts.** One per graded visit (`order` or `write`, queue, new or focus), using the commit's `day` (a visit opened yesterday and committed today counts today). Skips never count. `recordAnswer` from the trial or errands never touches `daily`.
- **The desk.** `Okeiko.today().cards` (or whatever feeds 「{n}まい」) = `gradedToday(p, "shuji", day)`. Remove the `lastDay`-based `gradedToday(p, day)` from `shuji.ts`. When n is 0 (for example the player graded nothing in 習字 today and nothing is left), the teacher line drops the count sentence; see the copy in part C. The rank line stays in memory (PD9, unchanged).
- **Save compatibility (v4, migration-safe).** The field is optional. A v4 save without it loads and plays; nothing adds `daily: {}` on load. `validProgress`/`sanitize` accept the field when absent; when present, keep only entries whose key is in `minigames` and whose `day` and `graded` are safe integers with `graded ≥ 0`; drop the rest (an invalid `daily` never makes the save unreadable and never reaches `:unreadable`). `upgradeToV4` (v1–v3) is unchanged (field absent). Step 16's `upgradeToV5` carries `daily` over unchanged (noted in step 16).
- **Two tabs.** No new `isBehind` rule: every `noteGraded` comes with a `srs.done` increment, and a higher stored `srs.done` already makes a stale tab adopt the stored save.

**Tests (write first; `memoryStorage()`, explicit days).**
- `noteGraded`: absent → `{ day: 10, graded: 1 }`; again on day 10 → 2; on day 11 → `{ day: 11, graded: 1 }`. `gradedToday` on day 11 with `{ day: 10, graded: 4 }` → 0.
- Through `createSession` / `createOkeiko`: a graded つぎへ adds 1; a skip adds 0 and leaves `daily` byte-identical; an `again` card graded twice in one session counts 2; a focus that commits a checked visit counts 1.
- Isolation: `recordAnswer(…, srs)` for a trial or errand `write` item of 雨 on day 10 changes `srs.cards["雨:write"].lastDay` but not `daily`, and the empty-state count stays as it was.
- Reload: grade 2 cards, persist, `readSave`, mount again → the empty state says 2.
- Saves: a v4 fixture without `daily` loads and round-trips; `{ daily: { shuji: { day: 3, graded: 2 } } }` round-trips; `{ daily: { chess: {…}, shuji: { day: "x", graded: 1 } } }` loads with both entries dropped and no `:unreadable` backup; a v3 fixture upgrades with no `daily`.
- Two tabs: a stale tab with lower `srs.done` adopts the stored save, and the stored `daily` is kept.
- Empty state copy: n = 0 omits the count sentence; n ≥ 1 shows it.

**Browser (add to `minigame-step05-qa.mjs`).** Grade 2 cards, reload, finish the queue: the empty state says 2. Then seed a trial or errand answer for 雨 graded today (write the saved state directly) and re-enter: still 2.

### C. Copy: natural kanji with furigana (coordinator decision C)

**Requirement.** Convert every player-facing string step 05 built or touched from all-hiragana to natural Japanese with kanji and furigana, following the index's "Copy" shared constraint and design §A (revised 2026-12-03; still `provisional`). Ruby is shown below as 字(よみ); build each with `ruby(base, reading)` from `src/scenes.ts`, so the global furigana setting still applies. Copy exactly; if a string you built is not in this table, convert it by the same rules and list it in the execution record.

- **Day counts in the toast.** 〔{n}日〕 means `ruby(`${n}日`, dayReading(n))` over the whole 「{n}日」, followed by `ruby("後", "ご")`. Add `dayReading(n)` next to the toast code: 2 ふつか, 3 みっか, 4 よっか, 5 いつか, 6 むいか, 7 なのか, 8 ようか, 9 ここのか, 10 とおか, 14 じゅうよっか, 20 はつか, 24 にじゅうよっか; any other n renders the digits bare and 日 with ruby にち. (The old design reading 「{n}日(にち)ご」 was wrong for most small n.)
- **{字} in visible text** (rank line, clear toast) is `ruby(k, kanjiReading(k))`; in an `aria-label` it is the bare kanji.
- **`aria-label`s and `title`s** use the same words with bare kanji (no ruby, no kana-only fallback). The table gives them in plain text.
- **Exceptions kept on purpose.** The native `window.confirm` stays in kana (no ruby possible there). The playtest line and other developer-only text are unchanged. The なぞり mode name stays kana.
- **Empty state when n is 0.** Show 先生(せんせい)「今日(きょう)の おけいこは おしまい！」 without the count sentence (part B).
- **Strings in `write` cards and the brush quest** (step 06, 08) and the wall's focus buttons (step 07) are not built yet; those steps carry the new copy already.
- **Hand coaching in `src/brush.ts`** (土・水・雨) moves to `src/strokes/hand.ts` verbatim in step 10, so convert it here. Keep each line's meaning; only the script changes, plus small natural fixes (まんなか → 真ん中).

**Tests.** Update existing assertions that match the old strings (unit and `minigame-step05-qa.mjs`). Add a unit test for `dayReading` (2 → ふつか, 3 → みっか, 7 → なのか, 10 → とおか, 11 → no special reading, so にち over 日, 20 → はつか) and one that the toast for n = 3 contains `<ruby>3日<rt>みっか</rt></ruby>`. The first-route copy test (`npm run content:check`, scene copy) must still pass; the first-route scenes themselves are not part of this round.

**Strings (old → new).**

| Where | Old | New | Note |
| --- | --- | --- | --- |
| §A.1 tab | おけいこ | おけいこ |  |
| §A.1 tab | 字(じ)の かべ | 字(じ)の 壁(かべ) |  |
| §A.1 queue | きょう あと {n}まい | 今日(きょう)は あと {n}枚(まい) |  |
| §A.1 queue | あたらしい {m} | 新(あたら)しい 字(じ) {m} |  |
| §A.1 chip | ふくしゅう | 復習(ふくしゅう) |  |
| §A.1 chip | あたらしい 字(じ) | 新(あたら)しい 字(じ) |  |
| §A.1 chip | えらんだ 字(じ) | 選(えら)んだ 字(じ) |  |
| §A.1 order heading | おてほんを 見(み)て かこう | お手本(てほん)を 見(み)て 書(か)こう |  |
| §A.1 next | つぎへ | 次(つぎ)へ |  |
| §A.1 toast | また すぐ でるよ | また すぐ 出(で)るよ |  |
| §A.1 toast | あした また | 明日(あした) また 出(で)るよ |  |
| §A.1 toast | {n}日(にち)ご に また | 〔{n}日〕後(ご)に また 出(で)るよ |  |
| §A.1 rest | ここで ひとやすみ できるよ。 | ここで ひと休(やす)み できるよ。 |  |
| §A.1 rest | つづける | 続(つづ)ける |  |
| §A.1 rest | 地図(ちず)へ もどる | 地図(ちず)へ 戻(もど)る |  |
| §A.1 empty | せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」 | 先生(せんせい)「今日(きょう)の おけいこは おしまい！ {n}枚(まい) 書(か)いたね。」 |  |
| §A.1 empty (n = 0, new) | — | 先生(せんせい)「今日(きょう)の おけいこは おしまい！」 |  |
| §A.1 empty | きょう あがった ランク | 今日(きょう) 上(あ)がった ランク |  |
| §A.1 empty | 字(じ)の かべを 見(み)る | 字(じ)の 壁(かべ)を 見(み)る |  |
| §A.1 empty | 地図(ちず)へ | 地図(ちず)へ |  |
| §A.1 mode | おてほん | お手本(てほん) |  |
| §A.1 mode | なぞり | なぞり |  |
| C15 なぞり cap hint | B からは、なぞらずに かいてみよう。 | B からは、なぞらずに 書(か)いてみよう。 |  |
| C15 rank clear | {字} {R} クリア！ | {字} {R} クリア！ |  |
| `brush-desk.ts` meter aria-label | {R} レベルの すすみぐあい | {R} ランクまでの 進み具合 | aria-label |
| `brush-desk.ts` ladder summary | ランクの みかた | ランクの 見方(みかた) |  |
| `brush-desk.ts` ladder legend | D→C→B→A→S の じゅんに うまく なるよ。 | D→C→B→A→S の 順(じゅん)に 上手(じょうず)に なるよ。 |  |
| `brush-desk.ts` modes group aria-label | かきかた | 書き方 | aria-label |
| `brush-desk.ts` model hint (なぞり) | うすい てんせんが おてほんだよ。 | 薄(うす)い 点線(てんせん)が お手本(てほん)だよ。 |  |
| `brush-desk.ts` low-confidence hint | うすい せんが おてほんだよ。かたちを くらべてみよう。 | 薄(うす)い 線(せん)が お手本(てほん)だよ。形(かたち)を 比(くら)べてみよう。 |  |
| `brush-desk.ts` tool | ひとつ もどす | 一(ひと)つ 戻(もど)す |  |
| `brush-desk.ts` tool | せんせいに みせる | 先生(せんせい)に 見(み)せる |  |
| `brush-desk.ts` tool | あたらしい かみ | 新(あたら)しい 紙(かみ) |  |
| `brush-desk.ts` tool | これで よし | これで よし |  |
| `brush-desk.ts` tool aria-label | これで よし。この かみを のこす | これで よし。この 紙を 残す | aria-label |
| `brush-desk.ts` tool (after a check) | かきつづける | 書(か)き続(つづ)ける |  |
| `brush-desk.ts` gallery heading | のこした かみ | 残(のこ)した 紙(かみ) |  |
| `brush-desk.ts` next rank | つぎは {R} | 次(つぎ)は {R} |  |
| `brush-desk.ts` model aria-label | {字}の おてほん | {字}の お手本 | aria-label |
| `brush-desk.ts` sheet aria-label | {字}を かく かみ | {字}を 書く 紙 | aria-label |
| `brush-desk.ts` stroke count | せんの かずが ちがうみたい。おてほんは {n}かくだよ。 | 線(せん)の 数(かず)が 違(ちが)うみたい。お手本(てほん)は {n}画(かく)だよ。 |  |
| `brush-desk.ts` praise | せんが きれいに そろったね。 | 線(せん)が きれいに そろったね。 |  |
| `brush-desk.ts` gallery item aria-label | {字}の かみ {id} | {字}の 紙 {id} | aria-label |
| `brush-desk.ts` gallery hang | かざる | 飾(かざ)る |  |
| `brush-desk.ts` gallery hung | かざっている | 飾(かざ)っている |  |
| `brush-desk.ts` status | かきつづける を おすと、また かけるよ。 | 「書(か)き続(つづ)ける」を 押(お)すと、また 書(か)けるよ。 |  |
| `brush-desk.ts` status | この かみを のこしたよ。 | この 紙(かみ)を 残(のこ)したよ。 |  |
| `brush-desk.ts` confirm (window.confirm) | この かみを けして、あたらしく かく？ | この かみを けして、あたらしく かく？ | kept: a native dialog cannot show ruby |
| `brush-desk.ts` status | あたらしい かみを だしたよ。 | 新(あたら)しい 紙(かみ)を 出(だ)したよ。 |  |
| `shuji.ts` empty rank line | きょう あがった ランク: 土 C ・ 水 D | 今日(きょう) 上(あ)がった ランク： 土(つち) C ・ 水(みず) D | {字} with kanjiReading ruby |
| `shuji.ts` clear line | {字} {R} クリア！ | {字} {R} クリア！ | {字} with kanjiReading ruby |
| `brush.ts` 土 coaching | うえの よこせんは、すこし みじかく。 | 上(うえ)の 横線(よこせん)は、少(すこ)し 短(みじか)く。 |  |
| `brush.ts` 土 / 雨 coaching | まんなかの せんを、まっすぐ したへ。 | 真(ま)ん中(なか)の 線(せん)を、まっすぐ 下(した)へ。 |  |
| `brush.ts` 土 coaching | したの よこせんを、うえより ながく。 | 下(した)の 横線(よこせん)を、上(うえ)より 長(なが)く。 |  |
| `brush.ts` 水 coaching | まんなかを したへ。おわりで、ひだりに はねよう。 | 真(ま)ん中(なか)を 下(した)へ。終(お)わりで、左(ひだり)に はねよう。 |  |
| `brush.ts` 水 coaching | ひだりの せんは、まがってから したへ。 | 左(ひだり)の 線(せん)は、曲(ま)がってから 下(した)へ。 |  |
| `brush.ts` 水 coaching | みぎうえから、まんなかに むかって はらおう。 | 右上(みぎうえ)から、真(ま)ん中(なか)に 向(む)かって はらおう。 |  |
| `brush.ts` 水 coaching | まんなかから、みぎしたへ はらおう。 | 真(ま)ん中(なか)から、右下(みぎした)へ はらおう。 |  |
| `brush.ts` 雨 coaching | この せんは、よこに かこう。 | この 線(せん)は、横(よこ)に 書(か)こう。 |  |
| `brush.ts` 雨 coaching | ここから、まっすぐ したへ おろそう。 | ここから、まっすぐ 下(した)へ おろそう。 |  |
| `brush.ts` 雨 coaching | よこに すすんで、みぎで まがって したへ。 | 横(よこ)に 進(すす)んで、右(みぎ)で 曲(ま)がって 下(した)へ。 |  |
| `brush.ts` 雨 coaching | ひだりから みぎへ、よこに かこう。 | 左(ひだり)から 右(みぎ)へ、横(よこ)に 書(か)こう。 |  |
| `brush.ts` 雨 coaching | この よこの せんを、もう すこし みじかく。 | この 横(よこ)の 線(せん)を、もう 少(すこ)し 短(みじか)く。 |  |
| `brush.ts` 雨 coaching | この よこの せんを、もう すこし ながく。 | この 横(よこ)の 線(せん)を、もう 少(すこ)し 長(なが)く。 |  |
| `brush.ts` 雨 coaching | この てんを、もう すこし ひだりに。 | この 点(てん)を、もう 少(すこ)し 左(ひだり)に。 |  |
| `brush.ts` 雨 coaching | この てんを、もう すこし みぎに。 | この 点(てん)を、もう 少(すこ)し 右(みぎ)に。 |  |
| `brush.ts` 雨 coaching | この てんと、となりの てんの あいだを たしかめよう。 | この 点(てん)と、となりの 点(てん)の 間(あいだ)を 確(たし)かめよう。 |  |

## 1. Identity and objective

**Step 05.** Make 習字 the first minigame adapter and turn the desk into **おけいこ**: the scheduler picks the card, the player writes, and **つぎへ** commits one grade for the visit and opens the next card. This step covers `order` cards only (`write` cards arrive in step 06, the wall in step 07). The fixed 雨・土・水 lesson picker and 「今日はここまで」 are removed. 習字 orchestration (session, evidence, rank recording, focus from the trial errand) moves out of `src/main.ts` into `src/minigames/shuji.ts` (planner default PD18, the architect's `main.ts` split).

After this step: a fresh save that has planted opens 習字 on 雨 `order`; つぎへ shows a toast and the next card; a reload mid-visit resumes the same card, ink and best result; the queue line, rest card and empty state work; the なぞり cap (C at most while tracing) shows its hint.

## 2. Requirements and context

- **R1.** One shared scheduler card per `kanji:task`. 習字 plays `order` (write with an お手本 or tracing available) and `write` (step 06).
- **R2.** Entering 習字 opens おけいこ on the next card: due cards first, then new cards, at most 5 new kanji a day. The very first card of a save that has never studied is 雨 `order`, so the story's 「あら。雨の字に、ほんとの雨。」 invitation still lands on 雨.
- **R3.** The player stays on a card as long as they like. つぎへ commits one grade for the visit, taken from its best attempt, and shows the next card. つぎへ before any check skips the card with no grade (card JSON identical). No Anki grade buttons.
- **R4.** The visit (card, best result, hints used, trace flag) and the ink draft survive leaving and reloading. The session queue is rebuilt from the cards.
- **R7 and user decision Q1.** Ranks per minigame per kanji; 習字 keeps one qualifying sheet per tier with goals 50/62/73/84/92. **Ranks earned while tracing are capped at C** (C2): a traced check can clear D or C; B, A and S need an untraced check. This overrides the design's "keep as today".
- **R8.** An `order` visit records hinted `order` evidence as today (`recordBrushScored` on a non-null score). Nothing feeds the trial.
- **AC1.** From a fresh save that has planted, the first 習字 card is 雨 `order`. つぎへ after a check that scores ≥ 50 (おてほん) shows 「あした また」 and the next card.
- **AC2.** つぎへ with no check skips with no grade change. Reload mid-visit returns to the same card with the same ink and best result. A card graded `again` returns after 3 other cards (or next, if fewer remain).

### Design §4.1, restated

**Entry.** The 習字教室 map pin, the planting invitation 「習字をのぞく」 and the 手帳 `brush` quest open the desk on おけいこ. The trial errand's 「習字で なぞる」 opens that kanji focused in なぞり mode (PD8 below).

**Desk layout at 390 × 844** (top to bottom; the sheet stays the visual centre):

```
┌──────────────────────────────────────┐
│ ‹地図へ                    手帳 ●    │  shared toolbar (unchanged)
│ 習字          [おけいこ]             │  heading (the [字の かべ] tab arrives in step 07)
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

**At 320 × 568** the model sits above the sheet only in おてほん mode and shrinks to 96 px; the sheet is the full content width (288 px). The ladder collapses to the single 「つぎは C ▓▓░」 line on the card header; the full five-tier ladder moves into a `<details>` 「ランクの みかた」. The four tool buttons are a 2×2 grid; つぎへ stays full width below. The page scrolls; nothing overlaps.

**Card header.** A chip names the source: 「ふくしゅう」 (due review), 「あたらしい 字」 (first introduction) or 「えらんだ 字」 (focused). Then the kanji with its reading in ruby (`order` cards; reading from `kanjiReading`), the next rank and its meter.

**`order` card.** Heading 「おてほんを 見て かこう」. Prompt: the kanji with ruby. Modes shown: おてほん and なぞり only (the old じぶんで mode is not offered on `order` cards; recall writing is the `write` card in step 06). Model visible in おてほん, overlay in なぞり. An unscorable check keeps the existing low-confidence overlay and stroke-count message. Coaching after a correct check as today. Scoring: `brushScore` (order-strict) for both rank and grade. Evidence: hinted `order`.

**Grade for the visit** (committed at つぎへ from the best attempt; grade names are never shown):

| Grade | `order` card |
| --- | --- |
| skip | no check yet |
| again | every check unscorable |
| hard | best < 50, or any check made in なぞり |
| good | best ≥ 50 in おてほん |
| easy | best ≥ 84 in おてほん |

**つぎへ feedback.** The card slides left (instant with reduced motion) and a one-line toast says when it returns: 「また すぐ でるよ」 (again, due today), 「あした また」 (1 day), 「{n}日ご に また」 (n days, 日 with ruby にち). A tier cleared by a check shows 「{字} {R} クリア！」 near the meter (C15; slice 4 appends 「 +{n}」).

**Queue line and rest card.** 「きょう あと {n}まい」 with n = `remaining().due + remaining().fresh`; 「 ・ あたらしい {m}」 appended when m = `remaining().fresh` > 0. After every 10th card in one session (`session.count % 10 === 0`, in memory), a rest card says 「ここで ひとやすみ できるよ。」 with 「つづける」 and 「地図へ もどる」.

**Empty state** (nothing due, today's new kanji used up):

```
  せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」
  きょう あがった ランク: 土 C ・ 水 D          (only if any)
  [ 字の かべを 見る ]   [ 地図へ ]
```

In this step 「字の かべを 見る」 is hidden (step 07 adds it); 「地図へ」 calls `leave`. n and the rank list come from `Session.today()` (PD9).

**Leaving and resuming.** 「‹ 地図へ」 leaves without committing; the open visit (`brush.study`) and the draft stay saved and resume on return. 「今日はここまで」 is removed. 「これで よし」 still saves the sheet; it does not commit the grade. **Day change mid-visit:** the open visit stays; its grade is committed against the new day.

### Copy (design §A.1, `provisional`; copy exactly, ruby shown as 字(よみ))

| Key | Copy |
| --- | --- |
| tabs | おけいこ (字(じ)の かべ arrives in step 07) |
| queue | きょう あと {n}まい ・ あたらしい {m} |
| chips | ふくしゅう ・ あたらしい 字(じ) ・ えらんだ 字(じ) |
| order heading | おてほんを 見(み)て かこう |
| next | つぎへ |
| toasts | また すぐ でるよ ・ あした また ・ {n}日(にち)ご に また |
| rest | ここで ひとやすみ できるよ。 ・ つづける ・ 地図(ちず)へ もどる |
| empty | せんせい「きょうの おけいこは おしまい！ {n}まい かいたね。」 ・ きょう あがった ランク ・ 字(じ)の かべを 見(み)る ・ 地図(ちず)へ |
| rank clear (C15) | {字} {R} クリア！ |
| なぞり cap hint (C15) | B からは、なぞらずに かいてみよう。 |

### Planner defaults that apply

- **PD3.** "Without tracing" means おてほん mode and `write` cards. A visit that used なぞり at any check is graded at most `hard`. An attempt counts as traced when any stroke on the sheet being checked was drawn while the なぞり guide was showing, whatever the mode is at check time: switching to おてほん after drawing does not lift the cap. Only a sheet written entirely without the guide (for example after あたらしい かみ) can clear B and above (coordinator decision after the step 02 review, note 1). The desk keeps a per-sheet "traced" flag (set when a stroke is drawn with the guide showing, cleared only with the sheet) and passes `mode: "trace"` to `attempt` for such a sheet, including after a switch to おてほん before the check (step 04 review N5: `play.ts` cannot enforce this; it trusts the desk's `mode`). The step 05 review must check this path explicitly.
- **Cap hint copy (step 04 review N6).** `AttemptResult.capped` is true for any traced check at `cleared >= 2`, whether or not the score reached the next goal. The cap hint (C15) must not imply the score was good enough for the next rank; show only the C15 line, no 「とどいた」-style praise tied to `capped`.
- **PD8.** Before step 07, the trial errand's 「習字で なぞる」 opens `session.focus(k)` in なぞり with the normal つぎへ (commit, then the next queue card). Step 08 switches it to `{ brush: { focus, mode: "trace" } }` with the wall's return buttons.
- **PD9.** 「きょう あがった ランク」 and 「{n}まい」 come from the in-memory `Session.today()` for this page load; after a reload they count only from the reload.
  - **Overridden for the count (coordinator, step 05 review, 2026-12-03):** 「{n}まい かいたね」 counts the save's 習字 cards graded today (`lastDay === day`, `gradedToday` in `shuji.ts`), so it survives a reload. The rank line stays in memory and shows only when its list is not empty. This is a deviation from PD9.
- **PD10.** Chip 「あたらしい 字」 only for a new kanji offered by the queue (`source === "new"`; it is introduced when the visit is graded, so a skipped one is offered again later); due cards show 「ふくしゅう」; focused visits show 「えらんだ 字」.
- **PD18.** 習字 orchestration leaves `main.ts` in this step.

## 3. Dependencies and prerequisites

Steps 01–04 must be done. They produce the following (copied from the index, unchanged).

**C1. Scheduler (step 01) — `src/scheduler.ts`**

```ts
export type Grade = "again" | "hard" | "good" | "easy";
export interface Card { due: number; interval: number; ease: number; reps: number; lapses: number; lastDay: number | null }
export interface SrsState {
  cards: Partial<Record<KanjiSkill, Card>>;
  intro: { day: number; kanji: Kanji10[] };   // kanji introduced on `day` (the daily-new counter)
  done: number;                                // monotonic count of committed grades (two-tab check)
}
export const newPerDay = 5; export const relearnAfter = 3; export const maxInterval = 180;
export const startEase = 2.5; export const minEase = 1.3; export const maxEase = 2.8;
export function emptySrs(day: number): SrsState;
export function gradeCard(card: Card | undefined, grade: Grade, day: number, opts: { inSession: boolean }): Card;
export function practiceGrade(result: { outcome: Outcome; hinted: boolean; retried: boolean }): Grade | null;
//   correct & !hinted & !retried → good; correct otherwise → hard; incorrect → again; unclear → null
export function cardFromReview(review: Review): Card;   // v4 migration: interval by streak 0→1,1→1,2→3,3→7; reps = streak
export interface QueueFilter { tasks: readonly Task[]; playable: (kanji: Kanji10, task: Task) => boolean }
export interface QueueSession { shown: KanjiSkill[]; relearn: { skill: KanjiSkill; after: number }[]; count: number;
  skipped: KanjiSkill[] }   // step 05 review B2: skills closed ungraded this session, in skip order
export function emptySession(): QueueSession;
export function noteShown(session: QueueSession, skill: KanjiSkill, grade: Grade | null): void;
//   count++ and shown.push for any visit; decrements every relearn `after`; pushes { skill, after: relearnAfter } on "again"
//   a null grade moves the skill to the end of `skipped`; any grade removes it from `skipped` (step 05 review B2)
export type CardSource = "queue" | "new" | "focus";
export function nextCard(state: { srs: SrsState; learning: LearningState }, day: number, filter: QueueFilter,
  session: QueueSession): { skill: KanjiSkill; source: "queue" | "new" } | null;
//   order: ready relearn, due/eligible-write cards, new kanji (allowance), earliest relearn, then `skipped` in skip order
//   while still due or still allowed as new (step 05 review B2); null only when remainingToday is 0 (or only held graded cards)
export function introduce(srs: SrsState, kanji: Kanji10, day: number): void;   // resets intro when intro.day !== day; idempotent per kanji
export function newAllowance(srs: SrsState, day: number): number;              // newPerDay − kanji introduced today, ≥ 0
export function remainingToday(state: { srs: SrsState; learning: LearningState }, day: number,
  filter: QueueFilter): { due: number; fresh: number };   // due = due + eligible write cards; fresh = new kanji still allowed and available
export function validSrs(value: unknown): boolean;
```

**C2. Ranks with the なぞり cap (step 02) — `src/ranks.ts`**

```ts
export const practiceRanks = ["D", "C", "B", "A", "S"] as const;      // moved from brush.ts; brush.ts re-exports
export type PracticeRank = (typeof practiceRanks)[number];
export interface RankProgress { cleared: number; best: number }       // moved from brush.ts
export const minigames = ["shuji"] as const; export type MinigameId = (typeof minigames)[number];
export interface Ranks { shuji: Partial<Record<Kanji10, RankProgress>> }
export const rankGoals: Record<MinigameId, readonly number[]>;        // shuji: [50, 62, 73, 84, 92]
export const traceCap = 2;                                             // tiers clearable while tracing: D and C
export function emptyRanks(): Ranks;
export function rankOf(ranks: Ranks, game: MinigameId, kanji: Kanji10): RankProgress;   // { cleared: 0, best: 0 } when absent
export function bestRank(progress: RankProgress): PracticeRank | null;                   // highest cleared tier
export function practicePercent(progress: RankProgress, game?: MinigameId): number;      // moved from brush.ts
export function traceCapped(progress: RankProgress, traced: boolean): boolean;           // traced && cleared >= traceCap
export function recordRankScore(ranks: Ranks, game: MinigameId, kanji: Kanji10, score: number,
  opts: { traced: boolean }): PracticeRank | null;   // returns the tier cleared now, else null
export function validRanks(value: unknown): boolean;
```

**Cap rule.** When `traced` and `cleared >= traceCap`, `recordRankScore` changes nothing (no clear, no `best` update) and returns null. A traced score can clear D or C as before. B, A and S clear only from untraced attempts (おてほん mode or a `write` card; a sheet with any stroke drawn under the なぞり guide is traced, PD3). Ranks above C already in a save are kept (planner default PD2).

**C3 (parts used here). Save v4 (step 02).** `src/visit.ts`:

```ts
export interface Visit {
  card: KanjiSkill; source: CardSource;
  checks: number; best: number | null; correct: boolean; firstCorrect: boolean;
  peeked: boolean; traced: boolean; revealed: boolean;   // traced: sticky for the visit once any checked sheet was traced (PD3)
}
export function validVisit(value: unknown): boolean;   // Visit | null
```

`Progress` v4 adds `srs: SrsState; ranks: Ranks; grants; wallet; inventory`; `brush: BrushProgress` gains `study: Visit | null`; `brush.practice` is read only for migration and no longer written.

**Desk ranks (step 02, replaced in step 05).** `recordBrushAttempt(brush: BrushProgress, ranks: Ranks): void` writes `ranks.shuji` through `recordRankScore(…, { traced: brush.mode === "trace" })`; `rankProgress(ranks: Ranks, character: BrushCharacter): RankProgress`. `mountBrush(desk, current: () => BrushProgress, ranks: () => Ranks, persist, leave, onScored)`. When the cap blocks, the desk shows 「B からは、なぞらずに かいてみよう。」 (plan copy, `provisional`).

**C4 (step 03).** `recordAnswer(learning, item, result, day, srs: SrsState | null)`; not called by this step directly (step 06's `write` commit goes through `play.ts`).

**C5. Play (step 04) — `src/play.ts`, plus helpers**

```ts
export interface AttemptInput { score: number | null; correct?: boolean; mode: BrushMode; peeked: boolean }
export interface AttemptResult { cleared: PracticeRank | null; capped: boolean }
export interface CommitResult { grade: Grade; due: number; points: number; skill: KanjiSkill }   // points 0 until step 19
export function visitGrade(visit: Visit): Grade | null;   // design §4.1 grade table; null = skip
export function openVisit(p: Progress, skill: KanjiSkill, source: CardSource, day: number): Visit;   // sets brush.study; introduces nothing (commit introduces a kanji with no 習字 card)
export function attempt(p: Progress, input: AttemptInput, day: number): AttemptResult;
export function commit(p: Progress, day: number, session: QueueSession): CommitResult | null;   // null for a skip (card byte-identical)
export interface Session {
  current(): Visit | null;
  next(): Visit | null;                               // opens the next card (or null = empty state); commits nothing
  focus(kanji: Kanji10, task?: Task): Visit;           // from the wall or a quest; uses a new slot only once a visit is graded
  attempt(input: AttemptInput): AttemptResult;
  commit(): CommitResult | null;
  remaining(): { due: number; fresh: number };
  ranks(): Readonly<Partial<Record<Kanji10, RankProgress>>>;
  balance(): number;                                   // 0 until step 19
  today(): { cards: number; cleared: { kanji: Kanji10; rank: PracticeRank }[] };   // in memory, this page load
}
export function createSession(deps: { current: () => Progress; day: () => number; game: MinigameId; filter: QueueFilter }): Session;
// src/brush.ts (step 04): export function hasGuide(kanji: Kanji10): boolean;   // slice 1: 雨・土・水; step 10 makes it registry-based
// src/curriculum-items.ts (step 04): export function practiceWriteItem(kanji: Kanji10): WriteItem | undefined;   // served practice write item
// src/curriculum.ts (step 04): export function kanjiReading(kanji: Kanji10): string;   // moved from trial.ts readingOf (first kun, else on, okurigana removed)
```

The session never persists; the caller persists once after each mutating call. `attempt` on an `order` card records `recordBrushScored` (hinted `order`) for a non-null score and calls `recordRankScore` with `traced: mode === "trace"`, where the desk passes `mode: "trace"` for any sheet with a stroke drawn while the なぞり guide was showing, whatever the selected mode at check time (PD3). `commit` grades the card once (`gradeCard(…, { inSession: true })`), introduces the kanji when it had no 習字 card before this grade, records a `write` visit through `recordAnswer(p.learning, practiceWriteItem(k), result, day, null)` (evidence only, so the card is graded once), where `result` is `{ outcome: "correct", hinted: peeked || revealed, retried: !firstCorrect }` after a correct check and `{ outcome: "incorrect", hinted: false, retried: false }` otherwise (design §4.1: a visit with no correct check is missed only), increments `srs.done`, calls `noteShown`, and sets `brush.study = null`.

**Existing code (inspected at `e01fb12`; steps 02–04 will have changed parts of it).** `src/brush-desk.ts` `mountBrush` renders a three-tab lesson picker (雨・土・水), a D→S ladder with meters, three modes (おてほん / じぶんで / なぞり), a 160 px model canvas and an 800 px sheet canvas, coaching, controls (ひとつ もどす, せんせいに みせる, あたらしい かみ, これで よし), a sheet gallery, and 「今日はここまで」 after a tier clears; it calls `onScored` when 「せんせいに みせる」 yields a non-null `brushScore`, and draws the guide over the sheet on low confidence or in なぞり. Ink input is `attachInkInput` / `drawInk` in `src/ink-pad.ts`. `src/main.ts` mounts it as `mountBrush(desk, () => progress.brush, persist, showMap, (character) => { recordBrushScored(progress.learning, character); persist(); })` (lines ~108–111); the trial view's `brush: (character, mode) => { chooseBrushCharacter(progress.brush, character); progress.brush.mode = mode; goTo("brush"); }` (lines ~127–131); `follow({ brush: c })` calls `chooseBrushCharacter` then `goTo("brush")` (lines ~471–473); `goTo` focuses `#brush-title` for place `brush`. `src/quests.ts` `QuestTarget` still has `{ brush: BrushCharacter }` (replaced in step 08). Ruby helper: `ruby()` in `src/scenes.ts`.

## 4. Scope and implementation guidance

### Contract C6 (produce exactly this) — `src/minigames/types.ts`, `src/minigames/shuji.ts`

```ts
export interface Minigame { id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView }
export interface MinigameDeps { current: () => Progress; persist: () => boolean; leave: () => void; day: () => number }
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
export const shuji: Minigame;   // tasks ["order", "write"]; content: order → hasGuide(k); write → hasGuide(k) && !!practiceWriteItem(k)
```

`main.ts` mounts `shuji` on `#brush-desk` and calls `view.open(...)` from `goTo("brush")` (`"study"`), from `follow` and from the trial view's brush callback. `"wall"` is accepted from step 07 (before then it behaves as `"study"`).

**This step's queue filter** (until step 06 builds `write` cards): `{ tasks: ["order"], playable: (k, t) => shuji.content(k, t) }`. Step 06 widens `tasks` to `["order", "write"]`. `shuji.content` itself is already the full C6 definition.

### Files

| File | Change |
| --- | --- |
| `src/minigames/types.ts` (new) | `Minigame`, `MinigameDeps`, `MinigameTarget`, `MinigameView` (C6). Types only. |
| `src/minigames/shuji.ts` (new) | `shuji` adapter: `content`, `mount`. `mount` creates one `Session` via `createSession({ current, day, game: "shuji", filter })`, mounts the desk, and implements `open`/`render`. It owns: opening the current visit or `session.next()` on `"study"`; `session.focus(k)` plus `brush.mode = mode` on a focus target; calling `session.attempt` on each 「せんせいに みせる」; `session.commit()` then `session.next()` on つぎへ; `deps.persist()` once after each of those; toasts, rest card and empty state. |
| `src/brush-desk.ts` (existing) | Becomes the desk view driven by the adapter. Remove the lesson picker and 「今日はここまで」. Add the card header (chip, kanji with ruby, next rank, meter, `<details>` ladder at narrow width), the queue line (`role="status"`), the つぎへ button (full width, ≥ 52 px), the toast line (`role="status"`), the rest card and the empty state. Modes shown on an `order` card: おてほん and なぞり. The draft stays in `brush.draft` (existing autosave behaviour), keyed to the visit's kanji via `brush.character`. Replace the step-02 `mountBrush(desk, current, ranks, persist, leave, onScored)` with whatever signature the adapter needs (internal to the adapter; not a cross-step contract), e.g. a callback `onCheck(score: number \| null, mode: BrushMode)` instead of `onScored`. Show the なぞり cap hint when `AttemptResult.capped` is true, or proactively under the meter while in なぞり and `traceCapped(rank, true)`. |
| `src/main.ts` (existing) | Remove 習字 orchestration: the `mountBrush` call with `recordBrushScored`, and `chooseBrushCharacter` in the trial brush callback and `follow`. Mount `const shujiView = shuji.mount(desk, { current: () => progress, persist, leave: showMap, day: () => day })`. `goTo("brush")` (map pin, 「習字をのぞく」) calls `shujiView.open("study")` after `render()`. Trial view `brush: (character, mode) => { goTo("brush"); shujiView.open({ focus: character, mode }); }` (PD8). `follow({ brush: c })` keeps compiling until step 08: open `{ focus: c }`. `renderView` for `brush` calls `shujiView.render()`. On adopt from another tab and on day change, call `shujiView.render()` so the desk reflects the adopted save (the session's in-memory queue is rebuilt from cards; keep `brush.study`). |
| `src/brush.ts` (existing) | Remove `recordBrushAttempt` / `rankProgress` if no longer used (ranks now go through `play.ts`); keep `chooseBrushCharacter` (used to switch drafts between kanji when a visit opens), `clearDraft`, `saveSheet`, scoring and validation. |
| `src/minigames/shuji.test.ts` (new) | Tests below (no DOM needed for most; the adapter's pure helpers can be exported for test, e.g. `toastFor(result: CommitResult, day)`, `queueLine(remaining)`). |
| `src/*.css` | Desk layout per §4.1 at 390 and 320 widths. |

### Guidance and invariants

- **One write per action.** Each 「せんせいに みせる」, つぎへ, focus or reload-resume performs at most one `persist()`. `persist()` goes through `saveUnlessBehind`; if it adopted a newer save, re-render from it.
- **Resume.** On `open("study")`: if `brush.study` is set, resume it (same card, draft, best result, trace/peek flags); otherwise `session.next()`. Opening a visit calls `chooseBrushCharacter(brush, kanji)` so the previous kanji's draft is parked in `brush.drafts` as today. A focus target while another visit is open commits that visit first only if it has checks (otherwise it is a skip: no grade, card untouched).
- **Grades.** Never computed in the view; always `session.commit()` (design §4.1 table above). Toast text from `CommitResult.due - day`: 0 → 「また すぐ でるよ」, 1 → 「あした また」, n → 「{n}日ご に また」. A skip (commit returns null) shows no toast and opens the next card.
- **Rank clear.** `AttemptResult.cleared` shows 「{字} {R} クリア！」; the meter and ladder update immediately. The sheet still saves through 「これで よし」 as today; `passedRank` in the draft keeps its meaning.
- **Hidden state.** Grade names (again/hard/good/easy) never appear in the DOM.
- **Reading.** The header ruby uses `kanjiReading(kanji)`; the kanji on an `order` card is not a test target, so ruby follows the global furigana setting.
- **Same-day guard and relearn** are the scheduler's job; do not reimplement.
- **Trial isolation.** No change to `trial.ts` or `trial-view.ts` beyond the brush callback in `main.ts`.
- **Exclusions.** No `write` card UI (step 06), no wall or 「字の かべを 見る」 button (step 07), no quest change (step 08), no どんぐり (step 19). Do not edit `kanken10-browser-qa.mjs` or `model-regressions.mjs`; their 習字-picker checks are expected to break here.

## 5. Verification

Write the tests first (Vitest, `memoryStorage()`, explicit `day` values, fixtures from `src/test-support/fixtures/saves.ts`).

**Unit tests** (`src/minigames/shuji.test.ts` and additions beside the desk helpers):
- `shuji.content`: `order` true for 雨・土・水, false for 火; `write` true only where `hasGuide` and `practiceWriteItem` both hold.
- Adapter flow on a fresh v4 save that has planted (drive through the adapter's exported logic or `createSession` with the step's filter): first card 雨 `order`, source `"new"`; a check at 55 in おてほん then つぎへ → grade good, toast 「あした また」, next card opened, one `srs.done` increment.
- Skip: つぎへ with no check leaves `srs.cards` byte-identical and opens the next card.
- Resume: open a visit, attempt, persist to `memoryStorage`, reload with `readSave`, mount again → same `brush.study` card, `best`, and `brush.draft`.
- なぞり cap: with `ranks.shuji.土 = { cleared: 2, best: 0 }`, a なぞり check scoring 95 returns `capped: true`, no clear, rank unchanged; the same score in おてほん clears B.
- なぞり cap after a mode switch (PD3): with `ranks.shuji.土 = { cleared: 2, best: 0 }`, draw the sheet in なぞり, switch to おてほん, check at 95 → `capped: true`, rank stays C, and the hint shows; after あたらしい かみ, the same score drawn in おてほん clears B.
- Toast mapping for due offsets 0, 1, 3.
- Rest card after the 10th committed or skipped card in one session; 「つづける」 opens the next card.
- Empty state when `nextCard` returns null: card count and cleared ranks from `today()`.
- Trial errand focus (PD8): `open({ focus: "水", mode: "trace" })` opens 水 with chip 「えらんだ 字」 and mode なぞり.

**Commands** (all through runlog):

```
R=/Users/ryan/.claude/skills/orchestrator/scripts/runlog
$R run --label "05 engineer" -- npm test
$R run --label "05 engineer" -- npm run check
$R run --label "05 engineer" -- npm run build
$R run --label "05 engineer" -- npm run content:check
```

**Browser check** (Playwright, mobile Chromium Pixel 7 and WebKit iPhone 13, `npm run preview` after `npm run build`; script under `$(git rev-parse --git-common-dir)/orchestrator/step05-qa.mjs`, not the working tree; stop the server afterwards):
- Fresh save → greet Mugi, plant (cover, water) → 「習字をのぞく」 → desk shows 雨, chip 「あたらしい 字」, queue line, heading 「おてほんを 見て かこう」, no lesson picker, no 「今日はここまで」.
- Draw 雨 in model order (synthetic touch strokes from the guide), 「せんせいに みせる」, つぎへ → 「あした また」 toast and the next card (or the empty state when nothing else is playable).
- Reload mid-visit with ink on the sheet → same card and ink.
- なぞり mode on a kanji at C shows the cap hint and does not clear B.
- Draw in なぞり on a kanji at C, switch to おてほん, 「せんせいに みせる」 → still capped at C with the hint.
- Layout at 390 × 844 and 320 × 568: no horizontal scroll, tool buttons 2×2, つぎへ full width ≥ 52 px, all targets ≥ 44 px; reduced motion on → the card slide is instant.
- A v3 fixture save with 雨 at B and two sheets (the integration checkpoint after step 02) opens 習字 with 雨 as a review card, ranks intact, sheets and hanging sheet intact.
- Trial errand 「習字で なぞる」 (seed a save with an errand whose `brushLink` is true) opens that kanji in なぞり.

## 6. Completion criteria

- [ ] Contract C6 exported exactly as written; `main.ts` no longer records brush evidence or picks brush characters itself.
- [ ] Lesson picker and 「今日はここまで」 removed; おけいこ layout, queue line, chips, つぎへ, toasts, rest card, empty state and cap hint per §4.1 and §A.1.
- [ ] Unit tests above pass; `npm test`, `npm run check`, `npm run build`, `npm run content:check` pass (runlog IDs recorded).
- [ ] Browser check passes on Chromium and WebKit at both sizes, reduced motion on and off.
- [ ] Review confirms the desk sends `mode: "trace"` for a sheet with any stroke drawn under the なぞり guide, even after switching to おてほん (N5), and that the cap hint never implies the next rank was reached (N6).
- [ ] Index row 05 set to `done` with the commit hash; commit `Step 05: 習字 adapter and おけいこ for order cards`.

## 7. Execution record

### Engineer, 2026-12-03 (branch `feature/minigame-progression`, base `510328d`)

**Built.** `src/minigames/types.ts` (C6 types exactly as written), `src/minigames/shuji.ts` (`shuji` adapter, `orderFilter`, copy helpers `toastFor`, `queueLine`, `chipFor`, `emptyLine`, `clearedLine`, and `createOkeiko`, the desk's logic without the DOM: `open`, `show`, `check`, `setMode`, `next`, `resume`, `toast`, `clearLine`, `capHint`, `today`, `remaining`; each action persists once). `src/brush-desk.ts` is now `mountDesk(host, okeiko, deps)`: queue line, card header (chip, kanji with `kanjiReading` ruby, next-rank medal + 「つぎは R」 + meter), clear line, cap hint, `<details>`「ランクの みかた」 ladder, おてほん/なぞり only, つぎへ (full width, 52 px), toast, rest card, empty state; the lesson picker and 「今日はここまで」 are gone. `src/main.ts` mounts `shuji` and no longer records brush evidence or picks characters; `goTo(place, target = "study")` lets the desk's `open` make the one save for entering 習字; the trial brush callback and `follow({ brush })` open `{ focus }`.

**PD3 / N5.** The sheet carries `BrushProgress.traced?: boolean` (`brush.ts`): `appendStroke` sets it when a stroke is drawn in なぞり; it is parked/restored with drafts by `chooseBrushCharacter`, cleared only by `clearDraft` (あたらしい かみ, これで よし, undo to empty), validated as an optional boolean, and survives reload. `createOkeiko.check` sends `mode: "trace"` when `brush.mode === "trace" || brush.traced`. **N6.** The hint is only the C15 line, shown when the last check was capped (while the sheet is checked) or proactively when `traceCapped(rank, mode trace || sheet traced)`; no praise is tied to `capped`.

**Runs (runlog).** Baseline `npm test` #358 (493 passed). Red #359 (28 failing: new shuji and sheet-flag tests against stubs). Green: `npm test` #366 (519 passed), `npm run check` #367, `npm run build` #368, `npm run content:check` #369, all exit 0. Browser #361: `.git/orchestrator/minigame-step05-qa.mjs`, 392/392 checks, Chromium Pixel 7 and WebKit iPhone 13 × 390×844 and 320×568 × reduced motion off/on, screenshots in `.git/orchestrator/reports/minigame-step05/`; preview server stopped.

**Deviations.**
- `recordBrushAttempt` and `rankProgress` removed from `brush.ts` with their four step-02 tests (the task file's option); the cap is now tested through `createOkeiko` (`shuji.test.ts`, "なぞり cap").
- New day: `createOkeiko` starts a fresh `Session` when `deps.day()` changes, so cards shown yesterday can come back and 「きょう」 counts restart (the step-04 session keeps `shown` forever; the task says the queue is rebuilt). The open visit is kept and graded against the new day.
- The rest count is the desk's own count of cards closed by つぎへ (commit or skip), not `QueueSession.count` (not exposed by `Session`).
- The five-tier ladder sits in `<details>`「ランクの みかた」 at every width (the 390 layout sketch shows no ladder row).
- A focus on a kanji 習字 cannot play falls back to the queue.
- The QA script is `minigame-step05-qa.mjs`, because `.git/orchestrator/step05-qa.mjs` already exists from an earlier plan.
- QA found that 「きょう あがった ランク」 is empty after a reload that follows the clear (PD9, as designed).

**For later steps.** `createOkeiko` is the place for step 06's `write` card (widen `orderFilter.tasks`), step 07's "wall" target and buttons (the empty state has no 字の かべ button yet), and step 07b's panel (it replaces the inline `#okeiko-clear` line). `kanken10-browser-qa.mjs` and `model-regressions.mjs` were not run or edited; their 習字-picker checks are expected to fail now.

### Review round 1 (engineer, 2026-12-03)

Report: `.git/orchestrator/reports/05-reviewer-1.md`. All findings fixed in `Step 05: review fixes`; none disputed.

- **B1 (fixed).** A newly opened visit (`next`, `resume`, a focus on another card) calls `clearDraft`, so a returning card (relearn or next-day review) opens on a blank, unchecked sheet and つぎへ grades it. Resuming the open visit keeps its sheet. Tests: "brings an again card back…", "opens a next-day review on a blank sheet…", "keeps the sheet when the open visit is resumed".
- **B2 (fixed in the scheduler, C1 changed).** `QueueSession.skipped` records skills closed ungraded, in skip order (a re-skip moves to the end, a grade removes it). `nextCard` falls back to them after the relearn fallback, only while each is still due/eligible or still allowed as new. Counts and the new-kanji limit are unchanged, so `remainingToday` agrees. C1 is updated in the index and in this file (01, 02, 04 are done and their copies stay as history). The play test that expected `null` after skipping everything now expects 雨 again (coordinator decision).
- **PD9 override.** `Okeiko.today().cards` comes from `gradedToday(p, day)` (習字 `order`/`write` cards with `lastDay === day`). Note: a trial or errand `write` answer graded today also sets a `write` card's `lastDay` and so counts.
- **Cap hint at S** is hidden (`cleared >= 5`).
- **Focus over a checked visit** commits it in the adapter first and shows the same toast as つぎへ (a skip shows none).
- **brush.practice** test restored in `shuji.test.ts` ("never writes brush.practice").
- **Browser.** `minigame-step05-qa.mjs` now also covers B1 (unscorable 雨 → また すぐ でるよ, the other two cards, then 雨 on a blank sheet; check + つぎへ grades it), B2 (skip → the skipped card returns, queue line agrees, map pin re-entry keeps it) and the save-based count after a reload. With only 雨・土・水 playable, the again card returns after the 2 other cards ("or next, if fewer remain"), not 3.
- **Runs (label "05 engineer r2").** Red #379 (12 failing). Green: `npm test` #381 (533 passed), `npm run check` #382, `npm run build` #383, `npm run content:check` #384. Browser #385 from the repo root: 480/480 checks (Chromium Pixel 7, WebKit iPhone 13, 390×844 and 320×568, reduced motion off and on); preview server stopped.

### Fix round: addendum (engineer, 2026-12-03, round 3)

Built parts B and C of the addendum (it assigns no part A items to step 05), plus the reviewer's round-2 note 8. One commit, `Step 05: per-activity counts and furigana copy` (the brief's subject; the addendum said `Step 05: per-minigame counts and copy`).

- **B (C16).** `Progress.daily?` and `DailyCount` in `progress.ts` (`daily` added to `V4Field`, so v3 types lack it); `sanitizeDaily` in `sanitize` keeps only entries keyed by a known `MinigameId` with safe-integer `day` and `graded ≥ 0`, deletes a non-object `daily`, and never rejects the save. `gradedToday(p, game, day)` and `noteGraded(p, game, day)` in `play.ts`; `createSession`'s `commitOpen` (used by `commit()` and by `focus` over an open visit) calls `noteGraded` after each non-null commit. `createOkeiko.open` with a focus already commits through `session().commit()`, so every 習字 grade goes through the session. `Okeiko.today().cards` reads `gradedToday(p, "shuji", day)`; the `lastDay`-based helper in `shuji.ts` is gone. No `isBehind` change.
- **C.** Every §A.5 / addendum-table string step 05 built is converted with `ruby()`: `shuji.ts` (toasts with `dayReading`, queue line, chips, empty line with n = 0 variant, rank line and clear line with `kanjiReading` ruby), `brush-desk.ts` (cap hint, heading, modes, ladder, tools, 次へ, rest, gallery, statuses, feedback lines; aria-labels with bare kanji; `window.confirm` kept in kana) and the 雨・土・水 hand coaching in `brush.ts`. Lines that now carry ruby are rendered with `innerHTML` (queue line, clear line, check button, next-rank label, coaching/praise, count hint, empty lines, gallery buttons, statuses). Not in the table but converted by the same rules: none; 「習字」 and 「地図へ」 already had ruby.
- **Note 8.** `#brush-desk { overflow-x: clip; }`; the browser script now samples the page width every ~15 ms through the slide after つぎへ.
- **Tests.** `play.test.ts` (noteGraded/gradedToday, graded vs skip, again ×2, focus, commit day, recordAnswer isolation), `progress.test.ts` (no `daily` round-trip, valid round-trip, invalid entries dropped without `:unreadable`, v3 upgrade absent, two tabs), `shuji.test.ts` (new copy, `dayReading`, `<ruby>3日<rt>みっか</rt></ruby>`, n = 0, reload count, trial/errand isolation), `brush.test.ts` (coaching copy).
- **Browser.** `minigame-step05-qa.mjs` gains furigana on/off (fixed per context by an init script), a check that every visible kanji in the desk sits in `<ruby>` and readings follow the setting, the slide-width probe, `daily.shuji` after 2 grades + reload → 3 on the empty state, a seeded trial/errand `雨:write` grade today leaving it at 3, and n = 0 (yesterday's count) dropping the sentence. Its first run (#407) caught the queue line still set with `textContent` (raw `<ruby>` shown); fixed to `innerHTML`.
- **WebKit strokes in the QA script.** Playwright's mouse sends no pointer events in the installed WebKit (webkit-2388), even on a blank page; the HEAD build and the round-2 script fail the same way, so it is the environment, not the app. WebKit strokes are now synthetic `PointerEvent`s on the sheet (`setPointerCapture` stubbed on that canvas only); Chromium keeps CDP touch. Taps are unchanged. A probe with the clip overridden to `visible` shows the 3 px WebKit overflow; with the clip it is 0.
- **Runs (label "05 engineer r3").** Baseline `npm test` #399 (533 passed). Red #400 (20 failing: new count, save, copy and coaching tests). Green on the final tree: `npm test` #415 (547 passed), `npm run check` #416, `npm run build` #417, `npm run content:check` #418, all exit 0 (#411–#414 were a quoting mistake, exit 127). Browser: #407 and #409 failed (raw ruby in the queue line, fixed; then the WebKit mouse issue above); #410 passed 1232/1232 across Chromium Pixel 7 and WebKit iPhone 13 × 390×844 and 320×568 × reduced motion off/on × furigana on/off. Preview servers stopped.
- **For later steps.** Every future 習字 grade (step 07 return buttons, toggle, 07b panel) must go through `Session.commit()` so `daily` counts it. Text that carries ruby must be set with `innerHTML`.
