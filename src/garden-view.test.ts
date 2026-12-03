import { describe, expect, it } from "vitest";
import {
  chooseOpening, deliverOpening, legacyStage, plotArt, plotMessage, puddleMessage, tendOpening,
} from "./garden-view";
import { growPlots, openingPlot } from "./garden";
import { finishScene, markAttempt, newProgress, promoteGarden, readSave, saveKey } from "./progress";
import type { Progress } from "./progress";
import { seedCount } from "./rewards";
import { memoryStorage } from "./test-support/memory-storage";
import { v4StageSave } from "./test-support/fixtures/saves";

describe("garden view helpers", () => {
  it("draws the packet before sprouting, the sprout with its alt, then the gift", () => {
    expect(plotArt("flower", "seeds")).toMatch(/^<img src="[^"]+" width="40" height="40" alt="">$/);
    expect(plotArt("flower", "sprout")).toMatch(/alt="はなの め">$/);
    expect(plotArt("komatsuna", "sprout")).toMatch(/alt="こまつなの め">$/);
    expect(plotArt("flower", "delivered")).not.toBe(plotArt("flower", "seeds"));
    expect(plotArt("flower", "sprout")).not.toBe(plotArt("komatsuna", "sprout"));
  });

  it("says the same words at every stage", () => {
    expect(plotMessage("seeds", "flower", false)).toBe("たねを はたけに おいたよ。");
    expect(plotMessage("covered", "flower", false)).toBe("たねに つちを かぶせたよ。");
    expect(plotMessage("planted", "komatsuna", false)).toBe("こまつなの たねを うえたよ。むぎが にっこり。");
    expect(plotMessage("sprout", "flower", false)).toBe("はなの めが でたよ。");
    expect(plotMessage("sprout", "flower", true)).toBe(puddleMessage);
    expect(plotMessage("delivered", "flower", false)).toBe("むぎに なえを とどけたよ。はなが さいたら、まちに わけようね。");
    expect(plotMessage("delivered", "komatsuna", false)).toBe("むぎに なえを とどけたよ。こまつなを そだてて、おすそわけしようね。");
  });
});

describe("compatibility opening on the v5 garden (step 16)", () => {
  const day = 50;
  const chosen = (seed: "flower" | "komatsuna" = "flower"): Progress => {
    const p = newProgress(day);
    p.street.metMugi = true;
    expect(chooseOpening(p, seed, day)).toBe(true);
    return p;
  };

  it("choosing a packet grants both, sows the chosen one in cell 8 and keeps the other", () => {
    const p = chosen("flower");
    expect(p.garden).toMatchObject({ opening: "planting", openingSeed: "flower", openingCell: 8, sown: 1 });
    expect(openingPlot(p.garden)).toMatchObject({ cell: 8, stage: "seeded", seed: "flower" });
    expect(p.grants["story:first-packets"]).toBe(day);
    expect(seedCount(p, "flower")).toBe(0);
    expect(seedCount(p, "komatsuna")).toBe(1);
    expect(legacyStage(p.garden)).toBe("seeds");
    expect(chooseOpening(p, "komatsuna", day)).toBe(false);
  });

  it("ends in the same garden and seed counts as a migrated v4 seeds save", () => {
    const migrated = readSave(memoryStorage({ [saveKey]: JSON.stringify(v4StageSave("seeds")) }), saveKey, day).progress;
    const p = chosen("flower");
    expect(p.garden).toEqual(migrated.garden);
    // Both hold the other packet ×1 (the v4 fixture had no komatsuna; its 2 flower seeds were bought earlier).
    expect(seedCount(p, "komatsuna")).toBe(1);
    expect(seedCount(migrated, "komatsuna")).toBe(1);
    expect(p.grants["story:first-packets"]).toBe(migrated.grants["story:first-packets"]);
  });

  it("water first floats, then cover and water plant once with the retry recorded (R16)", () => {
    const p = chosen();
    const results: string[] = [];
    const act = (action: "cover" | "water") => {
      const result = tendOpening(p, action, day);
      results.push(result);
      if (result === "float") markAttempt(p, "plant", "retried");
      if (result === "planted") finishScene(p, "plant", day);
    };
    act("water");
    expect(legacyStage(p.garden)).toBe("seeds");
    act("cover");
    expect(legacyStage(p.garden)).toBe("covered");
    act("water");
    expect(results).toEqual(["float", "covered", "planted"]);
    expect(p.evidence.plant).toMatchObject({ day, hinted: false, retried: true });
    expect(p.garden).toMatchObject({ opening: "planted", plantedOn: day });
    expect(openingPlot(p.garden)).toMatchObject({ stage: "growing", plantedOn: day, wateredOn: day, grewOn: day, growth: 0 });
    expect(legacyStage(p.garden)).toBe("planted");
    expect(tendOpening(p, "water", day)).toBe("float");
  });

  it("the next day sprouts; delivering waters the plant today", () => {
    const p = chosen("komatsuna");
    tendOpening(p, "cover", day);
    tendOpening(p, "water", day);
    expect(promoteGarden(p, day + 1)).toBe(true);
    expect(legacyStage(p.garden)).toBe("sprout");
    deliverOpening(p, day + 1);
    expect(legacyStage(p.garden)).toBe("delivered");
    expect(openingPlot(p.garden)).toMatchObject({ growth: 1, wateredOn: day + 1 });
  });

  // Step 16 review N2: a migrated v4 sprout delivered on its load day is one stage further the next day, no more.
  it("delivering a migrated sprout on day D gives growth 2 on D+1, not harvestable", () => {
    const p = readSave(memoryStorage({ [saveKey]: JSON.stringify(v4StageSave("sprout")) }), saveKey, day).progress;
    deliverOpening(p, day);
    expect(openingPlot(p.garden)).toMatchObject({ growth: 1, wateredOn: day });
    const next = growPlots(p.garden, day + 1).garden;
    expect(openingPlot(next)!.growth).toBe(2);
    expect(growPlots(next, day + 2).grew).toBe(0);
  });
});
