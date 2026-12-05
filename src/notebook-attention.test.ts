import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountNotebookAttention, mountNotebookIntro, notebookQuiet } from "./notebook-attention";
import type { QuietView } from "./notebook-attention";
import { attentionKeys, hasNewQuest, questCopy, unseenKeys } from "./quests";
import { isBehind, readSave, writeProgress } from "./progress";
import type { Progress } from "./progress";
import { currentSaves, fixtureDay } from "./test-support/fixtures/saves";
import { memoryStorage } from "./test-support/memory-storage";
import { openingGarden } from "./test-support/fixtures/gardens";
import { trialId } from "./trial";
import type { Errand } from "./trial";

// Natural play step 10 (C10): the 手帳 dot follows unseen keys, one wiggle per new key set behind the R15 quiet gate,
// seen-marking on open, and the first-open intro. Stub elements stand in for the DOM (PD7: no jsdom).

/** The day `currentSaves.garden` plays its opening on (fixtureDay - 10). */
const D = fixtureDay - 10;
const label = "手帳（新しい ことが あるよ）";

/** The opening is over: Mugi met, the opening plant in (isStreetOpen). New keys on D: trial:0, park:1, paint, brush@D. */
const open = (): Progress => currentSaves.garden("planted");

const errand = (createdOn: number): Errand => ({
  kanji: "雨", task: "write", items: ["p10-write-ame-01"], line: "雨は 読めたね。", createdOn, done: false, brushLink: false,
});

class StubOpener {
  classes = new Set<string>();
  attrs = new Map<string, string>();
  listeners: Array<{ type: string; fn: () => void; once: boolean }> = [];
  added = 0;
  constructor(public visible = true) {}
  classList = {
    add: (c: string) => { if (c === "attention") this.added += 1; this.classes.add(c); },
    remove: (c: string) => { this.classes.delete(c); },
    toggle: (c: string, on: boolean) => { if (on) this.classes.add(c); else this.classes.delete(c); },
    contains: (c: string) => this.classes.has(c),
  };
  getClientRects() { return { length: this.visible ? 1 : 0 }; }
  setAttribute(name: string, value: string) { this.attrs.set(name, value); }
  removeAttribute(name: string) { this.attrs.delete(name); }
  addEventListener(type: string, fn: () => void, options?: { once?: boolean }) {
    this.listeners.push({ type, fn, once: options?.once === true });
  }
  fire(type: string) {
    const due = this.listeners.filter((l) => l.type === type);
    this.listeners = this.listeners.filter((l) => l.type !== type || !l.once);
    for (const l of due) l.fn();
  }
}

function setup(p: Progress, options: { visible?: [boolean, boolean]; day?: number } = {}) {
  const state = { p, day: options.day ?? D, quiet: false };
  const [mapVisible, placeVisible] = options.visible ?? [true, false];
  const openers = [new StubOpener(mapVisible), new StubOpener(placeVisible)];
  const persist = vi.fn();
  const attention = mountNotebookAttention({
    current: () => state.p, day: () => state.day, quiet: () => state.quiet, openers: () => openers, persist, label,
  });
  const wiggles = (): number => openers.reduce((n, o) => n + o.added, 0);
  return { state, openers, persist, attention, wiggles };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("the 手帳 dot (D6)", () => {
  it("follows unseen keys, not hasNewQuest", () => {
    const p = open();
    p.guide = { notebookSeen: attentionKeys(p, D) };
    expect(hasNewQuest(p, D)).toBe(true);
    const t = setup(p);
    t.attention.refresh();
    for (const o of t.openers) {
      expect(o.classes.has("has-new")).toBe(false);
      expect(o.attrs.has("aria-label")).toBe(false);
    }
  });

  it("shows on both buttons with the bare-kanji aria label when a key is unseen", () => {
    const p = open();
    p.guide = { notebookSeen: attentionKeys(p, D).filter((k) => k !== `brush@${D}`) };
    const t = setup(p);
    t.attention.refresh();
    for (const o of t.openers) {
      expect(o.classes.has("has-new")).toBe(true);
      expect(o.attrs.get("aria-label")).toBe(label);
    }
  });
});

describe("opening the 手帳 marks every key seen (R14, PD12)", () => {
  it("sets notebookSeen to attentionKeys with exactly one persist and clears the dot", () => {
    const t = setup(open());
    t.attention.refresh();
    expect(t.openers[0].classes.has("has-new")).toBe(true);
    t.attention.open();
    expect(t.state.p.guide?.notebookSeen).toEqual(attentionKeys(t.state.p, D));
    expect(t.persist).toHaveBeenCalledTimes(1);
    expect(t.openers[0].classes.has("has-new")).toBe(false);
    expect(t.openers[0].attrs.has("aria-label")).toBe(false);
  });

  it("persists nothing on a second open with nothing new", () => {
    const t = setup(open());
    t.attention.open();
    t.attention.open();
    expect(t.persist).toHaveBeenCalledTimes(1);
  });

  it("prunes keys that are no longer open", () => {
    const p = open();
    p.guide = { notebookSeen: ["gone@1", "park:1"] };
    const t = setup(p);
    t.attention.open();
    expect(t.state.p.guide?.notebookSeen).toEqual(attentionKeys(p, D));
  });
});

describe("the wiggle (R13, D7)", () => {
  it("plays once, 600 ms after the render, on the visible button only", () => {
    const t = setup(open(), { visible: [false, true] });
    t.attention.refresh();
    vi.advanceTimersByTime(599);
    expect(t.wiggles()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(t.openers[0].added).toBe(0);
    expect(t.openers[1].added).toBe(1);
    expect(t.openers[1].classes.has("attention")).toBe(true);
  });

  it("removes .attention on animationend", () => {
    const t = setup(open());
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.openers[0].classes.has("attention")).toBe(true);
    t.openers[0].fire("animationend");
    expect(t.openers[0].classes.has("attention")).toBe(false);
  });

  it("does not repeat for the same keys", () => {
    const t = setup(open());
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    t.attention.refresh();
    t.attention.refresh();
    vi.advanceTimersByTime(5000);
    expect(t.wiggles()).toBe(1);
  });

  it("schedules one timer for several renders in the 600 ms", () => {
    const t = setup(open());
    t.attention.refresh();
    vi.advanceTimersByTime(300);
    t.attention.refresh();
    vi.advanceTimersByTime(300);
    expect(t.wiggles()).toBe(1);
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });

  it("plays again once for a new errand", () => {
    const p = open();
    p.trials[trialId] = { runs: 1, lastFinishedOn: D, passedOn: null, last: null, variantsSeen: {}, lastRun: null };
    const t = setup(p);
    t.attention.open();
    t.attention.refresh();
    vi.advanceTimersByTime(1000);
    expect(t.wiggles()).toBe(0);
    p.errand = errand(D);
    expect(unseenKeys(p, D)).toEqual([`homework@${D}`]);
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });

  it("plays again once for the next day's 習字 key", () => {
    const t = setup(open());
    t.attention.open();
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(0);
    t.state.day = D + 1;
    expect(unseenKeys(t.state.p, D + 1)).toContain(`brush@${D + 1}`);
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });

  it("keeps the keys when no button is visible, and plays once one is", () => {
    const t = setup(open(), { visible: [false, false] });
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(0);
    t.openers[0].visible = true;
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });
});

describe("quiet times (R15)", () => {
  it("withholds the wiggle while quiet and plays it once the gate opens", () => {
    const t = setup(open());
    t.state.quiet = true;
    t.attention.refresh();
    vi.advanceTimersByTime(5000);
    expect(t.wiggles()).toBe(0);
    t.state.quiet = false;
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });

  it("cancels the play when quiet starts during the 600 ms and keeps the keys", () => {
    const t = setup(open());
    t.attention.refresh();
    vi.advanceTimersByTime(300);
    t.state.quiet = true;
    vi.advanceTimersByTime(300);
    expect(t.wiggles()).toBe(0);
    t.state.quiet = false;
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
  });

  it("still shows the dot while quiet", () => {
    const t = setup(open());
    t.state.quiet = true;
    t.attention.refresh();
    expect(t.openers[0].classes.has("has-new")).toBe(true);
  });

  const calm: QuietView = {
    onboarding: false, replayingMoveIn: false, greetingReplay: false, teacherScene: false, dialogOpen: false, reducedMotion: false,
  };

  it("is calm past the opening with nothing on screen", () => {
    expect(notebookQuiet(open(), calm)).toBe(false);
  });

  it.each<[string, (p: Progress) => void, Partial<QuietView>]>([
    ["onboarding", () => {}, { onboarding: true }],
    ["the move-in (introSeen unset)", (p) => { p.introSeen = false; }, {}],
    ["the move-in replay", () => {}, { replayingMoveIn: true }],
    ["Mugi's greeting", (p) => { p.street.metMugi = false; p.street.greetingLine = 0; }, {}],
    ["Mugi's greeting replay", () => {}, { greetingReplay: true }],
    ["the opening before the street opens", (p) => { p.garden = openingGarden("covered", "flower", D); }, {}],
    ["先生's scene", () => {}, { teacherScene: true }],
    ["an open dialog", () => {}, { dialogOpen: true }],
    ["reduced motion", () => {}, { reducedMotion: true }],
  ])("is quiet during %s", (_, change, view) => {
    const p = open();
    change(p);
    expect(notebookQuiet(p, { ...calm, ...view })).toBe(true);
  });

  it("is quiet for a fresh save whose `plant` key is new (step 09 carry: D7)", () => {
    const p = currentSaves.garden("choose");
    expect(attentionKeys(p, D)).toContain("plant");
    expect(notebookQuiet(p, calm)).toBe(true);
  });
});

describe("two tabs (design §5.6)", () => {
  it("an adopted save with an older notebookSeen repeats the dot at most once, with no reset", () => {
    const t = setup(open());
    t.attention.refresh();
    vi.advanceTimersByTime(600);
    t.attention.open();
    expect(t.openers[0].classes.has("has-new")).toBe(false);
    // Another tab's save (more progress, no notebookSeen) is adopted.
    const stale = structuredClone(t.state.p);
    stale.guide = undefined;
    stale.wallet.earned += 10;
    t.state.p = stale;
    t.attention.refresh();
    expect(t.openers[0].classes.has("has-new")).toBe(true);
    vi.advanceTimersByTime(600);
    expect(t.wiggles()).toBe(1);
    t.attention.open();
    expect(t.openers[0].classes.has("has-new")).toBe(false);
    expect(t.state.p.wallet.earned).toBe(stale.wallet.earned);
  });

  it("isBehind ignores guide", () => {
    const a = open();
    const b = structuredClone(a);
    b.guide = { notebookIntro: true, notebookSeen: attentionKeys(b, D) };
    expect(isBehind(a, b)).toBe(false);
    expect(isBehind(b, a)).toBe(false);
  });
});

class StubElement {
  hidden = false;
  innerHTML = "";
  focused = 0;
  listeners = new Map<string, Array<() => void>>();
  focus() { this.focused += 1; }
  addEventListener(type: string, fn: () => void) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  fire(type: string) { for (const fn of this.listeners.get(type) ?? []) fn(); }
}

function introSetup(p: Progress) {
  const state = { p };
  const block = new StubElement();
  const lines = [new StubElement(), new StubElement(), new StubElement()];
  const ok = new StubElement();
  const dialog = new StubElement();
  const after = new StubElement();
  const persist = vi.fn();
  const intro = mountNotebookIntro({ block, lines, ok, dialog, afterOk: () => after }, () => state.p, persist);
  return { state, block, lines, ok, dialog, after, persist, intro };
}

describe("the first-open intro (R16, AC11)", () => {
  it("shows N1–N3 and わかった while guide.notebookIntro is unset, and focuses the first line", () => {
    const t = introSetup(open());
    t.intro.render();
    expect(t.block.hidden).toBe(false);
    expect(t.lines.map((l) => l.innerHTML)).toEqual([...questCopy.intro.lines]);
    expect(t.ok.innerHTML).toBe(questCopy.intro.ok);
    expect(t.intro.focus()).toBe(true);
    expect(t.lines[0].focused).toBe(1);
  });

  it("わかった hides it, sets the flag with one persist and moves focus on", () => {
    const t = introSetup(open());
    t.intro.render();
    t.ok.fire("click");
    expect(t.block.hidden).toBe(true);
    expect(t.state.p.guide?.notebookIntro).toBe(true);
    expect(t.persist).toHaveBeenCalledTimes(1);
    expect(t.after.focused).toBe(1);
    t.dialog.fire("close");
    expect(t.persist).toHaveBeenCalledTimes(1);
  });

  it("closing the dialog while it shows sets the flag with one persist", () => {
    const t = introSetup(open());
    t.intro.render();
    t.dialog.fire("close");
    expect(t.state.p.guide?.notebookIntro).toBe(true);
    expect(t.persist).toHaveBeenCalledTimes(1);
    t.dialog.fire("close");
    expect(t.persist).toHaveBeenCalledTimes(1);
  });

  it("is never shown once set, including after reading the written save back", () => {
    const t = introSetup(open());
    t.intro.render();
    t.ok.fire("click");
    const storage = memoryStorage();
    writeProgress(storage, "save", t.state.p);
    const loaded = readSave(storage, "save", D);
    expect(loaded.reset).toBe(false);
    const again = introSetup(loaded.progress);
    again.intro.render();
    expect(again.block.hidden).toBe(true);
    expect(again.intro.focus()).toBe(false);
    expect(again.lines[0].focused).toBe(0);
    again.dialog.fire("close");
    expect(again.persist).not.toHaveBeenCalled();
  });

  it("does not set the flag on a close when it was never rendered", () => {
    const t = introSetup(open());
    t.dialog.fire("close");
    expect(t.persist).not.toHaveBeenCalled();
  });
});
