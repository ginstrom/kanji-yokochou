import type { Ink, StrokeGuide } from "../strokes/types";

/**
 * A synthetic guide for tests (contract C2): `numbers` from the stroke starts, `types` all "", no turns or components, `demo` the strokes themselves, provisional.
 * Every test that builds a `StrokeGuide` by hand goes through here, so a new field touches only this helper.
 */
export function makeGuide(strokes: Ink, extra: Partial<StrokeGuide> = {}): StrokeGuide {
  return {
    strokes,
    numbers: strokes.map((stroke) => ({ ...stroke[0] })),
    types: strokes.map(() => ""),
    turns: {},
    components: [],
    demo: strokes,
    reviewStatus: "provisional",
    ...extra,
  };
}
