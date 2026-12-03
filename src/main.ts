import "./style.css";
import flowerSprout from "./assets/sprites/sprout_flower.png";
import komatsunaSprout from "./assets/sprites/sprout_komatsuna.png";
import flowerGift from "./assets/sprites/gift_flower.png";
import komatsunaGift from "./assets/sprites/gift_komatsuna.png";
import coatPup from "./assets/sprites/pup_raincoat.png";
import { createChromeMask } from "./chrome-mask";
import { makeClock, playtestClockKey, readClockOffset } from "./clock";
import { greetingCard, mugiGreeting } from "./dialogue";
import type { Speaker } from "./dialogue";
import { cueIfSound, makeDialogueSound } from "./dialogue-sound";
import { tendGarden } from "./garden";
import type { Seed } from "./garden";
import { recordSceneExposure } from "./learning";
import { shuji } from "./minigames/shuji";
import type { MinigameTarget } from "./minigames/types";
import type { Kanji10 } from "./curriculum";
import { mountNeighborhood, rankLabel } from "./neighborhood";
import { renderMailbox, renderOrder, renderStudioDoor } from "./paint";
import {
  backupUnreadableSave, finishScene, markAttempt, newProgress, nextReview, playtestSaveKey, promoteGarden, readProgress, readSave, saveKey,
  saveUnlessBehind, writeProgress,
} from "./progress";
import type { Place, Progress } from "./progress";
import { hints } from "./reading";
import type { Hint } from "./reading";
import { colors, ruby, scenes } from "./scenes";
import type { ChoiceAction, PaintColor, SceneId } from "./scenes";
import { packets } from "./seed-packet";
import { canVisit, parkScene } from "./street";
import { startErrand } from "./trial";
import type { QuestTarget } from "./quests";
import { mountTrial } from "./trial-view";

const lane = document.querySelector<HTMLElement>("#lane-view")!;
const map = document.querySelector<HTMLElement>("#map-view")!;
const mapTitle = document.querySelector<HTMLElement>("#map-title")!;
const moveIn = document.querySelector<HTMLElement>("#move-in")!;
const moveInTitle = document.querySelector<HTMLElement>("#move-in-title")!;
const continueMoveIn = document.querySelector<HTMLButtonElement>("#move-in-continue")!;
const replayMoveIn = document.querySelector<HTMLButtonElement>("#replay-move-in")!;
const replayMugi = document.querySelector<HTMLButtonElement>("#replay-mugi")!;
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
const previewChapter = document.querySelector<HTMLButtonElement>("#preview-chapter")!;
const desk = document.querySelector<HTMLElement>("#brush-desk")!;
const trialSection = document.querySelector<HTMLElement>("#trial-view")!;
const furiganaKey = "kanji-no-sanpo:furigana";
const soundKey = "kanji-no-sanpo:sound";

const params = new URLSearchParams(location.search);
const testEnabled = params.has("playtest");
let previewRank = testEnabled && params.get("rank") === "9";
const unreadableMessage = "きろくを よめなかったよ。まえの きろくは のこして あるよ。";
const trialResetMessage = "おためしを はじめから にしたよ。";
const progressKey = testEnabled ? playtestSaveKey : saveKey;
const clock = makeClock(testEnabled);
let day = clock.today();
let progress = newProgress(day);
let showFurigana = true;
let soundEnabled = true;
let replayingMoveIn = false;
let greetingReplay: number | null = null;
let replayScroll = 0;

let trialReset = false;
try {
  ({ progress, trialReset } = readSave(localStorage, progressKey, day));
  // The first phone preview kept its clock in the tab and shared the original save key.
  if (testEnabled && localStorage.getItem(progressKey) === null && readClockOffset(localStorage) === null) {
    const earlierDays = readClockOffset(sessionStorage);
    if (earlierDays) {
      progress = readProgress(localStorage, saveKey, day + earlierDays);
      writeProgress(localStorage, progressKey, progress);
      clock.advance(earlierDays);
      day = clock.today();
    }
  }
  showSaveStatus();
} catch {
  backupUnreadableSave(localStorage, progressKey);
  saveStatus.textContent = unreadableMessage;
}
try {
  showFurigana = localStorage.getItem(furiganaKey) !== "off";
  soundEnabled = localStorage.getItem(soundKey) !== "off";
} catch {
  // The default stays available when the browser blocks storage.
}

const chapter = () => previewRank ? 9 : progress.chapter;
// Step 06 (PD25): while a write answer is hidden, the masthead and toolbar show its kanji as kana (e.g. 「おと あり」).
const chromeMask = createChromeMask(() => [document.querySelector(".masthead")!, toolbar, notebook, document.querySelector("#credits")!]);
let chromeTarget: Kanji10 | null = null;
/** Masks the chrome only while the desk is on screen, so leaving the desk restores it. */
const maskChrome = () => chromeMask(desk.hidden ? null : chromeTarget);
const shujiView = shuji.mount(desk, {
  current: () => progress, persist: () => persist(), leave: showMap, day: () => day, playtest: testEnabled,
  maskChrome: (target) => { chromeTarget = target; maskChrome(); },
  cue: (name) => cueIfSound(soundEnabled, (cue) => speechSound.play(cue), name),
  // Step 12: `neighborhood` is created after the adapter, so pass a closure. The panel names 雨・土・水, so mask it too.
  credits: () => { neighborhood.openCredits(); maskChrome(); },
});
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
    showMap();
  },
  day: () => day,
  soundOn: () => soundEnabled,
  brush: (character, mode) => { follow({ brush: { focus: character, mode } }); },
});
const neighborhood = mountNeighborhood(() => progress, chapter, persist, goTo, follow, talkToMugi, () => day, testEnabled);
// The 手帳 re-renders when it opens (and its playtest map when toggled): mask it again while a write answer is hidden
// (PD25). These listeners run after the neighborhood's own, which were added first.
for (const opener of document.querySelectorAll("[data-open-notebook]")) opener.addEventListener("click", () => maskChrome());
notebook.addEventListener("click", () => maskChrome());
const speechSound = makeDialogueSound();
const sprouts = { flower: flowerSprout, komatsuna: komatsunaSprout };
const gifts = { flower: flowerGift, komatsuna: komatsunaGift };
const puddleMessage = "あっ、みずたまり！ メモの おやすみを たしかめよう。";
const gardenTitle = `むぎの${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての${ruby("畑", "はたけ")}`;
const seedLabels = { flower: ruby("花", "はな"), komatsuna: ruby("小松菜", "こまつな") };
const actionLabels: Record<ChoiceAction, string> = {
  cover: `${ruby("土", "つち")}を かぶせる`,
  water: `${ruby("水", "みず")}を やる`,
  deliver: `むぎに <span class="note-phrase">${ruby("苗", "なえ")}を${ruby("届", "とど")}ける</span>`,
  gate: `${ruby("門", "もん")}で${ruby("待", "ま")}つ`,
  home: `かごを${ruby("持", "も")}って${ruby("帰", "かえ")}る`,
  hall: `${ruby("集会所", "しゅうかいじょ")}へ${ruby("行", "い")}く`,
  leave: "じょうろを おいておく",
};

let shownScene: SceneId | null = null;
let soilSwipe: { pointer: number; x: number; y: number } | undefined;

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
  saveStatus.textContent = progress.garden.stage === "choose" ? "" : "つづきから あそべるよ。";
}

// Content changed under an active trial run: save the sanitized progress once so the message does not recur.
// The message replaces the status only after a successful save, so it never hides 「きろく できなかったよ。」.
function persistTrialReset(): void {
  if (persist()) saveStatus.textContent = trialResetMessage;
}

/**
 * Saves progress and shows the save status. Returns false when the save failed. Storage is re-read first: when another
 * tab already saved further progress (a badge, a finished run, more answers), this tab adopts that save instead of
 * overwriting it. `force` skips that check for a deliberate restart.
 */
function persist(force = false): boolean {
  try {
    if (force) writeProgress(localStorage, progressKey, progress);
    else {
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
  } catch {
    saveStatus.textContent = "きろく できなかったよ。";
    return false;
  }
}

/** Replaces this tab's progress with a save read from storage and clears transient messages. */
function adopt(next: Progress): void {
  progress = next;
  showSaveStatus();
  feedback.textContent = "";
  neighborhood.speak("");
  showGloss();
}

function activeScene(): SceneId | null {
  switch (progress.place) {
    case "garden":
      if (progress.garden.stage === "seeds" || progress.garden.stage === "covered") return "plant";
      return progress.garden.stage === "sprout" ? "sprout" : null;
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
      return null;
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
    meaning.textContent = hints[word].meaning;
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

function plotArt(seed: Seed, stage: string): string {
  const art = stage === "delivered" ? gifts[seed] : stage === "sprout" ? sprouts[seed] : packets[seed].art;
  const alt = stage === "sprout" ? `${packets[seed].label}の め` : "";
  return `<img src="${art}" width="40" height="40" alt="${alt}">`;
}

function renderGarden(): string {
  const { garden } = progress;

  if (garden.stage === "choose") {
    if (!progress.street.metMugi) {
      title.innerHTML = gardenTitle;
      return progress.street.greetingLine === null
        ? `<p class="intro">むぎをタップして${ruby("話", "はな")}そう。</p>`
        : greetingCard(progress.street.greetingLine, false);
    }
    title.innerHTML = `むぎの${ruby("種", "たね")}`;
    return `<div class="choices">
        ${(["flower", "komatsuna"] as const).map((seed) => `
          <button class="seed" data-seed="${seed}" type="button">
            <img src="${packets[seed].art}" width="48" height="48" alt="">
            <strong>${seedLabels[seed]}</strong>
          </button>`).join("")}
      </div>`;
  }

  const { seed, stage } = garden;
  const puddle = stage === "sprout" && progress.attempts.sprout?.retried === true;
  const messages = {
    seeds: "たねを はたけに おいたよ。",
    covered: "たねに つちを かぶせたよ。",
    planted: `${packets[seed].label}の たねを うえたよ。むぎが にっこり。`,
    sprout: puddle ? puddleMessage : `${packets[seed].label}の めが でたよ。`,
    delivered: seed === "flower"
      ? "むぎに なえを とどけたよ。はなが さいたら、まちに わけようね。"
      : "むぎに なえを とどけたよ。こまつなを そだてて、おすそわけしようね。",
  };
  if (stage === "planted" || stage === "delivered") title.innerHTML = firstGardenTitle;
  const art = stage === "sprout" ? `<span class="plot-sprout">${plotArt(seed, stage)}</span>` : plotArt(seed, stage);
  const plot = `<div id="plot" class="plot" data-stage="${stage}" ${puddle ? "data-wet" : ""} role="status">
    ${art}<p id="plot-message">${messages[stage]}</p>
  </div>`;
  if (stage === "sprout") return plot + choiceButtons(scenes.sprout.actions);

  return `${stage === "seeds" || stage === "covered" ? choiceButtons(["cover", "water"], stage === "covered" ? "cover" : undefined) : ""}
    ${plot}
    ${stage === "planted" ? `<div class="teacher-invite">
      <p>せんせい「あら。${ruby("雨", "あめ")}の${ruby("字", "じ")}に、ほんとの${ruby("雨", "あめ")}。」</p>
      <button type="button" class="quiet-button" data-action="visit-teacher">${ruby("習字", "しゅうじ")}をのぞく</button>
    </div><p class="after-action">つぎの ひに、はたけを のぞいてみよう。</p>` : ""}`;
}

function choiceButtons(choices: readonly ChoiceAction[], disabled?: ChoiceAction): string {
  return `<div class="choices">${choices.map((action) =>
    `<button type="button" data-action="${action}" ${action === disabled ? "disabled" : ""}>${actionLabels[action]}</button>`,
  ).join("")}</div>`;
}

function renderPark(id: SceneId | null): string {
  if (id === "parkClosed" || id === "parkInside") return choiceButtons(scenes[id].actions);

  if (progress.raincoat.earned) {
    title.innerHTML = `${ruby("黄色", "きいろ")}いレインコート`;
    const wearing = progress.raincoat.wearing;
    return `<div class="plot prize"><img width="72" height="72" src="${coatPup}" alt="">
      <p>${wearing ? "レインコートを きたよ。" : "こうえんで レインコートを もらったよ。"}</p></div>
      <div class="choices single"><button type="button" data-action="coat" aria-pressed="${wearing}">
        ${wearing ? "レインコートを ぬぐ" : "レインコートを きる"}</button></div>`;
  }

  title.innerHTML = ruby("公園", "こうえん");
  return '<p class="after-action">かごを いえに はこんだよ。つぎの ひに、また おしらせを みに こよう。</p>';
}

function renderPaint(id: SceneId | null): string {
  if (id === "paint") return renderOrder(progress.paint);

  if (chapter() <= 9) {
    title.innerHTML = `${ruby("家", "うち")}のポスト`;
    const { body, flower } = progress.mailbox;
    return `<p class="intro">おうちの ポストを すきな いろに ぬろう。</p>
      ${renderMailbox(body, flower)}
      <p class="shop-opened">となりの おみせが ひらいたよ。${ruby("地図", "ちず")}から いってみよう。</p>`;
  }

  if (progress.painterPreview) {
    title.innerHTML = `${ruby("隣", "となり")}のお${ruby("店", "みせ")}`;
    return `<div class="shop-sign">
      <p>ペンキやさんが ここに くるよ。</p>
      <p>10${ruby("級", "きゅう")}の しるしを もらったら、9${ruby("級", "きゅう")}の おみせが ひらくよ。</p>
      </div><div class="choices single"><button type="button" data-action="preview">ポストに もどる</button></div>`;
  }

  title.innerHTML = `${ruby("家", "うち")}のポスト`;
  const { body, flower } = progress.mailbox;
  return `<p class="intro">おうちの ポストを すきな いろに ぬろう。</p>
    ${renderMailbox(body, flower)}
    <div class="choices single"><button type="button" data-action="preview">となりの おみせを みる</button></div>`;
}

function renderReview(): string {
  const id = progress.activeReview;
  if (!id) {
    title.innerHTML = `${ruby("言葉", "ことば")}のメモ`;
    return '<p class="after-action">きょうの メモは おしまい。また みに こよう。</p>';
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
  const opening = !progress.introSeen || replayingMoveIn;
  const conversationReplay = greetingReplay !== null;
  const onMap = !conversationReplay && (progress.mapOpen || !canVisit(progress.place, progress, chapter()));
  const brushing = !onMap && !conversationReplay && progress.place === "brush";
  const trialing = !onMap && !conversationReplay && progress.place === "trial";
  const { garden } = progress;
  const id = onMap || conversationReplay ? null : activeScene();
  const dryReview = id === "reviewDry" ||
    (!onMap && progress.place === "review" && !id && progress.evidence.reviewDry?.day === day);
  const rainy = !dryReview && (
    garden.stage === "sprout" || (garden.stage === "planted" && garden.plantedOn === day)
    || progress.evidence.sprout?.day === day || progress.evidence.parkClosed?.day === day
    || progress.evidence.parkInside?.day === day || id === "parkClosed" || id === "parkInside"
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
  previewChapter.hidden = opening || conversationReplay || !testEnabled || progress.chapter === 9;
  previewChapter.innerHTML = `テスト：${rankLabel(previewRank ? 10 : 9)}の${ruby("地図", "ちず")}`;

  if (opening) {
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
    title.innerHTML = `むぎとの${ruby("出会", "であ")}い`;
    actions.innerHTML = greetingCard(greetingReplay, true);
    return;
  }

  neighborhood.renderPlace(progress.place, rainy);
  renderNote(id);
  if (id) title.innerHTML = scenes[id].title;

  switch (progress.place) {
    case "garden": actions.innerHTML = renderGarden(); break;
    case "park": actions.innerHTML = renderPark(id); break;
    case "paint": actions.innerHTML = renderPaint(id); break;
    case "pond":
      title.innerHTML = `${ruby("池", "いけ")}のほとり`;
      actions.innerHTML = '<p class="intro">ちゃぷん。いけの はっぱが ゆれている。</p>';
      break;
    case "studio":
      title.innerHTML = `ペンキ${ruby("工房", "こうぼう")}`;
      actions.innerHTML = (progress.homeDoor === null
        ? `<p class="painter-line"><span class="painter-name">ペンキやさん</span>「となりに ひっこして きたよ！ さいしょの おしごとは、きみの いえの ${ruby("戸", "と")}だね。」</p>` : "")
        + renderStudioDoor(progress.homeDoor, progress.homeDoor !== null);
      break;
    case "review": actions.innerHTML = renderReview(); break;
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
  const { stage } = progress.garden;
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
    seeds: "「たねの ふくろに メモを かいておいたよ。」",
    covered: "「たねの ふくろに メモを かいておいたよ。」",
    planted: "「つぎの ひに、はたけを のぞいてね。」",
    sprout: "「じょうろに あたらしい メモを むすんでおいたよ。」",
    delivered: "「なえを とどけてくれて、ありがとう。」",
  };
  neighborhood.speak(replies[stage]);
  playSpeaker("mugi");
}

function complete(id: SceneId, message: string): void {
  finishScene(progress, id, day);
  recordSceneExposure(progress.learning, id, day);
  neighborhood.speak("");
  if (progress.place === "review") {
    progress.activeReview = null;
    progress.lastReviewDay = day;
    progress.reviewPaint = { door: null, flower: null, count: null };
  }
  persist();
  render();
  feedback.textContent = message;
  title.focus({ preventScroll: true });
}

function retry(id: SceneId, message: string): void {
  markAttempt(progress, id, "retried");
  persist();
  feedback.textContent = message;
}

function waterSprout(): void {
  markAttempt(progress, "sprout", "retried");
  persist();
  renderNote("sprout");
  const plot = actions.querySelector<HTMLElement>("#plot")!;
  plot.setAttribute("data-wet", "");
  plot.querySelector("#plot-message")!.textContent = puddleMessage;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    plot.querySelector(".plot-sprout")!.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.14)", offset: 0.35 }, { transform: "scale(1)" }],
      { duration: 360, easing: "ease-out" },
    );
  }
}

function handleSceneAction(action: string, id: SceneId): void {
  const scene = scenes[id];
  if (!(scene.actions as readonly string[]).includes(action)) return;

  if (id === "plant" && (action === "water" || action === "cover")) {
    const garden = tendGarden(progress.garden, action, day);
    if (garden === progress.garden) {
      markAttempt(progress, id, "retried");
      persist();
      document.querySelector("#plot-message")!.textContent = "たねが ういてきた！ むぎが つちを よせてくれたよ。";
    } else {
      progress.garden = garden;
      if (garden.stage === "planted") {
        complete(id, "");
      } else {
        persist();
        render();
        actions.querySelector<HTMLButtonElement>('[data-action="water"]')!.focus({ preventScroll: true });
      }
    }
    return;
  }

  if ("order" in scene) {
    const paint = id === "paint" ? progress.paint : progress.reviewPaint;
    if (paint.door !== scene.order.door || paint.flower !== scene.order.flower || paint.count !== scene.order.count) {
      retry(id, "おねがいの メモを もういちど みて、いろと かずを たしかめよう。");
    } else {
      complete(id, id === "paint" ? "ぴったり！ ペンキを わけて もらったよ。" : "おねがい どおりに ぬれたよ。");
    }
    return;
  }

  if (action !== scene.answer) {
    if (id === "sprout") waterSprout();
    else if (id === "parkClosed" || id === "parkInside") retry(id, "おしらせを もういちど よんでみよう。");
    else retry(id, "メモを もういちど よんでみよう。");
    return;
  }

  if (id === "sprout" && progress.garden.stage === "sprout") {
    progress.garden = { stage: "delivered", seed: progress.garden.seed };
    complete(id, "");
  } else if (id === "parkInside") {
    progress.raincoat = { earned: true, wearing: false };
    complete(id, "みんなに あえたよ。きいろい レインコートを もらったよ。");
  } else if (id === "parkClosed") {
    complete(id, "");
  } else if (progress.place === "review") {
    const replies = {
      water: "はたけに みずを すこし あげたよ。",
      leave: "じょうろは おいておいたよ。",
      hall: "みんなに あえたよ。",
      home: "かごを いえに はこんだよ。",
    };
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

  const { seed, action } = button.dataset;
  const id = activeScene();

  if (action === "dialogue-next" || action === "dialogue-skip") {
    advanceGreeting(action === "dialogue-skip");
  } else if (action === "visit-teacher") {
    goTo("brush");
  } else if (seed && progress.garden.stage === "choose" && progress.street.metMugi) {
    progress.garden = { stage: "seeds", seed: seed as Seed };
    persist();
    render();
    title.focus({ preventScroll: true });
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

actions.addEventListener("pointerdown", (event) => {
  if (!(event.target as Element).closest('.plot[data-stage="seeds"]') || event.button !== 0) return;
  soilSwipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
  actions.setPointerCapture(event.pointerId);
});
actions.addEventListener("pointerup", (event) => {
  if (soilSwipe?.pointer !== event.pointerId) return;

  const distance = Math.hypot(event.clientX - soilSwipe.x, event.clientY - soilSwipe.y);
  soilSwipe = undefined;
  if (distance >= 24 && progress.garden.stage === "seeds") handleSceneAction("cover", "plant");
});
actions.addEventListener("pointercancel", () => { soilSwipe = undefined; });
actions.addEventListener("lostpointercapture", () => { soilSwipe = undefined; });

function resumeVisit(): boolean {
  if (promoteGarden(progress, day)) return true;
  if (progress.place !== "review" || progress.activeReview) return false;

  progress.activeReview = nextReview(progress, day);
  return progress.activeReview !== null;
}

function refreshDay(): void {
  const nextDay = clock.today();
  if (nextDay === day) return;
  day = nextDay;
  feedback.textContent = "";
  neighborhood.speak("");
  if (resumeVisit()) persist();
  render();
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
replayMugi.addEventListener("click", () => {
  replayScroll = window.scrollY;
  notebook.close();
  greetingReplay = 0;
  window.scrollTo(0, 0);
  showGreeting(0);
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
      adopt(loaded.progress);
      const resumed = resumeVisit();
      if (loaded.trialReset) persistTrialReset();
      else if (resumed) persist();
      render();
    } catch {
      backupUnreadableSave(localStorage, progressKey);
      saveStatus.textContent = unreadableMessage;
    }
  }
});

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
    saveStatus.textContent = "ふりがなの せっていを きろくできなかったよ。";
  }
});

sound.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  renderSound();
  try {
    localStorage.setItem(soundKey, soundEnabled ? "on" : "off");
  } catch {
    saveStatus.textContent = "おとの せっていを きろくできなかったよ。";
  }
});

restart.addEventListener("click", () => {
  if (!window.confirm("いまの きろくを けして、はじめから あそぶ？")) return;
  progress = newProgress(day);
  feedback.textContent = "";
  showGloss();
  persist(true);
  render();
  moveInTitle.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

renderFurigana();
renderSound();
const resumed = resumeVisit();
if (trialReset) persistTrialReset();
else if (resumed) persist();
render();
