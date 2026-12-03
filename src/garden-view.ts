import flowerSprout from "./assets/sprites/sprout_flower.png";
import komatsunaSprout from "./assets/sprites/sprout_komatsuna.png";
import flowerGift from "./assets/sprites/gift_flower.png";
import komatsunaGift from "./assets/sprites/gift_komatsuna.png";
import { choiceButtons } from "./choice-buttons";
import { greetingCard } from "./dialogue";
import { tendGarden } from "./garden";
import type { Garden, Seed } from "./garden";
import { markAttempt } from "./progress";
import type { Progress } from "./progress";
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
export interface GardenView { render(): string; handle(action: string, button: HTMLButtonElement): boolean; refresh(): void }

const sprouts = { flower: flowerSprout, komatsuna: komatsunaSprout };
const gifts = { flower: flowerGift, komatsuna: komatsunaGift };
export const puddleMessage = "あっ、みずたまり！ メモの おやすみを たしかめよう。";
export const gardenTitle = `むぎの${ruby("畑", "はたけ")}`;
const firstGardenTitle = `${ruby("初", "はじ")}めての${ruby("畑", "はたけ")}`;
const seedLabels = { flower: ruby("花", "はな"), komatsuna: ruby("小松菜", "こまつな") };

export function plotArt(seed: Seed, stage: string): string {
  const art = stage === "delivered" ? gifts[seed] : stage === "sprout" ? sprouts[seed] : packets[seed].art;
  const alt = stage === "sprout" ? `${packets[seed].label}の め` : "";
  return `<img src="${art}" width="40" height="40" alt="${alt}">`;
}

export function plotMessage(stage: Exclude<Garden["stage"], "choose">, seed: Seed, puddle: boolean): string {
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

    if (garden.stage === "choose") {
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

    const { seed, stage } = garden;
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
    const garden = tendGarden(progress.garden, action, deps.day());
    if (garden === progress.garden) {
      markAttempt(progress, "plant", "retried");
      deps.persist();
      document.querySelector("#plot-message")!.textContent = "たねが ういてきた！ むぎが つちを よせてくれたよ。";
      return;
    }
    progress.garden = garden;
    if (garden.stage === "planted") {
      deps.complete("plant", "");
    } else {
      deps.persist();
      deps.render();
      actions.querySelector<HTMLButtonElement>('[data-action="water"]')!.focus({ preventScroll: true });
    }
  }

  /** Garden actions: "seed" (a seed button), "cover"/"water" in the plant scene, and the sprout scene's answers. */
  function handle(action: string, button: HTMLButtonElement): boolean {
    const progress = deps.current();
    if (action === "seed") {
      const seed = button.dataset.seed;
      if (!seed || progress.garden.stage !== "choose" || !progress.street.metMugi) return false;
      progress.garden = { stage: "seeds", seed: seed as Seed };
      deps.persist();
      deps.render();
      deps.focusTitle();
      return true;
    }
    const stage = progress.garden.stage;
    if (stage === "seeds" || stage === "covered") {
      if (action !== "cover" && action !== "water") return false;
      tend(action);
      return true;
    }
    if (stage !== "sprout" || !(scenes.sprout.actions as readonly string[]).includes(action)) return false;
    if (action !== scenes.sprout.answer) {
      waterSprout();
    } else {
      progress.garden = { stage: "delivered", seed: progress.garden.seed };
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
    if (distance >= 24 && deps.current().garden.stage === "seeds") tend("cover");
  });
  actions.addEventListener("pointercancel", () => { soilSwipe = undefined; });
  actions.addEventListener("lostpointercapture", () => { soilSwipe = undefined; });

  return { render, handle, refresh: () => { actions.innerHTML = render(); } };
}
