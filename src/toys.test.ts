import { describe, expect, it } from "vitest";
import { catalog, grabPrize, grantSpec, toyIds, validGrantId } from "./catalog";
import type { ToyId } from "./catalog";
import { isBehind, newProgress, NewerSaveError, readSave, refuseNewerSave, saveUnlessBehind, saveVersion, storedAhead } from "./progress";
import type { Progress } from "./progress";
import { balance, buy, grabId, grabTaken, grant, pickGrab, shopOffers, toyCount, useToy } from "./rewards";
import { memoryStorage } from "./test-support/memory-storage";
import { fixtureDay, v4FullSave, v5Saves } from "./test-support/fixtures/saves";

// Step 23b: the daily おたのしみ ぶくろ and its toys (play once, then a memory).

const day = 20_426;
const p = (seed = 7) => newProgress(day, seed);
const plain = (html: string) => html.replace(/<ruby>(.*?)<rt[^>]*>(.*?)<\/rt><\/ruby>/g, "$1($2)");

describe("toys in the catalog", () => {
  it("lists four toys of kind toy that stack, are never sold and have their own art", () => {
    expect(toyIds).toEqual(["sparkler", "bubbles", "pinwheel", "balloon"]);
    const names: Record<ToyId, string> = {
      sparkler: "線香花火(せんこうはなび)", bubbles: "シャボン玉(だま)", pinwheel: "かざぐるま", balloon: "紙(かみ)ふうせん",
    };
    const arts = new Set<string>();
    for (const id of toyIds) {
      expect(catalog[id]).toMatchObject({ id, kind: "toy", stackable: true, unique: false, price: null });
      expect(plain(catalog[id].name)).toBe(names[id]);
      arts.add(catalog[id].art);
      expect(shopOffers).not.toContain(id);
    }
    expect(arts.size).toBe(4);
    expect(arts.has(catalog.scarecrow.art)).toBe(false);
  });

  it("accepts grab:{day} grant IDs only for whole days", () => {
    for (const id of ["grab:0", "grab:20426"]) expect(validGrantId(id), id).toBe(true);
    for (const id of ["grab:", "grab:-1", "grab:1.5", "grab:x", "grab:1:2", "grab:99999999999999999999"]) expect(validGrantId(id), id).toBe(false);
  });
});

describe("grabPrize", () => {
  it("is a pure function of the day and the seed", () => {
    for (let d = day; d < day + 50; d++) {
      expect(grabPrize(d, 7)).toBe(grabPrize(d, 7));
      expect(toyIds).toContain(grabPrize(d, 7));
    }
  });

  it("gives every toy over a season, and another seed gives another sequence", () => {
    const run = (seed: number) => Array.from({ length: 120 }, (_, i) => grabPrize(day + i, seed));
    for (const toy of toyIds) expect(run(7)).toContain(toy);
    expect(run(7)).not.toEqual(run(8));
  });

  it("the grant spec gives exactly that toy, with no どんぐり", () => {
    const a = p(11);
    expect(grantSpec(grabId(day), a)).toEqual({ items: [{ id: grabPrize(day, 11), count: 1 }], acorns: 0, line: null });
  });
});

describe("pickGrab", () => {
  it("gives today's toy once through grant, free", () => {
    const a = p();
    a.wallet.earned = 30;
    const toy = pickGrab(a, day);
    expect(toy).toBe(grabPrize(day, 7));
    expect(toyCount(a, toy!)).toBe(1);
    expect(a.grants[grabId(day)]).toBe(day);
    expect(grabTaken(a, day)).toBe(true);
    expect(balance(a)).toBe(30);
    expect(a.wallet.spent).toBe(0);
  });

  it("refuses a second pick the same day, changing nothing (double tap, reload)", () => {
    const a = p();
    pickGrab(a, day);
    const after = structuredClone(a);
    expect(pickGrab(a, day)).toBeNull();
    expect(grant(a, grabId(day), day)).toBeNull();
    expect(a).toEqual(after);
  });

  it("allows the next day's pick, and the same toy twice stacks", () => {
    const a = p();
    pickGrab(a, day);
    expect(grabTaken(a, day + 1)).toBe(false);
    expect(pickGrab(a, day + 1)).not.toBeNull();
    const total = toyIds.reduce((n, id) => n + toyCount(a, id), 0);
    expect(total).toBe(2);
  });

  it("a reload never rerolls: the stored save holds the same toy and refuses another pick", () => {
    const storage = memoryStorage();
    const a = p();
    const toy = pickGrab(a, day)!;
    saveUnlessBehind(storage, "k", a, day);
    const reloaded = readSave(storage, "k", day).progress;
    expect(toyCount(reloaded, toy)).toBe(1);
    expect(pickGrab(reloaded, day)).toBeNull();
    expect(reloaded.grabSeed).toBe(a.grabSeed);
  });

  it("nothing buys a pick: buy refuses toys and never touches grants", () => {
    const a = p();
    a.wallet.earned = 999;
    for (const id of toyIds) expect(buy(a, id)).toBe(false);
    expect(Object.keys(a.grants)).toEqual([]);
  });
});

describe("useToy", () => {
  it("drops the count by one and appends {toy, day} to memories", () => {
    const a = p();
    a.inventory.toys = { sparkler: 2 };
    expect(useToy(a, "sparkler", day)).toBe(true);
    expect(toyCount(a, "sparkler")).toBe(1);
    expect(a.memories).toEqual([{ toy: "sparkler", day }]);
    expect(useToy(a, "sparkler", day + 1)).toBe(true);
    expect(toyCount(a, "sparkler")).toBe(0);
    expect(a.memories).toEqual([{ toy: "sparkler", day }, { toy: "sparkler", day: day + 1 }]);
  });

  it("refuses a toy with a count of zero and changes nothing", () => {
    const a = p();
    const before = structuredClone(a);
    expect(useToy(a, "bubbles", day)).toBe(false);
    a.inventory.toys = { bubbles: 0 };
    expect(useToy(a, "bubbles", day)).toBe(false);
    expect(a.memories).toEqual(before.memories);
  });

  it("never touches evidence, ranks, cards, the trial, grants or the wallet (R8)", () => {
    const a = p();
    a.inventory.toys = { pinwheel: 1 };
    const before = structuredClone(a);
    useToy(a, "pinwheel", day);
    const { inventory: _i, memories: _m, ...rest } = a;
    const { inventory: _bi, memories: _bm, ...restBefore } = before;
    expect(rest).toEqual(restBefore);
  });
});

describe("toys and two tabs (rule 5a stays for tools and decorations)", () => {
  /** Two tabs loaded from the same stored save, which holds one of each `toys`. */
  const tabs = (toys: Partial<Record<ToyId, number>> = { sparkler: 1 }) => {
    const storage = memoryStorage();
    const start = p();
    start.inventory.toys = { ...toys };
    saveUnlessBehind(storage, "k", start, day);
    return { storage, a: readSave(storage, "k", day).progress, b: readSave(storage, "k", day).progress };
  };
  const stored = (storage: Storage) => readSave(storage, "k", day).progress;

  it("memories are progress: a stale tab still holding a toy another tab played is behind", () => {
    const { storage, a, b } = tabs();
    useToy(a, "sparkler", day);
    expect(saveUnlessBehind(storage, "k", a, day)).toBeNull();
    expect(isBehind(b, stored(storage))).toBe(true);
    // Any action in the stale tab adopts the stored save: the played toy never comes back.
    b.wallet.earned += 1;
    const adopted = saveUnlessBehind(storage, "k", b, day)!;
    expect(adopted).not.toBeNull();
    expect(toyCount(adopted, "sparkler")).toBe(0);
    expect(stored(storage).memories).toEqual([{ toy: "sparkler", day }]);
  });

  it("the toy count alone is not a rule: a tab that played a toy is never behind a save that still holds it", () => {
    const { storage, a } = tabs();
    useToy(a, "sparkler", day);
    expect(isBehind(a, stored(storage))).toBe(false);
    expect(saveUnlessBehind(storage, "k", a, day)).toBeNull();
    expect(toyCount(stored(storage), "sparkler")).toBe(0);
  });

  it("a toy played in both tabs: the check before play adopts the other tab's play, so it is played once", () => {
    const { storage, a, b } = tabs();
    useToy(a, "sparkler", day);
    saveUnlessBehind(storage, "k", a, day);
    const caught = storedAhead(storage, "k", b, day)?.progress;
    expect(caught).toBeDefined();
    expect(useToy(caught!, "sparkler", day)).toBe(false);
    expect(stored(storage).memories).toHaveLength(1);
  });

  it("equal memory counts: isBehind alone lets a stale play overwrite another tab's play; the check before play keeps both", () => {
    // Without the check: a plays the sparkler, b (stale) plays the bubbles. Equal memory counts, so b's write wins and
    // the sparkler comes back. This pins why the view must call storedAhead before useToy (as the shop does before buy).
    {
      const { storage, a, b } = tabs({ sparkler: 1, bubbles: 1 });
      useToy(a, "sparkler", day);
      saveUnlessBehind(storage, "k", a, day);
      useToy(b, "bubbles", day);
      expect(saveUnlessBehind(storage, "k", b, day)).toBeNull();
      expect(toyCount(stored(storage), "sparkler")).toBe(1);
    }
    {
      const { storage, a, b } = tabs({ sparkler: 1, bubbles: 1 });
      useToy(a, "sparkler", day);
      saveUnlessBehind(storage, "k", a, day);
      const caught = storedAhead(storage, "k", b, day)!.progress;
      expect(useToy(caught, "bubbles", day)).toBe(true);
      expect(saveUnlessBehind(storage, "k", caught, day)).toBeNull();
      expect(stored(storage).memories).toEqual([{ toy: "sparkler", day }, { toy: "bubbles", day }]);
      expect(toyCount(stored(storage), "sparkler")).toBe(0);
      expect(toyCount(stored(storage), "bubbles")).toBe(0);
    }
  });

  it("a stale tab that missed today's pick is behind (grants), and the check before picking adopts instead of picking", () => {
    const { storage, a, b } = tabs({});
    const toy = pickGrab(a, day)!;
    saveUnlessBehind(storage, "k", a, day);
    expect(isBehind(b, stored(storage))).toBe(true);
    const caught = storedAhead(storage, "k", b, day)!.progress;
    expect(pickGrab(caught, day)).toBeNull();
    expect(toyCount(caught, toy)).toBe(1);
  });

  it("two tabs picking at the same instant still hold one toy: the prize is the same in both", () => {
    const { storage, a, b } = tabs({});
    const first = pickGrab(a, day);
    const second = pickGrab(b, day);
    expect(second).toBe(first);
    saveUnlessBehind(storage, "k", a, day);
    saveUnlessBehind(storage, "k", b, day);
    const total = toyIds.reduce((n, id) => n + toyCount(stored(storage), id), 0);
    expect(total).toBe(1);
  });

  it("no adoption that loses progress: a tab ahead in memories is never behind a save with fewer", () => {
    const { storage, a, b } = tabs({ sparkler: 1, balloon: 1 });
    useToy(a, "sparkler", day);
    saveUnlessBehind(storage, "k", a, day);
    useToy(a, "balloon", day);
    // b adopts a's first play, then a's second play lands; b is behind again only because a played more.
    const caught = storedAhead(storage, "k", b, day)!.progress;
    expect(isBehind(a, caught)).toBe(false);
    expect(saveUnlessBehind(storage, "k", a, day)).toBeNull();
    expect(stored(storage).memories).toHaveLength(2);
    // A tab with more どんぐり but fewer memories still adopts: the stored play is real progress, like any other rule.
    const rich: Progress = structuredClone(caught);
    rich.wallet.earned += 3;
    expect(isBehind(rich, stored(storage))).toBe(true);
  });

  it("rule 5a still covers tools and decorations", () => {
    const a = p();
    const stored = structuredClone(a);
    stored.inventory.tools.push("sprinkler");
    expect(isBehind(a, stored)).toBe(true);
    const deco = structuredClone(a);
    deco.inventory.decorations.push("tanuki");
    expect(isBehind(a, deco)).toBe(true);
  });
});

describe("save v6 (step 23b)", () => {
  it("a new save is v6 with no toys, no memories and the given seed", () => {
    const a = newProgress(day, 1234);
    expect(a.version).toBe(6);
    expect(saveVersion).toBe(6);
    expect(a.inventory.toys).toEqual({});
    expect(a.memories).toEqual([]);
    expect(a.grabSeed).toBe(1234);
    expect(Number.isSafeInteger(newProgress(day).grabSeed)).toBe(true);
    expect(newProgress(day).grabSeed).toBe(newProgress(day).grabSeed);
  });

  it("migrates every v5 fixture to v6, losing nothing and adding empty toys and memories", () => {
    for (const [name, make] of Object.entries(v5Saves)) {
      const storage = memoryStorage();
      const raw = make();
      storage.setItem("k", JSON.stringify(raw));
      const loaded = readSave(storage, "k", fixtureDay).progress;
      expect(loaded.version, name).toBe(6);
      expect(loaded.inventory, name).toEqual({ ...raw.inventory, toys: {} });
      expect(loaded.memories, name).toEqual([]);
      const { version: _v, inventory: _i, memories: _m, grabSeed: _s, ...rest } = loaded;
      const { version: _rv, inventory: _ri, ...rawRest } = raw as Record<string, unknown>;
      expect(rest, name).toEqual(rawRest);
    }
  });

  it("the migrated seed is stable: two tabs reading the same v5 save get the same seed, so the same prize", () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify(v5Saves.delivered()));
    const a = readSave(storage, "k", fixtureDay).progress;
    const b = readSave(storage, "k", fixtureDay).progress;
    expect(a.grabSeed).toBe(b.grabSeed);
    storage.setItem("k2", JSON.stringify(v5Saves.fresh()));
    expect(readSave(storage, "k2", fixtureDay).progress.grabSeed).not.toBe(a.grabSeed);
  });

  it("v1 to v4 saves still load, now as v6", () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify(v4FullSave()));
    const loaded = readSave(storage, "k", fixtureDay).progress;
    expect(loaded.version).toBe(6);
    expect(loaded.inventory.toys).toEqual({});
    expect(loaded.memories).toEqual([]);
  });

  it("a v6 save round-trips its toys, memories and seed", () => {
    const storage = memoryStorage();
    const a = p(99);
    a.inventory.toys = { balloon: 2 };
    a.memories = [{ toy: "sparkler", day: day - 1 }];
    saveUnlessBehind(storage, "k", a, day);
    expect(readSave(storage, "k", day).progress).toEqual(a);
  });

  it("drops unknown toys and memories of unknown toys instead of rejecting the save", () => {
    const storage = memoryStorage();
    const a = JSON.parse(JSON.stringify(p())) as Record<string, any>;
    a.inventory.toys = { balloon: 1, yoyo: 3 };
    a.memories = [{ toy: "yoyo", day: 1 }, { toy: "bubbles", day: 2 }];
    storage.setItem("k", JSON.stringify(a));
    const loaded = readSave(storage, "k", day).progress;
    expect(loaded.inventory.toys).toEqual({ balloon: 1 });
    expect(loaded.memories).toEqual([{ toy: "bubbles", day: 2 }]);
  });

  it("rejects malformed toy counts, memories or seed (the save is unreadable, then backed up by the caller)", () => {
    const good = () => JSON.parse(JSON.stringify(p())) as Record<string, any>;
    const bad = [
      (s: Record<string, any>) => { s.inventory.toys = { balloon: -1 }; },
      (s: Record<string, any>) => { s.inventory.toys = { balloon: 1.5 }; },
      (s: Record<string, any>) => { delete s.inventory.toys; },
      (s: Record<string, any>) => { s.memories = {}; },
      (s: Record<string, any>) => { s.memories = [{ toy: "balloon", day: 1.5 }]; },
      (s: Record<string, any>) => { s.memories = [{ toy: 3, day: 1 }]; },
      (s: Record<string, any>) => { delete s.memories; },
      (s: Record<string, any>) => { s.grabSeed = -1; },
      (s: Record<string, any>) => { s.grabSeed = "x"; },
      (s: Record<string, any>) => { delete s.grabSeed; },
    ];
    for (const [i, change] of bad.entries()) {
      const save = good();
      change(save);
      const storage = memoryStorage();
      storage.setItem("k", JSON.stringify(save));
      expect(() => readSave(storage, "k", day), String(i)).toThrow();
    }
  });

  it("a stored v7 save is never overwritten", () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify({ version: 7 }));
    expect(() => refuseNewerSave(storage, "k")).toThrow(NewerSaveError);
    expect(() => saveUnlessBehind(storage, "k", p(), day)).toThrow(NewerSaveError);
    storage.setItem("k", JSON.stringify({ ...p(), version: 6 }));
    expect(() => refuseNewerSave(storage, "k")).not.toThrow();
  });
});
