import ts from "typescript";
import { describe, expect, it } from "vitest";
import indexHtml from "../index.html?raw";

/**
 * Child-audience copy check (player-onboarding design §5.6, plan contract C10). A guard against regressions, not
 * proof of good copy: the user's review of appendix B is that proof.
 *
 * Every string literal and template text in `copyFiles` is scanned after removing `ruby(…)` calls, tags and `${…}`
 * (each removal ends a run: it stands for a word, usually a kanji one). The check fails on a run of 6 or more hiragana,
 * counted with spaces (分かち書き included) and punctuation ignored, unless the whole run is on the allow-list.
 * Comments are not scanned.
 */
export const copyFiles: readonly string[] = [
  "src/trial-view.ts", "src/main.ts", "src/quests.ts",
  // Step 09: the rest of design §4.3.
  "index.html", "src/reading.ts", "src/neighborhood.ts", "src/paint.ts",
  "src/toy-view.ts", "src/catalog.ts", "src/plot-board.ts", "src/garden-view.ts", "src/shop-view.ts", "src/inventory-view.ts",
  "src/balance-view.ts", "src/credits.ts", "src/play.ts", "src/grant-view.ts", "src/garden.ts", "src/choice-buttons.ts",
  "src/dialogue.ts",
  // River fishing step 02.
  "src/river.ts",
  // River fishing step 06.
  "src/river-view.ts",
  // River fishing step 09.
  "src/zukan-view.ts",
  // Verification fixes (overall review N2): the onboarding modules that hold §A.6 copy.
  "src/onboarding-view.ts", "src/pup-name.ts", "src/chapters.ts",
  // Natural play step 08: the first rank-up note.
  "src/clear-celebration.ts", "src/minigames/shuji.ts",
];

/**
 * Whole runs (as `hiraganaRuns` reports them) that stay in kana on purpose, each with its §A reason. An entry excuses the
 * run only in its own `file`.
 */
export const allowList: readonly { file: string; run: string; reason: string }[] = [
  { file: "src/shop-view.ts", run: "さん「いらっしゃい。ゆっくり", reason: "approved Appendix A copy (river fishing); いらっしゃい and ゆっくり are kana in children's books" },
  { file: "src/zukan-view.ts", run: "ひき つったよ", reason: "approved Appendix A copy: 3ひき counter and つる are kana in children's books" },
  { file: "src/shop-view.ts", run: "ひき おまけつき", reason: "approved Appendix A copy: 3ひき counter and おまけ are kana in children's books" },
  { file: "src/shop-view.ts", run: "で ためして ごらん", reason: "approved Appendix A copy: ためす and ごらん are kana in children's books" },
  { file: "src/shop-view.ts", run: "さん「たくさん つれると いいね", reason: "approved Appendix A copy: たくさん, つれる and いい are kana in children's books" },
  { file: "src/minigames/shuji.ts", run: "じゅうよっか", reason: "existing day-of-month reading table (十四日): irregular readings kept in kana, not new copy (natural play 08)" },
  { file: "src/minigames/shuji.ts", run: "にじゅうよっか", reason: "existing day-of-month reading table (二十四日): irregular readings kept in kana, not new copy (natural play 08)" },
  { file: "src/minigames/shuji.ts", run: "の おけいこは おしまい", reason: "existing 先生 closing line: おけいこ is the desk's kana name and おしまい is kana in children's books (natural play 08)" },
  { file: "src/quests.ts", run: "で つりざおを", reason: "approved Appendix A copy (river fishing): つりざお is kana in children's books" },
  { file: "src/quests.ts", run: "で つってみよう", reason: "approved Appendix A copy: つる and auxiliary ～てみる are kana in children's books" },
  { file: "src/river-view.ts", run: "が きらきら して いる", reason: "approved Appendix A copy: きらきら and the auxiliary いる are kana in children's books" },
  { file: "src/river-view.ts", run: "つりざおが ないよ。つり", reason: "approved Appendix A copy: つりざお and ない are kana in children's books" },
  { file: "src/river-view.ts", run: "みみずが ないよ。つり", reason: "approved Appendix A copy: みみず and ない are kana in children's books" },
  { file: "src/river-view.ts", run: "まって いるよ", reason: "approved Appendix A copy (waiting, live region): まつ and the auxiliary いる are kana in children's books" },
  { file: "src/river-view.ts", run: "か かかったよ", reason: "approved Appendix A copy (bite, live region): the particle after 何 and かかる are kana in children's books" },
  { file: "src/river-view.ts", run: "はじめて つれた", reason: "approved Appendix A copy (first catch): はじめて and つれる are kana in children's books" },
  { file: "src/river-view.ts", run: "の ずかんに のったよ", reason: "approved Appendix A copy (first catch): ずかん is the board's kana name (D5); のる is kana in children's books" },
  { file: "src/trial-view.ts", run: "の おためしだよ", reason: "おためし: the trial's name, kept in kana (appendix B flag); だよ ending" },
  { file: "src/trial-view.ts", run: "んで いないよ", reason: "ending of 選んで and the auxiliary いる" },
  { file: "src/trial-view.ts", run: "を したら、また", reason: "する and また are kana in children's books" },
  { file: "src/trial-view.ts", run: "いくつか できた", reason: "いくつ and できる are kana in children's books" },
  { file: "src/trial-view.ts", run: "えは これだよ", reason: "okurigana of 答え, the demonstrative これ and the ending" },
  { file: "src/trial-view.ts", run: "できた ものが ある", reason: "できる, the formal noun もの and ある (aria-label wording)" },
  { file: "src/main.ts", run: "めなかったよ", reason: "verb ending (読めなかったよ)" },
  { file: "src/main.ts", run: "できなかったよ", reason: "できる and its ending" },
  { file: "src/main.ts", run: "おためしを はじめから に したよ", reason: "おためし is the trial's name; はじめから matches the §A.6 reset line and the restart button" },
  { file: "src/main.ts", run: "えないので、はじめから に したよ", reason: "§A.6 reset line (onboarding copy, not rewritten)" },
  { file: "src/main.ts", run: "を もらったよ", reason: "もらう is kana in children's books" },
  { file: "src/main.ts", run: "やさんが ここに", reason: "ペンキやさん is the painter's name as signed in scenes.ts" },
  { file: "src/main.ts", run: "の しるしを もらったら", reason: "しるし and もらう are kana in children's books" },
  { file: "src/main.ts", run: "は おしまい。また", reason: "おしまい is a §A kana word" },
  { file: "src/main.ts", run: "っぱが ゆれている", reason: "okurigana of 葉っぱ; ゆれる (揺 is not an elementary kanji)" },
  { file: "src/main.ts", run: "いておいたよ", reason: "auxiliary ～ておく (§A)" },
  { file: "src/main.ts", run: "んでおいたよ", reason: "auxiliary ～ておく (§A)" },
  { file: "src/main.ts", run: "を のぞいてね", reason: "のぞく (覗 is not a school kanji)" },
  { file: "src/quests.ts", run: "を のぞいてみよう", reason: "のぞく (覗 is not a school kanji) and auxiliary ～てみる (§A)" },
  { file: "src/main.ts", run: "けてくれて、ありがとう", reason: "auxiliary ～てくれる (§A) and ありがとう" },
  { file: "src/main.ts", run: "けて もらったよ", reason: "auxiliary ～てもらう" },
  { file: "src/main.ts", run: "い どおりに ぬれたよ", reason: "どおり suffix; ぬる (塗 is not an elementary kanji)" },
  { file: "src/main.ts", run: "いまの きろくを けして、はじめから あそぶ", reason: "window.confirm text stays kana (§A exception)" },
  { file: "src/quests.ts", run: "しい ことが あるよ", reason: "okurigana of 新しい, the formal noun こと (§A) and ある" },
  { file: "src/quests.ts", run: "は ここまで。また", reason: "ここ, まで and また are kana in children's books" },
  { file: "src/quests.ts", run: "むぎに あいさつ", reason: "むぎ is a name; あいさつ (挨拶 is not a school kanji)" },
  { file: "src/quests.ts", run: "が ついてるよ", reason: "つく is kana in children's books" },
  { file: "src/quests.ts", run: "が はってあるよ", reason: "はる (貼 is not an elementary kanji) and auxiliary ～てある" },
  { file: "src/quests.ts", run: "を ぬれるように なった", reason: "ぬる (塗 is not an elementary kanji) and ように なる" },
  { file: "src/quests.ts", run: "の おけいこは おしまい", reason: "おけいこ and おしまい are §A kana words" },
  { file: "src/quests.ts", run: "を すると、すぐ", reason: "する and すぐ are kana in children's books" },
  { file: "src/quests.ts", run: "の しるしを もらった", reason: "しるし and もらう are kana in children's books" },
  // Step 09.
  { file: "index.html", run: "って おいで。まずは ご", reason: "teacher's letter: auxiliary ～ておいで and まずは, kana in children's books" },
  { file: "index.html", run: "に ごあいさつ", reason: "あいさつ (挨拶 is not a school kanji)" },
  { file: "src/reading.ts", run: "を あげる こと", reason: "あげる and the formal noun こと (§A) are kana" },
  { file: "src/reading.ts", run: "が ふってくるよ", reason: "ふる (降 is a 6th-grade kanji; children's books write 雨が ふる) and ～てくる" },
  { file: "src/reading.ts", run: "いつも する ことを、その", reason: "いつも, する, the formal noun こと (§A) and その are kana in children's books" },
  { file: "src/reading.ts", run: "しゅうかいじょ", reason: "the reading line of 集会所 (the word's reading is the hint itself)" },
  { file: "src/neighborhood.ts", run: "つかった？ これは むぎの お", reason: "okurigana of 見つかった, これ and the name むぎ; お before 昼" },
  { file: "src/neighborhood.ts", run: "ここ、ぼくの お", reason: "the frog's voice: ここ, ぼく; お before 気に入り" },
  { file: "src/neighborhood.ts", run: "かきじゅん す", reason: "coverage legend of the 80字 map, shown only in playtest (§A.3)" },
  { file: "src/toy-view.ts", run: "つ、ただで もらえるよ", reason: "ただ and もらう are kana in children's books (carried step 23b line)" },
  { file: "src/toy-view.ts", run: "ぱちぱち、ぱちぱち", reason: "onomatopoeia (§A)" },
  { file: "src/toy-view.ts", run: "へ のぼって いったよ", reason: "のぼる and the auxiliary ～ていく are kana in children's books (carried step 23b line)" },
  { file: "src/toy-view.ts", run: "が ふいて、かざぐるまが くるくる", reason: "ふく (吹 is not an elementary kanji), かざぐるま (a kana item name) and onomatopoeia" },
  { file: "src/toy-view.ts", run: "かざぐるまを", reason: "かざぐるま is a kana item name (catalog.ts)" },
  { file: "src/catalog.ts", run: "の ちょうちん", reason: "ちょうちん is a §A kana word" },
  { file: "src/catalog.ts", run: "いの ちょうちんだよ", reason: "okurigana of お祝い; ちょうちん is a §A kana word" },
  { file: "src/catalog.ts", run: "さん「すごいね！ お", reason: "river-fishing Appendix A grant line (approved): the さん of つり具屋さん, すごい and お祝い" },
  { file: "src/catalog.ts", run: "いに こいのぼりを どうぞ", reason: "river-fishing Appendix A grant line (approved): okurigana of お祝い; こいのぼり is a kana word (design §A)" },
  { file: "src/catalog.ts", run: "さん「ずかんの", reason: "river-fishing Appendix A grant line (approved): ずかん is the board's kana name (D5)" },
  { file: "src/catalog.ts", run: "ぜんぶ そろったね", reason: "river-fishing Appendix A grant line (approved): ぜんぶ and そろう are kana in children's books" },
  { file: "src/catalog.ts", run: "そうを どうぞ", reason: "river-fishing Appendix A grant line (approved): 水そう keeps そう in kana" },
  { file: "src/plot-board.ts", run: "いている ところが ないよ", reason: "okurigana of 空いている, the formal noun ところ (§A) and ない" },
  { file: "src/plot-board.ts", run: "するか、こてで", reason: "する and こて (a §A kana word)" },
  { file: "src/plot-board.ts", run: "を しまったよ", reason: "しまう is kana in children's books" },
  { file: "src/garden-view.ts", run: "えたよ。むぎが にっこり", reason: "okurigana of 植えた, the name むぎ and the onomatopoeia にっこり" },
  { file: "src/garden-view.ts", run: "を のぞいてみよう", reason: "のぞく (覗 is not a school kanji) and auxiliary ～てみる (§A)" },
  { file: "src/shop-view.ts", run: "か いる？ ゆっくり", reason: "いる and ゆっくり are kana in children's books" },
  { file: "src/credits.ts", run: "けたものではありません", reason: "trademark notice, not converted (§A exception)" },
  { file: "src/credits.ts", run: "を もとに しています", reason: "KanjiVG attribution, out of scope (§A.3)" },
  { file: "src/credits.ts", run: "して あります", reason: "KanjiVG attribution, out of scope (§A.3)" },
  { file: "src/credits.ts", run: "えて いません", reason: "KanjiVG attribution, out of scope (§A.3)" },
  { file: "src/grant-view.ts", run: "むぎからの お", reason: "the name むぎ; お before 手紙" },
  { file: "src/grant-view.ts", run: "これまで がんばった", reason: "これまで and がんばる (頑 is not a school kanji)" },
  { file: "src/grant-view.ts", run: "とって おいたよ", reason: "とっておく: ～ておく (§A) after とる, kana in children's books" },
  { file: "src/choice-buttons.ts", run: "じょうろを おいておく", reason: "a scene action button, an answer choice the note's words decide (§A.2.5)" },
  { file: "src/dialogue.ts", run: "そう。じゃ、この", reason: "interjections and the demonstrative この are kana" },
  { file: "src/dialogue.ts", run: "が いい？　それとも", reason: "いい and それとも are kana in children's books" },
  // Verification fixes: design §A.6 onboarding copy (approved in the user's review 2026-12-04), not rewritten by the copy pass.
  { file: "src/onboarding-view.ts", run: "までに してね", reason: "§A.6 errors long and reading-long: まで, に and してね are kana" },
  { file: "src/onboarding-view.ts", run: "は ひらがなで", reason: "§A.6 error reading-chars: ひらがな is the word itself" },
  { file: "src/onboarding-view.ts", run: "はちまきを した", reason: "§A.6 N2: はちまき (鉢巻 is not a school kanji) and した" },
  { file: "src/onboarding-view.ts", run: "はじめまして", reason: "§A.6 sheet heading: a greeting, kana in children's books" },
  { file: "src/onboarding-view.ts", run: "から はじめる", reason: "§A.6 picker heading: はじめる as in the restart button" },
  { file: "src/onboarding-view.ts", run: "むの？ ひらがなで", reason: "§A.6 reading prompt (follow-up 2026-12-04): okurigana of 読む, the question の, and ひらがな is the word itself" },
  // River fishing step 02 (Appendix A, approved 2026-12-04).
  { file: "src/river.ts", run: "で ひなたぼっこ して いるよ", reason: "Appendix A, approved 2026-12-04" },
  { file: "src/river.ts", run: "を とんで いるよ", reason: "Appendix A, approved 2026-12-04" },
  { file: "src/river.ts", run: "の つりざおが いるよ", reason: "Appendix A, approved 2026-12-04" },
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

/**
 * The copy text of an HTML page: each text stretch between tags and each attribute value. Comments, scripts, styles and
 * `<rt>` readings (the static form of `ruby()`) are removed first; a removed tag ends a run, as in TypeScript sources.
 */
export function htmlCopyTexts(source: string): string[] {
  const html = source
    .replace(/<!--[\s\S]*?-->/g, breaker)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, breaker)
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/g, breaker);
  const attributes = [...html.matchAll(/<[^>]*>/g)].flatMap(([tag]) => [...tag.matchAll(/=\s*"([^"]*)"/g)].map(([, value]) => value));
  return [html.replace(/<[^>]*>/g, breaker), ...attributes];
}

/**
 * Runs of 6 or more hiragana in one copy text, after tags and `字(よみ)` readings (the catalog's `rb` notation) are
 * removed; spaces and punctuation do not end a run.
 */
export function hiraganaRuns(text: string, min = 6): string[] {
  const runs: string[] = [];
  let run = "";
  const flush = (): void => {
    const trimmed = run.replace(/^[^ぁ-ゟ]+|[^ぁ-ゟ]+$/gu, "");
    if ([...trimmed].filter((c) => hiragana.test(c)).length >= min) runs.push(trimmed);
    run = "";
  };
  for (const c of text.replace(/<[^>]*>/g, breaker).replace(/(?<=[一-龯々])\([^)]+\)/gu, breaker)) {
    if (hiragana.test(c) || ignorable.test(c)) run += c;
    else flush();
  }
  flush();
  return runs;
}

/** The copy texts of one `copyFiles` entry. */
function textsOf(file: string): string[] {
  if (file === "index.html") return htmlCopyTexts(indexHtml);
  return copyTexts(sources[file.replace(/^src\//, "./")]);
}

const runsOf = (file: string): string[] => textsOf(file).flatMap((t) => hiraganaRuns(t));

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
  it("drops the readings of rb notation 字(よみ)", () => {
    expect(hiraganaRuns("線香花火(せんこうはなび)を した")).toEqual([]);
    expect(hiraganaRuns("ふうせん(あいうえおか)")).toEqual(["ふうせん(あいうえおか"]);
  });
  it("reads HTML text and attribute values, never <rt> readings, comments or scripts", () => {
    const texts = htmlCopyTexts([
      "<!-- つづきから あそべるよ -->",
      '<h2><ruby>町<rt aria-hidden="true">まちまちまちまち</rt></ruby>の ちず</h2>',
      '<nav aria-label="まちの いく ところ"></nav>',
      "<p>みつけた もの</p>",
      "<script>const a = 'あいうえおかき';</script>",
    ].join("\n"));
    expect(texts.flatMap((t) => hiraganaRuns(t))).toEqual(["みつけた もの", "まちの いく ところ"]);
  });
});

describe("child-audience copy (design §5.6, AC8)", () => {
  it("scans every listed file", () => {
    for (const file of copyFiles) {
      if (file !== "index.html") expect(sources[file.replace(/^src\//, "./")], file).toBeTypeOf("string");
      expect(textsOf(file).length, file).toBeGreaterThan(0);
    }
  });

  it("every allow-list entry names a listed file, has a reason and is still used in that file", () => {
    for (const entry of allowList) {
      expect(copyFiles, entry.run).toContain(entry.file);
      expect(entry.reason.length, entry.run).toBeGreaterThan(0);
      expect(runsOf(entry.file), `unused allow-list entry in ${entry.file}: ${entry.run}`).toContain(entry.run);
    }
  });

  it("an allow-list entry excuses its run only in its own file", () => {
    const allowedIn = (file: string): Set<string> => new Set(allowList.filter((entry) => entry.file === file).map((entry) => entry.run));
    expect(allowedIn("src/quests.ts").has("いまの きろくを けして、はじめから あそぶ")).toBe(false);
    expect(allowedIn("src/main.ts").has("いまの きろくを けして、はじめから あそぶ")).toBe(true);
  });

  it("has no hiragana-only run of 6 or more outside the allow-list", () => {
    const offending = copyFiles.flatMap((file) => {
      const allowed = new Set(allowList.filter((entry) => entry.file === file).map((entry) => entry.run));
      return runsOf(file).filter((run) => !allowed.has(run)).map((run) => `${file}: ${run}`);
    });
    expect(offending).toEqual([]);
  });
});
