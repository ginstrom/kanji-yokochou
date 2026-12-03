import { describe, expect, it } from "vitest";
import { seedIds } from "./catalog";
import { plantSprite } from "./plant-art";

describe("plant sprites (step 18)", () => {
  it("draws nothing for the seed under the soil", () => {
    for (const seed of seedIds) expect(plantSprite(seed, 0)).toBeNull();
  });

  it("has a sprite for every seed at め, はっぱ, つぼみ and とれごろ", () => {
    for (const seed of seedIds) {
      for (const growth of [1, 2, 3, 4] as const) expect(plantSprite(seed, growth), `${seed} ${growth}`).toEqual(expect.stringMatching(/\.png/));
    }
  });

  it("changes with the stage, and the three flowers differ once they bud", () => {
    for (const seed of seedIds) {
      const stages = ([1, 2, 3, 4] as const).map((growth) => plantSprite(seed, growth));
      expect(new Set(stages).size, seed).toBe(4);
    }
    const buds = (["flower", "red-flower", "blue-flower"] as const).map((seed) => plantSprite(seed, 3));
    expect(new Set(buds).size).toBe(3);
    const ripe = (["flower", "red-flower", "blue-flower"] as const).map((seed) => plantSprite(seed, 4));
    expect(new Set(ripe).size).toBe(3);
  });
});
