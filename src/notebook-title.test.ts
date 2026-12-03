import { describe, expect, it } from "vitest";
import { notebookTitleHtml } from "./neighborhood";
import { maskTarget } from "./minigames/mask";
import { ruby } from "./scenes";

const title = ruby("漢字手帳", "かんじてちょう");

describe("notebookTitleHtml (N4)", () => {
  it("puts the name before 漢字手帳", () => {
    expect(notebookTitleHtml({ pup: { name: "ハナ", reading: null } })).toBe(`ハナの ${title}`);
  });

  it("is the bare ruby heading with no name", () => {
    expect(notebookTitleHtml({ pup: null })).toBe(title);
  });

  it("escapes the name and keeps every rt aria-hidden", () => {
    const html = notebookTitleHtml({ pup: { name: "<b>", reading: null } });
    expect(html).toContain("&lt;b&gt;");
    expect(html).not.toContain("<b>");
    const rts = html.match(/<rt\b[^>]*>/g) ?? [];
    expect(rts.length).toBeGreaterThan(0);
    for (const rt of rts) expect(rt).toContain('aria-hidden="true"');
  });

  it("masks a kanji name holding the write target to its reading", () => {
    const masked = maskTarget(notebookTitleHtml({ pup: { name: "花子", reading: "はなこ" } }), "花");
    expect(masked).toContain("はなこ");
    expect(masked).not.toContain("花");
  });
});
