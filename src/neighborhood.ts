import "./neighborhood.css";
import mapArt from "./assets/sprites/map_ground.png";
import gardenPin from "./assets/sprites/map_garden.png";
import brushPin from "./assets/sprites/map_brush.png";
import paintPin from "./assets/sprites/map_paint.png";
import parkPin from "./assets/sprites/map_park.png";
import pondPin from "./assets/sprites/map_pond.png";
import studioPin from "./assets/sprites/map_studio.png";
import collarGlint from "./assets/sprites/collar_10__glint.png";
import collarArt from "./assets/sprites/collar_10.png";
import hanamaru from "./assets/sprites/stamp_hanamaru.png";
import worldArt from "./assets/sprites/lane_world.png";
import pup from "./assets/sprites/trainee.png";
import pupTalking from "./assets/sprites/trainee_talk.png";
import hachimakiPup from "./assets/sprites/trainee_hachimaki.png";
import coat from "./assets/sprites/trainee_coat.png";
import coatTalking from "./assets/sprites/trainee_coat_talk.png";
import mugi from "./assets/sprites/mugi.png";
import mugiTalking from "./assets/sprites/mugi_talk.png";
import painter from "./assets/sprites/painter.png";
import daikon from "./assets/sprites/daikon.png";
import frog from "./assets/sprites/pond_frog.png";
import windBell from "./assets/sprites/wind_bell.png";
import sproutFlower from "./assets/sprites/sprout_flower.png";
import sproutKomatsuna from "./assets/sprites/sprout_komatsuna.png";
import flower from "./assets/sprites/gift_flower.png";
import komatsuna from "./assets/sprites/gift_komatsuna.png";
import { paintInk } from "./ink-pad";
import type { Speaker } from "./dialogue";
import { mailboxArt } from "./paint";
import type { Place, Progress } from "./progress";
import { ruby } from "./scenes";
import { canVisit, studioIsNew } from "./street";
import type { Chapter, Discovery } from "./street";

export const rankLabel = (number: Chapter) => `${number}${ruby("級", "きゅう")}`;
export const promise = `いつか、${ruby("漢検", "かんけん")}１${ruby("級", "きゅう")}に${ruby("合格", "ごうかく")}する。`;
export const classroom = ruby("習字教室", "しゅうじきょうしつ");

const pins = {
  garden: { art: gardenPin, label: `むぎの${ruby("畑", "はたけ")}` },
  brush: { art: brushPin, label: classroom },
  paint: { art: paintPin, label: `ペンキの${ruby("屋台", "やたい")}` },
  park: { art: parkPin, label: ruby("公園", "こうえん") },
  pond: { art: pondPin, label: `${ruby("池", "いけ")}のほとり` },
  studio: { art: studioPin, label: `ペンキ${ruby("工房", "こうぼう")}` },
} as const;
type Pin = keyof typeof pins;
const pinIds = Object.keys(pins) as Pin[];

const keepsakes: Record<Discovery, { art: string; name: string; line: string }> = {
  daikon: { art: daikon, name: "だいこん", line: "「みつかった？ これは むぎの おひるの ぶん。」" },
  frog: { art: frog, name: "いけの かえる", line: "「ケロッ。ここ、ぼくの おきにいり。」" },
};

const rain = Array.from({ length: 20 }, (_, i) =>
  `<span style="--left:${i * 37 % 100}%;--top:${(i * 29 + 6) % 100}%;--delay:-${i * 43 % 710}ms"></span>`).join("");

function image(art: string, className = ""): string {
  return `<img src="${art}" class="${className}" alt="" draggable="false">`;
}

/** The 花丸 stamp for the 手帳 rank block (step 13 places it). */
export function collarStamp(): string {
  return `<img src="${hanamaru}" class="collar-stamp" alt="10きゅうの しるし" draggable="false">`;
}

function portrait(speaker: Speaker, resting: string, talking: string, overlay = ""): string {
  return `<span class="speaker-portrait" data-portrait="${speaker}">${image(resting)}${image(talking, "talking-frame")}${overlay}</span>`;
}

export function mountNeighborhood(
  current: () => Progress,
  chapter: () => Chapter,
  persist: () => void,
  visit: (place: Place) => void,
  reviewAvailable: () => boolean,
  talkToMugi: () => void,
) {
  const map = document.querySelector<HTMLElement>("#map-pins")!;
  const stage = document.querySelector<HTMLElement>("#destination-art")!;
  const say = document.querySelector<HTMLElement>("#street-say")!;
  const rank = document.querySelector<HTMLElement>("#map-rank")!;
  const notebook = document.querySelector<HTMLDialogElement>("#notebook")!;
  const notebookRank = notebook.querySelector<HTMLElement>("#notebook-rank")!;
  const practice = notebook.querySelector<HTMLButtonElement>("#notebook-practice")!;
  const greetingReplay = notebook.querySelector<HTMLButtonElement>("#replay-mugi")!;
  const found = notebook.querySelector<HTMLElement>("#notebook-discoveries")!;
  const arrival = document.querySelector<HTMLElement>("#move-in-stage")!;

  map.style.setProperty("--map-art", `url("${mapArt}")`);
  stage.style.setProperty("--street-art", `url("${worldArt}")`);
  arrival.style.setProperty("--street-art", `url("${worldArt}")`);
  arrival.innerHTML = `<div class="move-in-actor">${image(hachimakiPup, "move-in-pup")}<span class="move-in-box"></span></div>`;
  document.querySelector("#move-in-promise")!.innerHTML = `「${promise}」`;
  map.innerHTML = `<span class="map-glints" aria-hidden="true"><i></i><i></i><i></i></span>
    ${pinIds.map((id) => {
      const { art, label } = pins[id];
      return `<button type="button" class="map-pin" data-place="${id}">
        <span class="pin-illustration">${image(art)}</span>${id === "studio" ? '<span class="pin-new" aria-hidden="true">あたらしい</span>' : ""}
        <span class="pin-label">${label}<span aria-hidden="true" class="pin-next">›</span></span>
      </button>`;
    }).join("")}`;
  const buttons = map.querySelectorAll<HTMLButtonElement>(".map-pin");

  function renderMap(preview: boolean, rainy: boolean): void {
    const state = current();
    rank.innerHTML = `${preview ? '<span class="map-test">テスト</span>' : ""}${rankLabel(chapter())}`;
    map.dataset.weather = rainy ? "rain" : "clear";
    for (const button of buttons) {
      const place = button.dataset.place as Pin;
      button.hidden = !canVisit(place, state, chapter());
      if (place === "studio") button.toggleAttribute("data-new", studioIsNew(state));
      button.classList.toggle("has-letter", place === "garden" && state.garden.stage === "sprout");
    }
  }

  function discovery(id: Discovery): string {
    const { art, name } = keepsakes[id];
    return `<button type="button" class="scene-discovery" data-discover="${id}" aria-label="${name}">${image(art)}</button>`;
  }

  function renderPlace(place: Place, rainy: boolean): void {
    const state = current();
    const { garden } = state;
    const pupArt = state.raincoat.wearing ? coat : pup;
    const pupMouth = state.raincoat.wearing ? coatTalking : pupTalking;
    const collared = !!state.badges["collar-10"];
    const collar = collared ? `<span class="pup-collar" aria-hidden="true">${image(collarArt)}${image(collarGlint, "collar-glint")}</span>` : "";
    const avatar = `<span class="scene-pup ${state.raincoat.wearing ? "coat-badge" : ""} ${collared ? "has-collar" : ""}">${place === "garden"
      ? portrait("pup", pupArt, pupMouth, collar) : image(pupArt) + collar}</span>`;
    const hanging = state.brush.sheets.find(({ id }) => id === state.brush.hanging);
    let props = "";
    switch (place) {
      case "garden": {
        const crop = garden.stage === "sprout" || garden.stage === "delivered"
          ? image(garden.seed === "flower" ? (garden.stage === "sprout" ? sproutFlower : flower)
            : (garden.stage === "sprout" ? sproutKomatsuna : komatsuna), "scene-crop") : "";
        const post = state.evidence.paint ? mailboxArt(state.mailbox.body, state.mailbox.flower) : mailboxArt("red", null);
        const door = state.homeDoor ? `<span class="scene-door" data-color="${state.homeDoor}" aria-hidden="true"></span>` : "";
        props = `<button type="button" class="scene-mugi" data-talk-mugi aria-label="むぎと話す">
          ${portrait("mugi", mugi, mugiTalking)}<span class="mugi-label">むぎ</span>
          ${!state.street.metMugi ? '<span class="mugi-prompt" aria-hidden="true">›</span>' : ""}
        </button>${image(windBell, "scene-chime")}${discovery("daikon")}${crop}${door}
          <span class="scene-post">${post}</span>${hanging ? '<canvas class="scene-sheet" width="84" height="84" role="img" aria-label="かざった しゅうじの かみ"></canvas>' : ""}`;
        break;
      }
      case "paint":
        props = image(painter, "scene-painter") + '<span class="scene-samples" aria-hidden="true"></span>';
        break;
      case "park":
        props = '<span class="scene-sign" aria-hidden="true">おしらせ</span>';
        break;
      case "pond":
        props = discovery("frog") + '<span class="pond-ring" aria-hidden="true"></span>';
        break;
      case "studio":
        props = image(painter, "scene-painter") +
          '<span class="studio-window" aria-hidden="true"></span><span class="studio-bench" aria-hidden="true"><i data-color="red"></i><i data-color="blue"></i><i data-color="white"></i></span>';
        break;
      case "review":
        props = '<span class="scene-letter" aria-hidden="true"></span>';
        break;
    }
    stage.dataset.place = place;
    stage.dataset.weather = rainy && place !== "studio" ? "rain" : "clear";
    stage.innerHTML = `${props}${avatar}<div class="scene-rain" aria-hidden="true">${rain}</div>`;
    if (hanging && place === "garden") paintInk(stage.querySelector("canvas")!, hanging.ink);
  }

  function animateSpeaker(speaker: Speaker): void {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const portrait = stage.querySelector(`[data-portrait="${speaker}"]`);
    const mouth = portrait?.querySelector(".talking-frame");
    if (!portrait || !mouth) return;
    mouth.getAnimations().forEach((animation) => animation.cancel());
    mouth.animate([
      { opacity: 1, easing: "step-end" },
      { opacity: 0, offset: 0.55 },
      { opacity: 0 },
    ], { duration: 175, iterations: 4 });
    portrait.animate([
      { translate: "0 0" }, { translate: "0 -2px" }, { translate: "0 0" },
    ], { duration: 175, iterations: 4 });
  }

  map.addEventListener("click", (event) => {
    const pin = (event.target as Element).closest<HTMLButtonElement>(".map-pin");
    if (pin && !pin.hidden) visit(pin.dataset.place as Pin);
  });
  stage.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target.closest("[data-talk-mugi]")) {
      talkToMugi();
      return;
    }
    const button = target.closest<HTMLButtonElement>("[data-discover]");
    if (!button) return;
    const id = button.dataset.discover as Discovery;
    if (!current().street.discoveries.includes(id)) {
      current().street.discoveries.push(id);
      persist();
    }
    say.textContent = keepsakes[id].line;
  });

  for (const opener of document.querySelectorAll("[data-open-notebook]")) {
    opener.addEventListener("click", () => {
      const state = current();
      notebookRank.innerHTML = rankLabel(state.chapter);
      practice.hidden = !reviewAvailable();
      greetingReplay.hidden = !state.street.metMugi;
      found.innerHTML = state.street.discoveries.map((id) =>
        `<li>${image(keepsakes[id].art)}<span>${keepsakes[id].name}</span></li>`).join("");
      found.parentElement!.hidden = state.street.discoveries.length === 0;
      notebook.showModal();
    });
  }
  notebook.querySelector("#notebook-promise")!.innerHTML = `「${promise}」`;
  practice.addEventListener("click", () => {
    notebook.close();
    visit("review");
  });

  return { renderMap, renderPlace, animateSpeaker, speak: (line: string) => { say.textContent = line; } };
}
