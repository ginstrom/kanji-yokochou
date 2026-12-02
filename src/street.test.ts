import { describe, expect, it } from "vitest";
import { newProgress } from "./progress";
import { studioIsNew } from "./street";

describe("studioIsNew", () => {
  it("is false without the collar badge", () => {
    expect(studioIsNew(newProgress())).toBe(false);
  });

  it("is true while the badge is held and the door is unpainted", () => {
    const p = newProgress();
    p.badges["collar-10"] = { day: 200, run: 1 };
    p.chapter = 9;
    expect(studioIsNew(p)).toBe(true);
  });

  it("clears once the front door is painted", () => {
    const p = newProgress();
    p.badges["collar-10"] = { day: 200, run: 1 };
    p.homeDoor = "red";
    expect(studioIsNew(p)).toBe(false);
  });

  it("is false for a chapter 9 save with no badge (migrated v2)", () => {
    const p = newProgress();
    p.chapter = 9;
    expect(studioIsNew(p)).toBe(false);
  });
});
