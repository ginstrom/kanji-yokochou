import "./river.css";
import signArt from "./assets/sprites/river_sign.png";
import hutArt from "./assets/sprites/river_hut.png";
import pupArt from "./assets/sprites/pup_fish__wait.png";
import { chooseSpot, rodTier, spotNames, spots } from "./river";
import type { Spot } from "./river";
import { baitCount } from "./rewards";
import type { Progress } from "./progress";
import { ruby } from "./scenes";
import { createTapGuard } from "./tap-guard";
import { plainText } from "./minigames/mask";

/** Appendix A copy for the river view (ruby HTML). The pup's lines are listed in `pup-voice.test.ts`. */
export const riverCopy = {
  arrival: `${ruby("川", "かわ")}の ${ruby("水", "みず")}が きらきら して いる。`,
  choose: "どこで つる？",
  chosen: (spot: Spot): string => `${spotNames[spot]}で つるよ。`,
  noRod: `つりざおが ないよ。つり${ruby("具屋", "ぐや")}で ${ruby("買", "か")}えるよ。`,
  noWorms: `みみずが ないよ。つり${ruby("具屋", "ぐや")}で ${ruby("買", "か")}えるよ。`,
  worms: (n: number): string => `みみず ${n}`,
  cast: `${ruby("投", "な")}げる`,
  board: `${ruby("川", "かわ")}の ずかん`,
  shop: `つり${ruby("具屋", "ぐや")}`,
};

export interface RiverDeps {
  current: () => Progress;
  catchUp: () => boolean;
  persist: () => boolean;
  changed: () => void;
  day: () => number;
  reducedMotion: () => boolean;
  sound: (cue: "cast" | "bite" | "splash") => void;
  openShop: () => void;
  openBoard: () => void;
  speak: (html: string) => void;
}
export interface RiverView { render(): void; refresh(): void; stop(): void }

/** The status line: no rod, then no worms, then no spot, then the spot (design §4.4 item 6). */
function statusLine(p: Progress): string {
  if (rodTier(p) === 0) return riverCopy.noRod;
  if (baitCount(p) === 0) return riverCopy.noWorms;
  const { spot } = p.fishing;
  return spot === null ? riverCopy.choose : riverCopy.chosen(spot);
}

/** A sign's text: 大きな 木の 下 breaks after 大きな so 下 is never stranded on a line of its own (the word space stays, so the text is still the name). */
const signLabel = (spot: Spot): string => spot === "tree" ? spotNames.tree.replace("きな ", "きな <br>") : spotNames[spot];

/** The scene's props: three signs (live text over the art), the hut and the pup at the chosen spot. */
export function riverSceneHtml(p: Progress, glow: boolean): string {
  const { spot } = p.fishing;
  const signs = spots.map((id) =>
    `<button type="button" class="river-sign" data-river-spot="${id}" aria-pressed="${spot === id}" aria-label="${plainText(spotNames[id])}">`
    + `<img src="${signArt}" alt="" draggable="false"><span class="river-sign-text"><span class="river-sign-label">${signLabel(id)}</span></span></button>`).join("");
  const pup = `<span class="river-pup" data-spot="${spot ?? "none"}" aria-hidden="true"><img src="${pupArt}" alt="" draggable="false"></span>`;
  return `${pup}${signs}<button type="button" class="river-hut${glow ? " hut-glow" : ""}" data-river-shop aria-label="つり具屋">`
    + `<img src="${hutArt}" alt="" draggable="false"></button>`;
}

/** The controls: status, live region, worm count, the action slot and the two buttons. */
export function riverControlsHtml(p: Progress): string {
  const ready = rodTier(p) > 0 && baitCount(p) > 0 && p.fishing.spot !== null;
  return `<div class="river-controls"><p id="river-status" class="river-status">${statusLine(p)}</p>`
    + `<p id="river-live" class="sr-only" aria-live="polite"></p>`
    + `<p id="river-worms" class="river-worms">${riverCopy.worms(baitCount(p))}</p>`
    + `<button type="button" id="river-action" class="river-action" data-phase="idle"${ready ? "" : " disabled"}>${riverCopy.cast}</button>`
    + `<div class="river-buttons"><button type="button" id="river-board">${riverCopy.board}</button>`
    + `<button type="button" id="river-shop">${riverCopy.shop}</button></div></div>`;
}

export function mountRiver(scene: () => HTMLElement | null, controls: HTMLElement, deps: RiverDeps): RiverView {
  const guard = createTapGuard(() => performance.now());
  const wired = new WeakSet<HTMLElement>();

  function drawControls(): void {
    controls.innerHTML = riverControlsHtml(deps.current());
  }

  function drawScene(glow: boolean): void {
    const el = scene();
    if (!el) return;
    el.innerHTML = riverSceneHtml(deps.current(), glow);
    if (!wired.has(el)) {
      wired.add(el);
      el.addEventListener("click", (event) => {
        const target = event.target as Element;
        const sign = target.closest<HTMLElement>("[data-river-spot]");
        if (sign) {
          if (guard.allow()) pick(sign.dataset.riverSpot as Spot);
        } else if (target.closest("[data-river-shop]") && guard.allow()) deps.openShop();
      });
    }
  }

  /** Moves the pup and the pressed state in place, so the pup's CSS transition slides it. */
  function syncScene(): void {
    const el = scene();
    const p = deps.current();
    const pup = el?.querySelector<HTMLElement>(".river-pup");
    if (!el || !pup) { drawScene(false); return; }
    pup.dataset.spot = p.fishing.spot ?? "none";
    for (const sign of el.querySelectorAll<HTMLElement>("[data-river-spot]")) {
      sign.setAttribute("aria-pressed", String(sign.dataset.riverSpot === p.fishing.spot));
    }
  }

  // Choosing a spot is not progress (last writer wins), so there is no catch-up; it persists once.
  function pick(spot: Spot): void {
    chooseSpot(deps.current(), spot);
    const before = deps.current();
    deps.persist();
    // An adopted save replaced the progress: its spot wins and the page is redrawn from it.
    if (deps.current() !== before) { refresh(); return; }
    syncScene();
    drawControls();
  }

  function refresh(): void {
    drawScene(false);
    drawControls();
  }

  controls.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>("button");
    if (!button || !controls.contains(button) || !controls.querySelector(".river-controls")) return;
    if (button.id === "river-shop") { if (guard.allow()) deps.openShop(); }
    else if (button.id === "river-board") { if (guard.allow()) deps.openBoard(); }
  });

  return {
    render() {
      const p = deps.current();
      const arriving = rodTier(p) === 0;
      drawScene(arriving && !deps.reducedMotion());
      drawControls();
      if (arriving) deps.speak(riverCopy.arrival);
    },
    refresh,
    stop() { /* no timers yet (steps 07 and 08) */ },
  };
}
