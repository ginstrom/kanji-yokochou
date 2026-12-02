import { describe, expect, it } from "vitest";
import { validVisit } from "./visit";
import type { Visit } from "./visit";

const midVisit: Visit = {
  card: "雨:order", source: "queue", checks: 2, best: 71, correct: true, firstCorrect: false,
  peeked: false, traced: true, revealed: false,
};

describe("validVisit", () => {
  it("accepts null, a fresh visit and a mid-visit", () => {
    expect(validVisit(null)).toBe(true);
    expect(validVisit({ ...midVisit, checks: 0, best: null, correct: false, firstCorrect: false })).toBe(true);
    expect(validVisit(midVisit)).toBe(true);
    for (const source of ["queue", "new", "focus"]) expect(validVisit({ ...midVisit, source })).toBe(true);
  });

  it("rejects malformed visits", () => {
    for (const bad of [
      undefined, {}, [], { ...midVisit, card: "猫:order" }, { ...midVisit, card: "雨:draw" }, { ...midVisit, card: "雨" },
      { ...midVisit, source: "wall" }, { ...midVisit, checks: -1 }, { ...midVisit, checks: 1.5 },
      { ...midVisit, best: 101 }, { ...midVisit, best: -1 }, { ...midVisit, best: 7.5 },
      { ...midVisit, peeked: "no" }, { ...midVisit, traced: undefined }, { ...midVisit, revealed: 1 },
      { ...midVisit, correct: null }, { ...midVisit, firstCorrect: undefined },
      { ...midVisit, checks: 0, best: 40, correct: false }, { ...midVisit, checks: 0, best: null, correct: true },
    ]) expect(validVisit(bad), JSON.stringify(bad)).toBe(false);
  });
});
