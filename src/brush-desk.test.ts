import { describe, expect, it } from "vitest";
import { canvasLabels, deskCopy, deskTemplate, traceCapHint, writeAnswer } from "./brush-desk";
import { kanjiReading } from "./curriculum";
import { practiceWriteItem } from "./curriculum-items";
import { maskTarget, plainText } from "./minigames/mask";
import { chipFor, clearedLine, emptyLine, queueLine, toastFor } from "./minigames/shuji";
import { writeCopy, writePrompt } from "./minigames/write-card";
import { ruby } from "./scenes";
import { servedKanji } from "./strokes/served";

const han = /\p{Script=Han}/u;

describe("おけいこ desk strings (step 06)", () => {
  it("keeps all Japanese out of the template, so every string is painted through the mask", () => {
    expect(deskTemplate()).not.toMatch(han);
    for (const key of deskTemplate().matchAll(/data-copy(?:-label)?="(\w+)"/g)) expect(deskCopy).toHaveProperty(key[1]);
    expect(deskCopy.capHint).toBe(traceCapHint);
  });

  it("never shows a served write card's kanji, in text or labels, while its answer is hidden", () => {
    for (const k of servedKanji) {
      const shown = [
        ...Object.values(deskCopy), ...Object.values(writeCopy), writePrompt(practiceWriteItem(k)!),
        chipFor("queue"), chipFor("new"), chipFor("focus"), queueLine({ due: 4, fresh: 2 }),
        ...[0, 1, 3, 10].map((days) => toastFor({ grade: "good", due: 100 + days, points: 0, skill: "雨:order" }, 100)),
        emptyLine(3), clearedLine([{ kanji: "雨", rank: "D" }]) ?? "",
      ].map((html) => maskTarget(html, k));
      const labels = [canvasLabels.model(k, true), canvasLabels.sheet(k), canvasLabels.saved(k, 1), deskCopy.saveLabel, deskCopy.modes]
        .map((html) => plainText(maskTarget(html, k)));
      for (const text of [...shown, ...labels]) expect(text, `${k}: ${text}`).not.toContain(k);
    }
  });

  it("labels the hidden model 「お手本」 and masks other labels to the reading", () => {
    expect(plainText(canvasLabels.model("雨", true))).toBe("お手本");
    expect(plainText(maskTarget(canvasLabels.sheet("雨"), "雨"))).toBe("あめを 書く 紙");
    expect(plainText(canvasLabels.model("雨", false))).toBe("雨の お手本");
  });

  it("masks the 一 card's undo button and unclear line to kana", () => {
    expect(maskTarget(deskCopy.undo, "一")).toBe(`ひとつ ${ruby("戻", "もど")}す`);
    expect(maskTarget(writeCopy.unclear, "一")).toContain(`もう いちど ${ruby("書", "か")}いてみよう。`);
  });

  it("shows 「正解！」 with the kanji's reading after a correct check, and the kanji alone after a reveal", () => {
    expect(writeAnswer("雨", true)).toBe(`${ruby("正解", "せいかい")}！ ${ruby("雨", kanjiReading("雨"))}`);
    expect(writeAnswer("一", false)).toBe(ruby("一", "ひと"));
  });
});
