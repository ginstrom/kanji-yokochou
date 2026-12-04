import { describe, expect, it } from "vitest";
import { notebookTitleHtml, studioBadgeHtml } from "./neighborhood";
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

describe("studioBadgeHtml (follow-up 2026-12-04)", () => {
  it("is 【新】 with the reading しん, hidden from screen readers", () => {
    expect(studioBadgeHtml()).toBe(`<span class="pin-new" aria-hidden="true">【${ruby("新", "しん")}】</span>`);
  });
});

describe("名前を 変える beside the 手帳 heading (follow-up 2026-12-04)", () => {
  it("sits in the 手帳 header after 閉じる, so 閉じる keeps the dialog's first focus", async () => {
    const { default: page } = await import("../index.html?raw");
    const header = page.match(/<dialog id="notebook"[^>]*>\s*<header>([\s\S]*?)<\/header>/)?.[1] ?? "";
    const button = header.match(/<button type="button" id="rename-pup-quick"[^>]*>([\s\S]*?)<\/button>/);
    expect(button?.[1]).toBe(`<span aria-hidden="true">✎</span> ${ruby("名前", "なまえ")}を ${ruby("変", "か")}える`);
    expect(header.indexOf("閉")).toBeLessThan(header.indexOf('id="rename-pup-quick"'));
    expect(header.indexOf('id="notebook-title"')).toBeLessThan(header.indexOf("閉"));
  });
});
