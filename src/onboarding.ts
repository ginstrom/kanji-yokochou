import { isGradeId, startableGrades } from "./chapters";
import type { ChapterEntry, GradeId } from "./chapters";
import type { Progress } from "./progress";
import type { PupName } from "./pup-name";

// New-player onboarding state (player-onboarding contract C7, design §5.5): name, then the 級 picker only when two or
// more 級 are startable, then the move-in. Pure: no DOM. Naming and starting grant nothing (R10).

export type OnboardingStep = "name" | "grade" | "move-in" | null;

export function onboardingStep(p: Progress, _registry: readonly ChapterEntry[], _owned: ReadonlySet<string>): OnboardingStep {
  if (p.introSeen) return null;
  if (p.pup === null) return "name";
  if (p.start === null) return "grade";
  return "move-in";
}

/**
 * Names the pup. A new player with fewer than two startable 級 also starts at 10級, so the picker is skipped. On a
 * started save (a rename) only `pup` changes.
 */
export function commitName(p: Progress, value: PupName, registry: readonly ChapterEntry[], owned: ReadonlySet<string>): void {
  p.pup = value;
  if (p.start === null && startableGrades(registry, owned).length < 2) commitStart(p, "10");
}

/** Starts the game at `grade`. No badge, grant, reward or other field. */
export function commitStart(p: Progress, grade: GradeId): void {
  p.start = grade;
  p.studyGrade = grade;
  p.chapter = grade;
}

/** The entries the 級 picker lists: startable and accessible, in registry order. */
export function pickerOptions(registry: readonly ChapterEntry[], owned: ReadonlySet<string>): ChapterEntry[] {
  const open = startableGrades(registry, owned);
  return registry.filter((entry) => open.includes(entry.grade));
}

export interface PickerTap {
  /** A tap on an option. True when it started the game; false for a second tap or a value that is not a 級. */
  choose(value: unknown): boolean;
  /** Call when the picker is drawn anew: the next tap counts again. */
  reset(): void;
}

/** The picker's tap path: the first tap commits the start, saves once, then calls `done`; later taps do nothing. */
export function startPicker(deps: { current: () => Progress; persist: () => boolean; done: () => void }): PickerTap {
  let picked = false;
  return {
    choose(value) {
      if (picked || !isGradeId(value)) return false;
      picked = true;
      commitStart(deps.current(), value);
      deps.persist();
      deps.done();
      return true;
    },
    reset() { picked = false; },
  };
}
