# Step 01: River art

[Plan index](index.md) · [Design](../../designs/river-fishing.md) §4.2, §4.7, §5.7, §8 (risks: art volume) · [Feature record](../../features/river-fishing.md)

**Intricate: no.** Tier suggestion: sonnet engineer, sonnet reviewer.

## 1. Identity and objective

**Step 01: River art.** Draw the 27 sprites the river feature needs, in the existing sprite pipeline (`art/*.sprite.toml`, built by `npm run sprites` into `src/assets/sprites/`), and add the new `fish` canvas. After this step every later step imports real art; no placeholder has to be swapped. No source file imports the new sprites yet, so the game is unchanged.

## 2. Requirements and context

Restated from the design:

- **R1 (art part).** The river is a portrait scene with three fishing spots, each marked by a wooden sign, the つり具屋 hut, and creatures in fixed places: カメ on a rock midstream, カワセミ on a branch over the water, シラサギ standing in the shallows, アメンボ on still water by the reeds, トンボ over the grass. The pup sits on the bank at the chosen spot.
- **§5.7 Art.** The river scene background, the three signs (one sign sprite reused, with live text over it), the hut, the bobber (`float`, `dip`) and line, the pup fishing (`cast`, `wait`, `reel`); 11 fish at 32 × 16 drawn at 2×; 5 creatures at 24 × 24; icons `rod-bamboo`, `rod-reel`, `worms`; the `map_river` pin; decorations `deco_koinobori` and `deco_medaka_tank` on the `deco` canvas. The fishing line is drawn by the view (CSS), not a sprite. Board silhouettes are CSS on the fish sprites (`filter: brightness(0)` at low opacity), so no extra silhouette art.
- **§4.7 care notes for art.** Real Japanese river species children see in picture books (図鑑 style). The カメ is a native イシガメ or クサガメ, never a アカミミガメ (no red ear patch). Nothing is ever shown hooked except fish, shrimp and crabs; turtles and birds are never caught. ザリガニ is shown only as caught and released, never taken home.
- **Size by stamp, not colour (§2.2).** Size is shown by a 大・中・小 kanji stamp in the views; fish sprites are drawn once, not per size.
- **Reduced motion.** Multi-frame sprites (`river_bobber`, `pup_fish`) must read as a sensible still frame on their first frame alone, since reduced motion shows still frames plus text.

Shared constraints that apply here (from the index): nearest-neighbour pixel art with palette `art/palette.toml`; verbose commands through runlog; browser evidence under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/`, never the working tree; WebKit runs through `awake.sh`; one commit per step on `main`, not pushed.

### Planner defaults that apply

| PD | Default |
| --- | --- |
| PD1 | Art is step 01 (the design listed it tenth), so every step imports the real sprites and no placeholder art is swapped later. The art is judged here and again in each later step's browser check and in step 10. |
| PD2 | No keeper sprite in M3. The hut stands for the shop; つり具屋さん speaks only in text. |

## 3. Dependencies and prerequisites

- None. This step may start at once.
- **Existing at `7ca5f37`** (inspected): `art/sprite-tool.toml` defines canvases `icon` 16 × 16, `mini` 12 × 12, `deco` 24 × 32, `resident` 24 × 24, `tile` 24 × 24, `world` 480 × 120, `map` 192 × 200, `landmark` 60 × 44. A multi-frame sprite (`[frames.<name>]`, as `art/pup_dig.sprite.toml`) builds `<name>.png` plus `<name>__<frame>.png`. Reference sprites: `map_pond` (landmark), `pond_frog` (icon), `pup_dig` (resident, two frames), `deco_lantern` (deco), `lane_world` (world, the street backgrounds). Place backgrounds are drawn by `.scene-stage` / `[data-place]` rules in `src/style.css` (for example `var(--lane)` around line 1050).

## 4. Scope and implementation guidance

### Contract produced (copied from the index, unchanged)

**C1. River sprites (step 01)** — `art/*.sprite.toml` → `src/assets/sprites/*.png`

Built by `npm run sprites` (nearest-neighbour, palette `art/palette.toml`); a multi-frame sprite also writes `<name>__<frame>.png`, as `pup_dig` does. Import paths are `./assets/sprites/<name>.png` (or `<name>__<frame>.png`).

| Sprite | Canvas | Frames | Use |
| --- | --- | --- | --- |
| `river_scene` | engineer's choice, portrait, matching how other place backgrounds are drawn (inspect `.scene-stage` / `[data-place]` rules in `src/style.css` and `lane_world`) | `main` | river stage background: water, bank, a midstream rock, reeds, a big tree with a branch over the water |
| `river_sign` | a new `sign` canvas wide enough that the sign, at its display scale, makes a button of at least 44 × 44 px with readable live text (for example `size = [32, 16]`, `display_scale = 2`) | `main` | one wooden sign board; spot names are live text drawn over it |
| `river_hut` | `landmark` or `resident` | `main` | つり具屋 hut |
| `river_bobber` | `mini` (12 × 12) | `float`, `dip` | bobber |
| `pup_fish` | `resident` (24 × 24) | `cast`, `wait`, `reel` | the pup fishing on the bank |
| `fish_sawagani`, `fish_tenagaebi`, `fish_ayu`, `fish_medaka`, `fish_zarigani`, `fish_dojo`, `fish_namazu`, `fish_oikawa`, `fish_funa`, `fish_koi`, `fish_yamame` | new `fish` canvas: `size = [32, 16]`, `anchor = [16, 8]`, `display_scale = 2`, `outline = ["k"]` | `main` | catch card, board cells; board silhouettes are CSS on the same image (`filter: brightness(0)` at low opacity) |
| `creature_kame`, `creature_kawasemi`, `creature_shirasagi`, `creature_amenbo`, `creature_tonbo` | `resident` (24 × 24) | `main` | scene buttons and board cells |
| `rod_bamboo`, `rod_reel`, `worms` | `icon` (16 × 16) | `main` | catalog art (shop rows, 持ち物) |
| `map_river` | `landmark` (as `map_pond`) | `main` | the 川 map pin and the `river` quest icon |
| `deco_koinobori`, `deco_medaka_tank` | `deco` (24 × 32) | `main` | completion-gift decorations |

Art notes (design §4.7, §5.7): real Japanese river species in a picture-book style; the カメ is a native イシガメ or クサガメ, never a アカミミガメ; nothing but fish, shrimp and crabs is ever shown hooked. The keeper つり具屋さん is not drawn in M3 (PD2).

### Guidance

- Add `[canvas.fish]` and `[canvas.sign]` to `art/sprite-tool.toml` as C1 states. If `river_scene` needs a new canvas, add it there too and record its size in the execution record (later steps read it from there).
- **File names are the contract.** Exactly the 27 names above, each with the frame names listed (single-frame sprites use `main`, as `fx_bubble` does). Later steps import `fish_<id>.png`, `creature_<id>.png`, `river_bobber__float.png`, `river_bobber__dip.png`, `pup_fish__cast.png`, `pup_fish__wait.png`, `pup_fish__reel.png` and the others by these paths.
- **`river_scene`.** The three spots must be visually distinct and placed so signs (≥ 44 × 44 px buttons with live text) and 44 px creature buttons can sit over them without overlapping at 320 px wide: 石の 下 (stones at the water's edge), 草の 中 (reeds), 大きな 木の 下 (a big tree whose branch reaches over the water, where カワセミ perches). Leave clear water for the bobber in front of each spot, a midstream rock for カメ, shallows for シラサギ, still water by the reeds for アメンボ, and grass for トンボ. Leave room for the hut. Record in the execution record the approximate pixel positions of the three spots, the hut and the five creature places, for step 06 and step 08.
- **Fish.** Distinct silhouettes matter (the board shows them dark): crab (サワガニ), long-clawed shrimp (テナガエビ), slim アユ, tiny メダカ, ザリガニ (red-brown crawfish), eel-like ドジョウ with barbels, broad-headed ナマズ with whiskers, オイカワ (pale with faint bands), round フナ, コイ with barbels, ヤマメ with parr marks. Each fits 32 × 16.
- **Creatures.** カメ (native, olive-brown, no red ear), カワセミ (blue back, orange breast), シラサギ (white egret, standing), アメンボ (pond skater on water rings), トンボ (dragonfly). None is drawn on a hook.
- **Pup.** `pup_fish` matches the existing pup (`pup_dig`, `trainee` palette) holding a bamboo rod; `cast` (rod raised), `wait` (rod out, still), `reel` (rod bent). `wait` must work alone as the still frame.
- **Decorations.** こいのぼり on a pole; メダカの 水そう (a small glass tank with メダカ and a water plant), both anchored at the base like the other `deco` sprites.
- Do not edit any `.ts`, `.css` or `index.html` file, and do not delete or change existing sprites.

### Exclusions

No code imports, no catalog entries, no views, no CSS. A keeper portrait is out (PD2).

## 5. Verification

**Commands** (runlog: `/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "river-fishing 01 engineer" --timeout <s> -- <command>`):

- `npm run sprites` (`--timeout 300`), then `npm run sprites:check` (`--timeout 300`): green, with the 27 PNGs (plus frame files) present in `src/assets/sprites/`.
- `npm run check` (`--timeout 300`) and `npm test` (`--timeout 300`): unchanged results (1409 tests at the plan baseline, or the current count).

No red run applies (no logic changes); say so in the record.

**Visual check (for the art reviewer).** Write `$(git rev-parse --git-common-dir)/orchestrator/river-step01-qa.mjs`, importing Playwright from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`. It builds a local contact-sheet HTML page (in the scratch or reports folder, not the working tree) that shows every new PNG and frame at 2× and 4× with `image-rendering: pixelated`, labelled by file name, plus: fish at 2× next to the same image with `filter: brightness(0); opacity: .35` (the board silhouette); the `river_scene` at 390 × 844 and 320 × 568 portrait widths with 44 px boxes marking where the three signs, the hut and the five creatures would sit. Screenshot it with Chromium (WebKit too, through `$(git rev-parse --git-common-dir)/orchestrator/awake.sh node <script>`, with a blank-page click preflight). Save screenshots under `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/` as `step01-*.png`. Check by eye: every fish silhouette is distinguishable; the カメ has no red ear; nothing non-fish looks hooked; the scene leaves room for 44 px targets at 320 px.

## 6. Completion criteria

- [ ] The 27 sprites of C1 exist in `art/` with the listed canvases and frames; `[canvas.fish]` added as specified; any other new canvas recorded below.
- [ ] `npm run sprites:check`, `npm run check` and `npm test` green, with runlog IDs recorded below.
- [ ] Contact-sheet screenshots saved under `reports/river-fishing/`; spot, hut and creature positions in `river_scene` recorded below for steps 06 and 08.
- [ ] No source file changed.
- [ ] One commit `River fishing 01: River art` on `main`; not pushed.
- [ ] Index row 01 updated to `done` with the commit hash; a log line added to [log.md](log.md).

## 7. Execution record

**Outcome.** 27 sprites drawn in `art/` and built to `src/assets/sprites/` (plus frame files `river_bobber__float/__dip`, `pup_fish__wait/__cast/__reel`). No `.ts`, `.css` or `index.html` changed; no existing sprite changed.

**Commands (runlog, label `river-fishing 01 engineer`).** `npm run sprites` #1862 (exit 0, 93 sprites, 100 frames); `npm run sprites:check` #1863 (up to date); `npm run check` #1860 (exit 0); `npm test` #1861 (1427 passed). No red run: no logic changed. (check/test ran before the sign canvas was resized; only art and `sprites.json` changed afterwards.)

**Canvases added to `art/sprite-tool.toml`.**
- `fish`: 32 x 16, anchor (16, 8), scale 2, outline k, as C1.
- `sign`: **32 x 24**, anchor (16, 22), scale 2 (a 32 x 16 sign would be only 32 css px tall; 64 x 48 css px satisfies the 44 px target).
- `river`: **80 x 104**, anchor (0, 0), display_scale 4 (portrait, 20:26). Use as a background at the stage width, `background-size: 100% 100%` (height = width x 1.3: 416 px at 320 wide, 507 px at 390).

**Positions in `river_scene` (scene pixels, 80 x 104; css px = scene px x stage width / 80).** Anchors are bottom centre unless noted; checked at 320 and 390 with 44 px boxes: no overlaps except that at 320 px the tree-spot pup box (63, 67) and the amenbo box (53, 56) share about 8 x 4 px of transparent margin.
- Spots (bank edge, pup anchor): stone (12, 67), reeds (38, 67), tree (63, 67). Sign anchors (64 x 48 css): (12, 80), (38, 80), (64, 80).
- Bobber water in front of each spot: stone (12, 52), reeds (38, 50), tree (62, 52) (centres of a 24 px bobber).
- Hut anchor (60, 100), 120 x 88 css (its bottom edge is at y*s + 12 px, so the anchor must be at most y 101 to stay inside the 104-high scene), on a sandy patch bottom right.
- Creatures: kame (30, 41) on the midstream rock; kawasemi (52, 31) on the branch; shirasagi (14, 33) in the far-shore shallows; amenbo (53, 56) on ripple water by the reeds; tonbo (36, 95) over the grass between the stone sign and the hut.
- The scene also has sandy patches at y 70 under the spots; harmless.

**Art notes.** Resident canvas has no auto outline, so creatures and pup are outlined by hand-drawn A pixels. `pup_fish` is the trainee pup shifted 2 px left, with a rod; `wait` is the first (still) frame; `river_bobber` `float` is first. カメ is olive-brown with a tan head, no red patch. No creature is drawn hooked. Rods carry a short line and bobber inside the icon only. Contact sheets: `$(git rev-parse --git-common-dir)/orchestrator/reports/river-fishing/step01-{chromium,webkit}-{sheet,scene-390,scene-320,scene-bare}.png`; script `river-step01-qa.mjs` (WebKit preflight passed).

**For later steps.** Sprite sizes at display scale: fish 64 x 32, creature 48 x 48, sign 64 x 48, hut 120 x 88, bobber 24 x 24, icons 32 x 32, deco 48 x 64. The tenagaebi (arched shrimp) and dojo (wavy) silhouettes are the closest pair on the board; they remain distinct.

### Review round 1 (found 3, fixed 3)
1. Blocking, tonbo box overlapped sign 1 at 320 px: fixed. Tonbo moved to (36, 95), and every box pair rechecked in code (`overlaps()` in `river-step01-qa.mjs`: signs 64 x 48, pups 48 x 48, creatures 44 x 44, hut 120 x 88, plus a check that all stay inside the scene) at 320 and 390. Rechecking found two more contacts that the move needed: the amenbo box touched the tree-spot pup box (amenbo moved to y 56) and the hut top touched the signs (signs moved to y 80, pups to y 67, hut to y 100). Result: no overlaps (apart from the 8 x 4 px transparent-margin contact noted above, found in review round 2) and nothing outside the scene at either width. The positions above are the corrected record.
2. `fish_tenagaebi` redrawn as a thick pink segmented shrimp with a tail fan, short legs and two long claws; clearly distinct from the loach.
3. Hut inside the scene: anchor y 100 (see above). The art file was not changed.
Not done (optional): `creature_amenbo` unchanged.
Final-state runs, label `river-fishing 01 engineer`: `npm run sprites` #1867, `sprites:check` #1868, `check` #1869, `npm test` #1870 (1427 passed). Sheets regenerated under `reports/river-fishing/step01-*`.

### Review round 2 (clean at `095577d`)
Reviewer runs #1874 `sprites:check`, #1875 `check`, #1876 `test` (1427). Nit carried to step 08: the tree-spot pup box and the amenbo box touch in transparent margin at 320 px.
