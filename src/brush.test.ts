import { describe, expect, it } from "vitest";
import { brushLessons, rainGuide, strokeCountMismatch } from "./brush";
import type { Ink } from "./brush";

describe("strokeCountMismatch", () => {
  it("returns the model stroke count when 雨 has one stroke too many", () => {
    const ink: Ink = [...rainGuide, [{ x: 10, y: 10 }, { x: 20, y: 20 }]];
    expect(ink).toHaveLength(9);
    expect(strokeCountMismatch("雨", ink)).toBe(8);
  });

  it("returns null when the stroke count matches", () => {
    expect(strokeCountMismatch("雨", rainGuide)).toBeNull();
  });

  it("returns 3 for 土 written with 2 strokes", () => {
    expect(strokeCountMismatch("土", brushLessons["土"].guide.slice(0, 2))).toBe(3);
  });

  it("returns null for empty ink", () => {
    expect(strokeCountMismatch("雨", [])).toBeNull();
  });
});
