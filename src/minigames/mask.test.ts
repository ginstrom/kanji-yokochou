import { describe, expect, it } from "vitest";
import { ruby } from "../scenes";
import { maskTarget, plainText } from "./mask";

describe("maskTarget (step 06)", () => {
  it("replaces a ruby word containing the target with its reading", () => {
    expect(maskTarget(ruby("一度", "いちど"), "一")).toBe("いちど");
    expect(maskTarget(ruby("お手本", "おてほん"), "手")).toBe("おてほん");
    expect(maskTarget(`お${ruby("手本", "てほん")}を ${ruby("見", "み")}る`, "本")).toBe(`おてほんを ${ruby("見", "み")}る`);
  });

  it("returns a string without the target unchanged", () => {
    const html = `${ruby("言葉", "ことば")}を ${ruby("漢字", "かんじ")}で ${ruby("書", "か")}こう`;
    expect(maskTarget(html, "雨")).toBe(html);
  });

  it("replaces a bare target outside ruby with its kanjiReading", () => {
    expect(maskTarget("雨の お手本", "雨")).toBe("あめの お手本");
    expect(maskTarget(`雨を ${ruby("書", "か")}く`, "雨")).toBe(`あめを ${ruby("書", "か")}く`);
    expect(maskTarget("一つ", "一")).toBe("ひとつ");
  });
});

describe("plainText", () => {
  it("drops ruby readings and tags, keeping bare kanji (exception 4)", () => {
    expect(plainText(`${ruby("答", "こた")}えを ${ruby("見", "み")}る`)).toBe("答えを 見る");
    expect(plainText(maskTarget(`お${ruby("手本", "てほん")}`, "手"))).toBe("おてほん");
    expect(plainText("<span>A</span> &amp; B")).toBe("A & B");
  });
});
