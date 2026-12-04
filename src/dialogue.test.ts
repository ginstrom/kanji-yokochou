import { describe, expect, it } from "vitest";
import { greetingCard } from "./dialogue";
import { pupName } from "./pup-name";
import { ruby } from "./scenes";

const plate = (html: string) => html.match(/<span class="dialogue-name">([\s\S]*?)<\/span>(?=\s*<span class="dialogue-line")/)?.[1];
const named = (name: string, reading: string | null = null) => pupName({ pup: { name, reading } });

describe("greetingCard nameplate (N3)", () => {
  it("shows the pup's name on the pup's line", () => {
    expect(plate(greetingCard(1, false, named("ハナ")))).toBe("ハナ");
  });

  it("keeps むぎ on Mugi's lines", () => {
    for (const index of [0, 2, 3]) expect(plate(greetingCard(index, false, named("ハナ")))).toBe("むぎ");
  });

  it("falls back to こいぬ and never says ぼく", () => {
    expect(plate(greetingCard(1, false, pupName({ pup: null })))).toBe("こいぬ");
    expect(greetingCard(1, true, named("ハナ"))).not.toContain("ぼく");
  });

  it("renders a kanji name as ruby with an aria-hidden reading", () => {
    expect(plate(greetingCard(1, false, named("花子", "はなこ")))).toBe(ruby("花子", "はなこ"));
    expect(ruby("花子", "はなこ")).toContain('<rt aria-hidden="true">はなこ</rt>');
  });
});

describe("greetingCard skip button", () => {
  it("names the 「>>」 button in Japanese for screen readers (bare kanji, appendix B row 186)", () => {
    expect(greetingCard(0, false, named("ハナ"))).toMatch(/<button type="button" data-action="dialogue-skip" aria-label="会話を スキップ">&gt;&gt;<\/button>/);
  });
});
