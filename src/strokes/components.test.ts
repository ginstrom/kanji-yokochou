import { describe, expect, it } from "vitest";
import { guideFor } from "./index";
import { componentsAt } from "./components";

describe("componentsAt (stroke guides step 05, C6)", () => {
  it("lists every component containing the stroke, outermost first", () => {
    const mori = guideFor("森")!;
    expect(componentsAt(mori, 5).map((c) => [c.element, c.from, c.to])).toEqual([["林", 4, 11], ["木", 4, 7]]);
    expect(componentsAt(mori, 0).map((c) => [c.element, c.position])).toEqual([["木", "top"]]);
  });

  it("is empty for a kanji without groups, and for a stroke outside every group", () => {
    expect(componentsAt(guideFor("一")!, 0)).toEqual([]);
    expect(componentsAt(guideFor("森")!, 12)).toEqual([]);
  });
});
