import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountGarden, statusReveal } from "./garden-view";
import type { GardenViewDeps } from "./garden-view";
import { growOnVisit } from "./progress";
import type { Progress } from "./progress";
import { useTool } from "./plot-board";
import { currentSaves } from "./test-support/fixtures/saves";

// Natural-play step 05 (contract C5): action feedback. The view runs over a stub container and a stub `document`; every
// element that is created or animated is recorded, so "no overlay" and "removed when finished" are plain checks.

const D = 200;

interface Fake {
  tag: string; className: string; children: Fake[]; removed: boolean; animations: unknown[][]; attributes: Record<string, string>;
  append(...nodes: Fake[]): void; setAttribute(name: string, value: string): void; remove(): void; animate: ReturnType<typeof vi.fn>;
  querySelector(selector: string): Fake | null; style: Record<string, string>; src: string; innerHTML: string;
}
let created: Fake[] = [];
let finishers: Array<() => void> = [];

function fake(tag: string): Fake {
  const el: Fake = {
    tag, className: "", children: [], removed: false, animations: [], attributes: {}, style: {}, src: "", innerHTML: "",
    append(...nodes) { el.children.push(...nodes); },
    setAttribute(name, value) { el.attributes[name] = value; },
    remove() { el.removed = true; },
    animate: vi.fn((...args: unknown[]) => {
      el.animations.push(args);
      return { finished: new Promise<void>((resolve) => finishers.push(resolve)) };
    }),
    querySelector: () => null,
  };
  return el;
}

function motion(reduced: boolean): void {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: reduced }) });
}

beforeEach(() => {
  created = [];
  finishers = [];
  let now = 0;
  motion(false);
  vi.stubGlobal("document", { createElement: (tag: string) => { const el = fake(tag); created.push(el); return el; } });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => { callback(); return 0; });
  vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function setup(start: Progress, day = D) {
  const progress = start;
  const cells = new Map<number, Fake>();
  const arts = new Map<number, Fake>();
  const cellFor = (index: number): Fake => {
    let cell = cells.get(index);
    if (!cell) {
      cell = fake("button");
      const art = fake("img");
      arts.set(index, art);
      cell.querySelector = (selector) => (selector === ".cell-art" ? art : null);
      cells.set(index, cell);
    }
    return cell;
  };
  const actions = {
    innerHTML: "",
    addEventListener() {},
    querySelector: (selector: string) => {
      if (selector.includes("board-status")) return null;
      const match = /data-cell="(\d+)"/.exec(selector);
      return match ? cellProxy(cellFor(Number(match[1]))) : { focus() {}, removeAttribute() {} };
    },
    replaceChildren() { actions.innerHTML = ""; },
  };
  /** The same fake each time, with `focus`, so the view's animate and focus calls hit one object. */
  function cellProxy(cell: Fake): Fake & { focus(): void } { return Object.assign(cell, { focus() {} }); }
  let persists = 0;
  const deps = {
    current: () => progress, day: () => day, setTitle() {}, feedback() {}, complete() { persists++; view.refresh(); }, retry() {}, focusTitle() {},
    renderNote() {}, render: () => view.refresh(), openInventory() {}, openShop() {}, setSpots() {}, focusPage() {},
    persist: () => { persists++; return true; },
  } as unknown as GardenViewDeps;
  const view = mountGarden(actions as unknown as HTMLElement, deps);
  actions.innerHTML = view.render();
  const press = (dataset: Record<string, string>): void => {
    view.handle("", { dataset, hasAttribute: () => false } as unknown as HTMLButtonElement);
  };
  return {
    view, press, cells, arts, cellFor, current: () => progress, persists: () => persists,
    html: () => actions.innerHTML,
    tool: (tool: string) => press({ tool }),
    tapCell: (cell: number) => press({ cell: String(cell) }),
  };
}

function ripe(): { p: Progress; day: number } {
  const p = currentSaves.garden("delivered");
  let day = 192;
  while (p.garden.plots[0].growth < 4) {
    growOnVisit(p, day);
    if (p.garden.plots[0].growth < 4) useTool(p, { tool: "can" }, 8, day, null);
    day++;
  }
  return { p, day: day - 1 };
}

/** Each kind, with the save it needs and the taps that produce it. */
const scenes: Record<string, () => ReturnType<typeof setup>> = {
  dig() { const t = setup(currentSaves.garden("delivered")); t.tool("trowel"); t.tapCell(0); return t; },
  fill() {
    const p = currentSaves.garden("delivered");
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("dug");
    const t = setup(p); t.tool("trowel"); t.tapCell(0); return t;
  },
  sow() {
    const p = currentSaves.garden("delivered");
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("dug");
    const t = setup(p); t.tool("seed"); t.press({ pick: "komatsuna" }); t.tapCell(0); return t;
  },
  water() { const t = setup(currentSaves.garden("delivered"), D + 1); t.tool("can"); t.tapCell(8); return t; },
  harvest() { const { p, day } = ripe(); const t = setup(p, day); t.tapCell(8); return t; },
  bounce() { const t = setup(currentSaves.garden("delivered")); t.tool("trowel"); t.tapCell(8); return t; },
  shake() { const t = setup(currentSaves.garden("delivered")); t.tool("can"); t.tapCell(0); return t; },
};
const kinds = Object.keys(scenes);

describe("action animations (R5, §4.3)", () => {
  it.each(kinds)("%s creates nothing and animates nothing under reduced motion", (kind) => {
    motion(true);
    const t = scenes[kind]();
    expect(created).toEqual([]);
    expect([...t.cells.values(), ...t.arts.values()].flatMap((el) => el.animations)).toEqual([]);
  });

  it.each(kinds)("%s plays on the tapped cell and cleans up when it finishes", async (kind) => {
    const t = scenes[kind]();
    const cell = t.cells.get(kind === "bounce" || kind === "water" || kind === "harvest" ? 8 : 0)!;
    const played = [cell, t.arts.get(kind === "bounce" || kind === "water" || kind === "harvest" ? 8 : 0)!].flatMap((el) => el?.animations ?? []);
    if (kind === "shake" || kind === "bounce") {
      expect(played.length).toBeGreaterThan(0);
      expect(created).toEqual([]);
      return;
    }
    const overlays = cell.children;
    expect(overlays.length).toBe(1);
    expect(overlays[0].attributes["aria-hidden"]).toBe("true");
    expect(overlays[0].removed).toBe(false);
    for (const finish of finishers) finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(overlays[0].removed).toBe(true);
  });

  it("a shake is ±3 px on the cell button, 2 cycles in 240 ms", () => {
    const t = scenes.shake();
    const [frames, options] = t.cells.get(0)!.animations[0] as [Array<{ transform: string }>, { duration: number }];
    expect(options.duration).toBe(240);
    expect(frames.map((f) => f.transform)).toEqual(["translateX(0)", "translateX(-3px)", "translateX(3px)", "translateX(-3px)", "translateX(3px)", "translateX(0)"]);
  });
});

describe("the wrong-tool glow (R2, §4.2)", () => {
  const hinted = (t: ReturnType<typeof setup>, tool: string): boolean =>
    new RegExp(`<button[^>]*data-tool="${tool}"[^>]*data-hinted`).test(t.html());

  it("marks the right tool for 2 s, across refreshes, and writes nothing", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const t = setup(currentSaves.garden("delivered"));
    t.tool("can");
    t.tapCell(0); // water on an empty cell: needs a hole, so こて
    expect(hinted(t, "trowel")).toBe(true);
    expect(hinted(t, "can")).toBe(false);
    vi.advanceTimersByTime(1900);
    t.view.refresh();
    expect(hinted(t, "trowel")).toBe(true);
    vi.advanceTimersByTime(100);
    t.view.refresh();
    expect(hinted(t, "trowel")).toBe(false);
    expect(t.persists()).toBe(0);
  });

  it("a new hint replaces the old one", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const t = setup(currentSaves.garden("delivered"));
    t.tool("can");
    t.tapCell(0);
    vi.advanceTimersByTime(1500);
    t.tapCell(0); // a second hint restarts the 2 s
    vi.advanceTimersByTime(1500);
    t.view.refresh();
    expect(hinted(t, "trowel")).toBe(true);
  });

  it("is cleared by leaving the garden", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const t = setup(currentSaves.garden("delivered"));
    t.tool("can");
    t.tapCell(0);
    t.view.leave();
    t.view.refresh();
    expect(hinted(t, "trowel")).toBe(false);
  });
});

describe("the suggestion pulse (§4.4)", () => {
  const pulsing = (t: ReturnType<typeof setup>): boolean => /data-suggested[^>]*data-pulse|data-pulse[^>]*data-suggested/.test(t.html());

  it("pulses on the first render of a suggestion, not on a repeat, and again when it changes", () => {
    const t = setup(currentSaves.garden("delivered"));
    expect(pulsing(t)).toBe(true);
    t.view.refresh();
    expect(pulsing(t)).toBe(false);
    expect(t.html()).toContain("data-suggested");
    t.tool("can");
    t.tool("can"); // held and put down again: the same suggestion
    expect(pulsing(t)).toBe(false);
    t.tool("can");
    t.tapCell(8); // watered: the next step is digging
    t.tool("can");
    expect(t.html()).toMatch(/data-tool="trowel"[^>]*data-suggested/);
    expect(pulsing(t)).toBe(true);
  });
});

describe("the ripe bounce (PD13)", () => {
  it("bounces a new ripe set once, not on every refresh", () => {
    const { p, day } = ripe();
    const t = setup(p, day);
    const art = (): number => t.arts.get(8)?.animations.length ?? 0;
    expect(art()).toBe(1);
    t.view.refresh();
    t.view.refresh();
    expect(art()).toBe(1);
  });

  it("stays still under reduced motion", () => {
    motion(true);
    const { p, day } = ripe();
    const t = setup(p, day);
    expect(t.arts.get(8)?.animations ?? []).toEqual([]);
    expect(t.html()).toContain("data-ripe");
  });
});

// User decision D12 (2026-12-05): a board status line written by a tap scrolls into view when it is off screen.
describe("statusReveal", () => {
  it("does nothing while the line is fully on screen", () => {
    expect(statusReveal({ top: 600, bottom: 640 }, 844, false)).toBeNull();
    expect(statusReveal({ top: 0, bottom: 844 }, 844, false)).toBeNull();
  });

  it("scrolls the nearest way when the line is below or above the viewport, smooth unless reduced motion", () => {
    expect(statusReveal({ top: 830, bottom: 870 }, 844, false)).toEqual({ block: "nearest", behavior: "smooth" });
    expect(statusReveal({ top: -20, bottom: 20 }, 844, true)).toEqual({ block: "nearest", behavior: "instant" });
  });
});
