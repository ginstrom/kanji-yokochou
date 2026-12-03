import { describe, expect, it } from "vitest";
import { maskableAttribute, maskValue, restoreValue } from "./chrome-mask";

describe("chrome mask rules (step 06, PD25)", () => {
  it("masks text and any attribute value holding the target to plain kana, and leaves the rest alone", () => {
    expect(maskValue("雨", "雨")).toBe("あめ");                       // any chrome text or attribute holding the target
    expect(maskValue("雨・土・水、ぜんぶ S！", "土")).toBe("雨・つち・水、ぜんぶ S！");
    expect(maskValue("新しい おやくそくが ある 手帳", "手")).toBe("新しい おやくそくが ある て帳");
    expect(maskValue("おと あり", "音")).toBeNull();
    expect(maskValue("", "雨")).toBeNull();
  });

  it("restores a value only while it still holds what the mask wrote (review round 2, finding 4)", () => {
    expect(restoreValue("あめ", "あめ", "雨")).toBe("雨");
    expect(restoreValue("つぎは C", "あめ", "雨")).toBeNull();   // the page rewrote it meanwhile: keep the new value
    expect(restoreValue(null, "あめ", "雨")).toBeNull();         // the page removed the attribute: keep it removed
  });
});

describe("form controls under the mask (step 06 review B1)", () => {
  const el = (tagName: string) => ({ tagName }) as Element;
  it("never rewrites the value of a field the player edits, so a name like 雨子 round-trips", () => {
    expect(maskableAttribute(el("INPUT"), "value")).toBe(false);
    expect(maskableAttribute(el("textarea"), "value")).toBe(false);
  });
  it("still masks every other attribute, including a button's value and an input's label", () => {
    expect(maskableAttribute(el("INPUT"), "aria-label")).toBe(true);
    expect(maskableAttribute(el("BUTTON"), "value")).toBe(true);
    expect(maskableAttribute(el("DIV"), "data-name")).toBe(true);
  });
});
