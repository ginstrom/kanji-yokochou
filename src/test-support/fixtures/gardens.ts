// v5 gardens for the compatibility opening (step 16), built directly so reader tests do not depend on the migration.
import type { Garden, Plot } from "../../garden";

type OpeningStage = "seeds" | "covered" | "planted" | "sprout" | "delivered";

/** The opening at an old one-plot stage: plot in cell 8; `plantedOn` dates `planted` (and the plant for later stages). */
export function openingGarden(stage: OpeningStage, seed: "flower" | "komatsuna" = "flower", plantedOn = 0): Garden {
  const growing = stage !== "seeds" && stage !== "covered";
  const plot: Plot = growing
    ? { cell: 8, stage: "growing", seed, plantedOn, wateredOn: plantedOn, grewOn: plantedOn, growth: stage === "planted" ? 0 : 1 }
    : { cell: 8, stage: stage === "seeds" ? "seeded" : "covered", seed, plantedOn: null, wateredOn: null, grewOn: null, growth: 0 };
  return {
    opening: growing ? stage : "planting", openingSeed: seed, openingCell: 8, plantedOn: growing ? plantedOn : null,
    plots: [plot], sown: 1, harvested: 0,
  };
}
