import indexHtml from "../index.html?raw";
import { describe, expect, it } from "vitest";
import { catalog } from "./catalog";
import { maskTarget, plainText } from "./minigames/mask";
import { ruby } from "./scenes";

// Screen readers must say 花, never 花はな: every rendered <rt> carries aria-hidden.
const hidden = (html: string) => {
  const rts = html.match(/<rt\b[^>]*>/g) ?? [];
  return rts.length > 0 && rts.every((tag) => /aria-hidden="true"/.test(tag));
};

describe("ruby helpers hide readings from assistive tech", () => {
  it("scenes ruby()", () => {
    expect(ruby("花", "はな")).toBe('<ruby>花<rt aria-hidden="true">はな</rt></ruby>');
  });
  it("catalog names (rb)", () => {
    for (const entry of Object.values(catalog)) if (/<ruby>/.test(entry.name)) expect(hidden(entry.name)).toBe(true);
  });
  it("static index.html", () => {
    expect(indexHtml).toMatch(/<rt /);
    expect(indexHtml).not.toMatch(/<rt>/);
  });
  it("no source file emits a bare <rt>", () => {
    const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true });
    for (const [file, text] of Object.entries(sources)) expect(text, file).not.toMatch(/<rt>/);
  });
});

describe("strip and parse helpers accept attributed rt", () => {
  const html = `お${ruby("手本", "てほん")}を${ruby("見", "み")}る`;
  it("plainText drops readings, keeps kanji", () => {
    expect(plainText(html)).toBe("お手本を見る");
  });
  it("maskTarget still masks the whole ruby word", () => {
    const masked = maskTarget(html, "本");
    expect(masked).toBe(`おてほんを${ruby("見", "み")}る`);
    expect(masked).not.toContain("本");
  });
});
