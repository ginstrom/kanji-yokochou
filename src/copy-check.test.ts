import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Child-audience copy check (player-onboarding design §5.6, plan contract C10). A guard against regressions, not
 * proof of good copy: the user's review of appendix B is that proof.
 *
 * Every string literal and template text in `copyFiles` is scanned after removing `ruby(…)` calls, tags and `${…}`
 * (each removal ends a run: it stands for a word, usually a kanji one). The check fails on a run of 6 or more hiragana,
 * counted with spaces (分かち書き included) and punctuation ignored, unless the whole run is on the allow-list.
 * Comments are not scanned.
 */
export const copyFiles: readonly string[] = ["src/trial-view.ts", "src/main.ts", "src/quests.ts"];

/** Whole runs (as `hiraganaRuns` reports them) that stay in kana on purpose, each with its §A reason. */
export const allowList: readonly { run: string; reason: string }[] = [
  { run: "の おためしだよ", reason: "おためし: the trial's name, kept in kana (appendix B flag); だよ ending" },
  { run: "んで いないよ", reason: "ending of 選んで and the auxiliary いる" },
  { run: "を したら、また", reason: "する and また are kana in children's books" },
  { run: "いくつか できた", reason: "いくつ and できる are kana in children's books" },
  { run: "えは これだよ", reason: "okurigana of 答え, the demonstrative これ and the ending" },
  { run: "できた ものが ある", reason: "できる, the formal noun もの and ある (aria-label wording)" },
  { run: "めなかったよ", reason: "verb ending (読めなかったよ)" },
  { run: "できなかったよ", reason: "できる and its ending" },
  { run: "おためしを はじめから に したよ", reason: "おためし is the trial's name; はじめから matches the §A.6 reset line and the restart button" },
  { run: "えないので、はじめから に したよ", reason: "§A.6 reset line (onboarding copy, not rewritten)" },
  { run: "を もらったよ", reason: "もらう is kana in children's books" },
  { run: "やさんが ここに", reason: "ペンキやさん is the painter's name as signed in scenes.ts" },
  { run: "の しるしを もらったら", reason: "しるし and もらう are kana in children's books" },
  { run: "の しるしを もらった", reason: "しるし and もらう are kana in children's books" },
  { run: "は おしまい。また", reason: "おしまい is a §A kana word" },
  { run: "っぱが ゆれている", reason: "okurigana of 葉っぱ; ゆれる (揺 is not an elementary kanji)" },
  { run: "いておいたよ", reason: "auxiliary ～ておく (§A)" },
  { run: "んでおいたよ", reason: "auxiliary ～ておく (§A)" },
  { run: "を のぞいてね", reason: "のぞく (覗 is not a school kanji)" },
  { run: "を のぞいてみよう", reason: "のぞく (覗 is not a school kanji) and auxiliary ～てみる (§A)" },
  { run: "けてくれて、ありがとう", reason: "auxiliary ～てくれる (§A) and ありがとう" },
  { run: "けて もらったよ", reason: "auxiliary ～てもらう" },
  { run: "い どおりに ぬれたよ", reason: "どおり suffix; ぬる (塗 is not an elementary kanji)" },
  { run: "いまの きろくを けして、はじめから あそぶ", reason: "window.confirm text stays kana (§A exception)" },
  { run: "しい ことが あるよ", reason: "okurigana of 新しい, the formal noun こと (§A) and ある" },
  { run: "は ここまで。また", reason: "ここ, まで and また are kana in children's books" },
  { run: "むぎに あいさつ", reason: "むぎ is a name; あいさつ (挨拶 is not a school kanji)" },
  { run: "が ついてるよ", reason: "つく is kana in children's books" },
  { run: "が はってあるよ", reason: "はる (貼 is not an elementary kanji) and auxiliary ～てある" },
  { run: "を ぬれるように なった", reason: "ぬる (塗 is not an elementary kanji) and ように なる" },
  { run: "の おけいこは おしまい", reason: "おけいこ and おしまい are §A kana words" },
  { run: "を すると、すぐ", reason: "する and すぐ are kana in children's books" },
];

const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], { query: "?raw", import: "default", eager: true });

const hiragana = /[ぁ-ゟ]/u;
/** Characters a run passes over: spaces, punctuation and the long-vowel mark. */
const ignorable = /[\s、。，．！？!?・「」『』（）()…ー〜～：:,.]/u;
const breaker = "\u0000";

/** The copy text of a TypeScript source: every literal and template part, with `${…}` and `ruby(…)` removed. */
export function copyTexts(source: string): string[] {
  const file = ts.createSourceFile("copy.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const texts: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "ruby") return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      texts.push(node.text);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      texts.push([node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(breaker));
      for (const span of node.templateSpans) visit(span.expression);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return texts;
}

/** Runs of 6 or more hiragana in one copy text, after tags are removed; spaces and punctuation do not end a run. */
export function hiraganaRuns(text: string, min = 6): string[] {
  const runs: string[] = [];
  let run = "";
  const flush = (): void => {
    const trimmed = run.replace(/^[^ぁ-ゟ]+|[^ぁ-ゟ]+$/gu, "");
    if ([...trimmed].filter((c) => hiragana.test(c)).length >= min) runs.push(trimmed);
    run = "";
  };
  for (const c of text.replace(/<[^>]*>/g, breaker)) {
    if (hiragana.test(c) || ignorable.test(c)) run += c;
    else flush();
  }
  flush();
  return runs;
}

describe("copy check helpers", () => {
  it("counts spaces and punctuation as part of a run", () => {
    expect(hiraganaRuns("つづきから あそべるよ。")).toEqual(["つづきから あそべるよ"]);
    expect(hiraganaRuns("ぜんぶ、できた")).toEqual(["ぜんぶ、できた"]);
  });
  it("ends a run at kanji, katakana, digits, tags and removed substitutions", () => {
    expect(hiraganaRuns("続きから 遊べるよ。")).toEqual([]);
    expect(hiraganaRuns("ほかにも 3こ")).toEqual([]);
    expect(hiraganaRuns("あいうえ<b>かきくけ</b>")).toEqual([]);
    expect(hiraganaRuns("ほかにも メモが あるよ")).toEqual([]);
  });
  it("reads literals and template text, never ruby() arguments, ${…} or comments", () => {
    const texts = copyTexts([
      "// つづきから あそべるよ",
      "const a = 'まだ えらんで いないよ';",
      "const b = `${ruby(\"見\", \"みみみみみみ\")}てみよう ${x ? \"あいうえおか\" : \"\"}`;",
    ].join("\n"));
    expect(texts.flatMap((t) => hiraganaRuns(t))).toEqual(["まだ えらんで いないよ", "あいうえおか"]);
  });
});

describe("child-audience copy (design §5.6, AC8)", () => {
  it("scans every listed file", () => {
    for (const file of copyFiles) expect(sources[file.replace(/^src\//, "./")], file).toBeTypeOf("string");
  });

  it("every allow-list entry has a reason and is still used", () => {
    const found = new Set(copyFiles.flatMap((file) => copyTexts(sources[file.replace(/^src\//, "./")])).flatMap((t) => hiraganaRuns(t)));
    for (const entry of allowList) {
      expect(entry.reason.length, entry.run).toBeGreaterThan(0);
      expect(found.has(entry.run), `unused allow-list entry: ${entry.run}`).toBe(true);
    }
  });

  it("has no hiragana-only run of 6 or more outside the allow-list", () => {
    const allowed = new Set(allowList.map((entry) => entry.run));
    const offending = copyFiles.flatMap((file) => copyTexts(sources[file.replace(/^src\//, "./")])
      .flatMap((t) => hiraganaRuns(t))
      .filter((run) => !allowed.has(run))
      .map((run) => `${file}: ${run}`));
    expect(offending).toEqual([]);
  });
});
