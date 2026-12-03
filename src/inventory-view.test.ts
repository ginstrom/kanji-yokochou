import { describe, expect, it } from "vitest";
import { inventoryCopy, inventoryHtml } from "./inventory-view";
import { newProgress } from "./progress";
import { grant, addSeeds } from "./rewards";

const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const section = (html: string, id: string): string => html.split(`id="${id}"`)[1]?.split("</section>")[0] ?? "";

describe("もちもの dialog (step 18)", () => {
  it("has the three sections in order, a title and a close button, with ruby", () => {
    const html = inventoryHtml(newProgress(0));
    expect(plain(html)).toContain("持ち物");
    expect(html).toContain('id="inventory-title"');
    expect(html).toContain("data-inventory-close");
    expect(html.indexOf("inventory-seeds")).toBeLessThan(html.indexOf("inventory-tools"));
    expect(html.indexOf("inventory-tools")).toBeLessThan(html.indexOf("inventory-decorations"));
    expect(html.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/[一-鿿]/);
    expect(plain(inventoryCopy.seeds)).toBe("種");
    expect(plain(inventoryCopy.tools)).toBe("道具");
    expect(plain(inventoryCopy.decorations)).toBe("飾り");
  });

  it("is read-only: the close button is the only button", () => {
    const p = newProgress(0);
    addSeeds(p, "flower", 2);
    expect(inventoryHtml(p).match(/<button/g)).toHaveLength(1);
  });

  it("lists seeds with counts, in catalog order, and leaves out seeds at 0", () => {
    const p = newProgress(0);
    addSeeds(p, "daikon", 1);
    addSeeds(p, "komatsuna", 3);
    addSeeds(p, "flower", 1);
    p.inventory.seeds["red-flower"] = 0;
    const seeds = plain(section(inventoryHtml(p), "inventory-seeds"));
    expect(seeds).toMatch(/花.*×1.*小松菜.*×3.*大根.*×1/s);
    expect(seeds).not.toContain("赤い");
  });

  it("says how to get seeds when there are none", () => {
    expect(plain(section(inventoryHtml(newProgress(0)), "inventory-seeds"))).toContain("種が ないよ。収穫 すると 種が とれるよ。");
  });

  it("always shows じょうろ and adds the sprinkler and trowel when owned", () => {
    const p = newProgress(0);
    expect(plain(section(inventoryHtml(p), "inventory-tools"))).toContain("じょうろ");
    expect(plain(section(inventoryHtml(p), "inventory-tools"))).not.toContain("こて");
    p.inventory.tools.push("trowel", "sprinkler");
    const tools = plain(section(inventoryHtml(p), "inventory-tools"));
    expect(tools).toMatch(/じょうろ.*スプリンクラー.*こて|じょうろ.*こて.*スプリンクラー/s);
  });

  it("lists owned decorations and marks the placed ones 飾っている", () => {
    const p = newProgress(0);
    expect(plain(section(inventoryHtml(p), "inventory-decorations"))).toContain("まだ ないよ");
    grant(p, "badge:collar-10", 1);
    p.inventory.decorations.push("scarecrow");
    p.placements.front.door = "scarecrow";
    const html = section(inventoryHtml(p), "inventory-decorations");
    expect(plain(html)).toContain("かかし");
    expect(plain(html)).toContain("花丸の ちょうちん");
    const items = html.split("<li").slice(1).map(plain);
    expect(items.find((item) => item.includes("かかし"))).toContain("飾っている");
    expect(items.find((item) => item.includes("ちょうちん"))).not.toContain("飾っている");
    p.placements.garden[3] = "lantern-hanamaru";
    expect(plain(section(inventoryHtml(p), "inventory-decorations")).match(/飾っている/g)).toHaveLength(2);
  });
});

describe("おもちゃ in もちもの (step 23b)", () => {
  const holding = () => {
    const p = newProgress(0);
    p.inventory.toys = { sparkler: 1, balloon: 3 };
    return p;
  };

  it("adds an おもちゃ section after the decorations", () => {
    const html = inventoryHtml(holding(), true);
    expect(html.indexOf("inventory-decorations")).toBeLessThan(html.indexOf("inventory-toys"));
    expect(plain(section(html, "inventory-toys"))).toMatch(/おもちゃ.*線香花火×1あそぶ.*紙ふうせん×3あそぶ/);
    expect(html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/aria-label="[^"]*"/g, "")).not.toMatch(/[一-鿿]/);
  });

  it("offers あそぶ only where toys can be played; otherwise the list stays read-only", () => {
    expect(inventoryHtml(holding(), true).match(/data-toy-play/g)).toHaveLength(2);
    const away = inventoryHtml(holding(), false);
    expect(away).not.toContain("data-toy-play");
    expect(away.match(/<button/g)).toHaveLength(1);
  });
});
