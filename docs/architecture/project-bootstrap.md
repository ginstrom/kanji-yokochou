# Mobile web foundation

Start with a Vite and TypeScript browser app, following the mobile-web direction in the [game design](../game-design.md). Native HTML keeps Japanese text selectable, supports ruby annotations, and gives the opening errand accessible controls. A canvas is planned for the separate brush sheet. Defer a game engine until the lane, arcades, or animations need a scene system. Replacing the renderer later should leave the content and progression rules portable.

- `src/garden.ts` owns the first errand's state transitions and save validation. `src/main.ts` binds that state to one portrait screen. `src/seed-packet.ts` owns the clue and seed labels.
- The versioned browser save records the selected seed and the current garden step after each successful action. The browser origin owns this local playthrough. Check storage failures and keep the current visit playable in memory.
- The first playable should extend the save through explicit migrations. Keep stable scene, variant, skill, and reward IDs. Store authored content with provenance and bundled, approved Japanese variants. The browser can then choose a known variant even if a connection drops after the game has loaded.
- Keep reading evidence separate from scene completion and decorative rewards. The review scheduler should accept a clock and observations keyed by skill. The brush module should retain ordered strokes and distinguish coaching from character recognition.
- Ship the demo as static assets. For mobile trials, serve the same build locally. Decide on installability, offline reloads, sync, and native distribution after testing finger writing and short walks on real phones.
