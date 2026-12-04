import { describe, expect, it } from "vitest";
import { chapters, gradeLabel, previewChapters } from "./chapters";
import { moveInLine, moveInStageLabel, nameErrorText, nameSheetHtml, pickerHtml, renamedLine } from "./onboarding-view";
import type { SheetState } from "./onboarding-view";
import type { NameError } from "./pup-name";
import { ruby } from "./scenes";

const sheet = (name = "", reading = "", error: NameError | null = null, mode: SheetState["mode"] = "new") =>
  nameSheetHtml({ mode, name, reading, error });

/** The opening tag of the element with `id`. */
const tag = (html: string, id: string) => html.match(new RegExp(`<[a-z][a-z0-9]*\\b[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? "";
/**
 * Follow-up 2026-12-04: an invalid 決める is aria-disabled, never natively disabled, so a tap still reaches the sheet and
 * shows the error (a natively disabled button swallows the tap and the child sees nothing).
 */
const commitDisabled = (html: string) => {
  const button = tag(html, "pup-commit");
  expect(button).not.toMatch(/\sdisabled\b/);
  return button.includes('aria-disabled="true"');
};
/** Text inside `#pup-error` (its markup kept). */
const errorLine = (html: string) => html.match(/<p\b[^>]*id="pup-error"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? null;

// Design §A.6 (approved 2026-12-04; the reading prompt is new and provisional), copied exactly; ruby written with ruby().
const copy = {
  heading: "はじめまして",
  prompt: `この ${ruby("子犬", "こいぬ")}の ${ruby("名前", "なまえ")}は？`,
  label: ruby("名前", "なまえ"),
  // QA D3: 「8文字」 is kept on one line (.keep).
  hint: `ひらがな・カタカナ・${ruby("漢字", "かんじ")}・ローマ${ruby("字", "じ")}で <span class="keep">8${ruby("文字", "もじ")}</span>まで`,
  suggestions: `${ruby("名前", "なまえ")}の れい`,
  readingLabel: `${ruby("読", "よ")}み${ruby("方", "かた")}（ひらがな）`,
  // Follow-up 2026-12-04 (provisional): replaces the reading hint 「漢字の 名前には 読み方も 入れてね」.
  readingPrompt: `${ruby("漢字", "かんじ")}の ${ruby("名前", "なまえ")}だね。なんて ${ruby("読", "よ")}むの？ ひらがなで ${ruby("入", "い")}れてね。`,
  commit: `${ruby("決", "き")}める`,
};
const errors: Record<NameError, string> = {
  empty: `${ruby("名前", "なまえ")}を ${ruby("入", "い")}れてね`,
  long: `8${ruby("文字", "もじ")}までに してね`,
  space: `${ruby("空白", "くうはく")}は ${ruby("入", "い")}れないでね`,
  chars: `${ruby("使", "つか")}えない ${ruby("文字", "もじ")}が あるよ`,
  "reading-needed": `${ruby("読", "よ")}み${ruby("方", "かた")}も ${ruby("入", "い")}れてね`,
  "reading-chars": `${ruby("読", "よ")}み${ruby("方", "かた")}は ひらがなで ${ruby("入", "い")}れてね`,
  "reading-long": `${ruby("読", "よ")}み${ruby("方", "かた")}は 12${ruby("文字", "もじ")}までに してね`,
};

describe("nameSheetHtml, new player", () => {
  const html = sheet();

  it("has the §A.6 copy", () => {
    expect(tag(html, "onboarding-title")).toMatch(/^<h2\b/);
    expect(html).toContain(`>${copy.heading}</h2>`);
    for (const text of [copy.prompt, copy.label, copy.hint, copy.suggestions, copy.commit]) expect(html).toContain(text);
  });

  it("focuses its heading by script only", () => {
    expect(tag(html, "onboarding-title")).toContain('tabindex="-1"');
  });

  it("hides the suggestions heading visually and offers ハナ, コロ, タロウ in order", () => {
    expect(html).toMatch(new RegExp(`<h3 class="sr-only"[^>]*>${copy.suggestions}</h3>`));
    const suggestions = [...html.matchAll(/<button type="button"[^>]*data-suggest="([^"]+)"[^>]*>([^<]+)<\/button>/g)];
    expect(suggestions.map((m) => [m[1], m[2]])).toEqual([["ハナ", "ハナ"], ["コロ", "コロ"], ["タロウ", "タロウ"]]);
  });

  it("has 決める and no やめる", () => {
    expect(tag(html, "pup-commit")).toMatch(/^<button\b/);
    expect(html).not.toContain('id="pup-cancel"');
  });

  it("sets the IME- and phone-friendly attributes on the name field", () => {
    const field = tag(html, "pup-name");
    expect(field).toMatch(/^<input\b/);
    for (const attr of ['autocomplete="off"', 'autocapitalize="off"', 'spellcheck="false"', 'enterkeyhint="done"', 'lang="ja"']) {
      expect(field).toContain(attr);
    }
    expect(field).toMatch(/aria-describedby="[^"]*\bpup-error\b[^"]*"/);
    expect(field).toMatch(/aria-describedby="[^"]*\bpup-name-hint\b[^"]*"/);
    expect(html).toMatch(/<label for="pup-name">/);
  });

  it("ties the error line to the fields as a status", () => {
    expect(tag(html, "pup-error")).toContain('role="status"');
    expect(errorLine(html)).toBe("");
  });

  it("asks for a reading only for a kanji name", () => {
    expect(sheet("ハナ")).not.toContain('id="pup-reading"');
    const kanji = sheet("花子");
    const field = tag(kanji, "pup-reading");
    expect(field).toMatch(/^<input\b/);
    for (const attr of ['autocomplete="off"', 'autocapitalize="off"', 'spellcheck="false"', 'enterkeyhint="done"', 'lang="ja"']) {
      expect(field).toContain(attr);
    }
    expect(field).toMatch(/aria-describedby="[^"]*\bpup-reading-hint\b[^"]*\bpup-error\b/);
    expect(kanji).toContain(copy.readingLabel);
  });

  it("asks how to read a kanji name, in hiragana, above the reading field (follow-up 2026-12-04)", () => {
    const kanji = sheet("花子");
    const prompt = kanji.match(/<p\b[^>]*id="pup-reading-hint"[^>]*>([\s\S]*?)<\/p>/);
    expect(prompt?.[1]).toBe(copy.readingPrompt);
    expect(prompt?.[0]).toContain('class="reading-prompt"');
    expect(kanji.indexOf('id="pup-reading-hint"')).toBeLessThan(kanji.indexOf('<label for="pup-reading"'));
    expect(sheet("ハナ")).not.toContain("reading-prompt");
  });

  it("marks 決める aria-disabled, never disabled, until the name is valid", () => {
    expect(commitDisabled(sheet(""))).toBe(true);
    expect(commitDisabled(sheet("ポチ2"))).toBe(true);
    expect(commitDisabled(sheet("花子", ""))).toBe(true);
    expect(commitDisabled(sheet("ハナ"))).toBe(false);
    expect(commitDisabled(sheet("花子", "はなこ"))).toBe(false);
  });

  it("shows each error's §A.6 text", () => {
    for (const [error, text] of Object.entries(errors) as [NameError, string][]) {
      expect(nameErrorText(error)).toBe(text);
      expect(errorLine(sheet("x", "", error))).toBe(text);
    }
  });

  it("hides every reading from screen readers (R13)", () => {
    for (const html of [sheet(), sheet("花子", "はなこ", "reading-long")]) {
      const rts = html.match(/<rt\b[^>]*>/g) ?? [];
      expect(rts.length).toBeGreaterThan(0);
      for (const rt of rts) expect(rt).toContain('aria-hidden="true"');
    }
  });

  it("escapes what was typed (R7)", () => {
    const html = sheet(`<b>"x"`, `<i>`);
    expect(html).not.toContain("<b>");
    expect(tag(html, "pup-name")).toContain('value="&lt;b&gt;&quot;x&quot;"');
    const kanji = sheet("花", `"><img src=x>`);
    expect(kanji).not.toContain("<img src=x>");
    expect(tag(kanji, "pup-reading")).toContain('value="&quot;&gt;&lt;img src=x&gt;"');
  });

  it("uses the pup art without alt text", () => {
    expect(html).toMatch(/<img\b[^>]*class="onboarding-pup"[^>]*alt=""/);
  });
});

describe("nameSheetHtml, rename stub", () => {
  it("adds やめる", () => {
    expect(tag(sheet("ハナ", "", null, "rename"), "pup-cancel")).toMatch(/^<button type="button"/);
  });
});

describe("name slots N1 and N2 (C9)", () => {
  // Follow-up 2026-12-04: 「いつか」 (kana) before the goal.
  const ichikyu = `いつか ${ruby("一級", "いっきゅう")}を めざす。`;
  it("N1 puts the name (ruby for a kanji name) in the move-in line", () => {
    expect(moveInLine({ pup: { name: "花子", reading: "はなこ" } })).toBe(`<ruby>花子<rt aria-hidden="true">はなこ</rt></ruby>、${ichikyu}`);
    expect(moveInLine({ pup: { name: "ハナ", reading: null } })).toBe(`ハナ、${ichikyu}`);
    expect(moveInLine({ pup: null })).toBe(`こいぬ、${ichikyu}`);
  });
  it("N2 names the pup in bare kanji in the stage label", () => {
    expect(moveInStageLabel({ pup: { name: "花子", reading: "はなこ" } })).toBe("はちまきを した 花子が 荷物を 運んでくる");
    expect(moveInStageLabel({ pup: null })).toBe("はちまきを した 子犬が 荷物を 運んでくる");
  });
});

describe("rename mode (step 06)", () => {
  it("has its own heading 「名前を 変える」, still the dialog's label", () => {
    const html = sheet("ハナ", "", null, "rename");
    expect(html).toContain(`<h2 id="onboarding-title" tabindex="-1">${ruby("名前", "なまえ")}を ${ruby("変", "か")}える</h2>`);
    expect(html).not.toContain(copy.heading);
    expect(sheet()).toContain(`>${copy.heading}</h2>`);
  });

  it("prefills the name and, for a kanji name, the reading", () => {
    const html = sheet("花子", "はなこ", null, "rename");
    expect(tag(html, "pup-name")).toContain('value="花子"');
    expect(tag(html, "pup-reading")).toContain('value="はなこ"');
    expect(commitDisabled(html)).toBe(false);
  });

  it("has やめる after the fields and 決める, only in rename mode", () => {
    const html = sheet("コロ", "", null, "rename");
    expect(html.indexOf('id="pup-cancel"')).toBeGreaterThan(html.indexOf('id="pup-commit"'));
    expect(sheet("コロ")).not.toContain("pup-cancel");
  });
});

describe("rename commit (C7)", () => {
  it("changes only pup on a started save", async () => {
    const { currentSaves } = await import("./test-support/fixtures/saves");
    const { commitName } = await import("./onboarding");
    const { chapters } = await import("./chapters");
    const p = currentSaves.garden("delivered");
    p.pup = { name: "ハナ", reading: null };
    p.start = "10";
    const before = structuredClone(p);
    commitName(p, { name: "コロ", reading: null }, chapters, new Set());
    expect(p.pup).toEqual({ name: "コロ", reading: null });
    expect({ ...p, pup: null }).toEqual({ ...before, pup: null });
  });
});

describe("renamedLine (§A.6 renamed status)", () => {
  it("says 「名前を {名前}に したよ。」 with the name escaped and in ruby", () => {
    expect(renamedLine({ pup: { name: "コロ", reading: null } })).toBe(`${ruby("名前", "なまえ")}を コロに したよ。`);
    expect(renamedLine({ pup: { name: "花子", reading: "はなこ" } })).toBe(`${ruby("名前", "なまえ")}を ${ruby("花子", "はなこ")}に したよ。`);
    expect(renamedLine({ pup: { name: "<b>", reading: null } })).not.toContain("<b>");
  });
});

describe("pickerHtml (design §A.6)", () => {
  const html = pickerHtml(previewChapters.filter((e) => e.status === "startable"));
  const buttons = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]);

  it("has the heading and the footer", () => {
    expect(html).toContain(`<h2 id="onboarding-title" tabindex="-1">どの ${ruby("級", "きゅう")}から はじめる？</h2>`);
    expect(html).toContain(`ほかの ${ruby("級", "きゅう")}は ${ruby("準備中", "じゅんびちゅう")}だよ。`);
  });

  it("lists one button per option, 10級 then 9級, with two lines", () => {
    expect(buttons.map((b) => b.match(/data-grade="([^"]+)"/)?.[1])).toEqual(["10", "9"]);
    for (const [i, grade] of (["10", "9"] as const).entries()) {
      const entry = chapters.find((e) => e.grade === grade)!;
      expect(buttons[i]).toContain(`${gradeLabel(grade)}の ${ruby("漢字", "かんじ")}`);
      expect(buttons[i]).toContain(`${entry.schoolYear}で ${ruby("習", "なら")}う ${entry.newKanji}${ruby("字", "じ")}`);
    }
  });

  it("preselects nothing and says no 漢検", () => {
    expect(html).not.toMatch(/aria-pressed|autofocus|checked/);
    expect(html).not.toMatch(/漢検|漢字検定/);
  });

  it("hides every reading from screen readers", () => {
    const rts = html.match(/<rt\b[^>]*>/g) ?? [];
    expect(rts.length).toBeGreaterThan(0);
    for (const rt of rts) expect(rt).toContain('aria-hidden="true"');
  });
});
