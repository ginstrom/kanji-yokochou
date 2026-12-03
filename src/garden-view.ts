import flowerSprout from "./assets/sprites/sprout_flower.png";
import komatsunaSprout from "./assets/sprites/sprout_komatsuna.png";
import flowerGift from "./assets/sprites/gift_flower.png";
import komatsunaGift from "./assets/sprites/gift_komatsuna.png";
import { choiceButtons } from "./choice-buttons";
import { greetingCard } from "./dialogue";
import { cover, dig, openingPlot, sow, water } from "./garden";
import type { Garden } from "./garden";
import { markAttempt } from "./progress";
import type { Progress } from "./progress";
import { grant } from "./rewards";
import { packets } from "./seed-packet";
import { ruby, scenes } from "./scenes";
import type { SceneId } from "./scenes";

/** C12. `render` and `focusTitle` and `renderNote` are additive deps: the view re-renders and focuses through main's own helpers. */
export interface GardenViewDeps {
  current: () => Progress; persist: () => boolean; day: () => number;
  setTitle: (html: string) => void; feedback: (text: string) => void;
  complete: (id: SceneId, message: string) => void; retry: (id: SceneId, message: string) => void;
  render: () => void; focusTitle: () => void; renderNote: (id: SceneId) => void;
}
/** `refresh` renders the garden in place, title included, without re-rendering the rest of the page. */
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }

// Until step 17's board, the single-plot opening UI plays on top of the v5 garden. These helpers map between them.
type OpeningPacket = "flower" | "komatsuna";
/** The old one-plot stage names, which still key the art, messages and Mugi's replies. */
export type LegacyStage = "choose" | "seeds" | "covered" | "planted" | "sprout" | "delivered";
/** New openings plant in the first doorstep cell, as migrated saves do (design A8). */
const openingCell = 8;

export function legacyStage(garden: Garden): LegacyStage {
  if (garden.opening !== "planting") return garden.opening;
  return openingPlot(garden)?.stage === "covered" ? "covered" : "seeds";
}

const packetOf = (garden: Garden): OpeningPacket => (garden.openingSeed === "flower" ? "flower" : "komatsuna");

/** Choosing Mugi's first packet: grant both packets, then sow the chosen one in cell 8 (the other stays in the inventory). */
export function chooseOpening(p: Progress, seed: OpeningPacket, day: number): boolean {
  if (p.garden.opening !== "choose") return false;
  p.garden = { ...p.garden, opening: "planting", openingSeed: seed, openingCell };
  grant(p, "story:first-packets", day);
  p.garden = dig(p.garden, openingCell, p.placements.garden[openingCell] !== undefined);
  return sow(p, openingCell, seed);
}

/** The plant scene's cover and water. "float" is every refused move, as before (the seeds float up). */
export function tendOpening(p: Progress, action: "cover" | "water", day: number): "covered" | "planted" | "float" {
  const cell = p.garden.openingCell;
  if (p.garden.opening !== "planting" || cell === null) return "float";
  if (action === "cover") {
    const garden = cover(p.garden, cell);
    if (garden === p.garden) return "float";
    p.garden = garden;
    return "covered";
  }
  const { garden, result } = water(p.garden, cell, day);
  if (result !== "planted") return "float";
  p.garden = { ...garden, opening: "planted", plantedOn: day };
  return "planted";
}

/** Delivering the seedling to Mugi: the opening is delivered, and the rain counts as watering the plant today. */
export function deliverOpening(p: Progress, day: number): void {
  const cell = p.garden.openingCell;
  const garden = cell === null ? p.garden : water(p.garden, cell, day).garden;
  p.garden = { ...garden, opening: "delivered" };
}

const sprouts = { flower: flowerSprout, komatsuna: komatsunaSprout };
const gifts = { flower: flowerGift, komatsuna: komatsunaGift };
export const puddleMessage = "あっ、みずたまり！ メモの おやすみを たしかめよう。";
export const gardenTitle = `むぎの${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての${ruby("畑", "はたけ")}`;
const seedLabels = { flower: ruby("花", "はな"), komatsuna: ruby("小松菜", "こまつな") };

export function plotArt(seed: OpeningPacket, stage: string): string {
  const art = stage === "delivered" ? gifts[seed] : stage === "sprout" ? sprouts[seed] : packets[seed].art;
  const alt = stage === "sprout" ? `${packets[seed].label}の め` : "";
  return `<img src="${art}" width="40" height="40" alt="${alt}">`;
}

export function plotMessage(stage: Exclude<LegacyStage, "choose">, seed: OpeningPacket, puddle: boolean): string {
  const messages = {
    seeds: "たねを はたけに おいたよ。",
    covered: "たねに つちを かぶせたよ。",
    planted: `${packets[seed].label}の たねを うえたよ。むぎが にっこり。`,
    sprout: puddle ? puddleMessage : `${packets[seed].label}の めが でたよ。`,
    delivered: seed === "flower"
      ? "むぎに なえを とどけたよ。はなが さいたら、まちに わけようね。"
      : "むぎに なえを とどけたよ。こまつなを そだてて、おすそわけしようね。",
  };
  return messages[stage];
}

export function mountGarden(actions: HTMLElement, deps: GardenViewDeps): GardenView {
  let soilSwipe: { pointer: number; x: number; y: number } | undefined;

  function render(): string {
    const progress = deps.current();
    const { garden } = progress;
    const stage = legacyStage(garden);

    if (stage === "choose") {
      if (!progress.street.metMugi) {
        deps.setTitle(gardenTitle);
        return progress.street.greetingLine === null
          ? `<p class="intro">むぎをタップして${ruby("話", "はな")}そう。</p>`
          : greetingCard(progress.street.greetingLine, false);
      }
      deps.setTitle(`むぎの${ruby("種", "たね")}`);
      return `<div class="choices">
        ${(["flower", "komatsuna"] as const).map((seed) => `
          <button class="seed" data-seed="${seed}" type="button">
            <img src="${packets[seed].art}" width="48" height="48" alt="">
            <strong>${seedLabels[seed]}</strong>
          </button>`).join("")}
      </div>`;
    }

    const seed = packetOf(garden);
    const puddle = stage === "sprout" && progress.attempts.sprout?.retried === true;
    if (stage === "planted" || stage === "delivered") deps.setTitle(firstGardenTitle);
    const art = stage === "sprout" ? `<span class="plot-sprout">${plotArt(seed, stage)}</span>` : plotArt(seed, stage);
    const plot = `<div id="plot" class="plot" data-stage="${stage}" ${puddle ? "data-wet" : ""} role="status">
    ${art}<p id="plot-message">${plotMessage(stage, seed, puddle)}</p>
  </div>`;
    if (stage === "sprout") return plot + choiceButtons(scenes.sprout.actions);

    return `${stage === "seeds" || stage === "covered" ? choiceButtons(["cover", "water"], stage === "covered" ? "cover" : undefined) : ""}
    ${plot}
    ${stage === "planted" ? `<div class="teacher-invite">
      <p>せんせい「あら。${ruby("雨", "あめ")}の${ruby("字", "じ")}に、ほんとの${ruby("雨", "あめ")}。」</p>
      <button type="button" class="quiet-button" data-action="visit-teacher">${ruby("習字", "しゅうじ")}をのぞく</button>
    </div><p class="after-action">つぎの ひに、はたけを のぞいてみよう。</p>` : ""}`;
  }

  function waterSprout(): void {
    markAttempt(deps.current(), "sprout", "retried");
    deps.persist();
    deps.renderNote("sprout");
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

  function tend(action: "cover" | "water"): void {
    const progress = deps.current();
    const result = tendOpening(progress, action, deps.day());
    if (result === "float") {
      markAttempt(progress, "plant", "retried");
      deps.persist();
      document.querySelector("#plot-message")!.textContent = "たねが ういてきた！ むぎが つちを よせてくれたよ。";
      return;
    }
    if (result === "planted") {
      deps.complete("plant", "");
    } else {
      deps.persist();
      refresh();
      actions.querySelector<HTMLButtonElement>('[data-action="water"]')!.focus({ preventScroll: true });
    }
  }

  /** Re-renders the garden in place. Scene stages take the scene's title, as main.ts's full render gives them. */
  function refresh(): void {
    const stage = legacyStage(deps.current().garden);
    if (stage === "seeds" || stage === "covered") deps.setTitle(scenes.plant.title);
    if (stage === "sprout") deps.setTitle(scenes.sprout.title);
    actions.innerHTML = render();
  }

  /** Garden actions: "seed" (a seed button), "cover"/"water" in the plant scene, and the sprout scene's answers. */
  function handle(action: string, button: HTMLButtonElement): boolean {
    const progress = deps.current();
    if (action === "seed") {
      const seed = button.dataset.seed;
      if ((seed !== "flower" && seed !== "komatsuna") || progress.garden.opening !== "choose" || !progress.street.metMugi) {
        return false;
      }
      chooseOpening(progress, seed, deps.day());
      deps.persist();
      deps.render();
      deps.focusTitle();
      return true;
    }
    const stage = legacyStage(progress.garden);
    if (stage === "seeds" || stage === "covered") {
      if (action !== "cover" && action !== "water") return false;
      tend(action);
      return true;
    }
    if (stage !== "sprout" || !(scenes.sprout.actions as readonly string[]).includes(action)) return false;
    if (action !== scenes.sprout.answer) {
      waterSprout();
    } else {
      deliverOpening(progress, deps.day());
      deps.complete("sprout", "");
    }
    return true;
  }

  actions.addEventListener("pointerdown", (event) => {
    if (!(event.target as Element).closest('.plot[data-stage="seeds"]') || event.button !== 0) return;
    soilSwipe = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    actions.setPointerCapture(event.pointerId);
  });
  actions.addEventListener("pointerup", (event) => {
    if (soilSwipe?.pointer !== event.pointerId) return;

    const distance = Math.hypot(event.clientX - soilSwipe.x, event.clientY - soilSwipe.y);
    soilSwipe = undefined;
    if (distance >= 24 && legacyStage(deps.current().garden) === "seeds") tend("cover");
  });
  actions.addEventListener("pointercancel", () => { soilSwipe = undefined; });
  actions.addEventListener("lostpointercapture", () => { soilSwipe = undefined; });

  return { render, handle, refresh };
}
