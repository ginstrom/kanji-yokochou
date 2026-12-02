# 10級 ledger and pilot content (appendix)

Companion to the [10級 first route design](kanken10-first-route.md). This file holds the 80-character ledger snapshot and the drafted pilot items. The implementation copies these into `src/curriculum.ts` and `src/curriculum-items.ts` (proposed), keeping the IDs exactly as written here.

**Review status of everything in this file: `provisional`.** The designer drafted all of the Japanese below as original game copy (author `designer-draft`), and no reviewer has checked it yet. Following the user's decision of 2026-12-02, provisional items **are served** in the playtest build, including the trial that earns the badge. Before any wider release, a native Japanese-language reviewer checks every prompt, decisive wording, accepted answer, tile set, distractor and ruby and records themselves in `reviewer`. The ledger readings are also a draft for that reviewer.

## Sources

| What | Source | Checked |
| --- | --- | --- |
| The 80 characters of 10級 | 日本漢字能力検定協会「級別漢字表（10級～2級）2020年2月発表」, page 2 (10級), [PDF](https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list20200217.pdf#page=2). SHA-256 of the fetched file `8c7513a4ecfc7d6ca2b8f8aa71313b9097e972bac7a43f8a568fe99a9a1d7285`. | Fetched 2026-12-02. Text extracted with `pdftotext`. The extracted 80-character set matched the 80 characters below exactly: no character missing or extra. |
| Scope and pass benchmark | [漢検 grade overview](https://www.kanken.or.jp/kanken/grades/overview/): 対象漢字数 80字. 程度「小学校第1学年の学習漢字を理解し、文や文章の中で使える。」 筆順・画数「点画の長短、接し方や交わり方、筆順および総画数を理解している。」 150点満点, 合格基準 80%程度. | Fetched 2026-12-02. That page gives no exam time. Step 6 has to confirm it. |
| Question formats | The 10級 sample questions linked from the [sample page](https://www.kanken.or.jp/kanken/grades/sample/) (`outline_degree_example_10m_3.pdf`). It has 7 sections: 1 読み in sentences (2×20); 2 筆順「ふとい ところは なんばんめに かきますか」 answered as a number (1×12); 3 読み of underlined words (2×8); 4 choosing the correct reading of a word, 2 options (2×5); 5 adding one hiragana to complete a reading (2×6); 6 writing a kanji into a box with its reading beside it (2×10); 7 writing kanji in sentences (2×20). That form has no stroke-count section, although the overview lists 総画数. | Viewed as page images 2026-12-02. We use the format only. All items here are original. |
| Stroke counts and order | Standard school stroke counts. Stroke order for 雨・土・水 comes from the existing hand-authored guides in `src/brush.ts` (`brushLessons`), which follow the [KanjiVG](https://github.com/KanjiVG/kanjivg) sequence cited in the feature record. | The reviewer re-checks them. |
| Readings | Draft core readings for 10級 play, modeled on the 常用漢字表 音訓 restricted to common elementary readings. This is not a complete official 音訓 scope. | Provisional until a reviewer checks them. Step 4 completes the reading scope. |

## Ledger snapshot (80)

Columns: 画 = total strokes. 読み = draft core readings (訓 / 音). **Seen** = where the current build shows the character: **S** = decisive text in a scored scene note, **L** = label or dialogue only (no evidence), **B** = 習字 desk practice. **Pilot** lists the pilot item IDs by task: r = reading, w = writing from a prompt, o = stroke order, c = stroke count. A dash means a gap. Rows follow conventional 音読み order. The set matches the official table.

| # | 字 | 画 | 読み (draft) | Seen | Pilot practice | Pilot trial |
| -: | :-: | -: | --- | --- | --- | --- |
| 1 | 一 | 1 | ひと・ひと(つ) / いち・いつ | S (一つ) | — | — |
| 2 | 右 | 5 | みぎ / う・ゆう | — | — | — |
| 3 | 雨 | 8 | あめ・あま / う | S, B | r w o c | r w o |
| 4 | 円 | 4 | まる(い) / えん | — | — | — |
| 5 | 王 | 4 | — / おう | — | — | — |
| 6 | 音 | 9 | おと・ね / おん | L (音 toggle) | — | — |
| 7 | 下 | 3 | した・さ(げる)・くだ(る)・お(りる) / か・げ | — | — | — |
| 8 | 火 | 4 | ひ / か | — | — | — |
| 9 | 花 | 7 | はな / か | S, L | — | c |
| 10 | 貝 | 7 | かい / — | — | — | — |
| 11 | 学 | 8 | まな(ぶ) / がく | — | — | — |
| 12 | 気 | 6 | — / き・け | — | — | — |
| 13 | 九 | 2 | ここの・ここの(つ) / きゅう・く | — | — | — |
| 14 | 休 | 6 | やす(む) / きゅう | S (お休み) | r | r |
| 15 | 玉 | 5 | たま / ぎょく | — | — | — |
| 16 | 金 | 8 | かね / きん | — | — | — |
| 17 | 空 | 8 | そら・あ(く)・から / くう | — | — | — |
| 18 | 月 | 4 | つき / げつ・がつ | — | — | — |
| 19 | 犬 | 4 | いぬ / けん | S | c | — |
| 20 | 見 | 7 | み(る) / けん | L | — | — |
| 21 | 五 | 4 | いつ・いつ(つ) / ご | — | — | — |
| 22 | 口 | 3 | くち / こう・く | — | — | — |
| 23 | 校 | 10 | — / こう | — | — | — |
| 24 | 左 | 5 | ひだり / さ | — | — | — |
| 25 | 三 | 3 | み・みっ(つ) / さん | — | — | — |
| 26 | 山 | 3 | やま / さん | — | — | — |
| 27 | 子 | 3 | こ / し・す | L | — | — |
| 28 | 四 | 5 | よ・よっ(つ)・よん / し | — | — | — |
| 29 | 糸 | 6 | いと / し | — | — | — |
| 30 | 字 | 6 | — / じ | L (習字) | — | — |
| 31 | 耳 | 6 | みみ / じ | — | — | — |
| 32 | 七 | 2 | なな・なの / しち | — | — | — |
| 33 | 車 | 7 | くるま / しゃ | — | — | — |
| 34 | 手 | 4 | て / しゅ | L (手帳) | — | — |
| 35 | 十 | 2 | とお・と / じゅう・じっ | — | — | — |
| 36 | 出 | 5 | で(る)・だ(す) / しゅつ | L | — | — |
| 37 | 女 | 3 | おんな / じょ | — | — | — |
| 38 | 小 | 3 | ちい(さい)・こ・お / しょう | L (小松菜) | — | — |
| 39 | 上 | 3 | うえ・あ(げる)・のぼ(る) / じょう | — | — | — |
| 40 | 森 | 12 | もり / しん | — | — | — |
| 41 | 人 | 2 | ひと / じん・にん | — | — | — |
| 42 | 水 | 4 | みず / すい | S, B | r w o | r w o |
| 43 | 正 | 5 | ただ(しい)・まさ / せい・しょう | — | — | — |
| 44 | 生 | 5 | い(きる)・う(まれる)・は(える)・なま / せい・しょう | — | — | — |
| 45 | 青 | 8 | あお・あお(い) / せい | S | r | c |
| 46 | 夕 | 3 | ゆう / — | — | — | — |
| 47 | 石 | 5 | いし / せき | — | — | — |
| 48 | 赤 | 7 | あか・あか(い) / せき | S | — | r |
| 49 | 千 | 3 | ち / せん | — | — | — |
| 50 | 川 | 3 | かわ / せん | — | — | — |
| 51 | 先 | 6 | さき / せん | — | — | — |
| 52 | 早 | 6 | はや(い) / そう | — | — | — |
| 53 | 草 | 9 | くさ / そう | — | — | — |
| 54 | 足 | 7 | あし・た(りる) / そく | — | — | — |
| 55 | 村 | 7 | むら / そん | — | — | — |
| 56 | 大 | 3 | おお・おお(きい) / だい・たい | — | — | — |
| 57 | 男 | 7 | おとこ / だん・なん | — | — | — |
| 58 | 竹 | 6 | たけ / ちく | — | — | — |
| 59 | 中 | 4 | なか / ちゅう | — | — | — |
| 60 | 虫 | 6 | むし / ちゅう | — | — | — |
| 61 | 町 | 7 | まち / ちょう | L (町の地図) | — | — |
| 62 | 天 | 4 | あめ・あま / てん | — | — | — |
| 63 | 田 | 5 | た / でん | — | — | — |
| 64 | 土 | 3 | つち / ど・と | S, B | r w o | r w o |
| 65 | 二 | 2 | ふた・ふた(つ) / に | S (二つ) | — | — |
| 66 | 日 | 4 | ひ・か / にち・じつ | L (今日, a special reading, not counted) | — | — |
| 67 | 入 | 2 | い(る)・はい(る) / にゅう | — | — | — |
| 68 | 年 | 6 | とし / ねん | — | — | — |
| 69 | 白 | 5 | しろ・しろ(い) / はく | S | c | r |
| 70 | 八 | 2 | や・やっ(つ)・よう / はち | — | — | — |
| 71 | 百 | 6 | — / ひゃく | — | — | — |
| 72 | 文 | 4 | ふみ / ぶん・もん | — | — | — |
| 73 | 木 | 4 | き・こ / もく・ぼく | — | — | — |
| 74 | 本 | 5 | もと / ほん | — | — | — |
| 75 | 名 | 6 | な / めい・みょう | — | — | — |
| 76 | 目 | 5 | め / もく | — | — | — |
| 77 | 立 | 5 | た(つ) / りつ | — | — | — |
| 78 | 力 | 2 | ちから / りょく・りき | — | — | — |
| 79 | 林 | 8 | はやし / りん | — | — | — |
| 80 | 六 | 4 | む・むっ(つ)・むい / ろく | — | — | — |

### Coverage by task after the pilot

| Task | Characters with practice items | Characters with trial items | Gap |
| --- | --- | --- | --- |
| Reading (読み) | 雨 水 土 休 青 (6 items) | 雨 水 土 休 赤 白 (6 items) | 73 characters have neither. Only one on-reading is in each pool: 水→すい in practice and 土→ど in trial. |
| Writing from a prompt (書き) | 雨 土 水 (3) | 雨 土 水 (4) | 77 characters. Writing is limited to characters that have a hand-authored stroke model in `brush.ts`. |
| Stroke order (筆順) | 雨 土 水 (3) | 雨 土 水 (4) | 77 characters. Stroke-order items need ordered stroke data and are limited to the same three models. |
| Stroke count (画数) | 犬 白 雨 (3) | 花 青 (2) | 75 characters. Count items need no stroke data, so this gap is the cheapest to fill in step 4. |
| Exposure only (no item) | — | — | 一 二 犬 花 赤 青 白 appear in scored scene notes. 音 見 子 字 手 出 小 町 appear only in labels. |

Every task still has gaps that step 4 must fill. The largest dependency is ordered stroke data for writing and stroke order on the remaining 77 characters. See open question Q4 in the design.

## Shared item rules

- **IDs** are `{pool}10-{task}-{slug}-{nn}`, where pool `p` = practice and `t` = trial (`m` is reserved for the step 6 mock). An ID never changes meaning. If a reviewer changes the text, the item gets the next `nn`, as scene variants already do (`mugi-plant-01`).
- **Provenance on every item:** `source: "original"`, `author: "designer-draft"`, `basis` (the kanken sample section whose format it follows), `reviewer: null`, `reviewStatus: "provisional"`, `reviewedOn: null`.
- **The assessed kanji appears only once on an item's screen.** It never carries ruby on a reading or count item and never appears at all on a writing item. Every other kanji in the sentence is a 10級 character and carries ruby under the global furigana setting. The assessed term is shown as `【 】` here and rendered with an underline.
- **The trial's own instructions use hiragana only.** That way they can't reveal the reading of a character assessed elsewhere in the same run. For example, the order prompt says「あかい」rather than「赤い」.
- **Kana tiles** contain the answer's kana plus distractors, shuffled once per item load with a seed taken from the item ID, so a reload shows the same layout. The player builds the reading by tapping tiles in order. They can erase the last tile with「けす」and submit with「これで こたえる」. No box count is shown, because that would reveal the answer's length.
- **Order items** draw every guide stroke of the character in grey and the asked-about stroke thick and red. The player taps one number button from 1 to N, where N is the character's stroke count, matching the official「なんばんめ」format.
- **Count items** show the character in large type (`font-family` prefers 教科書体 where available, then system fonts) and offer four nearby numbers.
- **Writing items** show the sentence with a 「□」 box in place of the target and the target's kana in small type beside it, as in the official section 7. The player writes on a separate blank square sheet.

## Trial bank: `trial-k10-town` (8 slots × 2 variants)

A run takes one variant per slot. Run 1 uses variant a. Run 2 uses variant b. Later runs take, in each slot, the variant answered longest ago. The run shows the slots in the order below, with a rest card after slot 4.

| Slot | Variant a | Variant b |
| --- | --- | --- |
| `read-1` | `t10-read-ame-01` 「あさから 【雨】が ふって いる。」 → あめ. Tiles あ め う ま. | `t10-read-mizu-01` 「いけの 【水】が きらきら ひかる。」 → みず. Tiles み ず す い. |
| `read-2` | `t10-read-do-01` 「【土】よう日に こうえんへ いこう。」 → ど. Tiles ど つ ち と. | `t10-read-yasu-01` 「あしたは 学校が 【休】みです。」 → やす. Tiles や す き ゅ う. |
| `read-3` | `t10-read-aka-01` 「【赤】い ぼうしを かぶる。」 → あか. Tiles あ か せ き お. | `t10-read-shiro-01` 「【白】い くもが うかんで いる。」 → しろ. Tiles し ろ は く. |
| `order-1` | `t10-order-ame-01` 雨, stroke 4 (the center vertical) is thick. Buttons 1–8. Answer 4. | `t10-order-mizu-01` 水, stroke 1 (the center vertical with hook) is thick. Buttons 1–4. Answer 1. |
| `write-1` | `t10-write-ame-01` 「□(あめ)が やんで、にじが 出た。」 → 雨 | `t10-write-tsuchi-01` 「たねに □(つち)を かける。」 → 土 |
| `count-1` | `t10-count-hana-01` 花. Choices 6 7 8 9. Answer 7. | `t10-count-ao-01` 青. Choices 6 7 8 9. Answer 8. |
| `write-2` | `t10-write-tsuchi-02` 「くつに □(つち)が ついて いる。」 → 土 | `t10-write-mizu-01` 「コップに □(みず)を 入れる。」 → 水 |
| `order-2` | `t10-order-tsuchi-01` 土, stroke 2 (the vertical) is thick. Buttons 1–3. Answer 2. | `t10-order-ame-02` 雨, stroke 3 (横画 turning down with a hook) is thick. Buttons 1–8. Answer 3. |

Each run has 3 reading items, 2 writing items, 2 stroke-order items and 1 count item. Slots alternate tasks so a player never meets two writing items in a row. Reading 水 as すい in practice and 土 as ど in the trial is deliberate. In each case the surrounding word (よう日) is the clue that changes the reading.

Prompt lines, all hiragana, spoken by the brush teacher:

- Reading:「―せんの かん字の よみかたを、もじを ならべて こたえてね。」
- Order:「ふとい あかい せんは、なんばんめに かくかな？」
- Count:「この かん字は、ぜんぶで なんかくで かくかな？」
- Writing:「□に はいる かん字を、かみに かいてね。」

## Practice bank (errands; never used in a trial run)

| ID | Task | Text and answer | Notes |
| --- | --- | --- | --- |
| `p10-read-ame-01` | r | 「【雨】が ぽつぽつ ふって きた。」 → あめ. Tiles あ め う ま. | |
| `p10-read-mizu-01` | r | 「【水】を ごくごく のんだ。」 → みず. Tiles み ず す い. | |
| `p10-read-sui-01` | r | 「【水】よう日に プールに 入る。」 → すい. Tiles す い み ず. | Same 水 as the item above. よう日 changes the reading. |
| `p10-read-tsuchi-01` | r | 「【土】の 中に みみずが いる。」 → つち. Tiles つ ち ど と. | The counterpart to the trial's 土よう日 → ど. |
| `p10-read-yasu-01` | r | 「日よう日は おみせが 【休】みです。」 → やす. Tiles や す き ゅ う. | |
| `p10-read-ao-01` | r | 「【青】い そらが ひろがる。」 → あお. Tiles あ お せ い. | |
| `p10-write-ame-01` | w | 「□(あめ)の 中を あるく。」 → 雨 | Hint button「おてほんを ちらっと 見る」 |
| `p10-write-tsuchi-01` | w | 「□(つち)で だんごを つくる。」 → 土 | Same hint button |
| `p10-write-mizu-01` | w | 「□(みず)たまりを とびこえる。」 → 水 | Same hint button |
| `p10-order-mizu-01` | o | 水, stroke 2 is thick. Answer 2. | |
| `p10-order-tsuchi-01` | o | 土, stroke 1 is thick. Answer 1. | |
| `p10-order-ame-01` | o | 雨, stroke 5 (the first dot) is thick. Answer 5. | |
| `p10-count-inu-01` | c | 犬. Choices 3 4 5 6. Answer 4. | |
| `p10-count-shiro-01` | c | 白. Choices 4 5 6 7. Answer 5. | |
| `p10-count-ame-01` | c | 雨. Choices 6 7 8 9. Answer 8. | |

Practice items may offer a hint. A wrong answer in practice gets a gentle nudge and another try, as scenes already do:「もういちど 見てみよう。」 After two misses, the item shows the answer with its reading and moves on.

## Suggestion and result copy (provisional)

| Situation | Line (brush teacher) |
| --- | --- |
| Writing missed or unclear; reading of the same kanji correct in this run or unaided before | 「{字}は 読めたね。こんどは 書いてみよう。」 |
| Writing missed or unclear, otherwise | 「{字}を 書く れんしゅうを しようね。」 |
| Reading missed | 「{字}の よみかた、もういちど たしかめよう。」 |
| Stroke order missed | 「{字}の かきじゅんを、なぞって おぼえよう。」 |
| Stroke count missed | 「{字}は なんかくかな？ ゆびで かぞえてみよう。」 |
| Pass, all correct | 「はなまる！ 10級の しるしだよ。」 |
| Pass with misses | 「ごうかく！ 10級の しるしだよ。{suggestion}」 |
| Not passed | 「あと すこし！ せんせいの しゅくだいを やってみてね。」 |
| Writing unclear during a run | 「うーん、よく 見えなかったよ。」 Buttons「もういちど かく」「あとで かく」 |
| Rest card after slot 4 | 「ここで ひとやすみ できるよ。」 Buttons「つづける」「地図へ もどる」 |
| First studio visit after the pass | Painter:「となりに ひっこして きたよ！ さいしょの おしごとは、きみの いえの 戸だね。」 |

`{字}` is shown with ruby under the global setting, because it is not being assessed at that moment.

### Verification round 2 copy (provisional, added 2026-12-03, decision a2d1fb0)

Added after the simulated-learner playtest. Like the rest of this file, it needs the native reviewer's check.

| Where | Copy |
| --- | --- |
| Under the 習字 rank meter | 「D→C→B→A→S の じゅんに うまく なるよ。」 |
| Trial result, under the stamp rows | 「◎ ぜんぶ できた」「○ いくつか できた」「△ これから」 (three entries on one line, wrapping between entries) |
| Not-passed result, under「しゅくだいを する」, while the retry is still locked | 「しゅくだいを したら、また うけられるよ。」 |
| Not-passed result once the retry unlocks, and the しゅくだい closing card (「しゅくだい できた」) | Button「もういちど うける」 |
| Trial prompts (round 1, N1) | 字 in「かん字」 now carries ruby (じ); the wording is unchanged |

## 手帳 quest log copy (provisional)

These are the section headings, chips and entry text. Kanji carry ruby under the global setting. Status lines never reveal a scene's answer. For example, the plant entry says to read Mugi's note and does not say "cover, then water".

| Element | Copy |
| --- | --- |
| Section headings | 「いま やること」 · 「ほかにも ◯こ」 · 「できたこと（◯）」 · 「おもいで」 |
| Chips | `new`「あたらしい」 · `doing`「とちゅう」 · `tomorrow`「あしたね」 · `done`「できた」 |
| 手帳 button label while a `new` entry exists | 「手帳（あたらしい ことが あるよ）」 |
| Empty open list (everything done for today) | 「きょうは ここまで。また あそびに きてね。」 |

| Quest | Title | new | doing | tomorrow | done |
| --- | --- | --- | --- | --- | --- |
| `mugi` | むぎに あいさつ | 畑で むぎが まってるよ | むぎと おはなしちゅう | — | むぎと なかよく なった |
| `plant` | たねを うえよう | むぎの たねを えらぼう | むぎの メモを よんでね | — | たねを うえた |
| `sprout` | 畑の ようす | じょうろに メモが ついてるよ | メモを もういちど よんでみよう | あした、畑を のぞいてみよう | なえを むぎに とどけた |
| `park` | 公園の お知らせ | お知らせが はってあるよ / あたらしい お知らせが でたよ | お知らせを よんでみよう | あした また お知らせを 見に いこう | きいろい レインコートを もらった |
| `paint` | ペンキやさんの おねがい | おねがいの メモが とどいたよ | いろと かずを たしかめよう | — | ポストを ぬれるように なった |
| `brush` | 習字の れんしゅう | せんせいが 字を おしえてくれるよ | Chips: 雨「つぎは C」· 土「つぎは D」· 水「S！」 | — | 雨・土・水、ぜんぶ S！ |
| `memo` | 言葉の メモ | メモが とどいたよ | — | きょうの メモは おしまい。あしたも とどくかな | — |
| `trial` | まちの おためし（10級） | せんせいが まってるよ。8もん だよ / もういちど うけられるよ | つづきから（3/8） | あした また うけられるよ / しゅくだいを すると、すぐ うけられるよ | 10級の しるしを もらった！ |
| `homework` | せんせいの しゅくだい | {suggestion line}, e.g. 雨は 読めたね。こんどは 書いてみよう。 | しゅくだいの つづき | — | しゅくだい できた |
| `studio` | ペンキ工房で 戸を ぬろう | となりに ペンキやさんが きたよ | — | — | おうちの 戸を ぬった |

Where a cell has two lines separated by `/`, the first is for the first time and the second for the return case: the second park notice, a retry that has unlocked, or a retry while the homework is still open. The `trial` entry is hidden until the street opens, and the `studio` entry is hidden until the collar is earned.
