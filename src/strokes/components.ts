import type { GuideComponent, StrokeGuide } from "./types";

/** Every component group containing the stroke (0-based), outermost first: the list is in document order (contract C6). Pure. */
export function componentsAt(guide: StrokeGuide, stroke: number): GuideComponent[] {
  return guide.components.filter(({ from, to }) => from <= stroke && stroke <= to);
}
