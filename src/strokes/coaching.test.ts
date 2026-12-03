import { describe, expect, it } from "vitest";
import { typeCoaching } from "./coaching";

// Design §4.3 coaching for derived guides: the first character of kvg:type picks the line (copy is provisional).
const r = (base: string, reading: string) => `<ruby>${base}<rt aria-hidden=\"true\">${reading}</rt></ruby>`;
const kakume = r("画目", "かくめ");

describe("typeCoaching", () => {
  it.each([
    ["㇐", 1, `1${kakume}の ${r("横線", "よこせん")}を ${r("確", "たし")}かめよう。`],
    ["㇐b/㇔", 2, `2${kakume}の ${r("横線", "よこせん")}を ${r("確", "たし")}かめよう。`],
    ["㇑a", 3, `3${kakume}を まっすぐ ${r("下", "した")}へ。`],
    ["㇒", 4, `4${kakume}は、${r("左下", "ひだりした")}へ はらおう。`],
    ["㇏", 5, `5${kakume}は、${r("右下", "みぎした")}へ はらおう。`],
    ["㇔/㇏", 6, `6${kakume}の ${r("点", "てん")}の ${r("場所", "ばしょ")}を ${r("確", "たし")}かめよう。`],
    ["㇕b", 7, `7${kakume}は、${r("曲", "ま")}がる ところを ${r("確", "たし")}かめよう。`],
    ["㇄a", 8, `8${kakume}は、${r("曲", "ま")}がる ところを ${r("確", "たし")}かめよう。`],
    ["㇚", 9, `9${kakume}は、${r("終", "お")}わりで はねよう。`],
    ["㇟a/㇏", 10, `10${kakume}は、${r("終", "お")}わりで はねよう。`],
    ["㇓", 11, `11${kakume}は、${r("左下", "ひだりした")}へ はらおう。`],
    ["㇈a", 12, `12${kakume}は、${r("曲", "ま")}がる ところを ${r("確", "たし")}かめよう。`],
    ["㇛", 13, `13${kakume}は、${r("曲", "ま")}がる ところを ${r("確", "たし")}かめよう。`],
    ["㇜", 14, `14${kakume}は、${r("曲", "ま")}がる ところを ${r("確", "たし")}かめよう。`],
    ["㇀", 15, `15${kakume}は、${r("右上", "みぎうえ")}へ はね${r("上", "あ")}げよう。`],
    ["㇀/㇐", 16, `16${kakume}は、${r("右上", "みぎうえ")}へ はね${r("上", "あ")}げよう。`],
    ["㇃", 11, `11${kakume}を お${r("手本", "てほん")}と ${r("比", "くら")}べてみよう。`],
    ["", 12, `12${kakume}を お${r("手本", "てほん")}と ${r("比", "くら")}べてみよう。`],
  ])("%s, stroke %i", (type, n, line) => {
    expect(typeCoaching(type, n)).toBe(line);
  });

  it("covers every turn and hook listed in §4.3, including the follow-up rows ㇈ ㇛ ㇜", () => {
    for (const turn of "㇕㇆㇗㇙㇇㇖㇄㇅㇈㇛㇜") expect(typeCoaching(turn, 1)).toContain("ところを");
    for (const hook of "㇚㇟㇁") expect(typeCoaching(hook, 1)).toContain("はねよう");
  });
});
