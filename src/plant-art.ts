import type { SeedId } from "./catalog";
import type { Growth } from "./garden";
import flowerSprout from "./assets/sprites/sprout_flower.png";
import komatsunaSprout from "./assets/sprites/sprout_komatsuna.png";
import flowerRipe from "./assets/sprites/gift_flower.png";
import komatsunaRipe from "./assets/sprites/gift_komatsuna.png";
import flowerLeaf from "./assets/sprites/leaf_flower.png";
import komatsunaLeaf from "./assets/sprites/leaf_komatsuna.png";
import daikonLeaf from "./assets/sprites/leaf_daikon.png";
import flowerBud from "./assets/sprites/bud_flower.png";
import redFlowerBud from "./assets/sprites/bud_red_flower.png";
import blueFlowerBud from "./assets/sprites/bud_blue_flower.png";
import komatsunaBud from "./assets/sprites/bud_komatsuna.png";
import daikonBud from "./assets/sprites/bud_daikon.png";
import redFlowerRipe from "./assets/sprites/ripe_red_flower.png";
import blueFlowerRipe from "./assets/sprites/ripe_blue_flower.png";
import daikonRipe from "./assets/sprites/ripe_daikon.png";

// The plant drawn on a growing plot (design §5.10): め, はっぱ, つぼみ, とれごろ. All three flowers share their め and
// はっぱ art; daikon shares komatsuna's め. Growth 0 is still under the soil.
const stages: Record<SeedId, readonly [string, string, string, string]> = {
  flower: [flowerSprout, flowerLeaf, flowerBud, flowerRipe],
  "red-flower": [flowerSprout, flowerLeaf, redFlowerBud, redFlowerRipe],
  "blue-flower": [flowerSprout, flowerLeaf, blueFlowerBud, blueFlowerRipe],
  komatsuna: [komatsunaSprout, komatsunaLeaf, komatsunaBud, komatsunaRipe],
  daikon: [komatsunaSprout, daikonLeaf, daikonBud, daikonRipe],
};

/** The sprite URL for a plant at `growth`, or null while it is still a seed under the soil. */
export function plantSprite(seed: SeedId, growth: Growth): string | null {
  return growth === 0 ? null : stages[seed][growth - 1];
}
