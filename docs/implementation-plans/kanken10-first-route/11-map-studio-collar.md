# Step 11: Map, studio and collar

[Plan index](index.md) · [Design](../../designs/kanken10-first-route.md) · [Content appendix](../../designs/kanken10-first-route-content.md)

## 1. Identity and objective

**Step 11. Map, studio and collar.** After a pass, the player can see what changed. The pup wears a small collar tag in every scene. The ペンキ工房 pin on the map carries a pixel「あたらしい」 ribbon until the front door is painted. The painter invites the player to repaint the door. The paint stall stops teasing the workshop once it is open. This step also adds the 花丸 stamp sprite that steps 12 and 13 use, and a `collarStamp()` helper for the 手帳 rank block.

## 2. Requirements and context

- **R12.** After a pass, the ペンキ工房 pin appears through the existing `canVisit` gate. It carries a "new" cue until the front door is painted. The cue is derived from `homeDoor`, so no new field is needed. The painter's first line invites the player to repaint the front door, and the color shows on the garden scene. The pup wears the collar.
- **AC6 (the parts this step covers).** A passing run gives the ribboned studio pin in normal play (no `?rank=9`). Toggling the preview in `?playtest` never changes `progress.chapter` or `badges`. Painting the door clears the ribbon. Steps 06, 12 and 14 cover the grant itself.
- **Design §4.1 (pass and map).** 「くびわを つける」 returns to the map. The rank label reads 9級, and the ペンキ工房 pin appears with a small「あたらしい」 ribbon. The ribbon bobs gently when motion is allowed, and the pin's label text never changes. On the first studio visit, the painter says the appendix line inviting the player to repaint the door, and the existing door palette follows. The paint stall's「となりの おみせを みる」 preview button is hidden once the chapter is ≤ 9. That screen instead reads「となりの おみせが ひらいたよ。地図から いってみよう。」. The pup sprite gains a small collar tag in every scene.
- **Design §5.7.**
  - `studio` stays gated by `chapter <= 9` (the existing gate in `src/street.ts`).
  - `renderMap` adds `data-new` to the studio pin while `badges["collar-10"]` is held and `homeDoor === null`. CSS draws a pixel ribbon reading「あたらしい」 above the illustration, outside the label, so the label keeps its position. A 1.2 s bob runs only under `prefers-reduced-motion: no-preference`.
  - The studio scene shows the painter's door line while `homeDoor === null`. Choosing a color clears the ribbon and (from step 13) moves the `studio` quest to done. The door palette and the garden `.scene-door` are unchanged.
  - `.scene-pup` gains a `has-collar` class that overlays `collar_10.png`. The 手帳 shows the collar stamp; step 13 places it.
- **A6.** The collar and ribbon art are new small sprites in the existing pipeline.
- **Painter line (appendix, provisional, copy exactly):** 「となりに ひっこして きたよ！ さいしょの おしごとは、きみの いえの 戸だね。」 戸 carries ruby (`ruby("戸", "と")`) under the global setting. The speaker is the painter.
- **Q2 (open, default applied).** §4.1 says "Visiting clears the ribbon", and the §7 browser QA list says "The studio ribbon clears on visit". R12, AC6 and §5.7 say the cue lasts until the door is painted and is derived from `homeDoor`. **Default:** painting the door clears the ribbon. The ribbon is shown exactly while `badges["collar-10"] && homeDoor === null`. No seen-state field is added. If the coordinator chooses "visit" instead, that would need a stored field, which the design forbids. Record the decision in the execution record.
- **Q12 (open, default applied).** "Hidden once `chapter <= 9`" does not say whether that means the real chapter or the preview chapter. **Default:** use `chapter()` from `main.ts` (`previewRank ? 9 : progress.chapter`). It matches the studio pin the player can see, so under `?playtest&rank=9` the stall says the shop has opened. This is display only and never writes `chapter` or `badges`.
- **Shared constraints (from the index).**
  - All UI and `aria-label`s are in Japanese, and every player-facing kanji carries ruby.
  - Tap targets are at least 44 px. The layout fits 320 × 568 with no horizontal scroll.
  - Decorative animation runs only under `prefers-reduced-motion: no-preference`.
  - Display code never grants anything. The ribbon and collar read `progress.badges` and `progress.homeDoor` only. They never read `previewRank` or `studyGrade`, so the preview neither shows them nor hides them.
  - The quest log adds no save fields, and this step adds none either.
  - Verbose commands run through runlog.
  - Commit message: `Step 11: Map, studio and collar`.

## 3. Dependencies and prerequisites

- **Step 06 (required).** It provides the v3 `Progress` from step 05 with `badges: Partial<Record<BadgeId, { day: number; run: number }>>` and `collarBadge = "collar-10"` (exported from `src/trial.ts`), plus `grantCollar`, which sets the badge and `chapter = 9`. Contract C6 field, used unchanged: `progress.badges["collar-10"]` is either present or absent. Step 11 only reads it.
- **Existing code (inspected at `73e9f7e`).**
  - `src/neighborhood.ts`:
    - `pins` has a `studio` entry (`map_studio.png`, label `ペンキ${ruby("工房","こうぼう")}`).
    - `renderMap(preview, rainy)` hides pins with `canVisit(place, state, chapter())` and toggles `.has-letter` on the garden pin.
    - `renderPlace` builds the `.scene-pup` span with an optional `coat-badge` class, and draws the studio props (painter, window, bench).
  - `src/main.ts`:
    - `chapter = () => previewRank ? 9 : progress.chapter`.
    - `renderPaint(id)` renders the mailbox with the `data-action="preview"` button「となりの おみせを みる」 and the `painterPreview` teaser.
    - In `render()`, `case "studio"` sets the title and `actions.innerHTML = renderStudioDoor(progress.homeDoor)`.
    - `handlePaintSelection` writes `progress.homeDoor` in the studio.
  - `src/paint.ts`: `renderStudioDoor(color)`.
  - Art: `art/*.sprite.toml`, `art/palette.toml` and `art/sprite-tool.toml` (canvases `icon` 16×16, `resident` 24×24 and others). The exported PNGs plus `sprites.json` and `.sprite-tool-manifest.json` are in `src/assets/sprites/`.
  - `art/sprite-tool.toml` is git-ignored, but it exists locally. sprite-tool 0.7.0 is installed at `~/.local/bin/sprite`.
- **Not yet available.** The trial screen (step 10), the result ceremony (step 12) and the 手帳 quest log (step 13) are not built yet. Step 11 is checked with seeded saves, not by playing a trial.
- **Blockers.** None. Q2 and Q12 use the defaults above.

## 4. Scope and implementation guidance

**Files to change** (inspected unless marked new):

1. **Sprites (new).**
   - `art/collar_10.sprite.toml`: a small collar tag overlay for the pup, 2 frames (`main` plus a glint frame).
   - `art/stamp_hanamaru.sprite.toml`: a 花丸 stamp, 1 frame.
   - Use only colors from `art/palette.toml`, and pick canvases from `art/sprite-tool.toml` (or add a canvas there if needed, noting it stays local because the file is ignored).
   - Size the collar so that, scaled with nearest-neighbor at the pup's display scale, it sits at the neck of both `trainee.png` and `trainee_coat.png`.
   - Run `npm run sprites` to export `src/assets/sprites/collar_10.png` and `stamp_hanamaru.png` and update `sprites.json` and the manifest. Commit the TOML, the PNGs and the updated JSON. Do not hand-edit PNGs.
2. **`src/neighborhood.ts`.**
   - **Studio ribbon.** In `renderMap`, set `button.dataset.new` (that is, `data-new`) on the studio pin when `state.badges["collar-10"] && state.homeDoor === null`, and remove it otherwise. Add a ribbon element inside the pin, before or over `.pin-illustration` and outside `.pin-label`, with the visible text「あたらしい」. Keep the pin's accessible name the same as its label, with the ribbon `aria-hidden="true"`. Do not change the label text, its markup or its position.
   - **Collar.** In `renderPlace`, add the class `has-collar` to `.scene-pup` while `state.badges["collar-10"]` is held. This covers every place, including garden with its talking portrait, pond and studio, and the place shown during conversation replay. It must work alongside `coat-badge`.
   - **`collarStamp()`.** Export `collarStamp(): string`, which returns an `<img>` of `stamp_hanamaru.png` or `collar_10.png` (implementer's choice; the stamp is preferred) with a Japanese `alt` such as「10級の しるし」 (with ruby not possible in alt, use かな:「10きゅうの しるし」). Step 13 calls it beside「いまの修行 10級」. Do not change the notebook markup in this step.
3. **`src/neighborhood.css`.**
   - Ribbon style: pixel look, `image-rendering: pixelated` where art is used, high-contrast text.
   - A 1.2 s gentle bob inside `@media (prefers-reduced-motion: no-preference)` only. It is static otherwise.
   - `.scene-pup.has-collar` overlay using `collar_10.png` as a pseudo-element or background layer. Show the 2-frame glint only under no-preference, and a static frame otherwise.
   - Ensure the ribbon does not widen the map beyond the viewport at 320 px or overlap a neighboring pin's tap area.
4. **`src/main.ts`.**
   - **Studio.** In `case "studio"`, when `progress.homeDoor === null`, show the painter line (appendix copy, 戸 with ruby) above `renderStudioDoor(...)`. Use the existing speech or `neighborhood.speak` pattern or an intro paragraph, whichever matches the paint stall's style. The line disappears once a door color is chosen. Leave the palette and `.scene-door` on the garden unchanged.
   - **Paint stall.** In `renderPaint` (mailbox branch), when `chapter() <= 9`, omit the `data-action="preview"` button and show「となりの おみせが ひらいたよ。<ruby>地図<rt>ちず</rt></ruby>から いってみよう。」 instead (地図 via `ruby("地図","ちず")`). If `progress.painterPreview` is somehow true while `chapter() <= 9`, render the mailbox branch instead of the teaser (do not write state for this). Never change `chapter` or `badges` here.
5. **`src/paint.ts`.** Touch it only if putting the painter line into `renderStudioDoor` is cleaner (for example an optional `invite` parameter). Keep its signature backward compatible.

**Invariants.**
- Ribbon visible ⇔ `badges["collar-10"]` present ∧ `homeDoor === null` ∧ studio pin visible.
- The collar is visible ⇔ the badge is present.
- Neither reads `previewRank`, `chapter()` or `studyGrade`, so with `?playtest&rank=9` and no badge, the studio pin shows with no ribbon and the pup has no collar.
- No new save fields.
- Pin labels and order are unchanged.

**Exclusions.**
- No 手帳 changes. Step 13 places `collarStamp()`.
- No result-screen ceremony or「くびわを つける」. That is step 12.
- No trial logic.
- No change to `canVisit("studio")`.

## 5. Verification

**Unit tests (Vitest, test-first where logic is pure).** If you extract a pure predicate, for example `export function studioIsNew(p: Progress): boolean` in `src/street.ts` or `neighborhood.ts`, test these cases with `npm test`:
- no badge → false;
- badge with `homeDoor` null → true;
- badge with `homeDoor` "red" → false;
- a v2-migrated `chapter: 9` with no badge (A4) → false.

Otherwise, the browser checks below cover it.

**Commands** (each through runlog, label `11 engineer`):

```
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "11 engineer" -- npm run sprites:check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "11 engineer" -- npm test
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "11 engineer" -- npm run check
/Users/ryan/.claude/skills/orchestrator/scripts/runlog run --label "11 engineer" -- npm run build
```

All must exit 0. `npm run sprites` itself is short; run it directly.

**Browser checks.**
- **Setup.** Use a Playwright scratch script under `$(git rev-parse --git-common-dir)/orchestrator/`, importing from `/Users/ryan/recursive/simulated-user/node_modules/playwright/index.mjs`, following `mobile-browser-qa.mjs`. Run it against `npm run preview` (port 4173) after `npm run build`.
- **Browsers and viewports.** Mobile Chromium (Pixel 7) and WebKit (iPhone 13), each at 390 × 844 and 320 × 568, with `reducedMotion: "reduce"` and `"no-preference"`.
- **Seeded saves.** Write v3 JSON into `kanji-no-sanpo:save` (normal play) or `kanji-no-sanpo:playtest-save` before reload.

1. Seed a street-open v3 save with `badges: { "collar-10": { day, run: 1 } }`, `chapter: 9`, `homeDoor: null`, no `?rank`. Check:
   - the studio pin is visible with `data-new` and the ribbon text「あたらしい」;
   - the pin label text and bounding box match a no-badge `chapter: 9` save;
   - there is no horizontal scroll;
   - the ribbon animates only with no-preference (check the computed `animation-name` or `getAnimations()`).
2. Same save: visit each place, with the raincoat off and on. `.scene-pup` has `has-collar` and the collar overlay is visible in the screenshot.
3. Visit the studio. The painter line shows. Choose a door color. The line is gone, back on the map the studio pin has no `data-new`, and the garden shows `.scene-door` in that color. Reload: still no ribbon.
4. Paint stall in the same save: there is no「となりの おみせを みる」 button, and the「となりの おみせが ひらいたよ。…」 text shows.
5. `?playtest&rank=9` with a fresh street-open playtest save and no badge:
   - the studio pin shows with no ribbon and the pup has no collar;
   - the paint stall shows the opened message (Q12 default);
   - toggle `#preview-chapter` twice, then the saved `chapter` is still 10 and `badges` is still `{}`.
6. Normal play, no badge, `chapter: 10`: the studio pin is hidden, and the paint stall still offers「となりの おみせを みる」 and its teaser.

Save screenshots of checks 1, 2 and 3 at 320 × 568 in both engines to `$(git rev-parse --git-common-dir)/orchestrator/reports/kanken10/11/`.

## 6. Completion criteria

- [x] `collar_10` (2 frames) and `stamp_hanamaru` sprites exist as TOML + exported PNG and `sprites:check` passes.
- [x] Studio ribbon shown exactly while badge held and `homeDoor === null`. Label unchanged. Bob only without reduced motion.
- [x] Painter door line shown in the studio while `homeDoor === null`. Painting clears line and ribbon.
- [x] Paint stall hides the preview button and shows the opened message once `chapter() <= 9`.
- [x] `.scene-pup.has-collar` on every place while badge held, with and without raincoat.
- [x] `collarStamp()` exported for step 13.
- [x] Preview toggle never changes saved `chapter` or `badges`. Preview shows no ribbon or collar.
- [x] `npm test`, `npm run check`, `npm run build`, `npm run sprites:check` pass (runlog IDs recorded). Browser checks 1–6 pass in both engines at both sizes.
- [x] Q2 and Q12 decisions recorded below. Index row 11 set to `done` with the commit hash.

## 7. Execution record

Engineer: sonnet. Baseline `npm test` green (269 before the new tests).

- **Sprites.** `art/collar_10.sprite.toml` (resident canvas, frames `main` and `glint`; red band at the neck, gold tag, aligned to both `trainee.png` and `trainee_coat.png`) and `art/stamp_hanamaru.sprite.toml` (icon canvas, `outline = "auto"`, a red ring with a light scalloped inner edge). `npm run sprites` exports `collar_10.png`, `collar_10__main.png`, `collar_10__glint.png`, `stamp_hanamaru.png` and updates `sprites.json` and the manifest. No new canvas was needed.
- **Test-first.** `src/street.test.ts` tests `studioIsNew(progress)` (4 cases); it failed before the function existed and passes now.
- **Code.**
  - `street.ts`: `studioIsNew`.
  - `neighborhood.ts`: `renderMap` toggles `data-new` from `studioIsNew`. The ribbon (`.pin-new`, `aria-hidden`) sits in the pin outside `.pin-label`. `renderPlace` adds `has-collar` and a `.pup-collar` overlay inside `.scene-pup`, or inside the garden portrait so it moves with the portrait hop. `collarStamp()` returns the 花丸 stamp `<img>` with alt「10きゅうの しるし」.
  - `main.ts`: the studio shows the painter line above the door palette while `homeDoor === null`. The paint stall shows the mailbox plus the opened message whenever `chapter() <= 9`, and ignores a stale `painterPreview`.
  - CSS: ribbon, collar overlay, `.painter-line`, `.shop-opened`. The ribbon bob (1.2 s) and collar glint run only under `prefers-reduced-motion: no-preference`.
- **Decisions.** Q2: painting the door clears the ribbon (derived from `homeDoor`, no new field). Q12: the stall uses `chapter()`, so the playtest preview shows the opened message. It is display only; the toggle test confirms saved `chapter` stays 10 and `badges` stays `{}`.
- **Deviations.** The painter line has a small「ペンキやさん」name tag above it, which is not in the appendix copy. The existing intro line「おうちの 戸を…」stays below it. `docs/features/kanken10-first-route.md` had an uncommitted change that is not mine; it is left out of the commit.
- **Verification.** runlog #187 `sprites:check`, #188 `npm test` (273 passed), #189 `npm run check`, #190 `npm run build`; all exit 0. Browser QA `.git/orchestrator/step11-qa.mjs` against `npm run preview`: 472 checks passed across Chromium (Pixel 7) and WebKit (iPhone 13), 390×844 and 320×568, reduce and no-preference. They cover checks 1 to 6, the label bounding box matching a no-badge save, no horizontal scroll, the animation names per motion setting, and no page errors. Screenshots are in `.git/orchestrator/reports/kanken10/11/`.
- **For later steps.** Step 13 calls `collarStamp()` (class `collar-stamp`, no size set; style it there). The stamp PNG is 16×16 at the icon scale.
