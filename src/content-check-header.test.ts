import { describe, expect, it, vi } from "vitest";

// Stroke guides step 03: with no `source` field, an invalid KanjiVG header is reported whenever any guide is registered.
vi.mock("./strokes", async (importOriginal) => ({ ...await importOriginal<typeof import("./strokes")>(), kanjivgHeader: () => null }));

const { guideProblems } = await import("./content-check");

describe("guideProblems with a broken KanjiVG header", () => {
  it("reports the invalid provenance header", () => {
    expect(guideProblems()).toContain("kanjivg: the provenance header (source, release, commit, license, attribution, changes) is invalid");
  });
});
