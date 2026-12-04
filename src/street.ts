import { assertNever } from "./assert-never";
import { atLeast } from "./chapters";
import type { GradeId } from "./chapters";
import { shopOpen } from "./garden";
import type { Garden } from "./garden";
import type { Place, Progress } from "./progress";
import type { SceneId } from "./scenes";

export const discoveries = ["daikon", "frog"] as const;
export type Discovery = (typeof discoveries)[number];

export interface Street {
  metMugi: boolean;
  greetingLine: number | null;
  discoveries: Discovery[];
}

export function isStreetOpen(garden: Garden): boolean {
  return garden.opening === "planted" || garden.opening === "sprout" || garden.opening === "delivered";
}

export function canVisit(place: Place, progress: Progress, chapter: GradeId): boolean {
  switch (place) {
    case "garden":
    case "review":
      return true;
    case "pond":
      return progress.raincoat.earned;
    case "studio":
      return atLeast(chapter, "9");
    case "trial":
      return isStreetOpen(progress.garden) && (!!progress.trial || !progress.badges["collar-10"] || !!progress.errand);
    case "park":
    case "paint":
    case "brush":
      return isStreetOpen(progress.garden);
    case "river":
      return shopOpen(progress.garden); // river fishing: the river opens with Mugi's shed
    default:
      return assertNever(place);
  }
}

/** The studio pin wears its ribbon while the collar is held and the front door is still unpainted. */
export function studioIsNew(progress: Progress): boolean {
  return !!progress.badges["collar-10"] && progress.homeDoor === null;
}

/** The park notice to show today: the closed sign first, then the inside notice from the next day on. */
export function parkScene(progress: Progress, day: number): SceneId | null {
  const first = progress.evidence.parkClosed;
  if (!first) return "parkClosed";
  return day > first.day && !progress.evidence.parkInside ? "parkInside" : null;
}
