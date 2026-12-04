# River fishing: つり具屋, the river and 川の ずかん

## 1. Purpose and status

**Feature.** `river-fishing` ([feature record](../features/river-fishing.md)). A second way to spend どんぐり: a tackle shop sells a rod and worms, and rod upgrades open rarer and bigger fish. The player walks to the nearby river, picks a spot and fishes. Turtles, kingfishers and other creatures can be found there too. A picture-book board, 川の ずかん, keeps an empty space for every fish not yet caught, as the 字の 壁 does for kanji.

**Problem.** どんぐり have one sink (むぎの 納屋). Once the sprinkler and the three decorations are bought, studying earns nothing the player wants. The user wants the street to "feel alive and fun", with prizes the player cares about. The vision's walk to the river (vision.md, "Other walks bring the pup to the river") does not exist yet.

**Outcome.** Studying earns どんぐり. どんぐり buy worms and rods. Fishing fills a board with empty spaces to aim at. The river's signs and the board's hints are written in 10級 kanji, so finding a missing fish means reading 石, 草, 木, 上, 下 and 中. A row on the board links those kanji to 習字 practice.

**Status: approved by the user on 2026-12-04,** with the recommendations for D1–D7 (§8) accepted and the Appendix A copy approved. Grounded in `main` at `90798b5`.

**Inputs.** The feature record's scope, open questions and the user's verbatim notes. [vision.md](../vision.md) (a walk on a phone; rewards and authorship). [release-plan.md](../release-plan.md) (M3 beta; no save compatibility before launch). [minigame-progression design](minigame-progression.md) §4.2 (wall), §4.5 and §5.7–5.9 (shop, rewards, catalog, rates) and §A. [player-onboarding design](player-onboarding.md) Appendix A (copy rules). The plan's step files 07, 15, 17, 19, 20, 21 and 23b, and their contracts C13 and C14 in [the plan index](../implementation-plans/minigame-progression/index.md). Code: `catalog.ts`, `rewards.ts`, `progress.ts`, `tap-guard.ts`, `shop-view.ts`, `toy-view.ts`, `kanji-wall.ts`, `street.ts`, `neighborhood.ts`, `garden.ts` and `quests.ts`.

## 2. Requirements and scope

### 2.1 Functional requirements

| ID | Requirement |
| --- | --- |
| R1 | **River place.** A new map pin, 川, opens a portrait river scene once Mugi's shed is open (`shopOpen`). The scene has three fishing spots, each marked by a wooden sign, plus the つり具屋 hut and the creatures that can be found today. |
| R2 | **Tackle shop (つり具屋).** A sheet like むぎの 納屋 sells 竹の つりざお (which comes with 3 worms), worms in packs of 5, and リールの つりざお once the bamboo rod is owned. Prices are in §4.3. Rods are unique tools. Worms stack, up to a cap of 20. |
| R3 | **Fishing interaction.** Pick a spot, then tap 投げる. One worm is used per cast. After a short wait something bites, and 引く！ appears and waits for as long as the child likes. Tap it to reel in. Every cast catches something. There is no failure, no timing window and no hold-to-reel. One-thumb, accessible and short (§4.4). |
| R4 | **Rods open more fish.** Each species has a tier. The bamboo rod catches tier 1 at sizes 小 and 中. The reel rod adds tier 2 and size 大. When a spot holds a fish the rod cannot land yet, the scene says so sometimes (「大きな かげが 見えた……」), and the board says which rod is needed. |
| R5 | **Catches are fair, not gacha.** Outcomes are a pure function of the save's seed and its cast count, so a reload, a double tap or a second tab never rerolls. At a spot with an uncaught fish the rod can land, a new species is guaranteed within 3 casts. No "rare" labels, no near-miss effects and nothing bought with どんぐり is random except which fish comes first. |
| R6 | **Catch and release.** A catch shows a card (picture, name, size, spot). The only action is 川に かえす. Nothing is kept as an item. The board records it. |
| R7 | **Creatures to find.** Five creatures are found, not caught: tap one in the scene when it is there. Which ones appear varies by day (カメ is there every day). Found creatures fill their own section of the board. |
| R8 | **川の ずかん (board).** One space per catchable species (11 in M3) and per creature (5). Caught or found spaces show the picture, the name and, for fish, the best size stamp. Empty spaces show a silhouette (fish) or ？ (creatures). Tapping one shows where to look, written with 10級 kanji, and the rod needed. Layout follows the 字の 壁. |
| R9 | **Kanji in the river.** Signs, hints, size stamps and the board's 「川で 見た 字」 row use 10級 kanji only (§4.6). The row shows each river kanji with its 習字 state, and a tap opens it on the desk as えらんだ 字. |
| R10 | **Completion gifts.** Grants, once each: all tier-1 fish → こいのぼり (decoration); all M3 fish → メダカの 水そう (decoration). They are placed like other decorations. |
| R11 | **Single writers and isolation.** `rewards.ts` stays the only writer of `inventory`, `wallet` and `grants`. A new `river.ts` is the only writer of `fishing`. Fishing never feeds evidence, SRS, ranks or the trial, and never earns どんぐり. |
| R12 | **Saves and tabs.** Save v8, with no migration from v7 (release-plan §4.2). Every cast saves. Two-tab safety follows the rules for the toys, with casts as the monotonic record (§5.4). |
| R13 | **手帳 quest.** 「川で つり」 is `new` once the river is open, and stays so until the first catch, then `done`. |
| R14 | **Copy.** All new player-facing copy is in Appendix A, following player-onboarding Appendix A. The user approved it on 2026-12-04; strings added or changed later are `provisional` until reviewed. |

### 2.2 Quality constraints

- **Phone first.** It must work at 320×568 and 390×844 in portrait. Tap targets are at least 44 px, and the cast and reel button is at least 56 px tall, full width, at the bottom of the screen (thumb zone).
- **Small children.** Nothing depends on reaction time. Nothing is lost by tapping late or not at all. A cast, from 投げる to the catch card, takes about 4 s.
- **Accessibility.**
  - Reduced motion: still frames plus text.
  - Every sound cue has a text equivalent.
  - A live region announces the bite and the catch.
  - Furigana is never read aloud (it goes through `ruby()`).
  - Size is shown by a kanji stamp, never by colour alone.
- **Taps.** Every river and shop button uses the 400 ms tap guard (`tap-guard.ts`). 投げる and 引く！ occupy the same slot, so the guard is armed when 引く！ appears. A cast always takes at least 1.5 s before the bite, so a double tap on 投げる cannot reel.
- **No gacha feel.** As step 23b R1: no rarity labels, no countdowns, nothing to buy that rerolls. A sink only, never a slot machine.

### 2.3 Non-goals (M3)

- Keeping fish (aquarium inventory), selling fish, or fish that earn どんぐり.
- A timing or skill minigame for reeling. A kanji quiz attached to fishing. Fishing evidence for the scheduler.
- Weather, seasons or time of day changing what bites (later, §6.3).
- More than one bait type.
- Native haptics (M1 decides the Capacitor plugins; the bite can add a vibration later).

### 2.4 Acceptance criteria

| AC | Covers | Observable result |
| --- | --- | --- |
| AC1 | R1, R13 | Before Mugi's shed opens, the map has no 川 pin. After it opens, the pin is there, and the 手帳 shows 「川で つり」 as new. |
| AC2 | R2 | With 40 どんぐり, buying 竹の つりざお leaves 0 and gives the rod plus 3 worms. Worms cost 5 for 5. At 20 worms the worm button reads いっぱい. リールの つりざお is shown as 「竹の つりざおが 先だよ」 until the bamboo rod is owned. |
| AC3 | R3, R5 | A cast uses one worm and writes the catch before the bite appears. A reload during the wait shows the catch on the board and no worm comes back. The same save and cast count always give the same catch. |
| AC4 | R5 | At any spot, a test that casts repeatedly with the bamboo rod catches every tier-1 species there within 3 × (number of species there) casts. |
| AC5 | R4 | The bamboo rod never lands tier 2 or size 大. The reel rod can. Empty tier-2 spaces on the board say 「リールの つりざおが いるよ。」 |
| AC6 | R6, R8 | After a catch the board shows the species with its best size stamp and count. An empty space shows its spot hint. |
| AC7 | R7 | On a given day and seed the same creatures appear. Tapping one adds it to the board once. カメ appears on every day. |
| AC8 | R9 | Every kanji in the river's clue copy (signs, spot names, board hints, creature hints, size words and stamps, rod names) is in `kanji10`. This is tested (§4.6). The 「川で 見た 字」 row opens えらんだ 字 for a playable kanji. |
| AC9 | R10 | Catching the last tier-1 species grants こいのぼり exactly once, including on reload and in two tabs. |
| AC10 | R11 | `river.ts` imports nothing from `trial.ts`, `scheduler.ts`, `ranks.ts` or `learning.ts`. `wallet.earned` never rises from fishing. |
| AC11 | R12 | A v7 save starts a fresh game, with the existing reset line. A stale tab that has not seen another tab's cast adopts the stored save instead of writing. Two tabs cannot spend the same worm twice: the view calls `storedAhead` before `cast`. |
| AC12 | §2.2 | Browser QA on Chromium and WebKit at 320×568 and 390×844, with reduced motion on and off: the full loop, double taps on every button, a stale second tab, and the furigana-off pass. |

## 3. Current system (inspected at `90798b5`)

- **どんぐり.** `wallet.earned − wallet.spent`. `rewards.earn` pays 1 per committed 習字 card (once per card per day), 5 when today's queue is emptied, and 3 per harvest. Rank grants pay D 3, C 5, B 8, A 12 and S 20, once per tier. The design's estimate for a typical early day is about 20 (minigame-progression §5.9). Prices today: seeds 10–20, ちょうちん 40, かかし 60, たぬき 100, スプリンクラー 120.
- **Catalog** (`catalog.ts`). It defines the ID lists (seeds, tools, decorations, toys), the `CatalogEntry`, the grant specs, `rates`, and `grabPrize(day, seed)`, an integer hash over the per-save `grabSeed`. `validGrantId` accepts `quest:[a-z0-9-]+`, so the new grant IDs need no change to the parser.
- **Rewards** (`rewards.ts`). It is the only writer of wallet, inventory, grants, memories and placements. `buy(p, id)` checks a single `shopOffers` list, the balance and uniqueness. `takeSeed` lets `garden.ts` consume seeds, and `garden.sown` is the monotonic record of seeds used. `useToy` consumes toys, and `memories` is their monotonic record.
- **Two tabs** (`progress.ts`):
  - `isBehind` lists the progress a stale tab must not overwrite.
  - Rule 5a: a stored tool or decoration this tab lacks means the tab is behind. It holds because those items never leave the inventory.
  - Items that leave the inventory (toys, and in effect seeds) are covered by a monotonic counter instead.
  - For races at equal counts, the view calls `storedAhead` before acting (shop before `buy`, toys before `useToy`).
  - `saveVersion` is 7. `readSave` resets any other version, and `refuseNewerSave` protects newer saves.
  - Adding an ID that `sanitize` would drop (a toy, decoration or tool) needs a version bump.
- **Wall** (`kanji-wall.ts`, `kanji-wall.css`). `wallCells` is pure. The grid is `repeat(auto-fill, minmax(44px, 1fr))` with a 4 px gap. Cells carry states, and accessible names come from `wallCellName`. A tap opens a playable kanji as えらんだ 字 through the `{ brush: { focus } }` quest target.
- **Places and map** (`progress.ts` `places`, `street.ts` `canVisit`, `neighborhood.ts` `pins`). The pond is a place with a found creature (`street.discoveries` `frog`, shown in 手帳 おもいで), which is the precedent for found creatures.
- **Tap guard** (`tap-guard.ts`): 400 ms, `allow()` and `arm()`.
- **Shop view** (`shop-view.ts`). A `<dialog id="shop">` with stacked sections and a confirm card. It runs `storedAhead` before every purchase. `mountShop` closes the dialog whenever a save is adopted.

## 4. Proposed behaviour

### 4.1 Getting there

- The map gains a 川 pin once `shopOpen(p.garden)` is true: the first sprout, the same moment the shed and どんぐり matter. `canVisit("river")` returns that. Opening the river earlier would show a shop the player cannot afford yet.
- First arrival with no rod: narration 「川の 水が きらきら している。」 and the つり具屋 hut glows once (no glow with reduced motion). The fishing controls read 「つりざおが ないよ。つり具屋で 買えるよ。」 with the hut button beside them.
- Today's creatures are already there, so a child with no どんぐり still has something to do: find the turtle.

### 4.2 The river scene

```
390 × 844 (portrait)                       320 × 568
┌──────────────────────────────────────┐   ┌────────────────────────────┐
│ 川                       どんぐり 23  │   │ 川               どんぐり 23│
│ ┌──────────────────────────────────┐ │   │ ┌────────────────────────┐ │
│ │  [木]  カワセミ?        [つり具屋]│ │   │ │ scene, 3 signs, hut,   │ │
│ │ ┌大きな木の下┐  ~~~~~~~~~~~~~~   │ │   │ │ creatures (same art,   │ │
│ │ ~~~~~~ カメ on 石 ~~~~~~~~~~~~   │ │   │ │ scaled)                │ │
│ │ ┌石の下┐   ~~~~   ┌草の中┐ 🐸   │ │   │ └────────────────────────┘ │
│ │        (pup on the bank)         │ │   │ 草の 中で つるよ。         │
│ └──────────────────────────────────┘ │   │ みみず 4                   │
│ 石の 下で つるよ。      みみず 4      │   │ [ 投げる               ]   │
│ [ 投げる                           ] │   │ [川の ずかん][つり具屋]    │
│ [ 川の ずかん ]   [ つり具屋 ]        │   └────────────────────────────┘
└──────────────────────────────────────┘
```

- **Signs.** Three wooden signs in the scene art are buttons of at least 44 × 44 px with visible text: 石の 下, 草の 中, 大きな 木の 下. Tapping one moves the pup there (a short slide; instant with reduced motion), sets `fishing.spot` and updates the status line to 「{spot}で つるよ。」. Before any spot is chosen, the line reads 「どこで つる？」 and 投げる is disabled. The last spot is remembered across visits.
- **Creatures.** Today's creatures are drawn at their places: カメ on a rock in midstream, カワセミ on a branch, シラサギ standing in the water, アメンボ on the still water by the reeds, トンボ over the grass. Each is a 44 px button. Unfound: tapping one adds it to the board and shows 「{name}を 見つけた！」. Found: the tap says 「{name}が いるね。」. Found creatures still appear on later days, so the scene stays lively.
- **Controls** (bottom, in reach of the thumb): the status line, the worm count 「みみず {n}」, one full-width action button, then 川の ずかん and つり具屋.

### 4.3 つり具屋 (the tackle shop) and prices

The hut opens a sheet built from the same view as むぎの 納屋 (§5.6), with a keeper of its own.

```
┌──────────────────────────────────────┐
│ ‹ 川へ          つり具屋   どんぐり 23│
│ つり具屋さん「いらっしゃい。ゆっくり   │
│ 見ていってね。」                       │
│ さお                                   │
│ [img] 竹の つりざお      40   [買う]   │
│       みみず 3ひき おまけつき          │
│ [img] リールの つりざお 150            │
│       竹の つりざおが 先だよ           │  (shown, disabled)
│ えさ                                   │
│ [img] みみず（5ひき）     5   [買う]   │
└──────────────────────────────────────┘
```

| ID | Kind | Price | Notes |
| --- | --- | --- | --- |
| `rod-bamboo` | tool (unique) | 40 | Comes with 3 worms. Tier 1, sizes 小 and 中. |
| `rod-reel` | tool (unique) | 150 | Needs `rod-bamboo`. Adds tier 2 and size 大. |
| `worms` | bait (stackable) | 5 for a pack of 5 | Holding cap 20. At the cap the button reads いっぱい and is disabled. |
| `rod-master` (later) | tool (unique) | 300 | Needs `rod-reel`. Adds tier 3 (§6.3). Not in M3. |

**Against the economy.** At about 20 どんぐり a day:

- The first rod comes after about 2 days. It ties with the ちょうちん and is cheaper than the かかし.
- A worm costs 1 どんぐり per cast, so a 5-cast trip costs about a quarter of a day's earnings.
- The reel rod is a week's saving, a little above the sprinkler (120).
- **Completing the M3 board** costs about 230 どんぐり: 40 + 150, plus about 40 casts in the worst case under the R5 guarantee (7 tier-1 fish at ≤3 casts each, then 4 tier-2 fish at ≤3 each, plus wrong-spot casts). That is roughly 12 days of typical earning, alongside the garden, inside the 10級 chapter (at least 16 days at 5 new kanji a day).
- These are starting values in the one `rates` and price table. Tune them in playtest.

**Why the worm cap.** A young child could otherwise pour every どんぐり into worms with repeated taps. A cap of 20 keeps the sink proportionate. Every purchase still has the confirm card.

**The keeper.** A role name, つり具屋さん, follows the 先生 and ペンキ屋さん pattern. NPCs keep their own voice. The species and look are an art decision (D5).

### 4.4 Fishing interaction

```
choose spot ─▶ [投げる] ─▶ wait 1.5–3 s ─▶ bite: [引く！] (waits forever) ─▶ reel ~1 s ─▶ catch card [川に かえす]
                 │ uses 1 worm; the catch is decided and saved HERE                         │
                 └──────────────────────────────── back to [投げる] (same spot) ◀──────────────┘
```

1. **投げる.**
   - Before casting, the view calls `storedAhead`. When the stored save is ahead, the view adopts it and casts nothing. The child taps again, as in the shop.
   - Then `river.cast(p, day)` uses one worm, decides the catch (§5.3), records it, and the view saves. Everything after this step is presentation.
   - Pocketing the phone mid-cast loses nothing: the catch is already on the board.
2. **Wait.** The bobber floats and ripples for a deterministic 1.5–3 s (from the same hash). The status line reads 「……」 and the live region says 「まって いるよ」.
   - Sometimes (§5.3) the line first says 「大きな かげが 見えた……」. This is the hint that a bigger rod would land something here.
3. **Bite.** The bobber dips twice. A sound cue plays when sound is on. The line says 「ピクピク！」 and the live region announces 「ピクピク！ 何か かかったよ。」. The action button becomes 引く！ in the same slot, and the tap guard is armed.
   - There is **no time limit**. The fish waits.
   - With reduced motion, the bobber is a still frame with the text.
4. **Reel** (about 1 s). The line arcs and the fish comes up. With reduced motion this is skipped and goes straight to the card.
5. **Catch card** (over the controls, not a new screen).
   - Picture, 「{name}が つれた！」, and a size word with its stamp: 大きい！ (大), 中くらい (中) or 小さい (小).
   - The spot, and 「はじめて つれた！ 川の ずかんに のったよ。」 when the species is new.
   - One button, 川に かえす. The fish swims off, and the controls return to 投げる at the same spot.
   - A completion gift (R10) shows its grant card here, after the catch card.
6. **No worms.**
   - With no worms, 投げる is disabled and the line reads 「みみずが ないよ。つり具屋で 買えるよ。」.
   - With no rod, 「つりざおが ないよ。つり具屋で 買えるよ。」.
   - Neither line is an error state, and the scene stays explorable.

**Skippable.** A tap anywhere on the scene during the wait or the reel jumps to the next step. During the wait it jumps to the bite (with 引く！ guarded), and during the reel to the card. A whole cast can be done in about 1.5 s by a player who wants speed. Nobody has to wait more than about 4 s.

**Why there is no skill element.** The vision asks that a minigame's interesting decision is not only "which Japanese is right" (vision.md "Playtest every minigame"). Fishing is neighbourhood play, not a minigame. Its decisions are which spot to fish, guided by the board's kanji hints, and when to spend どんぐり on worms or save them for a rod. A reaction-time reel was rejected: it frustrates small children, fails the accessibility constraint, and turns worms (bought with study) into something a slow child loses.

### 4.5 川の ずかん (the board)

Opened from the river scene, and from 手帳 → おもいで (as 「川の ずかん」), as a full-screen sheet like the wall.

```
┌──────────────────────────────────────┐
│ ‹ 川へ     川の ずかん                 │
│ つれた 魚 5/11 ・ 見つけた 生きもの 2/5│
│ つれた 魚                              │
│ ┌──────┬──────┬──────┬──────┐         │  auto-fill minmax(80px, 1fr):
│ │[メダカ]│[ザリガ]│(silh.)│(silh.)│    │  4 columns at 390, 3 at 320
│ │メダカ 中│ザリガニ小│ ？    │ ？    │  │
│ ├──────┼──────┼──────┼──────┤         │
│ …                                      │
│ 見つけた 生きもの                      │
│ │[カメ]│ ？ │ ？ │[トンボ]│ ？ │       │
│ 川で 見た 字                           │
│ [川][石][草][木][上][中][下][大][小][水]│  wall cells, 44 px
│ status: 「草の 中に いるよ。」          │
└──────────────────────────────────────┘
```

- **Order.** Fish by spot, then tier: 石の 下, then 草の 中, then 大きな 木の 下. Next come the creatures, then the kanji row.
- **Fish cell states.**

| State | Look | Tap → status line | Accessible name |
| --- | --- | --- | --- |
| caught | sprite, name, best size stamp (小/中/大) in the corner | 「{name} ・ {spot} ・ {n}ひき つったよ」 | 「メダカ、中」 |
| empty, rod can land it | dark silhouette (CSS on the same sprite), ？ | 「{spot}に いるよ。」 | 「まだ、草の 中」 |
| empty, needs a better rod | silhouette with a faint rod icon | 「{spot}に いるよ。リールの つりざおが いるよ。」 | 「まだ、リールの つりざお」 |

- **Creature cells.**
  - Found: sprite, name. The tap shows the hint line, for example 「カメ ・ 石の 上で ひなたぼっこ」.
  - Empty: ？. The tap shows the hint, for example 「石の 上で ひなたぼっこ して いるよ。」.
  - Hints that contrast 石の 上 with 石の 下 are deliberate reading practice (§4.6).
- **Kanji row 「川で 見た 字」.** The ten river kanji, drawn with `wallCells` states and frames (untried grey, tried, ranked). A tap opens a playable kanji as えらんだ 字 (`{ brush: { focus } }`). A locked one shows the wall's 準備中 line. This is the bridge from the river back to the minigames.
- **Header counts:** つれた 魚 {n}/{m} ・ 見つけた 生きもの {k}/{l}. No percentage, no "complete" banner beyond the gift card.

### 4.6 How fishing reinforces kanji (open question 2)

**Recommendation: kanji decide where to look, and the river's words are drawn from 10級.**

1. **Signs and hints are the decision.** The board's empty spaces say where a missing fish lives (「草の 中に いるよ。」), and the river's signs use the same words. To find the fish, the child matches the hint to a sign. That is a real reading decision in the sense of vision.md's walk: read a sign where it lives, then make one decision that changes the scene. 上 and 下 contrast on purpose (カメ is 石の 上; サワガニ is 石の 下).
2. **Size stamps** 大・中・小 on every catch and on the board.
3. **Clue kanji = 10級 only.** Every kanji in a sign, spot name, hint, stamp, size word, creature hint or rod name is in `kanji10`: 川 石 草 木 上 中 下 大 小 水 見 立 竹. Chrome words outside 10級 (投げる, 引く, つり具屋, 魚, 何, 買う, お祝い) follow Appendix A: kanji with ruby, as everywhere else in the game. A test checks the clue copy tables against `kanji10` (AC8).
4. **The 「川で 見た 字」 row** shows which of those kanji the player has met in 習字 and invites practice of the ones not yet met.
5. **Weak evidence, so none is recorded.** Matching a hint to a sign is like choosing the watering can after seeing a picture (vision.md, "Learning and rewards"). Fishing feeds no evidence and no SRS (R11), as the toys do not.

**On "only kanji the player has met".** Every river kanji is one the 10級 chapter teaches, and the row shows the player's progress on each. What is not proposed for M3 is copy that changes with the player's progress, because Appendix A requires kanji with ruby everywhere and the furigana toggle already lets a stronger reader hide readings.

| Alternative | Why not now |
| --- | --- |
| Hint copy that switches to kana for unmet kanji | Breaks Appendix A ("kanji with furigana rather than pure hiragana") and the vision. |
| Ruby only on kanji the player has not met | Good idea, but global: it is player-onboarding A.4's later "ruby only above my 級" mode. River copy needs no change when it lands. |
| Fish names in kanji (鯉, 鮎, 鯰) | Far above 10級. Children's picture books (図鑑) use katakana for species. |
| A reading question on each catch | Turns relaxing play into a quiz and duplicates the minigames. The vision keeps the walk light. |
| Fishing as scheduler evidence | Weak evidence, and it would let worms bought with どんぐり inflate review intervals. |
| Spots that unlock when their kanji is met | Gates play on unrelated study. "Browsing, growing things, and visiting neighbors stay available" (vision.md). |

### 4.7 Species and creatures (M3)

All are real Japanese river species that children see in picture books, school ponds or 川遊び. Names are katakana, as in children's 図鑑. All catches are released.

**Catchable (11 in M3).**

| ID | Name | Spot | Tier | Board hint |
| --- | --- | --- | --- | --- |
| `sawagani` | サワガニ | 石の 下 | 1 | 石の 下に いるよ。 |
| `tenagaebi` | テナガエビ | 石の 下 | 1 | 石の 下に いるよ。 |
| `ayu` | アユ | 石の 下 | 2 | 石の 下に いるよ。 |
| `medaka` | メダカ | 草の 中 | 1 | 草の 中に いるよ。 |
| `zarigani` | ザリガニ | 草の 中 | 1 | 草の 中に いるよ。 |
| `dojo` | ドジョウ | 草の 中 | 1 | 草の 中に いるよ。 |
| `namazu` | ナマズ | 草の 中 | 2 | 草の 中に いるよ。 |
| `oikawa` | オイカワ | 大きな 木の 下 | 1 | 大きな 木の 下に いるよ。 |
| `funa` | フナ | 大きな 木の 下 | 1 | 大きな 木の 下に いるよ。 |
| `koi` | コイ | 大きな 木の 下 | 2 | 大きな 木の 下に いるよ。 |
| `yamame` | ヤマメ | 大きな 木の 下 | 2 | 大きな 木の 下に いるよ。 |

That is 7 tier-1 fish (2–3 at each spot, so every spot pays from day one) and 4 tier-2 fish. Later (§6.3): tier 3 イワナ (石の 下), ウナギ (草の 中) and 川の ぬし, a giant コイ (大きな 木の 下), the last of which comes only after everything else at its spot.

**Found, not caught (5).**

| ID | Name | Where in the scene | Hint | Appears |
| --- | --- | --- | --- | --- |
| `kame` | カメ | a rock midstream | 石の 上で ひなたぼっこ して いるよ。 | every day |
| `kawasemi` | カワセミ | a branch over the water | 木の 上から 川を 見て いるよ。 | about half of days |
| `shirasagi` | シラサギ | standing in the shallows | 川の 中に 立って いるよ。 | about half of days |
| `amenbo` | アメンボ | still water by the reeds | 水の 上を すいすい。 | about half of days |
| `tonbo` | トンボ | over the grass | 草の 上を とんで いるよ。 | about half of days |

Days are a pure function of the day and `grabSeed`, so the same day looks the same in every tab. Each non-daily creature is guaranteed to appear on at least one day of any 3 consecutive days (§5.3), so collecting all five takes a few visits, never luck.

**Care notes for the art and copy reviewer.**

- アメリカザリガニ is a 条件付特定外来生物. Catching it and releasing it on the spot is allowed, and the game never shows taking it home.
- The カメ is drawn as a native イシガメ or クサガメ, not a アカミミガメ.
- Nothing is hooked except fish, shrimp and crabs. Turtles and birds are never caught (Q3).

### 4.8 Bait consumption (open question 1)

**Recommendation: one worm per cast, bought in packs.** Worms are the second kind of item that leaves the inventory, after the toys of step 23b. Seeds also leave, through `takeSeed`, with `garden.sown` as their record. Worms reuse that pattern exactly:

- Rule 5a stays as written: tools and decorations only. Rods are tools and never leave, so 5a covers them unchanged. An upgrade adds `rod-reel` beside `rod-bamboo` and never replaces it.
- The worm count is not progress. Buying worms raises `wallet.spent`, which `isBehind` already compares. Using one raises `fishing.casts`, the new monotonic record. A stored save with more casts is ahead.
- Two tabs at equal cast counts with different catches can only come from a race. As with toys, the view calls `storedAhead` before `cast`. A cast and a stored write landing within milliseconds of each other are accepted as for the shop (step 21 N1): the later write wins and the other cast is undone, so its worm returns and its catch is not kept. Nothing is created.

| Alternative | For | Against |
| --- | --- | --- |
| **One worm per cast (recommended)** | Matches the user's note ("buy… some worms"). A steady どんぐり sink that ties fishing back to study. A known two-tab pattern. | The second item that leaves the inventory (handled as above). |
| Worms never used up (bought once) | No two-tab change | Turns worms into a one-time purchase, leaving almost no sink after the rods. Contradicts "some worms". |
| A free daily ration plus bought extras | The child can always fish a little | Adds a daily grant per day (`grab:`-style) and a second worm source. Weakens the sink. Could be added later if playtests show children without どんぐり feel locked out. |
| Worms used only when something bites | Feels kind | Every cast bites in this design, so it is the same as per cast. |

## 5. Technical design

### 5.1 Files (all proposed)

| File | Change |
| --- | --- |
| `src/river.ts` (new) | Pure model. The tables of species, creatures and spots, the river kanji, `cast`, `catchFor`, `creaturesToday`, `findCreature`, `boardCells`, `riverQuestState`. The only writer of `progress.fishing`. Uses `rewards.takeBait` and `rewards.grant`. No DOM. |
| `src/river-view.ts` + `src/river.css` (new) | The river place: signs, creatures, controls, cast state machine (`idle → waiting → bite → reeling → card`), live region, tap guard. |
| `src/zukan-view.ts` + `src/zukan.css` (new) | 川の ずかん sheet. Reuses `wallCells` and the wall cell classes for the kanji row. |
| `src/catalog.ts` | `toolIds` += `rod-bamboo`, `rod-reel`. `decorationIds` += `koinobori`, `medaka-tank`. New `baitIds = ["worms"]` and kind `bait`. `CatalogEntry` gains optional `pack`, `requires` and `bonus`. `shops: Record<ShopId, readonly CatalogId[]>` replaces `shopOffers` (`mugi`, `tackle`). Grant specs `quest:river-tier1` and `quest:river-all`. `rates.baitCap = 20`. |
| `src/rewards.ts` | `buy(p, id, shop = "mugi")` checks that shop's offers, `requires` and the bait cap, adds `pack` count and `bonus` items. `takeBait(p)`. `baitCount(p)`. The single-writer rule is unchanged. |
| `src/progress.ts` | v8: `fishing`, `inventory.bait`, `"river"` in `places`, `validFishing`, sanitize, `isBehind` rules (§5.4). |
| `src/shop-view.ts` | Generalised by a `ShopConfig` (title, back label, greeting, sections, offers, bought lines) so つり具屋 is a second config, not a copy. The おたのしみ ぶくろ section stays in Mugi's config only. |
| `src/street.ts`, `src/neighborhood.ts`, `src/main.ts` | `canVisit("river")`, the 川 pin and scene props, wiring, the adopt path (as for the shop), and 手帳 おもいで's 川の ずかん button. |
| `src/quests.ts` | `river` quest (§5.5). Priority after `shop`. |
| `src/dialogue-sound.ts` | Cues `cast` (plop), `bite`, `splash` (release), sound on only. |
| `src/pup-voice.test.ts` | Adds the pup's river lines. |
| `art/*.sprite.toml` | §5.7 |

### 5.2 Data

```ts
// catalog.ts
export const baitIds = ["worms"] as const; export type BaitId = (typeof baitIds)[number];
export type ShopId = "mugi" | "tackle";
interface CatalogEntry { /* existing */ kind: "seed" | "tool" | "decoration" | "toy" | "bait";
  pack?: number;                 // units added per purchase (worms: 5)
  requires?: CatalogId;          // must be owned before it can be bought (rod-reel → rod-bamboo)
  bonus?: { id: CatalogId; count: number }[]; // given with the purchase (rod-bamboo: worms ×3)
}

// river.ts
export const spots = ["stone", "reeds", "tree"] as const; export type Spot = (typeof spots)[number];
export const fishIds = ["sawagani", "tenagaebi", "ayu", "medaka", "zarigani", "dojo", "namazu", "oikawa", "funa", "koi", "yamame"] as const;
export const creatureIds = ["kame", "kawasemi", "shirasagi", "amenbo", "tonbo"] as const;
export type Size = 0 | 1 | 2;  // 小 中 大
export interface FishSpec { id: FishId; spot: Spot; tier: 1 | 2; name: string; art: string }
export interface Catch { first: number; count: number; best: Size }
export interface Fishing {
  casts: number;                                  // monotonic: one per worm used (two-tab record)
  catches: Partial<Record<FishId, Catch>>;
  seen: Partial<Record<CreatureId, number>>;      // creature → day first found; only grows
  dry: Partial<Record<Spot, number>>;             // casts at a spot since its last forced or rolled new species; a lucky unforced new species may still raise it, so the forced one only comes sooner (R5 guarantee)
  spot: Spot | null;                              // the last chosen spot (UI; not progress)
  last: { fish: FishId; size: Size; fresh: boolean; shadow: boolean; wait: number } | null; // the last cast's result, for the view after a reload
}
export const riverKanji = ["川", "石", "草", "木", "上", "中", "下", "大", "小", "水"] as const; // row order; ⊂ kanji10 (tested)

// Inventory gains `bait: Partial<Record<BaitId, number>>`; rods are tools.
```

`rodTier(p)` = 2 if `rod-reel` is owned, 1 if `rod-bamboo` is owned, else 0.

### 5.3 Cast outcome (pure, deterministic)

`cast(p, day): CastResult | null`. It refuses, changing nothing, when there is no rod, no worm, or no spot. Otherwise, in order:

1. `takeBait(p)`. Let `n = fishing.casts` before the increment, and `h(k) = hash(grabSeed, n, k)` (the `grabPrize` mixer with a salt `k`).
2. `eligible` = the fish at the spot with `tier ≤ rodTier`. `uncaught` = the eligible fish not in `catches`.
3. **New species.** If `uncaught` is not empty and (`dry[spot] ≥ 2` or `h(1) % 10 < 4`), the catch is `uncaught[h(2) % uncaught.length]` and `dry[spot] = 0`.
4. **Otherwise** the catch is `eligible[h(3) % eligible.length]`, and `dry[spot] += 1` if `uncaught` is not empty.
5. **Size.**
   - Tier-1 rod: `h(4) % 10 < 6` gives 小, else 中.
   - Reel rod: below 5 gives 小, below 8 gives 中, else 大.
   - Size never affects whether there is a catch.
6. **Shadow** = the spot holds a fish with `tier > rodTier` not yet caught, and `h(5) % 3 === 0`.
7. **Wait** = `1500 + h(6) % 1500` ms.
8. Update `catches` (`first`, `count + 1`, `best = max`), `casts += 1`, and `last`.
9. Then, through `rewards.grant`, `quest:river-tier1` if every tier-1 fish is caught, and `quest:river-all` if every M3 fish is. Their grant cards follow the catch card.

**The guarantee (AC4).** With `dry[spot] ≥ 2` forcing a new species, at most 3 casts pass between new species at a spot while any remain. Two tabs reading the same save compute the same result.

**Creatures.**

- `creaturesToday(p, day)`: `kame` always. Each other creature is present when `hash(grabSeed, day, index) % 2 === 0`, or when it was absent on both previous days. The second condition gives the "at least once in any 3 days" rule, computed from the hash alone with no extra save state.
- `findCreature(p, id, day)` sets `seen[id] = day` once, and only when the creature is present today.

### 5.4 Save v8 (no migration)

- `saveVersion = 8`. A v7 save fails `validCurrent` and starts a fresh game with the approved reset line (release-plan §4.2: no compatibility until M5). `newProgress` adds `fishing: { casts: 0, catches: {}, seen: {}, dry: {}, spot: null, last: null }` and `inventory.bait: {}`.
- Why the bump is needed regardless: a v7 build's `sanitize` would drop the new tools, decorations and `bait`, and would then write the shorter save. At v8 an old tab refuses instead (`refuseNewerSave`).
- `validFishing`: safe integers ≥ 0 for counts, `best ∈ {0, 1, 2}`, `first` and `seen` days are safe integers, and `spot` is null or a known spot. `sanitize` drops unknown fish and creature IDs. **Adding a fish or creature ID later needs a version bump** (same rule as toys).
- `isBehind`, added beside the memories rule:
  - `stored.fishing.casts > next.fishing.casts`, which covers worms used and catches;
  - `stored.fishing.seen` has an ID `next` lacks.
- Rods and decorations stay under rule 5a. Worms are not progress. `spot` and `last` are not progress (last writer wins).
- Update the rule 5a comment in `isBehind` and the C14 note: tools, decorations and rods never leave; toys and worms leave, with `memories` and `fishing.casts` as their records.

### 5.5 Quest and map

- **Pin.** `pins.river = { art: map_river, label: 川 }`. `canVisit("river") = shopOpen(p.garden)`.
- **Quest** `river` 「川で つり」:
  - hidden until the river opens;
  - then `new`, with status 「つり具屋で つりざおを 買おう」 while no rod is owned, or 「川で つってみよう」 once a rod is owned;
  - `done` after the first cast (「はじめての 一ぴき」).
  - Target `{ place: "river" }`, icon `river`.

### 5.6 Shop generalisation

`shop-view.ts` today hard-codes Mugi's sections. Introduce a `ShopConfig` with `id: ShopId`, the title, the back label, the greeting, `sections: { heading, offers }[]`, `boughtLine(id)` and `extra?` (the grab-bag section for Mugi only). `mountShop` takes the config. The confirm card, the `storedAhead` check, the 「あと {n}」 shortfall, the tap guard and the adopt-close behaviour are shared unchanged. New row states:

- `requires` not owned: 「{item}が 先だよ」, disabled.
- At the bait cap: いっぱい, disabled.
- A `bonus` line under the name.

The tackle shop opens only at the river (`shopAvailable` gains an equivalent `tackleAvailable(p)`: `place === "river"`, map closed).

### 5.7 Art

New sprites in the existing pipeline (`art/*.sprite.toml`, nearest-neighbour, `npm run sprites:check`):

- the river scene background, the three signs, the hut, the bobber (`float`, `dip`) and line, and the pup fishing (`cast`, `wait`, `reel`);
- 11 fish (32 × 16, drawn at 2×). Board silhouettes are CSS on the same sprite (`filter: brightness(0)` at low opacity), so no extra art;
- 5 creatures (24 × 24);
- icons: `rod-bamboo`, `rod-reel`, `worms`; the `map_river` pin;
- decorations: `deco_koinobori` and `deco_medaka_tank` (24 × 32, the `deco` canvas).

About 26 new sprites. This is the largest single cost of the feature.

## 6. Consequences

### 6.1 Release plan placement

**Recommendation: core fishing ships in the M3 beta.**

- It blocks neither M1 (native shell) nor M2 (content reviews, which wait on the user). Engineers are otherwise idle while M2 waits.
- The beta measures "two-visit return rates" (release-plan §3 M3). A board with empty spaces and a daily-changing river is exactly a return driver, and the user named the street feeling alive as important.
- A save bump before M3 costs nothing (resets are allowed until M5).

The alternative is to defer to M4, keeping the beta focused on learning. That costs the return-rate signal fishing would give, and the user's request waits weeks.

### 6.2 Scope cut lines

| In M3 (this design) | Later |
| --- | --- |
| 川 place, 3 spots, 5 creatures (daily) | Tier 3 (`rod-master` 300, イワナ, ウナギ, 川の ぬし). Needs a save bump (new IDs). |
| つり具屋: 2 rods, worms, cap 20 | Second bait: だんご for コイ/フナ, スルメ for ザリガニ. This adds a decision: which bait. |
| 11 fish, catch and release, sizes 小・中・大 | Keeping a fish: the メダカ tank showing caught fish, a 魚拓 of the biggest catch |
| 川の ずかん with hints, rod needs and the kanji row | Seasons and time of day (ホタル on summer evenings, 夕方 fish), weather (rain raises the river) |
| Two completion decorations | A river errand from a neighbour (a written request, for example 「大きい フナを 見せて」) as evidence-worthy reading |
| v8 save, `isBehind` rules | Native haptics on the bite (M1 plugins). The A.4 "ruby only above my 級" mode. |
| Copy in Appendix A (approved 2026-12-04) | 9級+ river copy at that chapter's level (A.4) |

### 6.3 Other effects

- **Performance.** About 26 small sprites, lazily drawn on the river and board. Negligible.
- **Privacy.** None. No data leaves the device.
- **Rollback.** Before M5, reverting the feature means reverting the version bump. Saves made at v8 would then reset again, which is allowed by policy.
- **Testers' saves.** Landing v8 resets every playtest save once, the user's phone included. This is policy (release-plan §4.2), noted so it surprises no one.

## 7. Verification

**Unit tests (vitest, pure modules).**

- `river.test.ts`:
  - determinism (the same seed and casts give the same result);
  - the guarantee (AC4) for every spot and rod;
  - tier and size gating (AC5);
  - shadow only when a higher-tier fish is uncaught;
  - creatures by day, with カメ always there and the 3-day rule;
  - `findCreature` is idempotent;
  - completion grants fire once;
  - `riverKanji ⊂ kanji10`, and every kanji in the clue copy tables (spots, hints, sizes, rod names) is in `kanji10` (AC8);
  - an import-boundary test (AC10).
- `rewards.test.ts`: `buy` with a shop ID, `requires`, `pack`, `bonus` and the bait cap. `takeBait`. Nothing else writes `inventory.bait`.
- `progress.test.ts`:
  - v7 resets;
  - `validFishing` shapes;
  - sanitize drops unknown IDs;
  - `isBehind` for casts and seen;
  - the equal-cast race pinned and closed by `storedAhead`, as `toys.test.ts` does;
  - no adoption that drops this tab's own casts.
- `quests.test.ts` (the `river` quest states). `pup-voice.test.ts` (new lines). `copy-check` and `ruby-aria` cover the new copy automatically.

**Browser QA** (Playwright, Chromium and WebKit, the WebKit runs with `sh .git/orchestrator/awake.sh`; 320×568 and 390×844; reduced motion on and off):

- the pin appears at the sprout;
- buy the rod and see 3 worms;
- cast at each spot, and reload mid-wait (the catch is kept, the worm is not back);
- double taps on 投げる, 引く！, 川に かえす and 買う;
- the board's hints and the kanji-row link to えらんだ 字;
- find a creature;
- stale second tab;
- furigana off;
- the live region text;
- buy worms to the cap.

**Simulated user.** A walkthrough with a 7-year-old persona: can they find a missing fish from the board's hint alone? Report the predictions separately from what is observed.

**Real device.** The bite and reel on a phone, part of the user's pending device check.

## 8. Decisions (recommendations accepted by the user, 2026-12-04)

| D | Question | Recommendation | Alternatives |
| --- | --- | --- | --- |
| D1 | Is bait used up? (open question 1) | Yes: one worm per cast, packs of 5 for 5, a cap of 20, `fishing.casts` as the two-tab record, rule 5a unchanged (§4.8). | Never used up; a free daily ration plus extras |
| D2 | How does fishing reinforce kanji? (open question 2) | Signs and board hints in 10級 kanji decide where to fish; 大・中・小 stamps; the 「川で 見た 字」 row links to 習字. No evidence recorded (§4.6). | Adaptive kana copy; per-catch quiz; evidence; kanji-gated spots |
| D3 | Are river creatures collectible? (open question 3) | Yes, as found (tapped), not caught: 5 creatures with daily presence, in their own board section. | Scenery only (cheaper art, no return pull); catchable turtles (no: hooking turtles is the wrong lesson) |
| D4 | Release placement and size | Core in the M3 beta: 2 rods, 11 fish, 5 creatures, 2 decorations. Tier 3 and a second bait later (§6.2). | All three rods now; defer to M4 |
| D5 | Names and the keeper | Shop 「つり具屋」 with keeper 「つり具屋さん」 (role name, species chosen by art). Board 「川の ずかん」. | 魚の 壁 (parallels 字の 壁 but excludes creatures); 魚の ボード; a named keeper |
| D6 | Does fishing ever earn どんぐり? | No. Fishing is a pure sink, so study stays the only income. Gifts are decorations. | A small first-catch どんぐり bonus per species |
| D7 | Prices | Rod 40 (+3 worms), worms 5/5, reel rod 150. Tune in playtest. | — |

**Assumptions.**

- The どんぐり earn rate stays as minigame-progression §5.9.
- `grabSeed` may be reused as the river's seed. It is documented as the per-save pick seed. Reuse is safe because the hashes are salted.
- The river opens with the shed (`shopOpen`).
- The keeper's species and the art style are art decisions.

**Risks.**

- Art volume (about 26 sprites).
- A child spends all どんぐり on worms (the cap and confirm card mitigate this).
- The guarantee makes the M3 board completable in about 2 weeks. If testers finish too fast, tier 3 is the planned extension.

**Estimated size.** Large. About 10–12 plan steps:

1. catalog and rewards (shops, bait, requires);
2. save v8 and `isBehind`;
3. the `river.ts` model;
4. the shop generalisation and つり具屋;
5. the river place and map;
6. the cast interaction;
7. the creatures;
8. 川の ずかん and the kanji row;
9. grants, decorations and the quest;
10. art;
11. verification.

Steps 2–3 and the cast interaction want opus (save rules, two tabs and the state machine). The rest can go to sonnet.

## A. Copy (approved 2026-12-04)

Follows [player-onboarding Appendix A](player-onboarding.md#a-copy-rules-for-the-child-audience-copy-approved-2026-12-04-follow-up-rows-included) and [minigame-progression §A](minigame-progression.md#a-copy-all-provisional):

- kanji with ruby through `ruby()` on every kanji, with 分かち書き at 10級;
- kana where children's books use kana (つりざお, みみず, ひなたぼっこ, すいすい, こいのぼり);
- species names in katakana;
- half-width numerals;
- the pup's lines use no first-person pronoun and no gendered ending, and are added to `pup-voice.test.ts`;
- NPCs keep their own voice.

Ruby is written 字(よみ). `{…}` is a placeholder. "Pup" marks the pup's lines.

| Key | Copy | Speaker |
| --- | --- | --- |
| map pin, place title | 川(かわ) | — |
| first arrival | 川(かわ)の 水(みず)が きらきら して いる。 | narration |
| choose spot | どこで つる？ | pup |
| spot chosen | {spot}で つるよ。 | pup |
| signs / spot names | 石(いし)の 下(した) ・ 草(くさ)の 中(なか) ・ 大(おお)きな 木(き)の 下(した) | — |
| worm count | みみず {n} | — |
| cast button | 投(な)げる | — |
| no rod | つりざおが ないよ。つり具屋(ぐや)で 買(か)えるよ。 | pup |
| no worms | みみずが ないよ。つり具屋(ぐや)で 買(か)えるよ。 | pup |
| waiting (visible / live region) | …… / まって いるよ | — |
| shadow hint | 大(おお)きな かげが 見(み)えた…… | narration |
| bite (visible / live region) | ピクピク！ / ピクピク！ 何(なに)か かかったよ。 | — |
| reel button | 引(ひ)く！ | — |
| catch | {name}が つれた！ | pup |
| size words / stamps | 大(おお)きい！ ・ 中(ちゅう)くらい ・ 小(ちい)さい / 大(だい) ・ 中(ちゅう) ・ 小(しょう) | — |
| first catch of a species | はじめて つれた！ 川(かわ)の ずかんに のったよ。 | — |
| release button | 川(かわ)に かえす | — |
| after release | またね。 | pup |
| creature found | {name}を 見(み)つけた！ | pup |
| creature again | {name}が いるね。 | pup |
| board button / title | 川(かわ)の ずかん | — |
| board back | ‹ 川(かわ)へ | — |
| board header | つれた 魚(さかな) {n}/{m} ・ 見(み)つけた 生(い)きもの {k}/{l} | — |
| board sections | つれた 魚(さかな) ・ 見(み)つけた 生(い)きもの ・ 川(かわ)で 見(み)た 字(じ) | — |
| fish hint (empty) | {spot}に いるよ。 | — |
| rod needed | リールの つりざおが いるよ。 | — |
| caught detail | {name} ・ {spot} ・ {n}ひき つったよ | — |
| creature hints | 石(いし)の 上(うえ)で ひなたぼっこ して いるよ。 ・ 木(き)の 上(うえ)から 川(かわ)を 見(み)て いるよ。 ・ 川(かわ)の 中(なか)に 立(た)って いるよ。 ・ 水(みず)の 上(うえ)を すいすい。 ・ 草(くさ)の 上(うえ)を とんで いるよ。 | — |
| accessible names | {name}、{size} ・ まだ、{spot} ・ まだ、リールの つりざお ・ まだ | — |
| kanji row locked tap | (the wall's) この 字(じ)の お手本(てほん)は まだ 準備中(じゅんびちゅう)だよ。 | — |
| shop hut button / title | つり具屋(ぐや) | — |
| shop greeting | つり具屋(ぐや)さん「いらっしゃい。ゆっくり 見(み)て いってね。」 | keeper |
| shop sections | さお ・ えさ | — |
| item names | 竹(たけ)の つりざお ・ リールの つりざお ・ みみず（5ひき） | — |
| bonus line | みみず 3ひき おまけつき | — |
| requires | 竹(たけ)の つりざおが 先(さき)だよ | — |
| bait cap | いっぱい | — |
| bought rod | つり具屋(ぐや)さん「まいど！ 川(かわ)で ためして ごらん。」 | keeper |
| bought worms | つり具屋(ぐや)さん「たくさん つれると いいね。」 | keeper |
| (shared, existing) | 買(か)う ・ {item}を どんぐり {n}で 買(か)う？ ・ やめる ・ 持(も)っている ・ あと {n} | — |
| grant: all tier 1 | つり具屋(ぐや)さん「すごいね！ お祝(いわ)いに こいのぼりを どうぞ。」 | keeper |
| grant: all M3 fish | つり具屋(ぐや)さん「ずかんの 魚(さかな)、ぜんぶ そろったね！ メダカの 水(すい)そうを どうぞ。」 | keeper |
| decoration names | こいのぼり ・ メダカの 水(すい)そう | — |
| species | サワガニ ・ テナガエビ ・ アユ ・ メダカ ・ ザリガニ ・ ドジョウ ・ ナマズ ・ オイカワ ・ フナ ・ コイ ・ ヤマメ | — |
| creatures | カメ ・ カワセミ ・ シラサギ ・ アメンボ ・ トンボ | — |
| quest title | 川(かわ)で つり | — |
| quest status | つり具屋(ぐや)で つりざおを 買(か)おう ・ 川(かわ)で つってみよう ・ はじめての 一(いっ)ぴき | — |
| 手帳 おもいで link | 川(かわ)の ずかん | — |
