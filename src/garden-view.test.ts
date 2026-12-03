import { describe, expect, it } from "vitest";
import { boardCopy } from "./garden-view";

const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const bare = (html: string): string => html.replace(/<ruby>.*?<\/ruby>/g, "").replace(/<[^>]+>/g, "");

describe("sprinkler copy (step 22, design §A.4)", () => {
  it("says what the design says, with furigana on every kanji", () => {
    expect(plain(boardCopy.sprinkler)).toBe("スプリンクラーで 全部 水やり");
    expect(plain(boardCopy.sprinkled(2))).toBe("2つの 畑に 水を あげたよ。");
    expect(bare(boardCopy.sprinkler)).not.toMatch(/[一-鿿]/);
    expect(bare(boardCopy.sprinkled(2))).not.toMatch(/[一-鿿]/);
  });
});
