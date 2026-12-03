import { describe, expect, it } from "vitest";
import { isBehind, newProgress, readSave, saveUnlessBehind } from "./progress";
import { addSeeds, grant, owns, seedCount, takeSeed } from "./rewards";
import trialSource from "./trial.ts?raw";
import { memoryStorage } from "./test-support/memory-storage";

const p = () => newProgress(10);

describe("grant", () => {
  it("is idempotent for seeds", () => {
    const a = p();
    expect(grant(a, "quest:sprout", 5)?.items).toHaveLength(2);
    expect(a.grants["quest:sprout"]).toBe(5);
    expect(seedCount(a, "flower")).toBe(1);
    expect(seedCount(a, "komatsuna")).toBe(1);
    const after = structuredClone(a);
    expect(grant(a, "quest:sprout", 5)).toBeNull();
    expect(grant(a, "quest:sprout", 9)).toBeNull();
    expect(a).toEqual(after);
  });

  it("is idempotent for decorations", () => {
    const a = p();
    grant(a, "badge:collar-10", 3);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(owns(a, "lantern-hanamaru")).toBe(true);
    const after = structuredClone(a);
    expect(grant(a, "badge:collar-10", 4)).toBeNull();
    expect(a).toEqual(after);
  });

  it("adds acorns once for rank grants and never touches spent or today", () => {
    const a = p();
    const today = structuredClone(a.wallet.today);
    grant(a, "rank:shuji:土:C", 6);
    grant(a, "rank:shuji:土:C", 7);
    expect(a.wallet.earned).toBe(5);
    expect(a.wallet.spent).toBe(0);
    expect(a.wallet.today).toEqual(today);
  });

  it("does not duplicate an owned unique item but records the grant", () => {
    const a = p();
    a.inventory.decorations.push("lantern-hanamaru");
    a.inventory.tools.push("trowel");
    grant(a, "badge:collar-10", 3);
    grant(a, "quest:first-harvest", 3);
    expect(a.inventory.decorations).toEqual(["lantern-hanamaru"]);
    expect(a.inventory.tools).toEqual(["trowel"]);
    expect(a.grants["badge:collar-10"]).toBe(3);
  });

  it("records quest:park and changes nothing else", () => {
    const a = p();
    const before = structuredClone(a);
    grant(a, "quest:park", 4);
    expect(a).toEqual({ ...before, grants: { "quest:park": 4 } });
  });

  it("records nothing for an unknown spec", () => {
    const a = p();
    const before = structuredClone(a);
    expect(grant(a, "quest:unknown", 4)).toBeNull();
    expect(a).toEqual(before);
  });
});

describe("seeds", () => {
  it("adds and takes", () => {
    const a = p();
    addSeeds(a, "daikon", 2);
    expect(seedCount(a, "daikon")).toBe(2);
    expect(takeSeed(a, "daikon")).toBe(true);
    expect(takeSeed(a, "daikon")).toBe(true);
    expect(takeSeed(a, "daikon")).toBe(false);
    expect(seedCount(a, "daikon")).toBe(0);
  });

  it("rejects non-positive and non-integer counts", () => {
    const a = p();
    const before = structuredClone(a);
    for (const n of [0, -1, 1.5, NaN]) addSeeds(a, "daikon", n);
    expect(a).toEqual(before);
  });

  it("owns is false for seeds and unowned items", () => {
    const a = p();
    expect(owns(a, "sprinkler")).toBe(false);
    expect(owns(a, "flower" as never)).toBe(false);
  });
});

describe("two tabs", () => {
  it("a stale second tab cannot grant twice", () => {
    const storage = memoryStorage();
    const start = p();
    saveUnlessBehind(storage, "k", start, 10);
    const a = readSave(storage, "k", 10).progress;
    const b = readSave(storage, "k", 10).progress;
    grant(a, "quest:sprout", 10);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    grant(b, "quest:sprout", 10);
    saveUnlessBehind(storage, "k", b, 10);
    const stored = readSave(storage, "k", 10).progress;
    expect(stored.inventory.seeds).toEqual({ flower: 1, komatsuna: 1 });
  });

  it("a stale tab lacking another tab's grant is behind and adopts the stored save", () => {
    const storage = memoryStorage();
    saveUnlessBehind(storage, "k", p(), 10);
    const a = readSave(storage, "k", 10).progress;
    const b = readSave(storage, "k", 10).progress;
    grant(a, "quest:sprout", 10);
    expect(saveUnlessBehind(storage, "k", a, 10)).toBeNull();
    const storedAfterA = readSave(storage, "k", 10).progress;
    grant(b, "rank:shuji:土:C", 10);
    expect(isBehind(b, storedAfterA)).toBe(true);
    expect(saveUnlessBehind(storage, "k", b, 10)).toEqual(storedAfterA);
    expect(readSave(storage, "k", 10).progress).toEqual(storedAfterA);
  });
});

describe("boundary", () => {
  it("trial.ts imports neither rewards nor catalog", () => {
    expect(trialSource).not.toMatch(/from "\.\/(rewards|catalog)"/);
  });
});
