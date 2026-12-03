import { describe, expect, it } from "vitest";
import { emptyLearning, recordBrushScored, recordSceneExposure } from "./learning";

describe("scene and brush evidence wiring", () => {
  it("finishing paint exposes its four kanji read skills once on the given day", () => {
    const learning = emptyLearning();
    recordSceneExposure(learning, "paint", 100);
    expect(Object.keys(learning.skills).sort()).toEqual(["一:read", "白:read", "花:read", "赤:read"]);
    for (const record of Object.values(learning.skills)) {
      expect(record.exposures).toBe(1);
      expect(record.firstSeen).toBe(100);
      expect(record.lastSeen).toBe(100);
    }
  });

  it("parkInside touches only 雨 and 犬, and never creates write, order or count skills", () => {
    const learning = emptyLearning();
    recordSceneExposure(learning, "parkInside", 5);
    expect(Object.keys(learning.skills).sort()).toEqual(["犬:read", "雨:read"]);
    expect(Object.keys(learning.skills).some((s) => /:(write|order|count)$/.test(s))).toBe(false);
  });

  it("a repeated scene keeps firstSeen and moves lastSeen", () => {
    const learning = emptyLearning();
    recordSceneExposure(learning, "plant", 3);
    recordSceneExposure(learning, "plant", 9);
    expect(learning.skills["土:read"]).toMatchObject({ exposures: 2, firstSeen: 3, lastSeen: 9 });
  });

  it("scored brush checks add hinted practice with no review", () => {
    const learning = emptyLearning();
    recordBrushScored(learning, "水");
    recordBrushScored(learning, "水");
    expect(learning.skills["水:order"]!.hinted).toBe(2);
    expect(learning.skills["水:order"]).not.toHaveProperty("review");
  });
});
