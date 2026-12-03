# Step 23b: Daily free grab bag at むぎの なや

[Plan index](index.md) · [Step 21](21-shop.md) (shop) · [Step 20](20-direct-grants.md) (grants) · Contracts C13 and C14 · User request, 2026-12-04

## 1. Identity and objective

**Step 23b.** The user asked, verbatim: "How about once per day letting a shop customer get a free pick from a grab bag, where they might get prizes like senkou hanabi or shabon dama". They then chose this behaviour: **play once, then a memory**. The child uses the toy once in a short scene, the toy is then gone, and 手帳 keeps it as a memory.

After this step, the shop (むぎの なや, step 21) offers one free pick from 「おたのしみ ぶくろ」 each local day. The pick gives one toy, which goes into もちもの under a new おもちゃ section. Playing a toy shows a short scene. Then the toy leaves もちもの and a dated entry appears in a new おもいで list in 手帳.

## 2. Requirements

- **R1. Once per day, free.**
  - One pick per local calendar day, using the game's day, including the playtest offset. It costs no どんぐり.
  - Nothing can buy, earn or refresh an extra pick. Nothing counts down or pressures the child.
  - The UI never stresses rarity: no "rare" or "SSR" labels and no near-miss effects. The audience is children, so this must not feel like gacha.
  - When today's pick is already taken, the bag shows a calm 「また あした！」-style line.
- **R2. Deterministic and idempotent.**
  - The prize is a pure function of the day and a stable per-save seed (choose one and record it).
  - A reload, a double tap or a second tab never rerolls and never grants twice.
  - The pick goes through `rewards.ts` `grant` with a stable ID such as `grab:{day}`. Purchases are not grants, but this pick is one, because it is free.
- **R3. Prize pool.**
  - Seasonal-neutral 夏祭り and 駄菓子屋-style toys: 線香花火, シャボン玉, かざぐるま and 紙ふうせん. Add one or two more only if they fit.
  - Each toy has a catalog entry with kind `toy`, a name in ruby (§A.4 style), an icon and a scene.
  - Duplicates are fine: toys stack as counts.
- **R4. Play once, then a memory.**
  - The child plays a toy from もちもの, or from the place where the scene makes sense. For example, 線香花火 shows a short dusk scene in the lane and シャボン玉 shows bubbles drifting.
  - The scene is short, about 3 to 5 seconds, and can be skipped with a tap.
  - It respects reduced motion with a still frame and a line of text. It has a text alternative for screen readers.
  - The sound cue plays only when sound is on.
  - After playing, the count drops by one, and おもいで gets `{toy, day}`. The 手帳 おもいで list shows entries newest first, for example 「12月4日　線香花火を した」, with ruby. A long list scrolls inside the dialog.
- **R5. Saves and tabs.** This is the first item that ever leaves the inventory.
  - `isBehind` rule 5a assumes tools and decorations never leave the inventory. Keep that rule for tools and decorations only, and do not apply it to toys.
  - Make memories the monotonic record: a stored save with a memory this tab lacks is progress.
  - No tab may adopt a stored save and drop its own real progress (see log.md, step 20 B1).
  - A toy played in a stale tab must not come back, and must not be playable twice across two tabs.
  - If the save shape changes so that an older v5 build would reject it, raise `saveVersion` and add the migration, following C14's note. Record the reasoning either way.
  - Update the C14 notes on rule 5a.
- **R6. Single writer.** `rewards.ts` stays the only writer of `inventory`, `grants` and `wallet`. Playing a toy goes through a new `rewards.ts` function, for example `useToy`.
- **R7. Copy and UI.**
  - Real Japanese with furigana via `ruby`, simple and warm for young children. Lines such as 「なにが 出るかな？」 and 「線香花火が 出たよ！」 are provisional and go to the user's copy review.
  - The bag, pick and play buttons use the 400 ms tap guard (`src/tap-guard.ts`). The play button must never land where the pick button was.
  - Tap targets must work at 320 px.
  - Nothing reveals a hidden write card's target (steps 06 and 07b).
- **R8. Isolation.** Toys and memories never feed evidence, ranks or the trial.

## 3. Tests

- **Unit tests:**
  - The prize is deterministic for a given day and seed.
  - One grant per day, including on reload, a double call and two tabs.
  - `useToy` decrements the count, appends a memory, and refuses when the count is zero.
  - Each `isBehind` case: a stale tab with an unplayed toy that another tab played; a toy played in both tabs; memories as progress; tools and decorations still covered by 5a.
  - No adoption that loses progress.
  - Migration, if the version is raised.
- **Browser:** run on Chromium, and on WebKit via `sh .git/orchestrator/awake.sh` after a blank-page sanity click, at 320×568 and 390×844 with reduced motion on and off. Cover:
  - pick, reload, pick again (refused), and the next day with ?playtest テスト：つぎの ひへ (allowed);
  - play each toy, then check the おもいで entry;
  - a double tap on pick and on play;
  - a stale second tab.
- Save screenshots to `/private/tmp/claude-501/s/214708789849/scratchpad/step23b/`.

## 4. Acceptance criteria

1. R1 to R8 hold, with runlog IDs for every command and browser run.
2. `npm test`, `npm run check`, `npm run build` and `npm run sprites:check` pass.
3. Index row 23b is done with its hash, the C13/C14 notes are updated, and the execution record below is filled in.

## 5. Execution record

(Engineer fills in.)
