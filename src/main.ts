import "./style.css";
import coatPup from "./assets/sprites/pup_raincoat.png";
import { createChromeMask } from "./chrome-mask";
import { makeClock, playtestClockKey } from "./clock";
import { greetingCard, mugiGreeting } from "./dialogue";
import type { Speaker } from "./dialogue";
import { cueIfSound, makeDialogueSound } from "./dialogue-sound";
import { gardenTitle, mountGarden } from "./garden-view";
import { mountInventory } from "./inventory-view";
import { mountShop, tackleShop } from "./shop-view";
import { mountRiver } from "./river-view";
import { tackleAvailable } from "./river";
import { mountZukan } from "./zukan-view";
import { createToyPlayer, mountToyScene } from "./toy-view";
import { gardenRain, openingPlot, shopAvailable, waterGrowing } from "./garden";
import { choiceButtons } from "./choice-buttons";
import { recordSceneExposure } from "./learning";
import { shuji, shujiPlayable } from "./minigames/shuji";
import type { MinigameTarget } from "./minigames/types";
import type { Kanji10 } from "./curriculum";
import { mountNeighborhood, placeLabel } from "./neighborhood";
import { atLeast, chapters, gradeLabel, noneOwned, previewChapters } from "./chapters";
import type { GradeId } from "./chapters";
import { renderMailbox, renderOrder, renderStudioDoor } from "./paint";
import {
  finishScene, markAttempt, newProgress, nextReview, playtestSaveKey, randomSeed, growOnVisit, readSave, saveKey,
  saveUnlessBehind, storedAhead, writeProgress, NewerSaveError, refuseNewerSave,
} from "./progress";
import type { LoadedSave, Place, Progress } from "./progress";
import { grantCardHtml } from "./grant-view";
import { backPay, grant } from "./rewards";
import { grantSpec } from "./catalog";
import { hints } from "./reading";
import type { Hint } from "./reading";
import { pupName } from "./pup-name";
import { colors, ruby, scenes } from "./scenes";
import type { ChoiceAction, PaintColor, SceneId } from "./scenes";
import { assertNever } from "./assert-never";
import { canVisit, parkScene } from "./street";
import { startErrand } from "./trial";
import type { QuestTarget } from "./quests";
import { mountTrial } from "./trial-view";
import { onboardingStep } from "./onboarding";
import { notebookQuiet } from "./notebook-attention";
import type { OnboardingStep } from "./onboarding";
import { mountOnboarding, moveInLine, moveInStageLabel, pickerHtml, renamedLine } from "./onboarding-view";

const lane = document.querySelector<HTMLElement>("#lane-view")!;
const map = document.querySelector<HTMLElement>("#map-view")!;
const mapTitle = document.querySelector<HTMLElement>("#map-title")!;
const moveIn = document.querySelector<HTMLElement>("#move-in")!;
const moveInTitle = document.querySelector<HTMLElement>("#move-in-title")!;
const moveInLineEl = document.querySelector<HTMLElement>("#move-in-line")!;
const moveInStage = document.querySelector<HTMLElement>("#move-in-stage")!;
const onboardingSection = document.querySelector<HTMLElement>("#onboarding")!;
const continueMoveIn = document.querySelector<HTMLButtonElement>("#move-in-continue")!;
const replayMoveIn = document.querySelector<HTMLButtonElement>("#replay-move-in")!;
const replayMugi = document.querySelector<HTMLButtonElement>("#replay-mugi")!;
const replayTeacher = document.querySelector<HTMLButtonElement>("#replay-teacher")!;
const notebook = document.querySelector<HTMLDialogElement>("#notebook")!;
const toolbar = document.querySelector<HTMLElement>("#place-toolbar")!;
const backToMap = document.querySelector<HTMLButtonElement>("#back-to-map")!;
const toolbarNotebook = toolbar.querySelector<HTMLButtonElement>("[data-open-notebook]")!;
const sound = document.querySelector<HTMLButtonElement>("#sound")!;
const soundState = document.querySelector<HTMLElement>("#sound-state")!;
const title = document.querySelector<HTMLHeadingElement>("#errand-title")!;
const encounter = document.querySelector<HTMLElement>("#encounter")!;
const note = document.querySelector<HTMLElement>("#note-text")!;
const signature = document.querySelector<HTMLElement>("#note-signature")!;
const actions = document.querySelector<HTMLElement>("#actions")!;
const feedback = document.querySelector<HTMLElement>("#feedback")!;
const saveStatus = document.querySelector<HTMLElement>("#save-status")!;
const restart = document.querySelector<HTMLButtonElement>("#restart")!;
const gloss = document.querySelector<HTMLElement>("#gloss")!;
const reading = document.querySelector<HTMLElement>("#reading")!;
const meaning = document.querySelector<HTMLElement>("#meaning")!;
const furiganaButton = document.querySelector<HTMLButtonElement>("#furigana")!;
const furiganaState = document.querySelector<HTMLElement>("#furigana-state")!;
const advanceDay = document.querySelector<HTMLButtonElement>("#advance-day")!;
const previewPicker = document.querySelector<HTMLButtonElement>("#preview-picker")!;
const previewChapter = document.querySelector<HTMLButtonElement>("#preview-chapter")!;
const desk = document.querySelector<HTMLElement>("#brush-desk")!;
const trialSection = document.querySelector<HTMLElement>("#trial-view")!;
const furiganaKey = "kanji-no-sanpo:furigana";
const soundKey = "kanji-no-sanpo:sound";

const params = new URLSearchParams(location.search);
const testEnabled = params.has("playtest");
let previewRank = testEnabled && params.get("rank") === "9";
const unreadableMessage = `${ruby("記録", "きろく")}を ${ruby("読", "よ")}めなかったよ。${ruby("前", "まえ")}の ${ruby("記録", "きろく")}は ${ruby("残", "のこ")}して あるよ。`;
const trialResetMessage = "おためしを はじめから に したよ。";
const saveFailedMessage = `${ruby("記録", "きろく")} できなかったよ。`;
// Player-onboarding design §A.6: the stored save was older or broken, so a fresh game started (PD8).
const resetMessage = `${ruby("前", "まえ")}の ${ruby("記録", "きろく")}は ${ruby("使", "つか")}えないので、はじめから に したよ。`;
const progressKey = testEnabled ? playtestSaveKey : saveKey;
const clock = makeClock(testEnabled);
let day = clock.today();
let progress = newProgress(day);
let showFurigana = true;
let soundEnabled = true;
let replayingMoveIn = false;
let greetingReplay: number | null = null;
/** 先生's scene replayed from 手帳 (natural play C7): the desk shows it whatever `progress.place` is; the page lives in the desk. */
let teacherReplay = false;
let replayScroll = 0;

let trialReset = false;
try {
  const loaded = readSave(localStorage, progressKey, day);
  // A new player, or one whose stored save could not be used, gets their own おたのしみ ぶくろ seed (step 23b, PD4);
  // a stored save keeps the one it has. Nothing is written until the first action replaces the stored value.
  const fresh = loaded.reset || localStorage.getItem(progressKey) === null;
  ({ progress, trialReset } = loaded);
  if (fresh) progress = newProgress(day, randomSeed());
  showSaveStatus();
  if (loaded.reset) saveStatus.innerHTML = resetMessage;
} catch (error) {
  // Only a save from newer code throws: it stays untouched and every write is refused. Anything else is a bug.
  saveStatus.innerHTML = error instanceof NewerSaveError ? unreadableMessage : saveFailedMessage;
}
try {
  showFurigana = localStorage.getItem(furiganaKey) !== "off";
  soundEnabled = localStorage.getItem(soundKey) !== "off";
} catch {
  // The default stays available when the browser blocks storage.
}

const chapter = (): GradeId => previewRank ? "9" : progress.chapter;
// Step 06 (PD25): while a write answer is hidden, the masthead and toolbar show its kanji as kana (e.g. 「おと あり」).
const chromeMask = createChromeMask(() => [
  document.querySelector(".masthead")!, toolbar, notebook, document.querySelector("#credits")!, document.querySelector("#inventory")!,
  document.querySelector("#shop")!, document.querySelector("#tackle")!, document.querySelector("#zukan")!, document.querySelector("#toy-scene")!, document.querySelector("#rename-dialog")!,
  document.querySelector("#rename-toast")!,
]);
let chromeTarget: Kanji10 | null = null;
/** Masks the chrome only while the desk is on screen, so leaving the desk restores it. */
const maskChrome = () => chromeMask(desk.hidden ? null : chromeTarget);
const shujiView = shuji.mount(desk, {
  current: () => progress, persist: () => persist(), leave: showMap, day: () => day, playtest: testEnabled,
  maskChrome: (target) => { chromeTarget = target; maskChrome(); },
  cue: (name) => cueIfSound(soundEnabled, (cue) => speechSound.play(cue), name),
  // Step 12: `neighborhood` is created after the adapter, so pass a closure. The credits panel is chrome over the desk, so it is masked like the rest of the chrome while a write card is open.
  credits: () => { neighborhood.openCredits(); maskChrome(); },
});
/** 先生's scene (first visit or replay) is on screen: step 10 keeps the 手帳 quiet while it is (C7). */
export const teacherSceneShowing = (): boolean => !desk.hidden && shujiView.introShowing();
// The second tap of a double tap on the trial's leave button (「くびわを つける」) must not land on the map that replaces
// it, for example on the new ペンキ工房 pin. Same 400 ms settle as inside the trial view.
let mapSettleUntil = 0;
map.addEventListener("click", (event) => {
  if (performance.now() < mapSettleUntil) event.stopPropagation();
}, true);
const trialView = mountTrial(trialSection, {
  current: () => progress,
  persist: () => { persist(); },
  leave: () => {
    mapSettleUntil = performance.now() + 400;
    // A trial passed in this view gives the lantern now (PD12: trial.ts never imports rewards).
    const lantern = backPay(progress, day).includes("badge:collar-10");
    showMap();
    if (lantern) neighborhood.speakHtml(grantSpec("badge:collar-10", progress)?.line ?? "");
  },
  day: () => day,
  soundOn: () => soundEnabled,
  brush: (character, mode) => { follow({ brush: { focus: character, mode } }); },
});
// Natural play step 10 (C10): the R15 quiet gate for the 手帳 wiggle. Called lazily, after the page is mounted.
const notebookQuietNow = (): boolean => notebookQuiet(progress, {
  onboarding: !replayingMoveIn && onboardingStep(progress, chapters, noneOwned) !== null,
  replayingMoveIn,
  greetingReplay: greetingReplay !== null,
  teacherScene: teacherSceneShowing(),
  dialogOpen: document.querySelector("dialog[open]") !== null,
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
});
const neighborhood = mountNeighborhood(() => progress, chapter, persist, goTo, follow, talkToMugi, () => day, testEnabled,
  (spot) => gardenView.pickFront(spot), notebookQuietNow);
// The 手帳 re-renders when it opens (and its playtest map when toggled): mask it again while a write answer is hidden
// (PD25). These listeners run after the neighborhood's own, which were added first.
let notebookOpener: HTMLElement | null = null;
for (const opener of document.querySelectorAll<HTMLElement>("[data-open-notebook]")) {
  opener.addEventListener("click", () => { notebookOpener = opener; maskChrome(); });
}
notebook.addEventListener("click", () => maskChrome());
const inventoryDialog = document.querySelector<HTMLDialogElement>("#inventory")!;
const inventory = mountInventory(inventoryDialog, () => progress, {
  playable: () => shopAvailable(progress),
  play: (toy) => { playToy(toy); },
  // The garden's 持ち物 button is redrawn when another tab's save is adopted: focus the new one, else the page heading.
  fallback: () => {
    const button = document.querySelector<HTMLElement>("#actions [data-inventory]");
    return button?.getClientRects().length ? button : visibleHeading();
  },
});
// Step 23b: a toy plays once, in a short scene over 持ち物 (the garden only), then stays as a dated memory in 手帳.
const toyScene = mountToyScene(document.querySelector<HTMLDialogElement>("#toy-scene")!, {
  reducedMotion: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  sound: (toy) => { if (soundEnabled) void speechSound.play(toy); },
  // Back to 持ち物's heading, not the next あそぶ: a repeated Enter must not start another toy.
  returnTo: () => (inventory.isOpen() ? inventoryDialog.querySelector<HTMLElement>("#inventory-title") : visibleHeading()),
});
// Before a toy plays, the tab catches up with storage, as the shop does before buying: two tabs that each played a
// different toy have equal memory counts, which `saveUnlessBehind` cannot order.
const playToy = createToyPlayer({
  current: () => progress,
  catchUp: () => {
    const newer = storedAhead(localStorage, progressKey, progress, day);
    if (!newer) return false;
    adoptStored(newer);
    return true;
  },
  persist: () => persist(),
  day: () => day,
  available: () => shopAvailable(progress),
  changed: () => {
    inventory.refresh();
    neighborhood.refreshNotebook();
    maskChrome();
  },
  scene: toyScene,
});
document.querySelector("#open-inventory")!.addEventListener("click", (event) => {
  inventory.open(event.currentTarget as HTMLElement);
  maskChrome();
});
const speechSound = makeDialogueSound();
const gardenView = mountGarden(actions, {
  current: () => progress, persist: () => persist(), day: () => day,
  setTitle: (html) => { title.innerHTML = html; },
  feedback: (text) => { feedback.textContent = text; },
  complete: (id, message) => complete(id, message), retry: (id, message) => retry(id, message),
  render: () => render(), focusTitle: () => title.focus({ preventScroll: true }), renderNote: (id) => renderNote(id),
  openInventory: (opener) => { inventory.open(opener); maskChrome(); },
  openShop: () => { shop.open(); maskChrome(); },
  focusPage: () => visibleHeading()?.focus({ preventScroll: true }),
  setSpots: (spots) => neighborhood.setSpots(spots),
});
// むぎの 納屋 (step 21). Before a purchase the shop catches up with storage: two tabs that each bought one item of equal
// price have equal `spent`, which `saveUnlessBehind` cannot order, so a stale tab adopts the stored save first.
// The tackle shop (below) and the river catch up the same way.
const catchUpFromStorage = (): boolean => {
  const newer = storedAhead(localStorage, progressKey, progress, day);
  if (!newer) return false;
  adoptStored(newer);
  return true;
};
const shop = mountShop(document.querySelector<HTMLDialogElement>("#shop")!, {
  current: () => progress,
  catchUp: catchUpFromStorage,
  persist: () => persist(),
  changed: () => {
    if (progress.place === "garden" && !progress.mapOpen) gardenView.refresh();
    maskChrome();
  },
  // The shop button, or, once an adopted save left the garden, the heading that page shows (never <body>).
  // The garden's button stays in #actions while the desk covers it, so only a visible candidate counts.
  opener: () => visibleOr("#actions [data-shop]"),
  available: () => shopAvailable(progress),
  day: () => day,
});
// つり具屋 (river fishing step 06): the same sheet as the shed, opened from the river's hut. It catches up with storage
// before a purchase, as the shed does, and closes when an adopted save leaves the river (`tackleAvailable`).
const tackle = mountShop(document.querySelector<HTMLDialogElement>("#tackle")!, {
  current: () => progress,
  catchUp: catchUpFromStorage,
  persist: () => persist(),
  changed: () => {
    if (riverShown) riverView.refresh(); // only while the page shows the river (not a replay, the map or another place)
    maskChrome();
  },
  // The hut's button in the controls, or the heading the page now shows.
  opener: () => visibleOr("#river-shop"),
  available: () => tackleAvailable(progress),
  day: () => day,
}, tackleShop);
// 川 (river fishing step 06). `riverShown` makes the arrival narration and the hut's glow happen once per arrival, not on
// every redraw of the page.
let riverShown = false;
const riverView = mountRiver(() => document.querySelector<HTMLElement>("#river-scene"), actions, {
  current: () => progress,
  catchUp: catchUpFromStorage,
  persist: () => persist(),
  changed: () => { neighborhood.refreshNotebook(); maskChrome(); },
  day: () => day,
  reducedMotion: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  sound: (cue) => { if (soundEnabled) void speechSound.play(cue); }, // the status and live lines are each cue's text
  openShop: () => { tackle.open(); maskChrome(); },
  openBoard: () => { zukanOpener = "#river-board"; zukan.open(); maskChrome(); },
  speak: neighborhood.speak,
});
// 川の ずかん (river fishing step 09): opened from the river's button or from 手帳 思い出. It only reads `progress`.
// A tap on a playable river kanji closes the sheet (and the 手帳 beneath it) and opens that kanji on the 習字 desk.
// The opener is kept as a selector: the river controls redraw, so the button itself may be a new element by then.
let zukanOpener = "#open-zukan";
const zukan = mountZukan(document.querySelector<HTMLDialogElement>("#zukan")!, {
  current: () => progress,
  playable: shujiPlayable, // the 字の 壁's predicate (`shuji.mount`): an unserved kanji is locked and says 準備中
  open: (kanji) => { zukan.close(); notebook.close(); follow({ brush: { focus: kanji } }); },
  opener: () => visibleOr(zukanOpener),
});
document.querySelector("#open-zukan")!.addEventListener("click", () => {
  zukanOpener = "#open-zukan";
  zukan.open();
  maskChrome();
});
/** The element for `selector` if it is shown, else the heading the page now shows. */
function visibleOr(selector: string): HTMLElement | null {
  const element = document.querySelector<HTMLElement>(selector);
  return element?.getClientRects().length ? element : visibleHeading();
}
/** The heading the page now shows (never <body>), for focus after another tab's save replaced the page. */
function visibleHeading(): HTMLElement | null {
  return ["#card-heading", "#brush-title", "#trial-title", "#errand-title", "#map-title", "#onboarding-title", "#title"]
    .map((selector) => document.querySelector<HTMLElement>(selector)).find((e) => !!e && e.getClientRects().length > 0) ?? null;
}
let shownScene: SceneId | null = null;
// The name sheet (player-onboarding step 05). It is drawn only when its step starts, never on every render(), so what
// the player is typing (and the IME state) survives a re-render from a save, a day change or another tab.
const onboarding = mountOnboarding(onboardingSection, {
  current: () => progress,
  persist: () => persist(),
  registry: () => chapters,
  owned: () => noneOwned,
  done: () => {
    render();
    (onboardingSection.hidden ? moveInTitle : onboardingSection.querySelector<HTMLElement>("#onboarding-title"))
      ?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  },
});
let shownOnboarding: OnboardingStep = null;

function renderFurigana(): void {
  document.documentElement.classList.toggle("furigana-off", !showFurigana);
  furiganaButton.setAttribute("aria-pressed", String(showFurigana));
  furiganaState.textContent = showFurigana ? "あり" : "なし";
}

function renderSound(): void {
  sound.setAttribute("aria-pressed", String(soundEnabled));
  soundState.textContent = soundEnabled ? "あり" : "なし";
  if (!soundEnabled) speechSound.stop();
}

function showSaveStatus(): void {
  saveStatus.innerHTML = progress.garden.opening === "choose" ? "" : `${ruby("続", "つづ")}きから ${ruby("遊", "あそ")}べるよ。`;
}

// Content changed under an active trial run: save the sanitized progress once so the message does not recur.
// The message replaces the status only after a successful save, so it never hides 「きろく できなかったよ。」.
function persistTrialReset(): void {
  if (persist()) saveStatus.textContent = trialResetMessage;
}

/**
 * Saves progress and shows the save status. Returns false when the save failed. Storage is re-read first: when another
 * tab already saved further progress (a badge, a finished run, more answers), this tab adopts that save instead of
 * overwriting it. `force` skips that check for a deliberate restart. A save written by newer code is never
 * overwritten, even by a restart: the unreadable message stays instead (step 16 review N1).
 */
function persist(force = false): boolean {
  try {
    if (force) {
      refuseNewerSave(localStorage, progressKey);
      writeProgress(localStorage, progressKey, progress);
    } else {
      const newer = saveUnlessBehind(localStorage, progressKey, progress, day);
      if (newer) {
        adopt(newer);
        render();
        return true;
      }
    }
    showSaveStatus();
    neighborhood.refreshNotebook();
    maskChrome();
    return true;
  } catch (error) {
    saveStatus.innerHTML = error instanceof NewerSaveError ? unreadableMessage : saveFailedMessage;
    return false;
  }
}

/**
 * Adopts another tab's save read from storage (the `storage` event, or the shop's catch-up): resumes a visit, saves a
 * sanitized trial run once with its message, and re-renders the page (which re-applies the chrome mask).
 */
function adoptStored(loaded: Pick<LoadedSave, "progress" | "trialReset">): void {
  adopt(loaded.progress);
  gardenView.adopted(); // natural-play §4.1: an adopted save puts the held tool down
  const resumed = resumeVisit();
  if (loaded.trialReset) persistTrialReset();
  else if (resumed) persist();
  render();
}

/** Counts adopted saves, so a rename can tell that another tab's save replaced its own. */
let adopted = 0;

/** Replaces this tab's progress with a save read from storage and clears transient messages. */
function adopt(next: Progress): void {
  adopted += 1;
  progress = next;
  showSaveStatus();
  feedback.textContent = "";
  neighborhood.speak("");
  showGloss();
  // Step 23b: a toy scene belongs to the garden; anywhere else it closes (the page may now be a hidden write card).
  // 持ち物 redraws from the adopted save, so a toy another tab played is gone and あそぶ follows the new page.
  if (!shopAvailable(progress)) toyScene.close();
  inventory.refresh();
  if (!tackleAvailable(progress)) tackle.close();
  zukan.refresh(); // redraws from the adopted save; closes if it no longer has the river
}

function activeScene(): SceneId | null {
  switch (progress.place) {
    case "garden": {
      const { garden } = progress;
      const plot = openingPlot(garden)?.stage;
      if (garden.opening === "planting" && plot === "covered") return "plant";
      return garden.opening === "sprout" ? "sprout" : null;
    }
    case "park":
      return parkScene(progress, day);
    case "paint":
      return progress.evidence.paint ? null : "paint";
    case "review":
      return progress.activeReview;
    case "brush":
    case "pond":
    case "studio":
    case "trial":
    case "river":
      return null;
    default:
      return assertNever(progress.place);
  }
}

function showGloss(selected?: HTMLButtonElement): void {
  const word = selected?.dataset.word as Hint | undefined;
  for (const button of note.querySelectorAll<HTMLButtonElement>(".word")) {
    button.setAttribute("aria-expanded", String(button === selected));
  }
  gloss.hidden = word === undefined;
  if (word) {
    reading.textContent = hints[word].reading;
    meaning.innerHTML = hints[word].meaning;   // static ruby HTML (reading.ts)
  }
}

function renderNote(id: SceneId | null): void {
  encounter.hidden = id === null;
  encounter.classList.toggle("reread", id === "sprout" && progress.attempts.sprout?.retried === true);
  if (id === shownScene) return;

  shownScene = id;
  if (id) {
    note.innerHTML = scenes[id].note;
    signature.textContent = scenes[id].signature;
  }
  showGloss();
}

function renderPark(id: SceneId | null): string {
  if (id === "parkClosed" || id === "parkInside") return choiceButtons(scenes[id].actions);

  if (progress.raincoat.earned) {
    title.innerHTML = `${ruby("黄色", "きいろ")}い レインコート`;
    const wearing = progress.raincoat.wearing;
    return `<div class="plot prize"><img width="72" height="72" src="${coatPup}" alt="">
      <p>${wearing ? `レインコートを ${ruby("着", "き")}たよ。` : `${ruby("公園", "こうえん")}で レインコートを もらったよ。`}</p></div>
      <div class="choices single"><button type="button" data-action="coat" aria-pressed="${wearing}">
        ${wearing ? `レインコートを ${ruby("脱", "ぬ")}ぐ` : `レインコートを ${ruby("着", "き")}る`}</button></div>`;
  }

  title.innerHTML = ruby("公園", "こうえん");
  return `<p class="after-action">かごを ${ruby("家", "いえ")}に ${ruby("運", "はこ")}んだよ。${ruby("次", "つぎ")}の ${ruby("日", "ひ")}に、また お${ruby("知", "し")}らせを ${ruby("見", "み")}に ${ruby("来", "こ")}よう。</p>`;
}

function renderPaint(id: SceneId | null): string {
  if (id === "paint") return renderOrder(progress.paint);

  if (atLeast(chapter(), "9")) {
    title.innerHTML = `${ruby("家", "うち")}の ポスト`;
    const { body, flower } = progress.mailbox;
    return `<p class="intro">おうちの ポストを ${ruby("好", "す")}きな ${ruby("色", "いろ")}に ぬろう。</p>
      ${renderMailbox(body, flower)}
      <p class="shop-opened">${ruby("隣", "となり")}の お${ruby("店", "みせ")}が ${ruby("開", "ひら")}いたよ。${ruby("地図", "ちず")}から ${ruby("行", "い")}ってみよう。</p>`;
  }

  if (progress.painterPreview) {
    title.innerHTML = `${ruby("隣", "となり")}の お${ruby("店", "みせ")}`;
    return `<div class="shop-sign">
      <p>ペンキやさんが ここに ${ruby("来", "く")}るよ。</p>
      <p>10${ruby("級", "きゅう")}の しるしを もらったら、9${ruby("級", "きゅう")}の お${ruby("店", "みせ")}が ${ruby("開", "ひら")}くよ。</p>
      </div><div class="choices single"><button type="button" data-action="preview">ポストに ${ruby("戻", "もど")}る</button></div>`;
  }

  title.innerHTML = `${ruby("家", "うち")}の ポスト`;
  const { body, flower } = progress.mailbox;
  return `<p class="intro">おうちの ポストを ${ruby("好", "す")}きな ${ruby("色", "いろ")}に ぬろう。</p>
    ${renderMailbox(body, flower)}
    <div class="choices single"><button type="button" data-action="preview">${ruby("隣", "となり")}の お${ruby("店", "みせ")}を ${ruby("見", "み")}る</button></div>`;
}

function renderReview(): string {
  const id = progress.activeReview;
  if (!id) {
    title.innerHTML = `${ruby("言葉", "ことば")}の メモ`;
    return `<p class="after-action">${ruby("今日", "きょう")}の メモは おしまい。また ${ruby("見", "み")}に ${ruby("来", "こ")}よう。</p>`;
  }
  const scene = scenes[id];
  return "order" in scene ? renderOrder(progress.reviewPaint) : choiceButtons(scene.actions);
}

function render(): void {
  renderView();
  neighborhood.refreshNotebook();
  maskChrome();
}

function renderView(): void {
  const step = replayingMoveIn ? null : onboardingStep(progress, chapters, noneOwned);
  const naming = step === "name" || step === "grade";
  if (naming) {
    for (const section of [moveIn, map, toolbar, lane, desk, trialSection, restart, advanceDay, previewChapter, previewPicker]) section.hidden = true;
    if (step !== shownOnboarding) onboarding.render(step);
    shownOnboarding = step;
    return;
  }
  // Whoever moved past onboarding (this tab's commit, another tab's save, a replay), the section is emptied (B1).
  onboarding.hide();
  shownOnboarding = null;
  const opening = !progress.introSeen || replayingMoveIn;
  const conversationReplay = greetingReplay !== null || teacherReplay;
  const onMap = !conversationReplay && (progress.mapOpen || !canVisit(progress.place, progress, chapter()));
  // The 先生 replay shows the desk without touching `progress.place`.
  const brushing = teacherReplay || (!onMap && !conversationReplay && progress.place === "brush");
  const trialing = !onMap && !conversationReplay && progress.place === "trial";
  const { garden } = progress;
  if (onMap || conversationReplay || progress.place !== "garden") gardenView.leave();
  if (riverShown && (onMap || conversationReplay || progress.place !== "river")) { riverView.stop(); riverShown = false; }
  const id = onMap || conversationReplay ? null : activeScene();
  const dryReview = id === "reviewDry" ||
    (!onMap && progress.place === "review" && !id && progress.evidence.reviewDry?.day === day);
  const rainy = !dryReview && (
    gardenRain(progress, day) || id === "parkClosed" || id === "parkInside"
    || id === "reviewWet" || id === "reviewParkClosed" || id === "reviewParkInside"
  );

  moveIn.hidden = !opening;
  map.hidden = opening || !onMap;
  toolbar.hidden = opening || onMap;
  lane.hidden = opening || onMap || brushing || trialing;
  desk.hidden = opening || !brushing;
  trialSection.hidden = opening || !trialing;
  backToMap.innerHTML = conversationReplay ? `‹ ${ruby("戻", "もど")}る` : `‹ ${ruby("地図", "ちず")}へ`;
  toolbarNotebook.hidden = conversationReplay;
  restart.hidden = opening || conversationReplay || !progress.street.metMugi || brushing || trialing;
  advanceDay.hidden = opening || conversationReplay || !testEnabled;
  previewPicker.hidden = opening || conversationReplay || !testEnabled || !params.has("picker");
  previewChapter.hidden = opening || conversationReplay || !testEnabled || progress.chapter === "9";
  previewChapter.innerHTML = `テスト：${gradeLabel(previewRank ? "10" : "9")}の${ruby("地図", "ちず")}`;

  if (opening) {
    moveInLineEl.innerHTML = moveInLine(progress);
    moveInStage.setAttribute("aria-label", moveInStageLabel(progress));
    continueMoveIn.innerHTML = replayingMoveIn ? `${ruby("戻", "もど")}る` : `${gardenTitle}へ`;
    return;
  }
  if (onMap) {
    neighborhood.renderMap(previewRank, rainy);
    return;
  }
  if (brushing) {
    shujiView.render();
    return;
  }
  if (trialing) {
    trialView.render();
    return;
  }

  if (greetingReplay !== null) {
    neighborhood.renderPlace("garden", rainy);
    renderNote(null);
    title.innerHTML = `むぎとの ${ruby("出会", "であ")}い`;
    actions.innerHTML = greetingCard(greetingReplay, true, pupName(progress));
    return;
  }

  neighborhood.renderPlace(progress.place, rainy);
  // Mugi's planting note shows from the packet choice until the opening plant is watered (design §4.4 step 2).
  renderNote(id ?? (progress.place === "garden" && garden.opening === "planting" ? "plant" : null));
  if (id) title.innerHTML = scenes[id].title;

  switch (progress.place) {
    case "garden": gardenView.refresh(); break; // keeps the board's status line element across renders
    case "park": actions.innerHTML = renderPark(id); break;
    case "paint": actions.innerHTML = renderPaint(id); break;
    case "pond":
      title.innerHTML = placeLabel("pond");
      actions.innerHTML = `<p class="intro">ちゃぷん。${ruby("池", "いけ")}の ${ruby("葉", "は")}っぱが ゆれている。</p>`;
      break;
    case "studio":
      title.innerHTML = placeLabel("studio");
      actions.innerHTML = (progress.homeDoor === null
        ? `<p class="painter-line"><span class="painter-name">ペンキやさん</span>「${ruby("隣", "となり")}に ${ruby("引", "ひ")}っ${ruby("越", "こ")}して きたよ！ ${ruby("最初", "さいしょ")}の お${ruby("仕事", "しごと")}は、きみの ${ruby("家", "いえ")}の ${ruby("戸", "と")}だね。」</p>` : "")
        + renderStudioDoor(progress.homeDoor, progress.homeDoor !== null);
      break;
    case "review": actions.innerHTML = renderReview(); break;
    case "brush": case "trial": break; // drawn by their own views above
    case "river":
      title.innerHTML = placeLabel("river");
      // After renderPlace, so #river-scene exists. The first draw of an arrival narrates; later ones only redraw.
      if (riverShown) riverView.refresh(); else { riverShown = true; riverView.render(); }
      break;
    default: return assertNever(progress.place);
  }
}

/** Opens a place. The 習字 desk opens `target` (default: おけいこ on the next card) in the same single save. */
function goTo(place: Place, target: MinigameTarget = "study"): void {
  if (!canVisit(place, progress, chapter())) return;
  if (place === "review") {
    progress.activeReview = nextReview(progress, day);
    if (!progress.activeReview) return;
  }
  if (place !== progress.place) progress.painterPreview = false;
  speechSound.stop();
  progress.place = place;
  progress.mapOpen = false;
  feedback.textContent = "";
  neighborhood.speak("");
  showGloss();
  if (place === "brush") shujiView.open(target);
  else persist();
  render();
  const heading = place === "brush" ? desk.querySelector<HTMLElement>("#brush-title")!
    : place === "trial" ? trialSection.querySelector<HTMLElement>("#trial-title")! : title;
  heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

/** Opens the 手帳 quest targets: a place, the 習字 desk (おけいこ or えらんだ 字), the trial intro or run, or the errand's practice. */
function follow(target: QuestTarget): void {
  if ("place" in target) {
    goTo(target.place);
  } else if ("brush" in target) {
    goTo("brush", target.brush === "study" ? "study" : target.brush);
  } else if (target.trial === "run") {
    if (!canVisit("trial", progress, chapter())) return;
    goTo("trial");
    trialView.render(progress.trial?.kind === "trial" ? "auto" : "intro");
  } else {
    if (progress.trial?.kind !== "practice" && !startErrand(progress, day)) return;
    goTo("trial");
    trialView.render("auto");
  }
}

function showMap(): void {
  speechSound.stop();
  if (greetingReplay !== null) {
    greetingReplay = null;
    returnFromReplay();
    return;
  }
  if (teacherReplay) {
    shujiView.stopIntro();
    endTeacherReplay();
    return;
  }
  progress.mapOpen = true;
  persist();
  render();
  mapTitle.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function playSpeaker(speaker: Speaker): void {
  neighborhood.animateSpeaker(speaker);
  if (soundEnabled) void speechSound.play(speaker);
}

function returnFromReplay(): void {
  render();
  const view = map.hidden ? toolbar : map;
  view.querySelector<HTMLElement>("[data-open-notebook]")!.focus({ preventScroll: true });
  window.scrollTo(0, replayScroll);
}

/** The 先生 replay's end (its last page, >> or 戻る): back where the player was, nothing written. */
function endTeacherReplay(): void {
  teacherReplay = false;
  speechSound.stop();
  returnFromReplay();
}

function showGreeting(index: number): void {
  if (greetingReplay !== null) greetingReplay = index;
  else {
    progress.street.greetingLine = index;
    persist();
  }
  neighborhood.speak("");
  render();
  playSpeaker(mugiGreeting[index].speaker);
  const line = actions.querySelector<HTMLButtonElement>('[data-action="dialogue-next"]')!;
  line.focus({ preventScroll: true });
  if (line.getBoundingClientRect().bottom > innerHeight) line.scrollIntoView({ block: "nearest" });
}

function showSeedChoices(): void {
  title.focus({ preventScroll: true });
  const choices = actions.querySelector(".choices");
  if (choices && choices.getBoundingClientRect().bottom > innerHeight) title.scrollIntoView({ block: "start" });
}

function advanceGreeting(skip = false): void {
  const index = greetingReplay ?? progress.street.greetingLine;
  if (index === null) return;
  if (!skip && index < mugiGreeting.length - 1) {
    showGreeting(index + 1);
    return;
  }
  if (greetingReplay !== null) {
    greetingReplay = null;
    speechSound.stop();
    returnFromReplay();
    return;
  }
  progress.street.greetingLine = null;
  progress.street.metMugi = true;
  persist();
  render();
  if (soundEnabled) void speechSound.play("seed");
  showSeedChoices();
}

function talkToMugi(): void {
  const stage = progress.garden.opening;
  if (greetingReplay !== null || progress.street.greetingLine !== null) {
    advanceGreeting();
    return;
  }
  if (stage === "choose") {
    if (progress.street.metMugi) showSeedChoices();
    else showGreeting(0);
    return;
  }
  const replies = {
    planting: `「${ruby("種", "たね")}の ${ruby("袋", "ふくろ")}に メモを ${ruby("書", "か")}いておいたよ。」`,
    planted: `「${ruby("次", "つぎ")}の ${ruby("日", "ひ")}に、${ruby("畑", "はたけ")}を のぞいてね。」`,
    sprout: `「じょうろに ${ruby("新", "あたら")}しい メモを ${ruby("結", "むす")}んでおいたよ。」`,
    delivered: `「${ruby("苗", "なえ")}を ${ruby("届", "とど")}けてくれて、ありがとう。」`,
  };
  neighborhood.speak(replies[stage]);
  playSpeaker("mugi");
}

function complete(id: SceneId, message: string): void {
  finishScene(progress, id, day);
  // The painter's thanks (step 20): the seeds arrive with the order that earned them, in the same save.
  const thanks = id === "paint" && progress.place === "paint" ? grant(progress, "quest:paint", day) : null;
  recordSceneExposure(progress.learning, id, day);
  neighborhood.speak("");
  if (progress.place === "review") {
    progress.activeReview = null;
    progress.lastReviewDay = day;
    progress.reviewPaint = { door: null, flower: null, count: null };
  }
  persist();
  render();
  feedback.innerHTML = message + (thanks ? ` ${grantCardHtml(thanks)}` : "");
  title.focus({ preventScroll: true });
}

function retry(id: SceneId, message: string): void {
  markAttempt(progress, id, "retried");
  persist();
  feedback.innerHTML = message;
}

function handleSceneAction(action: string, id: SceneId): void {
  const scene = scenes[id];
  if (!(scene.actions as readonly string[]).includes(action)) return;

  if ("order" in scene) {
    const paint = id === "paint" ? progress.paint : progress.reviewPaint;
    if (paint.door !== scene.order.door || paint.flower !== scene.order.flower || paint.count !== scene.order.count) {
      retry(id, `お${ruby("願", "ねが")}いの メモを もう ${ruby("一度", "いちど")} ${ruby("見", "み")}て、${ruby("色", "いろ")}と ${ruby("数", "かず")}を ${ruby("確", "たし")}かめよう。`);
    } else {
      complete(id, id === "paint" ? `ぴったり！ ペンキを ${ruby("分", "わ")}けて もらったよ。` : `お${ruby("願", "ねが")}い どおりに ぬれたよ。`);
    }
    return;
  }

  if (action !== scene.answer) {
    if (id === "parkClosed" || id === "parkInside") retry(id, `お${ruby("知", "し")}らせを もう ${ruby("一度", "いちど")} ${ruby("読", "よ")}んでみよう。`);
    else retry(id, `メモを もう ${ruby("一度", "いちど")} ${ruby("読", "よ")}んでみよう。`);
    return;
  }

  if (id === "parkInside") {
    progress.raincoat = { earned: true, wearing: false };
    complete(id, `みんなに ${ruby("会", "あ")}えたよ。${ruby("黄色", "きいろ")}い レインコートを もらったよ。`);
  } else if (id === "parkClosed") {
    complete(id, "");
  } else if (progress.place === "review") {
    const replies = {
      water: `${ruby("畑", "はたけ")}に ${ruby("水", "みず")}を ${ruby("少", "すこ")}し あげたよ。`,
      leave: `じょうろは ${ruby("置", "お")}いておいたよ。`,
      hall: `みんなに ${ruby("会", "あ")}えたよ。`,
      home: `かごを ${ruby("家", "いえ")}に ${ruby("運", "はこ")}んだよ。`,
    };
    // The dry memo's 「水を やる」 waters the garden too; the wet memo's 「おいておく」 is rain, derived lazily from its evidence.
    if (id === "reviewDry" && action === "water") progress.garden = waterGrowing(progress.garden, day);
    if (action === "water" || action === "leave" || action === "hall" || action === "home") complete(id, replies[action]);
  }
}

function handlePaintSelection(button: HTMLButtonElement, id: SceneId | null): boolean {
  const { door, flower, count, body, decal, homeDoor } = button.dataset;
  if (homeDoor && progress.place === "studio" && canVisit("studio", progress, chapter())) {
    const selected = colors.find((color) => color === homeDoor);
    if (!selected) return false;
    progress.homeDoor = selected;
  } else if (door || flower || count) {
    if (!id || !("order" in scenes[id])) return false;
    const paint = id === "paint" ? progress.paint : progress.reviewPaint;
    if (door) paint.door = door as PaintColor;
    if (flower) paint.flower = flower as PaintColor;
    if (count) paint.count = count === "1" ? 1 : 2;
  } else if ((body || decal) && progress.place === "paint" && progress.evidence.paint && !progress.painterPreview) {
    if (body) progress.mailbox.body = body as PaintColor;
    if (decal) progress.mailbox.flower = decal === "none" ? null : decal as PaintColor;
  } else {
    return false;
  }
  return true;
}

note.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>(".word");
  if (!button || !shownScene) return;
  if (button.getAttribute("aria-expanded") === "true") {
    showGloss();
  } else {
    markAttempt(progress, shownScene, "hinted");
    persist();
    showGloss(button);
  }
});

actions.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!button) return;

  const { action } = button.dataset;
  const id = activeScene();

  if (action === "dialogue-next" || action === "dialogue-skip") {
    advanceGreeting(action === "dialogue-skip");
  } else if (action === "visit-teacher") {
    goTo("brush");
  } else if (progress.place === "garden" && greetingReplay === null && gardenView.handle(action ?? "", button)) {
    // handled by the garden view: packets, cells, board actions, the seed picker and the sprout scene
  } else if (action === "coat" && progress.raincoat.earned) {
    progress.raincoat.wearing = !progress.raincoat.wearing;
    persist();
    render();
    actions.querySelector<HTMLButtonElement>('[data-action="coat"]')!.focus({ preventScroll: true });
  } else if (action === "preview") {
    progress.painterPreview = !progress.painterPreview;
    feedback.textContent = "";
    persist();
    render();
    title.focus({ preventScroll: true });
  } else if (action && id) {
    handleSceneAction(action, id);
  } else if (handlePaintSelection(button, id)) {
    const field = Object.keys(button.dataset)[0];
    const attribute = field === "homeDoor" ? "home-door" : field;
    persist();
    render();
    feedback.textContent = "";
    actions.querySelector<HTMLButtonElement>(`[data-${attribute}="${button.dataset[field]}"]`)!.focus({ preventScroll: true });
  }
});

/** The visit's garden growth (opening promotion, then one stage for each plant watered or rained on): one save for all of it. */
function resumeVisit(): boolean {
  const visit = growOnVisit(progress, day);
  gardenView.noteGrowth(day, visit.cells);
  // What the save already earned but was never paid (step 20): nothing owed means nothing changed and nothing is saved.
  const paid = backPay(progress, day).length > 0;
  if (visit.promoted) return true;
  if (progress.place !== "review" || progress.activeReview) return visit.changed || paid;

  progress.activeReview = nextReview(progress, day);
  return visit.changed || paid || progress.activeReview !== null;
}

function refreshDay(): void {
  const nextDay = clock.today();
  if (nextDay === day) return;
  day = nextDay;
  feedback.textContent = "";
  neighborhood.speak("");
  if (resumeVisit()) persist();
  render();
  if (shop.isOpen()) shop.refresh(); // a new day: the open sheet offers the bag again (step 23b review N3)
}

backToMap.addEventListener("click", showMap);
continueMoveIn.addEventListener("click", () => {
  if (replayingMoveIn) {
    replayingMoveIn = false;
    returnFromReplay();
    return;
  }
  progress.introSeen = true;
  goTo("garden");
});
// 名前を 変える (player-onboarding step 06): 手帳 closes and the name sheet opens as a dialog; focus goes back to the
// 手帳 button that opened it, renamed or not. Follow-up 2026-12-04: a second button beside the 手帳 heading opens the
// same dialog, and the renamed line also shows briefly near the top of the screen, where the player is looking
// (#rename-toast is visual only; #save-status stays the one announcement).
const renameDialog = document.querySelector<HTMLDialogElement>("#rename-dialog")!;
const renameToast = document.querySelector<HTMLElement>("#rename-toast")!;
let renameToastTimer = 0;
function showRenameToast(html: string): void {
  window.clearTimeout(renameToastTimer);
  renameToast.innerHTML = html;
  renameToast.hidden = false;
  maskChrome();
  renameToastTimer = window.setTimeout(() => { renameToast.hidden = true; }, 4000);
}
function openRename(): void {
  const opener = notebookOpener;
  const adoptedBefore = adopted;
  notebook.close();
  onboarding.openRename(renameDialog, (renamed) => {
    maskChrome();
    if (renamed) {
      render();
      // Another tab's newer save replaced ours inside persist(): show that state, not a rename line.
      if (adopted === adoptedBefore) {
        saveStatus.innerHTML = renamedLine(progress);
        showRenameToast(renamedLine(progress));
      }
    }
    (opener?.getClientRects().length ? opener : visibleHeading())?.focus({ preventScroll: true });
  });
}
for (const id of ["#rename-pup", "#rename-pup-quick"]) document.querySelector<HTMLElement>(id)!.addEventListener("click", openRename);
replayMugi.addEventListener("click", () => {
  replayScroll = window.scrollY;
  notebook.close();
  greetingReplay = 0;
  window.scrollTo(0, 0);
  showGreeting(0);
});
replayTeacher.addEventListener("click", () => {
  replayScroll = window.scrollY;
  notebook.close();
  speechSound.stop();
  teacherReplay = true;
  shujiView.replayIntro(endTeacherReplay);
  window.scrollTo(0, 0);
  render();
  desk.querySelector<HTMLElement>("#shuji-intro .dialogue-page")!.focus({ preventScroll: true });
});
replayMoveIn.addEventListener("click", () => {
  replayScroll = window.scrollY;
  notebook.close();
  replayingMoveIn = true;
  render();
  moveInTitle.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
previewChapter.addEventListener("click", () => {
  if (!testEnabled) return;
  previewRank = !previewRank;
  const url = new URL(location.href);
  if (previewRank) url.searchParams.set("rank", "9");
  else url.searchParams.delete("rank");
  history.replaceState(null, "", url);
  showMap();
});
window.addEventListener("pageshow", refreshDay);
window.addEventListener("focus", refreshDay);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) speechSound.stop();
  else refreshDay();
});
window.addEventListener("storage", (event) => {
  if (event.key === furiganaKey) {
    showFurigana = event.newValue !== "off";
    renderFurigana();
  } else if (event.key === soundKey) {
    soundEnabled = event.newValue !== "off";
    renderSound();
  } else if (event.key === playtestClockKey && testEnabled) {
    refreshDay();
  } else if (event.key === progressKey) {
    try {
      day = clock.today();
      const loaded = readSave(localStorage, progressKey, day);
      // Another tab left a value this page cannot use: keep this tab's progress; its next write replaces it (PD5).
      if (loaded.reset) return;
      adoptStored(loaded);
      shop.refresh(); // redraws in the garden; anywhere else the sheet closes
      tackle.refresh(); // redraws at the river; anywhere else the sheet closes
    } catch (error) {
      saveStatus.innerHTML = error instanceof NewerSaveError ? unreadableMessage : saveFailedMessage;
    }
  }
});

// ?playtest&picker: the 級 picker for layout only. A tap says テスト and closes; it never commits or saves.
const pickerPreview = document.querySelector<HTMLDialogElement>("#picker-preview")!;
previewPicker.addEventListener("click", () => {
  // Playtest-only (provisional): the close button is the way out on iOS, which has no Escape.
  pickerPreview.innerHTML = `${pickerHtml(previewChapters.filter((entry) => entry.status === "startable"))}
    <div class="choices single"><button type="button" id="picker-preview-close">テスト：とじる</button></div>`;
  pickerPreview.showModal();
  pickerPreview.querySelector<HTMLElement>("#onboarding-title")?.focus({ preventScroll: true });
});
pickerPreview.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest("button[data-grade]")) saveStatus.textContent = "テスト";
  else if (!target.closest("#picker-preview-close")) return;
  pickerPreview.close();
  pickerPreview.innerHTML = "";
  previewPicker.focus({ preventScroll: true });
});
pickerPreview.addEventListener("cancel", () => { pickerPreview.innerHTML = ""; });

advanceDay.addEventListener("click", () => {
  clock.advance();
  refreshDay();
  if (!progress.mapOpen && progress.place === "garden") title.focus({ preventScroll: true });
});

furiganaButton.addEventListener("click", () => {
  showFurigana = !showFurigana;
  renderFurigana();
  try {
    localStorage.setItem(furiganaKey, showFurigana ? "on" : "off");
  } catch {
    saveStatus.innerHTML = `ふりがなの ${ruby("設定", "せってい")}を ${ruby("記録", "きろく")} できなかったよ。`;
  }
});

sound.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  renderSound();
  try {
    localStorage.setItem(soundKey, soundEnabled ? "on" : "off");
  } catch {
    saveStatus.innerHTML = `${ruby("音", "おと")}の ${ruby("設定", "せってい")}を ${ruby("記録", "きろく")} できなかったよ。`;
  }
});

restart.addEventListener("click", () => {
  if (!window.confirm("いまの きろくを けして、はじめから あそぶ？")) return;
  progress = newProgress(day, randomSeed());
  feedback.textContent = "";
  showGloss();
  persist(true);
  render();
  (onboardingSection.hidden ? moveInTitle : onboardingSection.querySelector<HTMLElement>("#onboarding-title"))
    ?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

renderFurigana();
renderSound();
const resumed = resumeVisit();
if (trialReset) persistTrialReset();
else if (resumed) persist();
render();
