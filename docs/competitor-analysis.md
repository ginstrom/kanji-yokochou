# How Kanji Yokochou compares with seven kanji-learning apps

**3 December 2026 · Prototype assessed at `a89d634` on `feature/minigame-progression`**

Kanji Yokochou has a reason for children to read closely. On the first visit, Mugi's note asks the pup to cover the seeds and add a little water. On the next visit, 「水やりはお休み」 asks the child to leave the watering can alone. Recognizing 水 helps on both days, but the rest of the sentence determines what to do. The brush classroom gives children a second reason to care about their work. They can hang a sheet in their own handwriting. These are the two experiences worth testing first. [Garden and park scenes](../src/scenes.ts) · [Playable route](../README.md)

The largest gap for families seeking exam preparation is the amount of reviewed practice. The prototype has an eight-question town trial, a collar for passing, and a 9級 paint studio to unlock. Its writing questions cover three of the 80 characters in the 10級 ledger. Keep the collar as a neighborhood milestone and show families which tasks and characters the child has practiced. [Trial rules](../src/trial.ts) · [10級 curriculum](designs/kanken10-first-route-content.md)

The comparison uses the supplied workbook, `kanji_competition_research.xlsx`. Its *App research* tab describes seven Japanese iOS listings checked on 3 December 2026. *Design scorecard* and *Release options* pose questions and propose experiments. *Play log* has no recorded sessions. Claims about competitors below describe their listings. Timing, handwriting accuracy, replay, and return behavior still need player observation.

## What each competitor helps us evaluate

| Competitor | What its listing offers | Implication for Yokochou |
| --- | --- | --- |
| かんじのしま | Four-choice quizzes across 440 kanji. Players spend coins on island decorations and animal companions. | Cozy world-building is already available. Time how soon children make a choice that feels like theirs, then ask what they want to keep or change. |
| 漢字の冒険 | Reading guards, writing attacks, and a companion gains experience and accessories across nine worlds. | For Lantern Invaders, observe whether the reading changes which lantern a child targets or when they fire. That decision gives the arcade mechanic a purpose. |
| 漢字にゃんたー | A timed cat-themed arcade with 6,244 reading questions, lives, and missed-question review. | Try the same wave at relaxed and normal speeds. Check whether a slow reader can recover from one plausible mistake. Keep time pressure out of reading proficiency judgments. |
| かんじクエスト ～漢字王国クロニクル～ | Players handwrite answers from readings, battle monsters, and encounter missed items again. | A handwriting misread matters when progression depends on the result. Test the trial's retry and defer options with loose but legible finger writing. |
| 漢字スイスイ | Sentence-prompted writing across 1,026 elementary kanji, comparison and retracing, and food for a dragon even after a mistake. | Watch what happens after the teacher marks a stroke in red. Does the child understand the correction, try it, and choose a sheet to display? |
| 漢検スタート | Association-backed diagnostics and past-exam material for 10級–1級, with grade-specific offers. | A family arriving with a target 級 needs to see what it can practice. Show the task coverage of the current route and give future released grades a direct entry point. |
| 漢字検定・漢検漢字トレーニング（小学生版） | The listing describes 2,727 questions across seven areas, with short drills and checks by topic. | Audit each new 級 against its own domains. Radicals, okurigana, and word relationships are useful prompts for later curriculum planning. |

## How much of 10級 can a child practice?

Each row counts distinct characters with at least one practice or trial item for that task. A character present in both banks counts once per row. The denominator is the game's 80-character ledger. [Content checker](../src/content-check.ts) · [Practice and trial items](../src/curriculum-items.ts)

| Task | With an item | Without an item |
| --- | ---: | ---: |
| Reading | 7 | 73 |
| Writing | 3 | 77 |
| Stroke order | 3 | 77 |
| Stroke count | 5 | 75 |

Eleven characters appear in scene text. Four of those have no reading item, so seeing them in the neighborhood adds exposure without establishing independent recall. All 31 served practice and trial items are provisional. The structural content check and all 533 automated tests passed. The release content check flags all 31 for approval. Before describing a complete 10級 chapter, expand the bank, review it in Japanese, and reserve fresh items for checking whether children can apply what they learned. The notebook can already point a child toward a weak task. A family would also benefit from seeing how much remains untested. [Content verification commands](../README.md) · [Trial and follow-up errands](../src/trial.ts)

## What to establish in the next playtest

1. **Follow one child across two visits.** On day one, time the first decision that requires reading, entry to 習字, and the first reward the child chooses. Record the choice. After 24 hours, ask “What do you want to do?” before mentioning the garden. Record the child's words, then watch what they do with the changed note. A fresh sentence using yesterday's character tests whether the child can use it elsewhere. The return choice and the reading outcome answer different product questions.
2. **Try the brush desk and the trial on a phone.** For 雨, 土, and 水, try neat writing, loose but legible writing, a wrong form, and an accepted variant where applicable. Record what the game accepts, rejects, or marks uncertain. Check whether a child can act on the red mark and recover in the trial. An unresolved trial answer earns no correct point, so a recognition error can matter to the collar result. [Brush coaching](../src/brush.ts) · [Trial scoring](../src/trial.ts)
3. **Trace one missed skill into the next visit.** The scheduler tracks a character and task separately. Reading 水 and writing 水 can have different due dates. The current おけいこ queue serves stroke-order cards. Miss one twice and record when it returns. Repeat across activities when a second minigame supports the same skill. [Scheduler](../src/scheduler.ts) · [習字 queue](../src/minigames/shuji.ts)
4. **Test the reward the child already made.** Have the child choose a sheet, hang it, leave, and return. Ask what they would like to show someone. The raincoat and paintable mailbox offer other choices today. Movable garden plots, tools, a shop, and broader decoration rewards are planned investments whose value this observation can help judge. [Playable rewards](../README.md) · [Progression design](designs/minigame-progression.md)

For the planned games, start with the smallest playable example. Give the hanafuda matching game six cards, shuffle their positions after a round, and ask for a missed reading without its partner visible. For Lantern Invaders, offer a replay with no prize and listen for a strategy the child wants to try. Travel and job-matching quests can wait until the garden and park tests show which wording actually changes children's decisions. [Minigame concepts and playtest criteria](game-design.md)

## Grade entry and the first paid district

The repository envisions free 10級 and 9級 chapters at launch. The workbook proposes a complete free 10級 beta, considers eventual free neighborhoods through 6級, and suggests testing a one-time ¥600 price for a 5級–4級 district. These represent different commitments to authoring and reviewing content. The current build starts at 10級, and the studio unlocked at 9級 is one activity. A player arriving to study 4級 has no representative quest to try yet. [Release and grade-entry vision](vision.md)

Use the 10級 beta to measure voluntary returns and the authoring and review hours per finished quest before committing to additional free grades. When a paid grade has a complete quest, let a new player select that grade and finish the sample directly. At the offer screen, ask a parent to explain what stays free, what the purchase unlocks, and whether it recurs. The workbook's ¥590 island unlock, ¥500 adventure pass, and ¥650 example exam pack each buy different content. They supply comparison points for that conversation. Willingness to pay ¥600 for Yokochou remains an open question.
