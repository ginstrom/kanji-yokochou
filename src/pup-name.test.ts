import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  fallbackName,
  fallbackStageName,
  hasKanji,
  maxNameLength,
  maxReadingLength,
  nameSuggestions,
  pupName,
  pupNamePlain,
  validateName,
} from "./pup-name";

const ok = (name: string, reading: string | null) => ({ ok: true, value: { name, reading } });
const err = (error: string) => ({ ok: false, error });

describe("validateName (design 5.2 table)", () => {
  it("accepts kana", () => expect(validateName("ハナ", "")).toEqual(ok("ハナ", null)));
  it("folds half-width katakana", () => expect(validateName("ｺﾛ", "")).toEqual(ok("コロ", null)));
  it("folds full-width Latin", () => expect(validateName("Ｒｙａｎ", "")).toEqual(ok("Ryan", null)));
  it("stores a kanji name with its reading in hiragana", () =>
    expect(validateName("花子", "ハナコ")).toEqual(ok("花子", "はなこ")));
  it("needs a reading for kanji", () => {
    expect(validateName("花子", "")).toEqual(err("reading-needed"));
    expect(validateName("花子", "  ")).toEqual(err("reading-needed"));
  });
  it("rejects empty and whitespace-only", () => {
    expect(validateName("", "")).toEqual(err("empty"));
    expect(validateName(" ", "")).toEqual(err("empty"));
    expect(validateName("　", "")).toEqual(err("empty"));
  });
  it("rejects inner spaces", () => {
    expect(validateName("ポチ たろう", "")).toEqual(err("space"));
    expect(validateName("ポチ　たろう", "")).toEqual(err("space"));
  });
  it("rejects digits, markup, emoji and the middle dot", () => {
    for (const bad of ["ポチ2", "<b>", "🐶", "ポチ・タ"]) expect(validateName(bad, "")).toEqual(err("chars"));
  });
  it("rejects nine characters", () => expect(validateName("アレクサンダーくん", "")).toEqual(err("long")));
  it("trims surrounding spaces", () => expect(validateName("  ハナ ", "")).toEqual(ok("ハナ", null)));
  it("allows ー and 々 and Latin", () => {
    expect(validateName("ポチー", "")).toEqual(ok("ポチー", null));
    expect(validateName("abcXYZ", "")).toEqual(ok("abcXYZ", null));
    expect(validateName("人々", "ひとびと")).toEqual(ok("人々", "ひとびと"));
  });
  it("rejects a name made only of prolonged-sound or iteration marks", () => {
    for (const marks of ["ー", "ーー", "ヽ", "ヾ", "ゝ", "ゞ", "々", "々々", "〻", "ゝー", "ヽヾ", "ｰ"]) {
      expect(validateName(marks, "ひとびと"), marks).toEqual(err("chars"));
    }
  });
  it("keeps marks after a letter, and other valid kana", () => {
    expect(validateName("ハナゝ", "")).toEqual(ok("ハナゝ", null));
    expect(validateName("ヷン", "")).toEqual(ok("ヷン", null));
    expect(validateName("ゟ", "")).toEqual(ok("より", null)); // NFKC folds the より ligature
  });
});

describe("limits and readings", () => {
  it("exports the limits", () => {
    expect(maxNameLength).toBe(8);
    expect(maxReadingLength).toBe(12);
  });
  it("counts 8 kanji ok and 9 long", () => {
    expect(validateName("花".repeat(8), "はな")).toEqual(ok("花".repeat(8), "はな"));
    expect(validateName("花".repeat(9), "はな")).toEqual(err("long"));
  });
  it("converts mixed readings to hiragana", () => expect(validateName("花子", "はナこ")).toEqual(ok("花子", "はなこ")));
  it("keeps ー in a reading", () => expect(validateName("太郎", "タロー")).toEqual(ok("太郎", "たろー")));
  it("allows a 12-character reading and rejects 13", () => {
    expect(validateName("花子", "あ".repeat(12))).toEqual(ok("花子", "あ".repeat(12)));
    expect(validateName("花子", "あ".repeat(13))).toEqual(err("reading-long"));
  });
  it("rejects a reading with kanji, Latin or spaces", () => {
    expect(validateName("花子", "花こ")).toEqual(err("reading-chars"));
    expect(validateName("花子", "hanako")).toEqual(err("reading-chars"));
    expect(validateName("花子", "はな こ")).toEqual(err("reading-chars"));
  });
  it("folds a half-width katakana reading", () => expect(validateName("花子", "ﾊﾅｺ")).toEqual(ok("花子", "はなこ")));
  it("ignores a reading for kana and Latin names", () => {
    expect(validateName("ハナ", "はな")).toEqual(ok("ハナ", null));
    expect(validateName("Ryan", "らいあん")).toEqual(ok("Ryan", null));
    expect(validateName("ハナ", "花!!")).toEqual(ok("ハナ", null));
  });
  it("checks the name before the reading", () => expect(validateName("花2", "")).toEqual(err("chars")));
});

describe("hasKanji", () => {
  it("normalises like validateName", () => {
    expect(hasKanji(" 花子 ")).toBe(true);
    expect(hasKanji("人々")).toBe(true);
    expect(hasKanji("ハナ")).toBe(false);
    expect(hasKanji("")).toBe(false);
  });
});

describe("escapeHtml", () => {
  it("escapes the five characters", () => expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;"));
});

describe("pupName and pupNamePlain", () => {
  const hanako = { pup: { name: "花子", reading: "はなこ" } };
  it("renders ruby for a kanji name (AC3)", () =>
    expect(pupName(hanako)).toBe('<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>'));
  it("hides every rt from screen readers", () => {
    const html = pupName(hanako);
    const rts = html.match(/<rt\b[^>]*>/g) ?? [];
    expect(rts.length).toBeGreaterThan(0);
    for (const rt of rts) expect(rt).toContain('aria-hidden="true"');
  });
  it("renders a kana name plain", () => expect(pupName({ pup: { name: "ハナ", reading: null } })).toBe("ハナ"));
  it("escapes name and reading", () => {
    expect(pupName({ pup: { name: "<b>", reading: null } })).toBe("&lt;b&gt;");
    expect(pupName({ pup: { name: "a&b", reading: "<x>" } })).toBe('<ruby>a&amp;b<rt aria-hidden="true">&lt;x&gt;</rt></ruby>');
  });
  it("falls back without a name", () => {
    expect(pupName({ pup: null })).toBe("こいぬ");
    expect(pupNamePlain({ pup: null })).toBe("こいぬ");
    expect(pupNamePlain({ pup: null }, "子犬")).toBe("子犬");
  });
  it("gives the bare name for attributes", () => {
    expect(pupNamePlain(hanako)).toBe("花子");
    expect(pupNamePlain(hanako, "子犬")).toBe("花子");
  });
});

describe("constants", () => {
  it("has the suggestions and fallbacks", () => {
    expect(nameSuggestions).toEqual(["ハナ", "コロ", "タロウ"]);
    expect(fallbackName).toBe("こいぬ");
    expect(fallbackStageName).toBe("子犬");
    for (const s of nameSuggestions) expect(validateName(s, "").ok).toBe(true);
  });
});
