import { describe, expect, it } from "vitest";
import {
  decorationIds, emptyInventory, emptyWallet, seedIds, toolIds, validGrantId, validGrants, validInventory, validWallet,
} from "./catalog";

describe("catalog IDs", () => {
  it("lists the slice 3–4 seeds, tools and decorations", () => {
    expect(seedIds).toEqual(["flower", "komatsuna", "red-flower", "blue-flower", "daikon"]);
    expect(toolIds).toEqual(["sprinkler", "trowel"]);
    expect(decorationIds).toEqual(["scarecrow", "lantern", "tanuki", "lantern-hanamaru"]);
  });
});

describe("validGrantId", () => {
  it("accepts story, quest and badge IDs and shuji rank IDs", () => {
    for (const id of ["story:opening", "quest:park", "quest:nope", "badge:collar-10", "rank:shuji:雨:B", "rank:shuji:六:S"]) {
      expect(validGrantId(id), id).toBe(true);
    }
  });

  it("rejects malformed IDs", () => {
    for (const id of ["bogus", "quest:", "quest:Park", "quest:a b", "story:x:y", "rank:shuji:猫:B", "rank:shuji:雨:E",
      "rank:other:雨:B", "rank:shuji:雨", "badge"]) {
      expect(validGrantId(id), id).toBe(false);
    }
  });
});

describe("validGrants", () => {
  it("accepts a record of safe-integer days, whatever the keys", () => {
    expect(validGrants({})).toBe(true);
    expect(validGrants({ "quest:park": 3, bogus: 4 })).toBe(true);
  });

  it("rejects a non-number grant day or a non-record", () => {
    expect(validGrants({ "quest:park": "3" })).toBe(false);
    expect(validGrants({ "quest:park": 1.5 })).toBe(false);
    expect(validGrants([])).toBe(false);
    expect(validGrants(null)).toBe(false);
  });
});

describe("validWallet", () => {
  it("accepts the empty wallet and a used one", () => {
    expect(emptyWallet(7)).toEqual({ earned: 0, spent: 0, today: { day: 7, cards: [], bonus: false } });
    expect(validWallet(emptyWallet(7))).toBe(true);
    expect(validWallet({ earned: 30, spent: 10, today: { day: 7, cards: ["雨:order"], bonus: true } })).toBe(true);
  });

  it("rejects negative counts, spent above earned and malformed today", () => {
    const ok = emptyWallet(7);
    for (const bad of [
      { ...ok, earned: -1 }, { ...ok, spent: -1 }, { ...ok, earned: 5, spent: 6 }, { ...ok, earned: 1.5 },
      { ...ok, today: { day: 1.5, cards: [], bonus: false } }, { ...ok, today: { day: 1, cards: ["猫:read"], bonus: false } },
      { ...ok, today: { day: 1, cards: [], bonus: "no" } }, { ...ok, today: null }, null,
    ]) expect(validWallet(bad), JSON.stringify(bad)).toBe(false);
  });
});

describe("validInventory", () => {
  it("accepts the empty inventory and known or unknown well-formed IDs (sanitize drops unknown ones)", () => {
    expect(emptyInventory()).toEqual({ seeds: {}, tools: [], decorations: [] });
    expect(validInventory(emptyInventory())).toBe(true);
    expect(validInventory({ seeds: { flower: 2, mystery: 1 }, tools: ["trowel", "hoe"], decorations: ["tanuki"] })).toBe(true);
  });

  it("rejects negative or fractional seed counts and non-string IDs", () => {
    for (const bad of [
      { seeds: { flower: -1 }, tools: [], decorations: [] }, { seeds: { flower: 0.5 }, tools: [], decorations: [] },
      { seeds: {}, tools: [1], decorations: [] }, { seeds: {}, tools: [], decorations: {} }, { seeds: [], tools: [], decorations: [] },
    ]) expect(validInventory(bad), JSON.stringify(bad)).toBe(false);
  });
});
