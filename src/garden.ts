export type Seed = "flower" | "komatsuna";
export type Garden =
  | { stage: "choose" }
  | { stage: "seeds" | "covered"; seed: Seed }
  | { stage: "planted"; seed: Seed; plantedOn: number }
  | { stage: "sprout" | "delivered"; seed: Seed };

export type GardenAction = "cover" | "water";

export function tendGarden(garden: Garden, action: GardenAction, day: number): Garden {
  if (garden.stage === "seeds" && action === "cover") {
    return { ...garden, stage: "covered" };
  }

  if (garden.stage === "covered" && action === "water") {
    return { ...garden, stage: "planted", plantedOn: day };
  }

  return garden;
}
