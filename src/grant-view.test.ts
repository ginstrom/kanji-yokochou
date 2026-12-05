import { describe, expect, it } from "vitest";
import { grantCardHtml, letterHtml, letterHead } from "./grant-view";
import { grantSpec } from "./catalog";
import { newProgress } from "./progress";

const p = newProgress(10);
const plain = (html: string): string => html.replace(/<rt[^>]*>[^<]*<\/rt>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

describe("grant card (step 20)", () => {
  it("shows each item's sprite at 24 px, its name and count, and the speaker's line", () => {
    const html = grantCardHtml(grantSpec("quest:sprout", p)!);
    expect(html.match(/<img[^>]*width="24" height="24" alt=""/g)).toHaveLength(2);
    expect(plain(html)).toBe("花 ×1 小松菜 ×1 むぎ「お礼に、種を どうぞ。」");
    expect(html).toContain("<ruby>");
  });

  it("names a unique item without a count, with its line", () => {
    expect(plain(grantCardHtml(grantSpec("quest:first-harvest", p)!))).toBe("大根 ×1 むぎ「初めての 収穫、おめでとう！ 大根の 種を どうぞ。」");
    expect(plain(grantCardHtml(grantSpec("badge:collar-10", p)!))).toBe("花丸の ちょうちん 先生「お祝いの ちょうちんだよ。」");
  });

  it("is empty for a spec with nothing to show", () => {
    expect(grantCardHtml(grantSpec("quest:park", p)!)).toBe("");
  });
});

describe("Mugi's letter (step 20)", () => {
  it("opens with the design line, in ruby", () => {
    expect(plain(letterHead)).toBe("むぎからの お手紙：これまで がんばった 分、とって おいたよ。");
    expect(letterHead).toContain("<ruby>手紙<rt aria-hidden=\"true\">てがみ</rt></ruby>");
    expect(letterHead).toContain("<ruby>分<rt aria-hidden=\"true\">ぶん</rt></ruby>");
  });

  it("lists what arrived: seeds summed, one どんぐり total, and the teacher's line", () => {
    const html = letterHtml(
      ["rank:shuji:雨:D", "rank:shuji:雨:C", "rank:shuji:雨:B", "quest:sprout", "quest:paint", "quest:first-harvest", "badge:collar-10"], p);
    expect(html).toContain('role="status"');
    expect(plain(html)).toBe(
      "むぎからの お手紙：これまで がんばった 分、とって おいたよ。 花 ×1 小松菜 ×1 赤い 花 ×1 大根 ×1 花丸の ちょうちん どんぐり 16 先生「お祝いの ちょうちんだよ。」");
  });

  it("sums seeds across grants and leaves out どんぐり when none arrived", () => {
    const html = letterHtml(["quest:sprout", "quest:paint"], p);
    expect(plain(html)).not.toContain("どんぐり");
    expect(plain(letterHtml(["rank:shuji:土:D"], p))).toContain("どんぐり 3");
  });

  it("never names a kanji or rank letter from the rank grants, so no hidden write target can leak", () => {
    const html = plain(letterHtml(["rank:shuji:雨:D", "rank:shuji:土:C"], p));
    expect(html).not.toMatch(/[雨土水]/);
    expect(html).not.toContain("クリア");
  });
});
