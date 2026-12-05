import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountGarden } from "./garden-view";
import type { GardenViewDeps } from "./garden-view";
import { newProgress } from "./progress";
import type { Progress } from "./progress";

// Step 23 review N1: when a garden action's save is refused because another tab's save is ahead, `persist()` adopts that
// save and re-renders the page. The view must then say nothing about the action and hand focus to a visible heading.

const D = 60;
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

function garden(): Progress {
  const p = newProgress(D);
  p.street.metMugi = true;
  p.inventory.tools = ["sprinkler", "trowel"];
  p.garden = {
    opening: "delivered", openingSeed: "flower", openingCell: 8, plantedOn: D - 12, sown: 3, harvested: 1,
    plots: [
      { cell: 1, stage: "growing", seed: "komatsuna", plantedOn: D - 4, wateredOn: D - 2, grewOn: D - 1, growth: 1 },
      { cell: 8, stage: "growing", seed: "flower", plantedOn: D - 12, wateredOn: D, grewOn: D - 1, growth: 2 },
    ],
  };
  return p;
}

let now = 0;
beforeEach(() => {
  now = 0;
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** A view over a stub container. `persist` adopts a newer save, as `persist()` does when this tab is behind. */
function setup(adopt: boolean) {
  let progress = garden();
  const actions = { innerHTML: "", addEventListener() {}, querySelector: () => null, replaceChildren() { actions.innerHTML = ""; } };
  const focusPage = vi.fn();
  const deps = {
    current: () => progress, day: () => D, setTitle() {}, feedback() {}, complete() {}, retry() {}, render() {}, focusTitle() {}, renderNote() {},
    openInventory() {}, openShop() {}, setSpots() {}, focusPage,
    persist: () => { if (adopt) progress = { ...garden(), wallet: { ...progress.wallet, earned: 500 } }; return true; },
  } as unknown as GardenViewDeps;
  const view = mountGarden(actions as unknown as HTMLElement, deps);
  actions.innerHTML = view.render();
  const press = (dataset: Record<string, string>, attribute = ""): void => {
    view.handle("", { dataset, hasAttribute: (a: string) => a === attribute } as unknown as HTMLButtonElement);
  };
  const status = (): string => plain(/id="board-status"[^>]*>(.*?)<\/p>/s.exec(view.render())?.[1] ?? "");
  /** Another tab's save arrives through the `storage` event: main.ts adopts it, tells the view, and re-renders. */
  const adoptStored = (next: Progress): void => { progress = next; view.adopted(); actions.innerHTML = view.render(); };
  return { view, press, status, focusPage, actions, current: () => progress, adoptStored };
}

describe("garden actions after another tab's save was adopted (step 23 review N1)", () => {
  it("sprinkle: no success line, focus handed to the page", () => {
    const t = setup(true);
    t.press({}, "data-sprinkler");
    expect(t.focusPage).toHaveBeenCalledTimes(1);
    expect(t.status()).not.toContain("水を あげたよ");
  });

  it("sprinkle: with no adoption the line shows and focus is not forced", () => {
    const t = setup(false);
    t.press({}, "data-sprinkler");
    expect(t.focusPage).not.toHaveBeenCalled();
    expect(t.status()).toBe("1つの 畑に 水を あげたよ。");
  });

  it("dig: no 「穴」 success state and focus handed to the page", () => {
    const t = setup(true);
    t.press({ tool: "trowel" });
    t.press({ cell: "5" });
    expect(t.focusPage).toHaveBeenCalledTimes(1);
    expect(t.current().garden.plots.some((p) => p.cell === 5)).toBe(false);
  });

  it("trowel put-down: no 「移したよ」 line, no stale selection, focus handed to the page", () => {
    const t = setup(true);
    t.press({ tool: "trowel" });
    t.press({ cell: "1" });
    t.press({ cell: "7" });
    expect(t.focusPage).toHaveBeenCalledTimes(1);
    expect(t.status()).not.toContain("移したよ");
    expect(t.status()).not.toContain("8番");
  });

  it("trowel put-down without adoption still says 移したよ", () => {
    const t = setup(false);
    t.press({ tool: "trowel" });
    t.press({ cell: "1" });
    t.press({ cell: "7" });
    expect(t.focusPage).not.toHaveBeenCalled();
    expect(t.status()).toBe("8番に 移したよ。");
  });
});

describe("a save adopted through the storage event puts the held tool down (natural-play §4.1)", () => {
  it("another tab sowed the last 花 seed: 種 is no longer held and the board shows no 「花×0」", () => {
    const t = setup(false);
    t.current().inventory.seeds = { flower: 1 };
    t.press({ tool: "seed" });
    expect(t.view.render()).toContain('data-tool="seed"');
    const other = garden();
    other.inventory.seeds = {};
    other.garden.sown += 1;
    t.adoptStored(other);
    const html = t.view.render();
    expect(html).not.toContain("data-held");
    expect(html).not.toMatch(/class="board[^"]*"[^>]*data-tool=/);
    expect(plain(html)).not.toContain("×0");
  });

  it("a held こて is put down too, with no fresh hole remembered", () => {
    const t = setup(false);
    t.press({ tool: "trowel" });
    t.press({ cell: "5" });
    expect(t.view.render()).toContain("data-held");
    t.adoptStored(garden());
    expect(t.view.render()).not.toContain("data-held");
  });
});
