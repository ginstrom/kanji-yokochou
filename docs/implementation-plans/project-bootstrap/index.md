# かんじのさんぽ development plan

The [game design](../../game-design.md) defines the opening story and longer progression. The [architecture brief](../../architecture/project-bootstrap.md) records the browser-first decisions. The [feature record](../../features/project-bootstrap.md) tracks this setup and its verification.

The [next implementation steps](next-steps.md) cover the phone retest, a small playable 10級 trial, and the full chapter rollout.

| Order | Milestone | Depends on | Exit check |
| --- | --- | --- | --- |
| 1 | [Hello world](01-hello-world.md) | Supplied game design | A local browser can plant either seed from Mugi’s note and resume after reload. |
| 2 | [First playable and phone playtest](02-first-playable.md) | 1 | Complete two visits on real phones with the opening errands, review scheduling, mailbox, and saved 雨 sheets. |
| 3 | [10級 chapter and first minigame](03-first-chapter.md) | 2 | Reviewed 80-character ledger, resumable town trial, painter unlock, and a flower-card replay playtest, study targeting, and separate mock-exam results. |
| 4 | [Street progression and release](04-street-progression.md) | 3 | Open later blocks and chapters in order. Validate their trials, crafts, rewards, and the notebook’s final callback before wider release. |

## Shared contracts

The hello world uses a seed choice (`flower` or `komatsuna`) and a garden step (`seeds`, `covered`, or `planted`); a new visit begins at `choose`. Browser saves under `kanji-no-sanpo:save` include a schema version. Extend or migrate the save when adding later visits.

For milestone 2, introduce stable IDs for scenes, variants, skills, and rewards. Content records carry Japanese text, glosses, usable actions, the intended action and language evidence, plus authorship and review metadata. Record skill evidence separately from game outcomes and use a review clock that can be advanced in a playtest. Structured brush data contains ordered strokes, so the same sheet can be replayed and saved. Content and brush prototypes can proceed in parallel once these contracts are defined. Each can use its own module and fixtures until integration.

Every player-facing surface uses Japanese, including settings, accessibility labels, and errors. Keep navigation simple at every rank. Give each authored scene and trial prompt a target rank and mark readings on kanji with HTML ruby, including necessary names outside the grade. Furigana starts on and can be toggled throughout the game. A separate, word-specific hint can still be opened on request. The global setting lives at `kanji-no-sanpo:furigana`.

Use cute pixel art for the street, characters, and objects. Keep clue text, names, and Japanese controls as high-contrast, scalable type. Write later chapters against the [reading progression](04-street-progression.md#reading-progression).
