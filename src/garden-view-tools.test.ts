import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalog } from "./catalog";
import { mountGarden, puddleMessage } from "./garden-view";
import type { GardenViewDeps } from "./garden-view";
import { moveTargets, plotAt } from "./garden";
import * as plotBoard from "./plot-board";
import { choosePacket, hintLine, moveCopy, pickerSeeds, suggestion, toolCopy, toolSuffix, toolTargets, useTool } from "./plot-board";
import type { Held } from "./plot-board";
import { growOnVisit } from "./progress";
import type { Progress } from "./progress";
import { balance, seedCount } from "./rewards";
import { currentSaves } from "./test-support/fixtures/saves";

// Natural-play step 04 (contract C4): the garden is played with tools. The view runs over a stub container (PD7): its
// HTML is read back as a string, and focus calls are recorded by selector.

const D = 200;
const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

let now = 0;
let step = 1000;
beforeEach(() => {
  now = 0;
  step = 1000;
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.spyOn(performance, "now").mockImplementation(() => (now += step));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** A garden at the opening's planting stage, nothing dug yet (both packets owned). */
function planting(): Progress {
  const p = currentSaves.garden("choose");
  expect(choosePacket(p, "flower", D)).toBe(true);
  return p;
}

/** A delivered garden (flower ×1, komatsuna ×2) whose opening plant (cell 8) is ripe on the returned day. */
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

/** Sows every seed of `kind` the garden holds into fresh holes from `cell` on, through the tools. */
function sowAll(p: Progress, kind: "flower" | "komatsuna", cell: number): number {
  while (seedCount(p, kind) > 0) {
    expect(useTool(p, { tool: "trowel" }, cell, D, null)).toBe("dug");
    expect(useTool(p, { tool: "seed", seed: kind }, cell, D, cell)).toBe("sown");
    cell++;
  }
  return cell;
}

function setup(start: Progress, options: { day?: number; adopt?: () => Progress } = {}) {
  let progress = start;
  let day = options.day ?? D;
  const focused: string[] = [];
  let keydown: ((event: { key: string; preventDefault(): void }) => void) | undefined;
  const actions = {
    innerHTML: "",
    addEventListener(type: string, listener: typeof keydown) { if (type === "keydown") keydown = listener; },
    // No #board-status element: `refresh` rewrites the whole container, which the tests read back.
    querySelector: (selector: string) => (selector.includes("board-status") ? null : { focus: () => focused.push(selector), querySelector: () => null }),
    replaceChildren() { actions.innerHTML = ""; },
  };
  let persists = 0;
  const complete = vi.fn((_id: string, _message: string) => { persists++; view.refresh(); });
  const focusPage = vi.fn();
  const deps = {
    current: () => progress, day: () => day, setTitle() {}, feedback() {}, complete, retry() {}, focusTitle() {}, renderNote() {},
    render: () => view.refresh(), openInventory() {}, openShop() {}, setSpots() {}, focusPage,
    persist: () => { persists++; if (options.adopt) progress = options.adopt(); return true; },
  } as unknown as GardenViewDeps;
  const view = mountGarden(actions as unknown as HTMLElement, deps);
  actions.innerHTML = view.render();
  const press = (dataset: Record<string, string>, attribute = ""): void => {
    view.handle("", { dataset, hasAttribute: (a: string) => a === attribute } as unknown as HTMLButtonElement);
  };
  const html = (): string => actions.innerHTML;
  const tag = (pattern: RegExp): string => pattern.exec(html())?.[0] ?? "";
  return {
    view, press, html, focusPage, complete, focused,
    current: () => progress,
    setDay: (next: number) => { day = next; },
    persists: () => persists,
    tool: (tool: string) => press({ tool }),
    tapCell: (cell: number) => press({ cell: String(cell) }),
    escape: () => keydown?.({ key: "Escape", preventDefault() {} }),
    status: (): string => plain(/id="board-status"[^>]*>(.*?)<\/p>/s.exec(html())?.[1] ?? ""),
    toolButton: (tool: string): string => tag(new RegExp(`<button[^>]*class="tool[^"]*"[^>]*data-tool="${tool}"[^>]*>`)),
    toolLabel: (tool: string): string => plain(new RegExp(`class="tool[^"]*" data-tool="${tool}"[^>]*>(.*?)</button>`, "s").exec(html())?.[1] ?? ""),
    cell: (cell: number): string => tag(new RegExp(`<button[^>]*data-cell="${cell}"[^>]*>`)),
    board: (): string => tag(/<div class="board[^"]*"[^>]*>/),
    bar: (): string => /<div class="tool-bar"[^>]*>.*?<\/div>/s.exec(html())?.[0] ?? "",
    lastFocus: (): string => focused[focused.length - 1] ?? "",
  };
}
type View = ReturnType<typeof setup>;
const pressed = (t: View): string[] => ["trowel", "seed", "can"].filter((tool) => t.toolButton(tool).includes('aria-pressed="true"'));
const label = (cellTag: string): string => /aria-label="([^"]*)"/.exec(cellTag)?.[1] ?? "";

describe("the tool bar (R1, §4.1)", () => {
  it("is absent during choose and appears, under the board and above the status line, once a packet is chosen", () => {
    const t = setup(currentSaves.garden("choose"));
    expect(t.html()).not.toContain("tool-bar");
    t.press({ seed: "flower" });
    expect(t.bar()).toContain('role="group"');
    expect(t.bar()).toContain('aria-label="どうぐ"');
    const order = ["class=\"board", "class=\"tool-bar\"", 'id="board-status"'].map((s) => t.html().indexOf(s));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i >= 0)).toBe(true);
    for (const tool of ["trowel", "seed", "can"]) expect(t.toolButton(tool)).toContain('aria-pressed="false"');
    expect(plain(t.bar())).toContain("こて");
    expect(plain(t.bar())).toContain("じょうろ");
    expect(t.html()).toContain(catalog.trowel.art);
  });

  it("picks こて up and puts it down; じょうろ swaps it", () => {
    const t = setup(currentSaves.garden("delivered"));
    const idle = t.status();
    t.tool("trowel");
    expect(t.toolButton("trowel")).toContain('aria-pressed="true"');
    expect(t.toolButton("trowel")).toContain("data-held");
    expect(t.status()).toBe(plain(toolCopy.pick.trowel));
    expect(t.board()).toContain('data-tool="trowel"');
    // The board carries data-tool too, so focus must look for the button (a bare [data-tool] would find the board).
    expect(t.lastFocus()).toBe('button.tool[data-tool="trowel"]');
    t.tool("trowel");
    expect(pressed(t)).toEqual([]);
    expect(t.board()).not.toContain("data-tool");
    expect(t.status()).toBe(idle);
    t.tool("trowel");
    t.tool("can");
    expect(pressed(t)).toEqual(["can"]);
    expect(t.toolButton("trowel")).not.toContain("data-held");
    expect(t.status()).toBe(plain(toolCopy.pick.can));
    expect(t.persists()).toBe(0);
  });

  it("is in the DOM with every button disabled in move mode", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(8);
    for (const tool of ["trowel", "seed", "can"]) expect(t.toolButton(tool)).toContain("disabled");
  });

  it("holds the sprinkler, which waters everything in one save and puts the held tool down first", () => {
    const p = currentSaves.garden("delivered");
    p.inventory.tools = ["sprinkler"];
    const t = setup(p);
    expect(t.bar()).toContain("data-sprinkler");
    expect(/<button[^>]*data-sprinkler[^>]*>/.exec(t.html())?.[0]).not.toContain("aria-pressed");
    t.tool("can");
    t.press({}, "data-sprinkler");
    expect(t.persists()).toBe(1);
    expect(pressed(t)).toEqual([]);
    expect(plotAt(t.current().garden, 8)?.wateredOn).toBe(D);
  });
});

describe("種 (§4.1, PD16)", () => {
  it("with no seeds opens the sheet with the no-seeds line", () => {
    const p = currentSaves.garden("delivered");
    sowAll(p, "komatsuna", sowAll(p, "flower", 0));
    expect(pickerSeeds(p)).toEqual([]);
    const t = setup(p);
    t.tool("seed");
    expect(pressed(t)).toEqual([]);
    expect(t.html()).toContain("seed-sheet");
    expect(t.html()).toContain("picker-empty");
  });

  it("with one kind is held at once and labelled {名前}×{n}", () => {
    const p = currentSaves.garden("delivered");
    sowAll(p, "flower", 0);
    const t = setup(p);
    t.tool("seed");
    expect(pressed(t)).toEqual(["seed"]);
    expect(t.html()).not.toContain("seed-sheet");
    expect(t.toolLabel("seed")).toBe(plain(toolCopy.seedHeld(catalog.komatsuna.name, 2)));
    expect(t.status()).toBe(plain(toolCopy.pick.seed(catalog.komatsuna.name)));
    expect(t.html()).toContain(catalog.komatsuna.art);
  });

  it("with two kinds opens the sheet 「どの 種を まく？」; a pick holds that kind", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("seed");
    expect(pressed(t)).toEqual([]);
    expect(t.html()).toContain(`class="seed-sheet" role="group" aria-label="どの 種を まく？"`);
    expect(t.lastFocus()).toBe(".seed-sheet button");
    t.press({ pick: "flower" });
    expect(pressed(t)).toEqual(["seed"]);
    expect(t.html()).not.toContain("seed-sheet");
    expect(t.toolLabel("seed")).toBe(plain(toolCopy.seedHeld(catalog.flower.name, 1)));
    expect(t.lastFocus()).toBe('button.tool[data-tool="seed"]');
  });

  it("the sheet's やめる closes it and holds nothing", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("seed");
    t.press({}, "data-board-close");
    expect(t.html()).not.toContain("seed-sheet");
    expect(pressed(t)).toEqual([]);
    expect(t.lastFocus()).toBe('button.tool[data-tool="seed"]');
  });

  it("while planting picks up the opening packet at once (PD16)", () => {
    const t = setup(planting());
    t.tool("seed");
    expect(pressed(t)).toEqual(["seed"]);
    expect(t.html()).not.toContain("seed-sheet");
    expect(t.toolLabel("seed")).toContain(plain(catalog.flower.name));
  });

  it("is put down with H22 when the held kind runs out", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(0);
    t.tool("seed");
    t.press({ pick: "flower" });
    t.tapCell(0);
    expect(seedCount(t.current(), "flower")).toBe(0);
    expect(pressed(t)).toEqual([]);
    expect(t.status()).toBe(plain(toolCopy.ranOut(catalog.flower.name)));
  });
});

describe("tools on cells (AC1, AC2, R2)", () => {
  it("こて digs, answers the fresh hole with H11, then fills it; 種 sows; じょうろ plants (one save each)", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(0);
    expect(plotAt(t.current().garden, 0)?.stage).toBe("hole");
    expect(t.persists()).toBe(1);
    expect(t.status()).toBe(plain(toolCopy.dug));
    expect(t.lastFocus()).toBe('.cell[data-cell="0"]');
    t.tapCell(0);
    expect(t.persists()).toBe(1);
    expect(t.status()).toBe(plain(toolCopy.freshHole));
    t.tapCell(0);
    expect(plotAt(t.current().garden, 0)).toBeUndefined();
    expect(t.persists()).toBe(2);
    expect(t.status()).toBe(plain(toolCopy.filled));

    t.tapCell(1);
    t.tool("seed");
    t.press({ pick: "komatsuna" });
    t.tapCell(1);
    expect(plotAt(t.current().garden, 1)?.stage).toBe("covered");
    expect(plotAt(t.current().garden, 1)?.seed).toBe("komatsuna");
    expect(t.persists()).toBe(4);
    expect(t.status()).toBe(plain(toolCopy.sown));
    expect(t.html()).toMatch(/data-cell="1"[^>]*>\s*<img class="cell-tile"[^>]*>(?:(?!<\/button>).)*cell-badge/s);
    t.tool("can");
    t.tapCell(1);
    expect(plotAt(t.current().garden, 1)?.stage).toBe("growing");
    expect(plotAt(t.current().garden, 1)?.wateredOn).toBe(D);
    expect(t.persists()).toBe(5);
    expect(t.status()).toBe(plain(toolCopy.watered));
  });

  it("a hint changes nothing and saves nothing (種 on empty soil → H17)", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("seed");
    t.press({ pick: "flower" });
    const before = JSON.stringify(t.current());
    t.tapCell(0);
    expect(JSON.stringify(t.current())).toBe(before);
    expect(t.persists()).toBe(0);
    expect(t.status()).toBe(plain(toolCopy.needHole));
    expect(pressed(t)).toEqual(["seed"]);
    expect(t.lastFocus()).toBe('.cell[data-cell="0"]');
  });

  it("watering the last plot that wanted water says H15", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("can");
    t.tapCell(8);
    expect(t.status()).toBe(plain(toolCopy.wateredAll));
    t.tapCell(8);
    expect(t.status()).toBe(plain(toolCopy.alreadyWatered));
    expect(t.persists()).toBe(1);
  });

  it("guards a double tap: two cell taps 10 ms apart dig one hole with one save (AC14)", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(0);
    step = 10;
    t.tapCell(0); // would answer the fresh hole with H11 if it were let through
    t.tapCell(0); // would fill it
    expect(t.current().garden.plots.filter((plot) => plot.cell === 0)).toHaveLength(1);
    expect(t.persists()).toBe(1);
    expect(t.status()).toBe(plain(toolCopy.dug));
  });

  it("guards tool taps too: a second tap within 400 ms does not put the tool back down", () => {
    const t = setup(currentSaves.garden("delivered"));
    step = 10;
    t.tool("trowel");
    t.tool("trowel");
    expect(pressed(t)).toEqual(["trowel"]);
  });

  it("with no tool, a tap on a cell a tool would act on points at that tool (D9): its line, its highlight, no selection, no save", () => {
    const t = setup(currentSaves.garden("delivered"));
    step = 10;
    t.tapCell(0);
    expect(t.cell(0)).toContain('aria-pressed="false"');
    expect(t.status()).toBe("こてを タップしてね。");
    expect(t.toolButton("trowel")).toContain("data-hinted");
    // Only the tool the line names is lit: the board's own suggestion (種, for the delivered garden's holes or seeds) waits.
    expect(["trowel", "seed", "can"].filter((tool) => /data-suggested|data-hinted/.test(t.toolButton(tool)))).toEqual(["trowel"]);
    expect(pressed(t)).toEqual([]);
    expect(t.lastFocus()).toBe('.cell[data-cell="0"]');
    expect(t.html()).not.toContain("data-board=");
    expect(t.persists()).toBe(0);
  });

  it("with no tool, a cell no tool acts on still selects (unguarded) and shows its status", () => {
    const p = currentSaves.garden("delivered");
    expect(useTool(p, { tool: "trowel" }, 0, D, null)).toBe("dug");
    p.inventory.seeds = {};
    const t = setup(p);
    step = 10;
    t.tapCell(0);
    expect(t.cell(0)).toContain('aria-pressed="true"');
    expect(t.status()).toContain("1番：");
    expect(t.persists()).toBe(0);
  });
});

describe("harvest by tapping (AC3, R4)", () => {
  const helds: Array<[string, (t: View) => void, string[]]> = [
    ["no tool", () => {}, []],
    ["こて", (t) => t.tool("trowel"), ["trowel"]],
    ["種", (t) => { t.tool("seed"); t.press({ pick: "komatsuna" }); }, ["seed"]],
    ["じょうろ", (t) => t.tool("can"), ["can"]],
  ];
  for (const [name, hold, still] of helds) {
    it(`a ripe plant tapped with ${name} is picked: +1 seed, +3 どんぐり, focus on the cell, the tool still held`, () => {
      const { p, day } = ripe();
      const t = setup(p, { day });
      hold(t);
      const seeds = seedCount(t.current(), "flower");
      const acorns = balance(t.current());
      t.tapCell(8);
      expect(plotAt(t.current().garden, 8)).toBeUndefined();
      expect(seedCount(t.current(), "flower")).toBe(seeds + 1);
      expect(balance(t.current())).toBe(acorns + 3);
      expect(t.persists()).toBe(1);
      expect(t.lastFocus()).toBe('.cell[data-cell="8"]');
      expect(pressed(t)).toEqual(still);
      expect(t.status()).toContain(plain(plotBoard.harvestLine("flower")));
      expect(t.html()).toContain("grant-card"); // the first harvest's 大根 packet
    });
  }
});

describe("what the held tool can do (AC4, R5)", () => {
  const cases: Array<[string, () => Progress, Exclude<Held, null>]> = [
    ["こて on a delivered garden", () => currentSaves.garden("delivered"), { tool: "trowel" }],
    ["じょうろ on a delivered garden", () => currentSaves.garden("delivered"), { tool: "can" }],
    ["こて while planting with a hole", () => { const p = planting(); useTool(p, { tool: "trowel" }, 9, D, null); return p; }, { tool: "trowel" }],
    ["種 while planting with a hole", () => { const p = planting(); useTool(p, { tool: "trowel" }, 9, D, null); return p; }, { tool: "seed", seed: "flower" }],
  ];
  for (const [name, make, held] of cases) {
    it(`marks every target and names what the tool does there: ${name}`, () => {
      const t = setup(make());
      if (held.tool === "seed") t.tool("seed");
      else t.tool(held.tool);
      const p = t.current();
      const targets = toolTargets(p, held, D, null);
      expect(targets.length).toBeGreaterThan(0);
      for (let cell = 0; cell < 12; cell++) {
        const tagHtml = t.cell(cell);
        expect(tagHtml.includes("data-tool-target"), `cell ${cell}`).toBe(targets.includes(cell));
        const suffix = toolSuffix(p, held, cell, D, null);
        if (targets.includes(cell)) expect(label(tagHtml).endsWith(suffix) && suffix !== "").toBe(true);
        const locked = plotBoard.cellLocked(p.garden, cell);
        expect(tagHtml.includes('aria-disabled="true"'), `cell ${cell}`).toBe(locked);
      }
    });
  }

  it("a just-dug hole is not a こて target (PD2)", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(0);
    expect(t.cell(0)).not.toContain("data-tool-target");
    expect(label(t.cell(0))).not.toContain("埋められる");
  });
});

describe("what next (AC5, R6)", () => {
  it("with nothing held or selected, the idle line and the matching tool's glow follow suggestion()", () => {
    const p = currentSaves.garden("delivered");
    const t = setup(p);
    const next = suggestion(p, D);
    expect(next.glow).toBe("can");
    expect(t.status()).toBe(plain(toolCopy.idle[next.line]));
    expect(t.toolButton("can")).toContain("data-suggested");
    expect(t.toolButton("trowel")).not.toContain("data-suggested");
    t.tool("trowel");
    expect(t.toolButton("can")).not.toContain("data-suggested");
  });

  it("planting: こて glows with H25a, then 種 with H24c, then じょうろ with H25c", () => {
    const t = setup(planting());
    expect(t.toolButton("trowel")).toContain("data-suggested");
    expect(t.status()).toBe(plain(toolCopy.idle.openingDig));
    t.tool("trowel");
    t.tapCell(9);
    t.tool("trowel");
    expect(t.toolButton("seed")).toContain("data-suggested");
    expect(t.status()).toBe(plain(toolCopy.idle.openingSow));
    t.tool("seed");
    t.tapCell(9);
    t.tool("can");
    t.tool("can");
    expect(t.toolButton("can")).toContain("data-suggested");
    expect(t.status()).toBe(plain(toolCopy.idle.openingNote));
  });

  it("ripe cells get data-ripe when the board suggests a harvest", () => {
    const { p, day } = ripe();
    expect(suggestion(p, day).glow).toBe("ripe");
    const t = setup(p, { day });
    expect(t.cell(8)).toContain("data-ripe");
    expect(t.cell(0)).not.toContain("data-ripe");
    expect(t.status()).toBe(plain(toolCopy.idle.ripe));
  });

  it("the 納屋 glows when no seed is left and the shop is open", () => {
    const p = currentSaves.garden("delivered");
    sowAll(p, "komatsuna", sowAll(p, "flower", 0));
    for (let cell = 0; cell < 12; cell++) if (plotAt(p.garden, cell)?.stage === "covered") useTool(p, { tool: "can" }, cell, D, null);
    useTool(p, { tool: "can" }, 8, D, null);
    expect(suggestion(p, D).glow).toBe("shop");
    const t = setup(p);
    expect(/<button[^>]*data-shop[^>]*>/.exec(t.html())?.[0]).toContain("data-suggested");
    expect(t.status()).toBe(plain(toolCopy.idle.shop));
  });
});

describe("the undelivered opening plant (R4, step 04 review)", () => {
  it("a tap with no tool gives H20b rather than trying to pick it (D9 keeps the exception)", () => {
    const p = currentSaves.garden("sprout");
    // The one hand edit: the opening plant ripe before delivery, which play reaches only by waiting past the sprout day.
    p.garden = { ...p.garden, plots: p.garden.plots.map((plot) => (plot.cell === 8 ? { ...plot, growth: 4 as const } : plot)) };
    const t = setup(p, { day: 191 });
    step = 10;
    t.tapCell(8);
    expect(t.status()).toBe(plain(toolCopy.openingLocked));
    expect(t.cell(8)).toContain('aria-pressed="false"');
    expect(plotAt(t.current().garden, 8)).toBeDefined();
    expect(t.persists()).toBe(0);
  });
});

describe("lift with こて (§4.6)", () => {
  it("lifts a growing plant into move mode without saving; putting it down saves once", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(8);
    expect(t.persists()).toBe(0);
    expect(t.status()).toBe(plain(moveCopy.prompt));
    expect(t.lastFocus()).toBe("[data-move-cancel]");
    for (const cell of moveTargets(t.current())) expect(t.cell(cell)).toContain("data-move-target");
    expect(t.bar()).toMatch(/data-tool="trowel"[^>]*disabled|disabled[^>]*data-tool="trowel"/);
    t.tapCell(3);
    expect(t.persists()).toBe(1);
    expect(plotAt(t.current().garden, 3)?.stage).toBe("growing");
    expect(t.status()).toBe(plain(moveCopy.moved(3)));
  });

  it("the opening plant cannot be lifted before it is delivered (H20b)", () => {
    const t = setup(currentSaves.garden("sprout"), { day: 191 });
    t.tool("trowel");
    t.tapCell(8);
    expect(t.persists()).toBe(0);
    expect(t.status()).toBe(plain(toolCopy.openingLocked));
  });
});

describe("Escape (§4.1)", () => {
  it("closes the seed sheet first, then puts the held tool down", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tool("seed");
    expect(t.html()).toContain("seed-sheet");
    t.escape();
    expect(t.html()).not.toContain("seed-sheet");
    expect(pressed(t)).toEqual(["trowel"]);
    t.escape();
    expect(pressed(t)).toEqual([]);
    expect(t.lastFocus()).toBe('button.tool[data-tool="trowel"]');
  });

  it("in move mode cancels the move first", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    t.tapCell(8);
    t.escape();
    expect(t.html()).not.toContain("data-move-target");
    expect(pressed(t)).toEqual(["trowel"]);
    t.escape();
    expect(pressed(t)).toEqual([]);
  });
});

describe("the opening with tools (AC6, R7)", () => {
  it("dig, sow and water the opening cell: plantedOpening completes the plant scene", () => {
    const t = setup(currentSaves.garden("choose"));
    t.press({ seed: "flower" });
    expect(t.bar()).not.toBe("");
    const saves = t.persists();
    t.tool("trowel");
    t.tapCell(9);
    expect(t.current().garden.openingCell).toBe(9);
    t.tool("seed");
    t.tapCell(9);
    expect(plotAt(t.current().garden, 9)?.stage).toBe("covered");
    t.tool("can");
    t.tapCell(9);
    expect(t.current().garden.opening).toBe("planted");
    expect(t.complete).toHaveBeenCalledWith("plant", "");
    expect(t.persists()).toBe(saves + 3);
  });

  it("in sprout, じょうろ on the opening cell is the puddle retry", () => {
    const t = setup(currentSaves.garden("sprout"), { day: 191 });
    t.tool("can");
    t.tapCell(8);
    expect(t.current().attempts.sprout?.retried).toBe(true);
    expect(t.persists()).toBe(1);
    expect(t.status()).toBe(plain(puddleMessage));
  });

  it("other cells stay locked while planting (hint, no save)", () => {
    const t = setup(planting());
    t.tool("trowel");
    t.tapCell(9);
    t.tapCell(2);
    expect(t.persists()).toBe(1);
    expect(t.status()).toBe(plain(hintLine("locked")!));
  });
});

describe("another tab's save adopted (R19)", () => {
  it("says nothing about the dig and puts the tool down", () => {
    const fresh = currentSaves.garden("delivered");
    const t = setup(currentSaves.garden("delivered"), { adopt: () => ({ ...fresh, wallet: { ...fresh.wallet, earned: 500 } }) });
    t.tool("trowel");
    t.tapCell(0);
    expect(t.focusPage).toHaveBeenCalledTimes(1);
    t.view.refresh();
    expect(pressed(t)).toEqual([]);
    expect(t.status()).not.toBe(plain(toolCopy.dug));
  });

  it("a new day puts the tool down", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("trowel");
    expect(pressed(t)).toEqual(["trowel"]);
    t.setDay(D + 1);
    t.view.refresh();
    expect(pressed(t)).toEqual([]);
  });

  it("leaving the garden puts the tool down", () => {
    const t = setup(currentSaves.garden("delivered"));
    t.tool("can");
    t.view.leave();
    t.view.refresh();
    expect(pressed(t)).toEqual([]);
  });
});

describe("removed board API (C4)", () => {
  it("plot-board no longer exports act, cellActions or moveButton", () => {
    const exports = plotBoard as Record<string, unknown>;
    for (const name of ["act", "cellActions", "moveButton"]) expect(exports[name], name).toBeUndefined();
  });
});
