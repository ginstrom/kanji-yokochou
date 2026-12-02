# 02 · First playable and phone playtest

After the hello world, build one lane with Mugi’s planting errand, the rainy notice, and the paint commission. Add a distinct second visit with the changed watering note, two plant outcomes, the raincoat, a mailbox players can paint, and a preview of the painter moving in. Add the separate 雨 brush sheet with touch capture, undo, a visible correction, and saved sheets. Keep ordered strokes and handle low-confidence recognition independently of coaching.

Give scenes, variants, skills, and rewards stable IDs. Bundle a small set of reviewed Japanese variations with decisive wording and provenance. Extend the versioned save to include walk progress and rewards. Schedule revisits from skill evidence, giving different weight to hints and unaided readings. Make the test clock advanceable.

Keep 10級 clues short and concrete, with simple kana around target kanji. Annotate signs, letters, prompts, and labels with ruby. Check the same words in context on both visits. For a trial that asks for a reading, present the assessed term as the question and design the item so the general furigana preference can stay available.

Play on iPhone Safari and Android Chrome over two visits. Check one-handed taps and soil swipes, reading the changed note with furigana on and off, interrupt-and-resume after each action, and whether a red correction helps the next stroke. Observe which reward players choose to show someone. Verify audio remains optional and spoken clues have text equivalents.

## Implementation contract

The main save stays at `kanji-no-sanpo:save`. Version 2 migrates either planted seed and the current step from version 1. A legacy planted plot can begin the return visit immediately because the old save has no date. A new planting sprouts on the next local calendar day. The playtest URL uses a separate save and advances that walk one day per tap. The existing furigana preference applies in both modes.

The garden, park and commission save attempts and outcomes by scene and variant. A word hint or retry schedules the related skills for the following day. Unaided decisions on later dates lengthen the interval. A due memo uses a bundled Japanese variant that covers a due skill and prefers one the player has seen less recently.

The brush desk keeps ordered points for each completed stroke. Undo and new strokes save the draft. The desk marks one stroke in red, overlays the model when its shape check is uncertain, and saves the sheet for comparison and display in the lane. The shape check does not assign a grade.

## Execution record

- Implemented both visits, the two park notices, paint commission, rewards, painter preview, due memos, and saved 雨 practice sheets.
- Completed independent code and Japanese-copy review. Retested the scheduler, position of the correct actions, brush coaching, test clock isolation, and reload behavior after applying the findings.
- Followed up on the Pixel 8 test with a visible rainy-day puddle, an in-place brush example, fresh paper, and player-controlled sheet acceptance. The same-tab preview upgrade carries over the test date and draft. Physical-device evidence is tracked in the [feature record](../../features/project-bootstrap.md). Full 10級 chapter work starts at [milestone 3](03-first-chapter.md).

- The mobile follow-up uses a labeled tap-to-visit map. Existing errands open the starting places and the pond. Playtest mode can preview the 9級 workshop. The earned opening follows the 10級 town trial in the next milestone.
