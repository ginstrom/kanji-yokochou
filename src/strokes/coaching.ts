import { ruby } from "../scenes";

// Design §4.3: coaching for KanjiVG-derived guides, chosen by the first character of the worst stroke's kvg:type.
// Copy is provisional and copied exactly from the design (natural kanji with ruby). ㇓ ㇈ ㇛ ㇜ ㇀ are the step 11
// follow-up rows; the importer's turn types (scripts/kanjivg-import.mjs) must list every turn here.
const turns = new Set([..."㇕㇆㇗㇙㇇㇖㇄㇅㇈㇛㇜"]);
const leftSweeps = new Set([..."㇒㇓"]);
const hooks = new Set([..."㇚㇟㇁"]);
const tashikameyou = `${ruby("確", "たし")}かめよう。`;

/** The coaching line for stroke `n` (1-based) of KanjiVG type `type` (a suffix such as `a` or `/㇏` is ignored). */
export function typeCoaching(type: string, n: number): string {
  const kakume = `${n}${ruby("画目", "かくめ")}`;
  const first = [...type][0] ?? "";
  if (first === "㇐") return `${kakume}の ${ruby("横線", "よこせん")}を ${tashikameyou}`;
  if (first === "㇑") return `${kakume}を まっすぐ ${ruby("下", "した")}へ。`;
  if (leftSweeps.has(first)) return `${kakume}は、${ruby("左下", "ひだりした")}へ はらおう。`;
  if (first === "㇏") return `${kakume}は、${ruby("右下", "みぎした")}へ はらおう。`;
  if (first === "㇀") return `${kakume}は、${ruby("右上", "みぎうえ")}へ はね${ruby("上", "あ")}げよう。`;
  if (first === "㇔") return `${kakume}の ${ruby("点", "てん")}の ${ruby("場所", "ばしょ")}を ${tashikameyou}`;
  if (turns.has(first)) return `${kakume}は、${ruby("曲", "ま")}がる ところを ${tashikameyou}`;
  if (hooks.has(first)) return `${kakume}は、${ruby("終", "お")}わりで はねよう。`;
  return `${kakume}を お${ruby("手本", "てほん")}と ${ruby("比", "くら")}べてみよう。`;
}
