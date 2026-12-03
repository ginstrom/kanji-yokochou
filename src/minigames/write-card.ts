import type { WriteItem } from "../curriculum-items";
import { ruby } from "../scenes";

// The `write` card's prompt and copy (step 06). Its own module so the desk and the adapter can both import it
// without an import cycle at load time.

/** `write` card copy (design §A.1, provisional). */
export const writeCopy = {
  heading: `${ruby("言葉", "ことば")}を ${ruby("漢字", "かんじ")}で ${ruby("書", "か")}こう`,
  peek: `お${ruby("手本", "てほん")}を ちらっと ${ruby("見", "み")}る`,
  reveal: `${ruby("答", "こた")}えを ${ruby("見", "み")}る`,
  unclear: `うーん、よく ${ruby("見", "み")}えなかったよ。もう ${ruby("一度", "いちど")} ${ruby("書", "か")}いてみよう。`,
  correct: `${ruby("正解", "せいかい")}！`,
} as const;

/** The item's phrase with its kana boxed; the brackets are text, so screen readers say 「［あめ］」. Never the answer. */
export function writePrompt(item: WriteItem): string {
  const bracket = (b: string) => `<span class="write-bracket">${b}</span>`;
  return `${item.before}<span class="write-target">${bracket("［")}${item.kana}${bracket("］")}</span>${item.after}`;
}
