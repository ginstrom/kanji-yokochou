# River fishing, fishing shop and fish board

## State

- **Status.** Queued on 2026-12-04, from user notes in `docs/feedback.md`. Not started. It is a feature after `minigame-progression`. Its order against `player-onboarding` is not decided; the default is after `player-onboarding` and after `stroke-guides` (queued 2026-12-04). To start it, run `/orchestrator river-fishing`.
- **Scope, from the notes.**
  - A fishing shop is a second way to spend どんぐり. It sells a rod and bait (worms), and どんぐり also pay for rod upgrades that unlock rarer and bigger fish.
  - A trip to the nearby river (`docs/vision.md` already names it as a walk) is where the player fishes and sees turtles, crawfish and other creatures.
  - A fish board shows the collection. Like the 字の 壁, it keeps empty spaces for fish not yet caught.
- **Builds on.** `minigame-progression`, specifically:
  - どんぐり: earn, balance and buy (steps 19 and 21);
  - the catalog and `rewards.ts` as the only writer (steps 15 and 21);
  - the 字の 壁 layout pattern (step 07);
  - the tap guard and two-tab save rules (steps 17, 20 and 21).
- **Open questions for the design phase.**
  - Is bait used up when fishing? If so, this is the second kind of item that leaves the inventory, after step 23b's toys, and the two-tab rule 5a must account for it.
  - How does fishing reinforce kanji? The vision says neighbourhood play should reinforce what the minigames teach. One option is fish names and labels written in the kanji being studied.
  - Should the river creatures be collectible, or just scenery?
- **User notes (verbatim; moved from `docs/feedback.md` on 2026-12-04):**
  - "It's important for the street to feel alive and fun. The player should care about the cosmetics and other prizes they get to improve their enviornment." (This also became a sentence in `docs/vision.md`, Rewards and authorship.)
  - "Another way to spend donguri should be a fishing shop. First the player can buy a fishing rod and some worms. They can use that to catch various fish, which also go into a collection that they can admire. Like the kanji board, there is a fish board with empty spaces for the fish that have not been caught. More donguri can upgrade the fishing rod to enable rarer or bigger fish to be caught."
  - "The player can travel to the nearby river to fish. In the river there are turtles, crawfish, and other creatures to see."
