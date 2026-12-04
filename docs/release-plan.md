# Release plan: free 10級 and 9級 on iPhone and Android, then more chapters

## 1. Purpose and status

**Goal.** First, a free 10級-only beta on iPhone and Android (TestFlight and Play testing). Then, once 9級 is built, ship 漢字横丁 on both stores with 10級 and 9級 free. Later chapters can be added, paid or free, and a player adds a chapter and keeps playing in the same save. This was the user's decision, recorded in [vision.md](vision.md) and the [player-onboarding feature record](features/player-onboarding.md).

**Status: release order decided by the user on 2026-12-04** (10級-only beta first, then the free 10級 + 9級 launch). So was save compatibility: none needed until the public launch (§4.2). Packaging and pricing remain proposals with recommendations (§9). The onboarding design ([designs/player-onboarding.md](designs/player-onboarding.md)) builds the chapter registry and grade IDs that this plan relies on. Nothing in this document is built yet.

**Inputs.**

- [vision.md](vision.md): the audience, the free 10級/9級 release, starting at any 級, and "Trademark usage".
- [competitor-analysis.md](competitor-analysis.md): reference prices and the advice to measure authoring cost per quest before committing to more free grades.
- The code at `87e58b5`.

## 2. Launch scope

| Area | At launch | Today (`87e58b5`) | Gap |
| --- | --- | --- | --- |
| 10級 | Full chapter: 80 kanji, all four tasks, town trial, collar | 80 stroke guides, 80 write prompts, trial bank of 8 slots; reading items for 7 kanji; all items `provisional` | Reading, stroke-order and stroke-count items for every kanji; Japanese review of all items and prompts; `stroke-guides` moves 雨・土・水 to KanjiVG, then the stroke-order review covers all 80 guides (`content:release-check` green) |
| 9級 | Full chapter: 160 new kanji, the painter's errands, trial, collar | Paint studio and front door only; no 9級 ledger, items, trial or stroke data | `grade-9-chapter` feature (needs an architecture brief: the curriculum types are 10級-only) plus content authoring and review |
| Saves | One format, reset on mismatch until launch; lossless migrations from launch | v1–v6 migration chain | `player-onboarding` slice 1 (removes the chain); migrations return at M5 (§4.2) |
| Onboarding | Name, starting 級 picker (10級 or 9級) | Not built | `player-onboarding` slices 2–3 |
| Copy | Reviewed child-audience Japanese | Mixed; newer copy provisional | `player-onboarding` slice 4, then the user's review |
| Platforms | iPhone, Android, from the stores | Mobile web (Vite), Playwright QA on Chromium and WebKit | Native shell (§4) and device testing |
| Purchases | None (everything free) | None | None for launch. §5 prepares for later chapters |

9級 is the largest item. It is about twice 10級's kanji count, and nothing beyond the studio exists. By the user's decision it does not hold back the 10級-only beta (M3). It gates only the public launch (M5).

## 3. Milestones and gates

| M | Milestone | Done when |
| --- | --- | --- |
| M0 | `player-onboarding` | Save reset, naming, the registry and the copy pass are merged. Copy rows are listed for review. |
| M1 | Native shell spike | Capacitor builds run the current game on a real iPhone and a real Android phone: brush input, audio, saves surviving app restarts and OS updates, the furigana toggle, and a VoiceOver/TalkBack check that furigana is not read. Storage adapter decided (§4.2). |
| M2 | 10級 content complete | Every 10級 kanji has items for each task. `content:release-check` passes for 10級, and the stroke-order and copy reviews are approved. The stroke-order review runs after [`stroke-guides`](features/stroke-guides.md) Part A, so it is done once on the final data. |
| M3 | **Free 10級-only beta** | TestFlight and the Play testing track, with families. This is the playtest from vision.md "First playable build" plus two-visit return rates and the authoring cost per quest. The picker is skipped because only 10級 is startable. Testers are told that saves may reset between beta builds. |
| M4 | `grade-9-chapter` | 9級 ledger, items, stroke data, trial and the painter's errands are in place. The registry marks 9級 `startable`, and the picker appears. Reviews are approved. A beta build with 9級 goes to the same testers. |
| M5 | **Store launch (free 10級 + 9級)** | The §8 checklist is complete. The save format is frozen and migrations are back (§4.2). |
| M6+ | Each later chapter | §5 |

M1 and M2 can run in parallel. M4 can start during M3.

## 4. Packaging

### 4.1 Options

| Option | What | For | Against |
| --- | --- | --- | --- |
| **A. Capacitor (iOS and Android)** | Wrap the existing Vite build in native shells, with plugins for storage, in-app purchase and haptics | One code base. The web build and Playwright QA keep working. Store presence and IAP on both platforms. Small team. | WebView differences (WKWebView on iOS) need device testing. Plugins add native dependencies. |
| B. PWA only | Installable web app, no stores | No store review, instant updates | No App Store presence on iOS and no IAP. iOS can evict web storage after inactivity, which risks the save. It misses "on iPhone and Android". |
| C. TWA on Android + Capacitor on iOS | Trusted Web Activity for Play, Capacitor for the App Store | Thin Android shell | Two shells and two storage stories. Play billing in a TWA needs the Digital Goods API. |
| D. Native rewrite | Swift/Kotlin, or a cross-platform UI framework | Best platform feel | Rewrites a working, tested game. Out of proportion. |

**Recommendation: A, Capacitor on both platforms.** It keeps the single TypeScript code base and the existing test and QA tooling. It is the smallest step that gets both stores and IAP. The web build stays as the playtest channel (`?playtest`).

### 4.2 Engineering items for the shell

- **Save storage.**
  - `localStorage` inside the WebView is not guaranteed durable on iOS under storage pressure, so the save should live in native storage (Capacitor Preferences or a file).
  - The code passes a synchronous `Storage` to `readSave` and `saveUnlessBehind`. The smallest change is an in-memory `Storage` loaded from native storage before the game boots, writing through asynchronously after each `setItem`. The existing tests already use an in-memory storage (`src/test-support/memory-storage.ts`).
  - Decide this in M1. It is an architecture-level choice.
- **One save per install.** The two-tab rules (`isBehind`, `storedAhead`) stay harmless in the app. The app has one WebView.
- **Device backup.** iCloud and Google backup include app data, so a restored device keeps the save. `refuseNewerSave` covers a backup restored into an older app version.
- **External links.** The credits panel links to KanjiVG and its licence. Store builds put these behind a parental gate (§6).
- **Save compatibility, by phase** (user decision, 2026-12-04):
  - **Now through the beta (M0–M4).** No backward compatibility. `player-onboarding` slice 1 removes the migration chain. Every format change raises `saveVersion`, and an older save starts a fresh game. Beta testers are told that this can happen.
  - **From the public launch (M5).** The format at launch is frozen as the first supported version. Every later format change adds a lossless, tested upgrade step from each supported version, and `refuseNewerSave` stays. Launch players never lose a save.

## 5. Adding chapters after launch

### 5.1 How a player gets a new chapter

- **Free chapter.** It arrives in an app update. A player who holds the previous 級's collar sees the next neighbour move in, as the painter does today. A new player can start there if it is `startable`.
- **Paid chapter.**
  - It also ships in an app update, with its content bundled and locked.
  - The new neighbour appears as a preview (like today's `painterPreview`), with a parental-gated purchase sheet.
  - After purchase, or after 購入を復元 (restore purchases), the chapter opens and the player continues.
  - Nothing already earned is ever locked.
- **Ending at the last chapter.** A player who passes the last available trial sees an ending line, for example 「つぎの 級は 準備中だよ。」, and keeps playing. Review, minigames, the garden and the shop all keep working.

### 5.2 Paid options

| Option | Pros | Cons |
| --- | --- | --- |
| **Per-chapter non-consumable** (for example 「8級の 漢字」) | Matches "add a chapter". Clear for parents. Restorable. Family Sharing on iOS. | Many products as chapters grow |
| District bundle (for example 5級–4級) | Fewer decisions for parents. The competitor analysis cites ¥600 for 5級–4級 as a test. | Bigger content commitment per release |
| Full unlock (all current and future chapters) | Simple | Hard to price for content that does not exist yet |
| Subscription | Recurring revenue | Poor fit for parents of young children and for the kids-category rules. Not recommended. |
| Consumables, gacha, ads | — | Excluded: children's audience and store policies |

**Recommendation.** Per-chapter non-consumables, with bundles added if playtests show that parents prefer them. Set the first price after the beta (M3), using the competitor reference points (¥500–¥650) and measured authoring cost. 10級 and 9級 stay free permanently.

### 5.3 Code contracts that must hold

The first two come from the onboarding design. The rest are rules for every chapter feature.

1. **Chapter registry** (`src/chapters.ts`). One entry per 級, carrying status and access (`free` or a product ID). Onboarding, the map and the purchase sheet all read it. A chapter is `startable` only when a content check proves that its ledger, items and trial exist.
2. **Grade IDs in the save** (`GradeId`, save v7). `chapter`, `studyGrade` and `start` accept all twelve 級, so adding a chapter needs no new encoding.
3. **Stable, 級-scoped IDs.** Badges `collar-{grade}`, trials `trial-k{grade}-town`, items `t{grade}-…` and `p{grade}-…`. Skills stay `{kanji}:{task}`, which is unique across 級 because the official table assigns each kanji to one 級. Pin the table edition, currently 2020, in each ledger's `source`.
4. **Save versioning.**
   - Every chapter release that stores new IDs (badges, trial records, catalog items) raises `saveVersion`. Before launch, this resets older saves. From launch on, it comes with an additive, lossless upgrade step (§4.2).
   - `refuseNewerSave` keeps an older build from overwriting a newer save.
   - The save never holds purchases.
5. **Entitlements outside `Progress`.** Store receipts are the source of truth. A small cache lives under its own storage key and is refreshed at launch and by restore. `startableGrades(registry, owned)` takes the owned set as an argument. Losing the cache never loses progress. It only re-locks content until restore.
6. **Chapter content as separate chunks.** Each 級's ledger, items and stroke data are loaded through a dynamic import, as the KanjiVG data already is. App size then grows per chapter and not per screen.
7. **The trial gate stays honest.** Purchases unlock places and practice. They never grant a collar. A collar comes only from passing that 級's trial.

## 6. Stores, children and privacy

- **Audience declaration.** The game is made for elementary children. Declare it honestly on both stores.
- **Apple.** Recommended: list in the **Kids Category**, ages 6–8.
  - No third-party analytics or advertising.
  - A **parental gate** before external links (credits) and before any purchase.
  - Privacy label: **Data Not Collected**.
  - A privacy policy URL is still required.
- **Google Play.** Target audience includes under 13, so the **Families Policy** applies.
  - No ads SDK.
  - Data safety form: no data collected or shared.
  - Privacy policy URL.
- **Data.** No accounts and no network calls. The pup's name and all progress stay on the device. If analytics or crash reporting is ever added, it must be first-party and child-safe, and the labels must be updated first.
- **Age rating.** 4+ (Apple) / Everyone (IARC). No violence, chat or user-generated content shared with others.

## 7. Trademark (from vision.md "Trademark usage")

- **Store name and artwork.** The store name, icon and screenshots use 漢字横丁 / Kanji Yokochou. No 漢検 badge or logo, and nothing that implies endorsement.
- **Store description.** It may say what the player studies for in plain factual text, for example 「漢検10級の対象漢字を、横丁の住人たちとミニゲームで練習できます。」, and must promise only what is delivered. It must not claim 「全出題分野に対応」 until every tested area is covered.
- **Subtitles and headlines.** 「漢検対策」 does not go in a subtitle or a screenshot headline without the association's written confirmation.
- **Product and chapter names.** IAP products and chapter names say 「{n}級の漢字」, never 漢検 or 漢字検定.
- **Notice.** The listing and このゲームについて carry the notice from vision.md.
- **Original material.** All material in the game is original. Past questions and published contents guide coverage only.

## 8. Launch checklist

- [ ] `content:release-check` green for every served 級: items, prompts and derived stroke guides approved.
- [ ] Copy review approved: player-onboarding appendix B and minigame-progression §A.5.
- [ ] Real-device QA on at least one small iPhone, one current iPhone and two Android phones. Covers handwriting calibration, the 320-px layout and screen readers (furigana not read).
- [ ] Save format frozen at launch. The upgrade-step policy (§4.2) is in place before the first post-launch format change, and its tests are part of `npm test`.
- [ ] Parental gate on external links and purchases. No third-party SDKs that collect data.
- [ ] Privacy policy published. Store privacy and data-safety forms filled.
- [ ] Store listing text and screenshots checked against §7. Trademark notice present.
- [ ] Credits and licences for KanjiVG (CC BY-SA 3.0) and any art or audio shown in-app and listed in the store description if required.

## 9. Open questions for the user

| Q | Question | Recommendation | Blocks |
| --- | --- | --- | --- |
| Q1 | Packaging | Capacitor on both platforms (§4.1 A) | M1 |
| Q2 | Paid model for later chapters | Per-chapter non-consumables. Price set after the beta. No subscriptions or ads. | M6 only |
| Q3 | Must 9級 be complete before any store release? | **Decided (2026-12-04):** no. A free 10級-only beta (TestFlight and Play testing) comes first, and the public launch with free 10級 and 9級 follows once 9級 is built. | — |
| Q4 | Apple Kids Category? | Yes, ages 6–8. The game already meets its rules apart from the parental gate. | Store listing |
| Q5 | Keep the web build public after launch? | Keep it as the playtest channel only (unlisted). A public web build would need its own trademark and privacy review. | None |
