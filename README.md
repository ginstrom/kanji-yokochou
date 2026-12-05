# Kanji Yokochou (漢字横丁)

*こいぬ、一級をめざす。*

A portrait kanji-learning game about a Shiba pup moving into a Japanese shopping street. The pup arrives with a promise to pass 漢検１級. Explore a labeled pixel-art map, help Mugi across two visits, and open new places around the neighborhood.

## Run locally

Use Node 22.12+ (tested with 22.14.0; `nvm use` selects that version when installed).

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Tap a labeled place on the map to visit. Use **地図へ** to come back to the map. A new game begins with the pup moving in. Tap Mugi in the garden scene. Tap through her greeting or use **>>** to reach the **花** and **小松菜** choices; both packets go in your もちもの. Then plant on the garden board with the tool bar: pick up **こて** and dig, pick up **種** and sow into the hole, read Mugi’s note, then water with **じょうろ** (see below). The next local calendar day, Mugi leaves a new note beside the sprout. Use **ふりがな** to show or hide readings, or tap an underlined word for a hint. Your current location, errand progress, discoveries, rewards, garden, どんぐり, and brush sheets resume on reload. Open **手帳** to read the pup’s promise, see what you’ve found and remember (おもいで), or replay the opening and Mugi’s greeting. The 手帳 button moves once when something new is in it and shows a dot until you open it. The first time you open it, it explains itself. 思い出 can replay 先生’s talk (**先生の お話を 聞く**).

## What a player can do

- **おけいこ (習字).** A short daily practice: 書き順 and write-it-from-a-prompt cards, **次へ** to move on, and the **字の 壁** showing all 80 10級 kanji with rank frames D to S. On the first visit, 先生 explains the desk in six pages that can be skipped with **>>**; the first rank-up adds 先生’s note and the D to S ladder. Tracing (**なぞり**) earns up to C; B to S need writing without tracing. Details in the next section.
- **Garden board.** A 12-cell plot. Pick a tool from the bar under the board, then tap the soil. **こて** digs, fills an old hole (a fresh hole needs a second tap) and lifts a growing plant to move it. **種** sows and covers in one step. **じょうろ** waters. Tap a ripe plant to pick it with any tool or none, for a seed of its kind and 3 どんぐり. The tool the board needs next glows, and the status line says what to do. A plant grows one stage on each visit day after you water it and never withers. The first plot is the opening: planting it opens the street.
- **Tools.** The **こて** is always in the bar and moves plants from the start. The first harvest gives a 大根 packet. The **スプリンクラー** joins the bar when bought and waters every covered or growing plot in one tap.
- **どんぐり and the shop.** Practice (a point per graded card each day, a daily bonus, rank-ups D to S) and harvests earn どんぐり. **むぎの 納屋** sells seeds (花, 小松菜, 赤い 花, 青い 花, 大根), the スプリンクラー and decorations. Saves from before the shop get their rank rewards paid once, with a note from Mugi.
- **Decorations.** かかし, ちょうちん and たぬきの 置物 can go in a garden cell (a decorated cell cannot be dug until you move or put the item away) or at the front, beside the garden door. The 花丸の ちょうちん comes from the 10級 badge.
- **おたのしみ ぶくろ.** Once a day, **むぎの 納屋** lets you take one toy from the bag (線香花火, シャボン玉, かざぐるま or 紙ふうせん). It is the same toy all day, however often you look. Play it once in the garden; it is then kept as a dated おもいで in **手帳**.
- **もちもの.** The bag button lists たね with counts, どうぐ, かざり (「飾っている」 when placed) and おもちゃ.

## Naming and the save

- **Naming.** A new player first sees a name sheet (the pup's name: a suggestion button, or typed kana or kanji; a kanji name also asks for its 読み方). The name appears in the move-in line, Mugi's dialogue nameplate and the 手帳 heading, and it never leaves the device. To change it later, open **手帳**, then **思い出**, and tap **名前を 変える**.
- **Starting 級.** A picker for the starting 級 appears only when two or more 級 can be started. Today only 10級 can, so the shipped game never shows it. With `?playtest&picker`, the footer button **テスト：級の えらび** previews the picker layout with 10級 and 9級; it saves nothing.
- **Save rule.** Until the store launch, any change to the save format raises `saveVersion` (now 8). A save from an older version, or one that fails validation, starts a fresh game (with a status line), and the first action writes over it. There are no migrations. A save from a newer version is never overwritten: the page shows a message and leaves it as it is. One exception kept version 8: the optional `guide` field was added without a bump, and a stored `seeded` plot is read as `covered`, so no save is reset.

## Phone playtest

1. Serve a build the phone can reach, on a fixed port so the address stays the same between restarts:

   ```sh
   npm run build
   npm run preview -- --host 0.0.0.0 --port 4173 --strictPort
   ```

   (`npm run dev -- --host 0.0.0.0` also works, but the preview is the build players get.) The phone and the Mac must be on the same network.
2. On the phone, type the whole address with `http://` and end it with `?playtest`, for example `http://192.168.1.20:4173/?playtest`. Android Chrome otherwise tries `https://` or searches the text, and the page does not load.
3. On a phone hotspot (the Mac joins the phone's hotspot), use the Mac's address on that hotspot, which is not the one printed for your usual Wi-Fi. Find it with `ipconfig getifaddr en0` after joining, or pick the matching Network line Vite prints.
4. Ask the player to plant either seed on the board: choose a cell, dig, sow, cover, water. Watch how they cover and water it, and whether watering before covering confuses them. Reload mid-errand or after planting to check that they can resume.
5. Tap **テスト：つぎの ひへ** once. Let the player read the return note, water the sprout and act. Ask afterward which words changed their decision and record whether they opened a word hint.
6. Try the park notice on the first visit and its follow-up on the next visit. Check the raincoat, paint commission and mailbox, then draw 雨 at **しゅうじ**. Observe what the player changes after the red mark and whether they can save and hang a sheet. In **習字**, work through a few おけいこ cards with **次へ** (see below), and open the **字の 壁**.
7. After a few cards, open **むぎの 納屋**. Note how long the first purchase takes, whether they take the day's おたのしみ ぶくろ, and what they put in the garden. Tap **テスト：つぎの ひへ** and see whether they return to the garden on the next day without a prompt.
8. After planting, open **手帳** and tap **まちの おためし（10級）**. The trial has 8 questions. The player can stop anywhere, even mid-writing, and **つづきから** returns to the same question with the same tiles and ink. Watch where they pause, how many writing questions show「うーん、よく 見えなかったよ。」, and whether the suggestion on the result makes sense to them.
9. A run that is not passed shows「あと すこし！」 and a **しゅくだい** errand. The retry unlocks when the errand is done or on the next calendar day (**テスト：つぎの ひへ** in test mode). Passing earns the 10級 collar, moves the map to 9級 and opens **ペンキ工房** in normal play. Painting the door there clears its「あたらしい」 ribbon.

Test mode stores its own walk and date offset. **テスト：9級の ちず** is a preview only: it shows the workshop pin and never earns the badge or changes the chapter. Only the trial grants the collar. The normal game uses the phone’s real date. Each browser and server origin has its own save.

## Android emulator

The emulator is for layout, debugging and TalkBack checks. It does not replace a real phone for finger writing, audio or performance.

One-time setup (Apple Silicon):

```sh
brew install openjdk@17
brew install --cask android-commandlinetools
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=~/Library/Android/sdk
yes | sdkmanager --sdk_root=$ANDROID_HOME --licenses
sdkmanager --sdk_root=$ANDROID_HOME "cmdline-tools;latest" emulator platform-tools \
  "system-images;android-35;google_apis_playstore;arm64-v8a"
```

Then start the dev server (`npm run dev`) and run `npm run android`. The script creates the AVDs on first use, boots one, maps the emulator's `localhost:5173` to the Mac with `adb reverse`, and opens `http://localhost:5173/?playtest` in its Chrome. Options:

- On a new AVD's first boot, Chrome shows its welcome screen instead of the game. Tap **Use without an account**, then run `npm run android` again.
- `npm run android -- small` boots a 320 × 568 dp phone, the narrowest layout.
- `PORT=4173 npm run android` opens the preview build (`npm run preview -- --port 4173 --strictPort`).
- Open `chrome://inspect` in desktop Chrome for DevTools on the emulator's page.
- Turn on TalkBack in the emulator's Settings → Accessibility to check that furigana is not read.

## iOS Simulator

The Simulator runs real Mobile Safari, so it is a closer iPhone check than Playwright's WebKit. Like the Android emulator, it does not replace a real phone for finger writing, audio or performance.

One-time setup: install Xcode from the App Store, open it once, then:

```sh
sudo xcode-select -s /Applications/Xcode.app
xcodebuild -downloadPlatform iOS
```

Then start the dev server (`npm run dev`) and run `npm run ios`. The script creates the simulators on the newest installed iOS runtime on first use, boots one, and opens `http://localhost:5173/?playtest` in its Safari. The Simulator shares the Mac's network, so no port mapping is needed. The window opens in DeviceHub on Xcode 27 and later, and in Simulator on older Xcodes. The first Safari launch on a new simulator takes about 15 seconds. Options:

- `npm run ios -- small` boots an iPhone SE (375 × 667 pt). The Simulator has no 320 pt phone, so use `npm run android -- small` for the narrowest layout.
- `PORT=4173 npm run ios` opens the preview build (`npm run preview -- --port 4173 --strictPort`).
- For Web Inspector, turn on Safari → Settings → Advanced → "Show features for web developers", then use Develop → Simulator.
- The Simulator has no VoiceOver. Use Xcode's Accessibility Inspector, or a real iPhone, for screen reader checks.

## 習字 おけいこ

- **習字** is a spaced おけいこ: each card is one kanji's 書き順 (`order`) or a kana prompt to write the kanji (`write`). Check your sheet, then tap **次へ**; the toast says when the card comes back. **次へ** with no check skips the card and changes nothing. A card you missed returns after 3 other cards.
- At most 5 new kanji are introduced per day (a kanji counts when its first card is graded), and a `write` card appears no earlier than the day after its `order` card was first graded. Only the 12 served kanji (`src/strokes/served.ts`) are played; the other 68 show 準備中 on the **字の 壁**.
- The **字の 壁** lists all 80 10級 kanji with their rank frames (D to S). Tapping one opens it as 選んだ 字, with buttons back to the wall or the queue.
- The guide data also carries component groups, demonstration paths and stroke endings (とめ・はね・はらい) for future grading; the おけいこ does not use them yet.
- Ranks earned while tracing (**なぞり**) stop at C; B, A and S need writing in **おてほん** or on a `write` card.
- With `?playtest` the wall also shows `due {d} ・ new {n}/5 ・ cards {c}`, and **テスト：つぎの ひへ** moves the clock a day to drive the schedule.

## Third-party data: KanjiVG

The stroke-order guides for all 80 10級 kanji are derived from [KanjiVG](https://kanjivg.tagaini.net/) release [`r20260714`](https://github.com/KanjiVG/kanjivg/releases/tag/r20260714) (commit `d95a97627fd9fe5b2c8d06ca81e38149609c0c1e`), © Ulrich Apel, licensed [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

- `src/strokes/kanjivg-k10.json` is a derivative and is licensed CC BY-SA 3.0 as a whole (share-alike). Anyone who redistributes it must keep its notice. The game builds it into its own file, `dist/assets/kanjivg-*.js`.
- Changes made (the same text as the `changes` field of the JSON): Paths flattened to polylines on a 400-unit plane (a scoring polyline of at most 8 points and a demonstration polyline within 1 unit of the curve, after simplification and rounding to whole units); stroke numbers repositioned; component groups kept as stroke-index ranges; no strokes added, removed or reordered.
- Everything the game takes from KanjiVG is in that file: the stroke order and shapes (scoring polylines and demonstration paths), the stroke types, the bend points of bent strokes (`turns`), the stroke-number positions and the component groups.
- The unchanged sources are in `vendor/kanjivg/`, with KanjiVG's `COPYING` and `SOURCE.md` (tag, commit, URLs, retrieval date and a SHA-256 for each file).
- To reproduce: `node scripts/kanjivg-import.mjs --fetch`, then `npm run kanjivg:import`, then `node scripts/kanjivg-import.mjs --check`.
- The game's code and the coaching overrides in `src/strokes/hand.ts` (hand-written hints for 雨・土・水, keyed by stroke) are project-owned and not covered by that licence.
- In the game, the notice is under **手帳** → おもいで → **このゲームについて**, and on the 習字 wall (**字の 壁**) footer.

## Development

- `npm test` runs the Vitest suite (`src/**/*.test.ts`).
- `npm run check` runs TypeScript checks.
- `npm run content:check` checks the 10級 ledger and pilot items and prints the coverage report. `npm run content:release-check` fails while any served item, any prompt or any KanjiVG-derived guide is `provisional` or unapproved, so run it before wider release; it is expected to fail until the copy and the guides are reviewed (approvals and the served list live in `src/strokes/served.ts`).
- `npm run kanjivg:import` regenerates the derived stroke guides (`src/strokes/kanjivg-k10.json`) from `vendor/kanjivg/`; `node scripts/kanjivg-import.mjs --check` confirms the committed JSON matches; `--fetch` re-downloads the pinned release (needs network).
- `npm run build` checks TypeScript and builds static files in `dist/`. Use `npm run preview` to serve that build locally.
- To edit pixel art, install [sprite-tool 0.7.0](https://github.com/ginstrom/sprite-tool/tree/v0.7.0) with `uv tool install git+https://github.com/ginstrom/sprite-tool@v0.7.0`. Edit the TOML in `art/`, run `npm run sprites`, and check the export with `npm run sprites:check`. The Node build uses the included PNGs.
- The [game design](docs/game-design.md), [development plan](docs/implementation-plans/project-bootstrap/index.md), [bootstrap status](docs/features/project-bootstrap.html), and [art and audio notes](docs/assets.md) are in the repository.
