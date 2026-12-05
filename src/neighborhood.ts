import "./neighborhood.css";
import mapArt from "./assets/sprites/map_ground.png";
import gardenPin from "./assets/sprites/map_garden.png";
import brushPin from "./assets/sprites/map_brush.png";
import paintPin from "./assets/sprites/map_paint.png";
import parkPin from "./assets/sprites/map_park.png";
import pondPin from "./assets/sprites/map_pond.png";
import studioPin from "./assets/sprites/map_studio.png";
import riverPin from "./assets/sprites/map_river.png";
import riverArt from "./assets/sprites/river_scene.png";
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
import teacherArt from "./assets/sprites/brush_teacher.png";
import { coverage, kanji10, ledger, tasks } from "./curriculum";
import type { Task } from "./curriculum";
import { mountCredits } from "./credits";
import { paintInk } from "./ink-pad";
import { pupName } from "./pup-name";
import type { PupName } from "./pup-name";
import { splitQuests } from "./notebook-layout";
import { questCopy, quests } from "./quests";
import { mountNotebookAttention, mountNotebookIntro } from "./notebook-attention";
import type { QuestEntry, QuestIcon, QuestTarget } from "./quests";
import type { Speaker } from "./dialogue";
import { mailboxArt } from "./paint";
import { catalog, frontSpots } from "./catalog";
import type { FrontSpot } from "./catalog";
import { openingPlot } from "./garden";
import { frontName } from "./plot-board";
import { plantSprite } from "./plant-art";
import type { Place, Progress } from "./progress";
import { kanjivgHeader } from "./strokes";
import { ruby } from "./scenes";
import { riverOpen } from "./river";
import { canVisit, studioIsNew } from "./street";
import { memoriesHtml } from "./toy-view";
import { assertNever } from "./assert-never";
import type { Discovery } from "./street";
import { gradeLabel } from "./chapters";
import type { GradeId } from "./chapters";

export const promise = `いつか、${ruby("漢検", "かんけん")}１${ruby("級", "きゅう")}に${ruby("合格", "ごうかく")}する。`;
export const classroom = ruby("習字教室", "しゅうじきょうしつ");

const pins = {
  garden: { art: gardenPin, label: `むぎの ${ruby("畑", "はたけ")}` },
  brush: { art: brushPin, label: classroom },
  paint: { art: paintPin, label: `ペンキの ${ruby("屋台", "やたい")}` },
  park: { art: parkPin, label: ruby("公園", "こうえん") },
  pond: { art: pondPin, label: `${ruby("池", "いけ")}の ほとり` },
  studio: { art: studioPin, label: `ペンキ${ruby("工房", "こうぼう")}` },
  river: { art: riverPin, label: ruby("川", "かわ") },
// review and trial are opened from elsewhere (the letter, the collar errand) and have no map pin; every other place needs one.
} as const satisfies Record<Exclude<Place, "review" | "trial">, { art: string; label: string }>;
type Pin = keyof typeof pins;

/** The ruby HTML name of a place that has a map pin; the page title and the pin read the same words. */
export const placeLabel = (place: Pin): string => pins[place].label;
const pinIds = Object.keys(pins) as Pin[];

/** `name` and `line` are static ruby HTML; the discovery button's `aria-label` uses `name` as bare kanji. */
const keepsakes: Record<Discovery, { art: string; name: string; line: string }> = {
  daikon: { art: daikon, name: ruby("大根", "だいこん"), line: `「${ruby("見", "み")}つかった？ これは むぎの お${ruby("昼", "ひる")}の ${ruby("分", "ぶん")}。」` },
  frog: { art: frog, name: `${ruby("池", "いけ")}の かえる`, line: `「ケロッ。ここ、ぼくの お${ruby("気", "き")}に${ruby("入", "い")}り。」` },
};

/** Ruby HTML to the words an attribute uses: bare kanji, no readings. */
const plainText = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

const rain = Array.from({ length: 20 }, (_, i) =>
  `<span style="--left:${i * 37 % 100}%;--top:${(i * 29 + 6) % 100}%;--delay:-${i * 43 % 710}ms"></span>`).join("");

function image(art: string, className = ""): string {
  return `<img src="${art}" class="${className}" alt="" draggable="false">`;
}

/** N4: the 手帳 heading, with the pup's name when it has one. */
export function notebookTitleHtml(p: { pup: PupName | null }): string {
  const title = ruby("漢字手帳", "かんじてちょう");
  return p.pup ? `${pupName(p)}の ${title}` : title;
}

/** The studio pin's 【新】 badge (follow-up 2026-12-04, provisional; was 「新しい」). Decorative: the label names the place. */
export function studioBadgeHtml(): string {
  return `<span class="pin-new" aria-hidden="true">【${ruby("新", "しん")}】</span>`;
}

/** The 花丸 stamp for the 手帳 rank block (step 13 places it). */
export function collarStamp(): string {
  return `<img src="${hanamaru}" class="collar-stamp" alt="10級の しるし" draggable="false">`;
}

function portrait(speaker: Speaker, resting: string, talking: string, overlay = ""): string {
  return `<span class="speaker-portrait" data-portrait="${speaker}">${image(resting)}${image(talking, "talking-frame")}${overlay}</span>`;
}

export function mountNeighborhood(
  current: () => Progress,
  chapter: () => GradeId,
  persist: () => void,
  visit: (place: Place) => void,
  follow: (target: QuestTarget) => void,
  talkToMugi: () => void,
  day: () => number,
  playtest: boolean,
  /** Step 23: a tap on a house-front spot while the garden is in placement mode. */
  placeFront: (spot: FrontSpot) => void = () => {},
  /** Natural play step 10 (C10): main's R15 gate. While true, the 手帳 button does not wiggle (its dot still shows). */
  quiet: () => boolean = () => false,
) {
  const map = document.querySelector<HTMLElement>("#map-pins")!;
  const stage = document.querySelector<HTMLElement>("#destination-art")!;
  const say = document.querySelector<HTMLElement>("#street-say")!;
  const mapSay = document.querySelector<HTMLElement>("#map-say")!;
  const rank = document.querySelector<HTMLElement>("#map-rank")!;
  const notebook = document.querySelector<HTMLDialogElement>("#notebook")!;
  const notebookRank = notebook.querySelector<HTMLElement>("#notebook-rank")!;
  const notebookStamp = notebook.querySelector<HTMLElement>("#notebook-stamp")!;
  const nowTitle = notebook.querySelector<HTMLElement>("#quest-now-title")!;
  const nowList = notebook.querySelector<HTMLElement>("#quest-list")!;
  const nowEmpty = notebook.querySelector<HTMLElement>("#quest-empty")!;
  const moreFold = notebook.querySelector<HTMLDetailsElement>("#quest-more")!;
  const doneFold = notebook.querySelector<HTMLDetailsElement>("#quest-done")!;
  const memories = notebook.querySelector<HTMLDetailsElement>("#notebook-memories")!;
  const coverageButton = notebook.querySelector<HTMLButtonElement>("#open-coverage")!;
  const zukanButton = notebook.querySelector<HTMLButtonElement>("#open-zukan")!;
  const coverageMap = notebook.querySelector<HTMLElement>("#coverage-map")!;
  const greetingReplay = notebook.querySelector<HTMLButtonElement>("#replay-mugi")!;
  const teacherReplay = notebook.querySelector<HTMLButtonElement>("#replay-teacher")!;
  const found = notebook.querySelector<HTMLElement>("#notebook-discoveries")!;
  const toyMemories = notebook.querySelector<HTMLElement>("#notebook-toy-memories")!;
  const openers = (): NodeListOf<HTMLElement> => document.querySelectorAll<HTMLElement>("[data-open-notebook]");
  const attention = mountNotebookAttention({
    current, day, quiet, openers, persist,
    label: questCopy.dotLabel.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, ""),
  });
  const introBlock = notebook.querySelector<HTMLElement>("#notebook-intro")!;
  const intro = mountNotebookIntro({
    block: introBlock,
    lines: [...introBlock.querySelectorAll<HTMLElement>("p")],
    ok: introBlock.querySelector<HTMLElement>("[data-notebook-intro-ok]")!,
    dialog: notebook,
    afterOk: () => nowList.querySelector<HTMLElement>("button.quest-row") ?? focusableTitle(),
  }, current, persist);
  /** The 手帳 heading, focusable only while わかった's focus sits on it (no quest row to go to); showModal still focuses 閉じる. */
  function focusableTitle(): HTMLElement {
    const title = notebook.querySelector<HTMLElement>("#notebook-title")!;
    title.tabIndex = -1;
    // Only for this focus: a later plain open must still focus 閉じる.
    title.addEventListener("blur", () => title.removeAttribute("tabindex"), { once: true });
    return title;
  }
  // A key that arrived while another dialog (shop, 持ち物) was open can wiggle once it closes. `close` does not bubble.
  document.addEventListener("close", () => attention.refresh(), true);
  const arrival = document.querySelector<HTMLElement>("#move-in-stage")!;

  map.style.setProperty("--map-art", `url("${mapArt}")`);
  stage.style.setProperty("--street-art", `url("${worldArt}")`);
  stage.style.setProperty("--river-art", `url("${riverArt}")`);
  arrival.style.setProperty("--street-art", `url("${worldArt}")`);
  arrival.innerHTML = `<div class="move-in-actor">${image(hachimakiPup, "move-in-pup")}<span class="move-in-box"></span></div>`;
  document.querySelector("#move-in-promise")!.innerHTML = `「${promise}」`;
  map.innerHTML = `<span class="map-glints" aria-hidden="true"><i></i><i></i><i></i></span>
    ${pinIds.map((id) => {
      const { art, label } = pins[id];
      return `<button type="button" class="map-pin" data-place="${id}">
        <span class="pin-illustration">${image(art)}</span>${id === "studio" ? studioBadgeHtml() : ""}
        <span class="pin-label">${label}<span aria-hidden="true" class="pin-next">›</span></span>
      </button>`;
    }).join("")}`;
  const buttons = map.querySelectorAll<HTMLButtonElement>(".map-pin");

  function renderMap(preview: boolean, rainy: boolean): void {
    const state = current();
    rank.innerHTML = `${preview ? '<span class="map-test">テスト</span>' : ""}${gradeLabel(chapter())}`;
    map.dataset.weather = rainy ? "rain" : "clear";
    for (const button of buttons) {
      const place = button.dataset.place as Pin;
      button.hidden = !canVisit(place, state, chapter());
      if (place === "studio") button.toggleAttribute("data-new", studioIsNew(state));
      button.classList.toggle("has-letter", place === "garden" && state.garden.opening === "sprout");
    }
  }

  function discovery(id: Discovery): string {
    const { art, name } = keepsakes[id];
    return `<button type="button" class="scene-discovery" data-discover="${id}" aria-label="${plainText(name)}">${image(art)}</button>`;
  }

  /**
   * The house front (step 23): each placed decoration drawn beside the door, the post or the fence, and, while the garden is
   * in placement mode, a 44 px dashed button on every free spot. Decorations are art only (their names are on the board).
   */
  let freeSpots: readonly FrontSpot[] = [];
  function frontHtml(): string {
    const { front } = current().placements;
    const placed = frontSpots.flatMap((spot) => {
      const id = front[spot];
      return id === undefined || !(id in catalog) ? [] : [image(catalog[id].art, `scene-deco scene-deco-${spot} scene-deco--${id}`)];
    });
    const targets = freeSpots.filter((spot) => front[spot] === undefined).map((spot) =>
      `<button type="button" class="front-spot front-spot-${spot}" data-front="${spot}" aria-label="${plainText(frontName(spot))}"><span aria-hidden="true">＋</span></button>`);
    return placed.concat(targets).join("");
  }
  /** Redraws only the house-front layer (no scene flicker). `spots` null leaves placement mode. */
  function setSpots(spots: readonly FrontSpot[] | null): void {
    freeSpots = spots ?? [];
    const layer = stage.querySelector(".scene-front");
    if (layer && stage.dataset.place === "garden") {
      const focused = layer.contains(document.activeElement);
      layer.innerHTML = frontHtml();
      if (focused) (document.activeElement as HTMLElement | null)?.blur();
    }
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
        // The scene's crop is the opening plant itself: its seed and growth pick the sprite (none under the soil or once harvested).
        const opening = openingPlot(garden);
        const cropArt = opening?.stage === "growing" && opening.seed !== null ? plantSprite(opening.seed, opening.growth) : null;
        const crop = cropArt === null ? "" : image(cropArt, "scene-crop");
        const post = state.evidence.paint ? mailboxArt(state.mailbox.body, state.mailbox.flower) : mailboxArt("red", null);
        const door = state.homeDoor ? `<span class="scene-door" data-color="${state.homeDoor}" aria-hidden="true"></span>` : "";
        props = `<button type="button" class="scene-mugi" data-talk-mugi aria-label="むぎと話す">
          ${portrait("mugi", mugi, mugiTalking)}<span class="mugi-label">むぎ</span>
          ${!state.street.metMugi ? '<span class="mugi-prompt" aria-hidden="true">›</span>' : ""}
        </button>${image(windBell, "scene-chime")}${discovery("daikon")}${crop}${door}<span class="scene-front">${frontHtml()}</span>
          <span class="scene-post">${post}</span>${hanging ? '<canvas class="scene-sheet" width="84" height="84" role="img" aria-label="かざった 習字の 紙"></canvas>' : ""}`;
        break;
      }
      case "paint":
        props = image(painter, "scene-painter") + '<span class="scene-samples" aria-hidden="true"></span>';
        break;
      case "park":
        props = `<span class="scene-sign" aria-hidden="true">お${ruby("知", "し")}らせ</span>`;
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
      case "river":
        props = '<div id="river-scene" class="river-scene"></div>';
        break;
      case "brush":
      case "trial":
        break;
      default:
        return assertNever(place);
    }
    stage.dataset.place = place;
    stage.dataset.weather = rainy && place !== "studio" ? "rain" : "clear";
    stage.innerHTML = `${props}${place === "river" ? "" : avatar}<div class="scene-rain" aria-hidden="true">${rain}</div>`;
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
    const spot = target.closest<HTMLButtonElement>("[data-front]");
    if (spot) {
      placeFront(spot.dataset.front as FrontSpot);
      return;
    }
    const button = target.closest<HTMLButtonElement>("[data-discover]");
    if (!button) return;
    const id = button.dataset.discover as Discovery;
    if (!current().street.discoveries.includes(id)) {
      current().street.discoveries.push(id);
      persist();
    }
    say.innerHTML = keepsakes[id].line;   // static ruby HTML
  });

  const questIcons: Record<QuestIcon, string> = {
    garden: image(gardenPin), park: image(parkPin), paint: image(paintPin), brush: image(brushPin), studio: image(studioPin),
    river: image(riverPin), teacher: image(teacherArt), letter: '<span class="quest-letter"></span>',
  };
  let shown: QuestEntry[] = [];

  function questRow(entry: QuestEntry): string {
    const index = shown.push(entry) - 1;
    const text = `<span class="quest-text"><span class="quest-title"><b class="quest-chip" data-state="${entry.state}">${questCopy.chips[entry.state]}</b>${entry.title}</span>`
      + `<span class="quest-status">${entry.status}</span></span>`;
    const icon = `<span class="quest-icon" aria-hidden="true">${questIcons[entry.icon]}</span>`;
    if (entry.state === "new" || entry.state === "doing") {
      return `<li class="quest" data-id="${entry.id}" data-state="${entry.state}"><button type="button" class="quest-row" data-quest="${index}">${icon}${text}<span class="quest-go" aria-hidden="true">›</span></button></li>`;
    }
    const mark = entry.state === "done" ? image(hanamaru, "quest-stamp") : '<span class="quest-moon" aria-hidden="true">☾</span>';
    return `<li class="quest" data-id="${entry.id}" data-state="${entry.state}"><div class="quest-row">${icon}${text}${mark}</div></li>`;
  }

  function fold(details: HTMLDetailsElement, entries: QuestEntry[], summary: string): void {
    details.hidden = entries.length === 0;
    details.querySelector("summary")!.innerHTML = summary;
    details.querySelector("ul")!.innerHTML = entries.map(questRow).join("");
  }

  function coverageGrid(): string {
    const table = coverage();
    const labels: Record<Task, string> = { read: "よ", write: "か", order: "じ", count: "す" };
    return `<p class="coverage-legend">よ=よむ か=かく じ=かきじゅん す=かくすう　●=れんしゅう/おためし ○=みた のみ</p>`
      + `<div class="coverage-grid">${kanji10.map((k) => {
        const entry = ledger[k];
        const marks = tasks.map((task) => {
          const cell = table[k][task];
          const kind = cell.practice > 0 && cell.trial > 0 ? "both" : cell.trial > 0 ? "trial" : cell.practice > 0 ? "practice" : cell.exposure ? "exposure" : "none";
          const glyph = kind === "exposure" ? "○" : kind === "none" ? "" : "●";
          return `<i data-mark="${kind}" title="${labels[task]}: ${kind}">${labels[task]}${glyph}</i>`;
        }).join("");
        return `<span class="coverage-cell" title="${k} ${[...entry.kun, ...entry.on].join("・")}"><b>${k}</b><span class="coverage-marks">${marks}</span></span>`;
      }).join("")}</div>`;
  }

  /** Where keyboard focus sits inside the quest lists or fold summaries, so a rebuild can put it back. */
  function focusSpot(): (() => HTMLElement | null) | null {
    const active = document.activeElement as HTMLElement | null;
    if (!active || !notebook.contains(active)) return null;
    const folds = [moreFold, doneFold];
    const summaryOf = folds.find((details) => active === details.querySelector("summary"));
    if (summaryOf) return () => summaryOf.querySelector("summary");
    const item = active.closest<HTMLElement>("li.quest[data-id]");
    if (!item) return null;
    const id = item.dataset.id!;
    return () => notebook.querySelector<HTMLElement>(`li.quest[data-id="${id}"] button.quest-row`);
  }

  function renderNotebook(): void {
    const restore = notebook.open ? focusSpot() : null;
    const state = current();
    notebook.querySelector("#notebook-title")!.innerHTML = notebookTitleHtml(state);
    notebookRank.innerHTML = gradeLabel(state.chapter);
    notebookStamp.innerHTML = state.badges["collar-10"] ? collarStamp() : "";
    shown = [];
    const { visible, more, done } = splitQuests(quests(state, day()));
    intro.render();
    nowTitle.innerHTML = questCopy.headings.now;
    nowList.innerHTML = visible.map(questRow).join("");
    nowEmpty.hidden = visible.length > 0;
    nowEmpty.innerHTML = questCopy.empty;
    fold(moreFold, more, questCopy.headings.more(more.length));
    fold(doneFold, done, questCopy.headings.done(done.length));
    memories.querySelector("summary")!.innerHTML = questCopy.headings.memories;
    greetingReplay.hidden = !state.street.metMugi;
    teacherReplay.hidden = !state.guide?.shujiIntro;
    found.innerHTML = state.street.discoveries.map((id) =>
      `<li>${image(keepsakes[id].art)}<span>${keepsakes[id].name}</span></li>`).join("");
    found.parentElement!.hidden = state.street.discoveries.length === 0;
    // Step 23b: toys played, newest first; a long list scrolls inside the fold.
    toyMemories.innerHTML = memoriesHtml(state);
    toyMemories.parentElement!.hidden = state.memories.length === 0;
    coverageButton.hidden = !playtest;
    zukanButton.hidden = !riverOpen(state);
    if (!coverageMap.hidden) coverageMap.innerHTML = coverageGrid();
    restore?.()?.focus({ preventScroll: true });
  }

  /**
   * Recomputes the 手帳 dot on both buttons (unseen keys, D6), schedules the wiggle for a new key set (R13) and refreshes
   * the page when it is open. Call after every save and render.
   */
  function refreshNotebook(): void {
    attention.refresh();
    if (notebook.open) renderNotebook();
  }

  for (const opener of openers()) {
    opener.addEventListener("click", () => {
      // Every current key is seen, in one save (R14). persist() may adopt another tab's save: render from current() after.
      attention.open();
      renderNotebook();
      notebook.showModal();
      intro.focus();
    });
  }
  notebook.querySelector("#notebook-promise")!.innerHTML = `「${promise}」`;
  notebook.addEventListener("click", (event) => {
    const target = event.target as Element;
    const row = target.closest<HTMLElement>("[data-quest]");
    const go: QuestTarget | null = row ? shown[Number(row.dataset.quest)]?.target ?? null : null;
    if (go) {
      notebook.close();
      follow(go);
    }
  });
  const creditsPanel = mountCredits(document.querySelector<HTMLDialogElement>("#credits")!, kanjivgHeader());
  notebook.querySelector("#open-credits")!.addEventListener("click", () => creditsPanel.open());
  coverageButton.addEventListener("click", () => {
    coverageMap.hidden = !coverageMap.hidden;
    coverageMap.innerHTML = coverageMap.hidden ? "" : coverageGrid();
    if (!coverageMap.hidden) coverageMap.scrollIntoView({ block: "nearest" });
  });

  return { renderMap, renderPlace, setSpots, refreshNotebook, animateSpeaker, openCredits: () => creditsPanel.open(), speak: (html: string) => { say.innerHTML = html; mapSay.textContent = ""; },
    /** A line on the map itself (visible there, unlike `#street-say`); it stays until the child moves on (`speak`). */
    speakHtml: (html: string) => { mapSay.innerHTML = html; } };
}
