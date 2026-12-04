import { describe, expect, it } from "vitest";
import { creditsCopy, creditsHtml, kanjivgLinks } from "./credits";
import { mountWall } from "./kanji-wall";
import { newProgress } from "./progress";
import { servedKanji } from "./strokes/served";
import { kanjivgHeader } from "./strokes";

const header = kanjivgHeader()!;
const html = creditsHtml(header);
const plain = (s: string): string => s.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const count = (s: string, part: string): number => s.split(part).length - 1;
const anchors = [...html.matchAll(/<a\s[^>]*>/g)].map((m) => m[0]);

describe("credits panel", () => {
  it("has a valid KanjiVG header to render", () => {
    expect(header).not.toBeNull();
    expect(header.attribution.length).toBeGreaterThan(20);
  });

  it("shows the JSON attribution exactly once, with the licence name", () => {
    expect(count(html, header.attribution)).toBe(1);
    expect(html).toContain("CC BY-SA 3.0");
  });

  it("escapes the notice instead of trusting it as markup", () => {
    const hostile = creditsHtml({ ...header, attribution: "<b>x</b> & y" });
    expect(hostile).toContain("&lt;b&gt;x&lt;/b&gt; &amp; y");
    expect(hostile).not.toContain("<b>x</b>");
  });

  it("carries the design A.2 lines, in order, with ruby", () => {
    const text = plain(html);
    const lines = [
      "このゲームについて",
      "書き順の データ",
      "この ゲームの 書き順は、KanjiVG を もとに しています。",
      header.attribution,
      header.license,
      "KanjiVG のページ ›",
      "ライセンス ›",
      "このゲームで 使う 形に 直して あります（線の 数と 順番は 変えて いません）。",
    ];
    let from = -1;
    for (const line of lines) {
      const at = text.indexOf(line);
      expect(at, line).toBeGreaterThan(from);
      from = at;
    }
    for (const [base, reading] of [["書", "か"], ["順", "じゅん"], ["閉", "と"]]) {
      expect(html).toContain(`<ruby>${base}<rt aria-hidden=\"true\">${reading}</rt></ruby>`);
    }
    for (const gone of ["雨", "土", "水", "以外", "77"]) expect(plain(creditsCopy.body), gone).not.toContain(gone);
    expect(plain(html)).toContain("閉じる");
    expect(html).toContain("KanjiVG");
  });

  it("links to the KanjiVG page and the licence in a new tab with noopener", () => {
    expect(anchors).toHaveLength(2);
    expect(kanjivgLinks.page).toBe("https://kanjivg.tagaini.net/");
    expect(kanjivgLinks.licence).toBe("https://creativecommons.org/licenses/by-sa/3.0/");
    expect(anchors[0]).toContain('href="https://kanjivg.tagaini.net/"');
    expect(anchors[1]).toContain('href="https://creativecommons.org/licenses/by-sa/3.0/"');
    for (const anchor of anchors) {
      expect(anchor).toContain('target="_blank"');
      expect(anchor).toMatch(/rel="[^"]*noopener[^"]*"/);
    }
  });

  it("shows the provisional trademark notice verbatim, once, as plain text after the KanjiVG block", () => {
    const notice = "「漢検」「漢字検定」は、公益財団法人 日本漢字能力検定協会の登録商標です。『漢字横丁』は独自に開発した漢字学習ゲームで、同協会の公認・監修を受けたものではありません。";
    expect(count(html, notice)).toBe(1);
    expect(html.indexOf(notice)).toBeGreaterThan(html.indexOf("変えて"));
    expect(html).not.toContain("<ruby>漢");
    const own = html.slice(html.lastIndexOf("<p", html.indexOf(notice)), html.indexOf(notice) + notice.length);
    expect(own).not.toMatch(/<(ruby|a)\b/);
  });

  it("keeps the notice free of served kanji, so the chrome mask never rewrites it (widen with care)", () => {
    const notice = plain(html.slice(html.indexOf("「漢検」")));
    for (const kanji of servedKanji) expect(notice, kanji).not.toContain(kanji);
  });

  it("has one source for the attribution: no TypeScript source repeats it", () => {
    const all = import.meta.glob("./**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const sources = Object.entries(all).filter(([file]) => !file.endsWith(".test.ts"));
    expect(sources.length).toBeGreaterThan(10);
    for (const [file, text] of sources) expect(text, file).not.toContain(header.attribution);
  });
});

describe("wall footer (C11)", () => {
  function stubHost() {
    const listeners: Record<string, () => void> = {};
    const host = {
      innerHTML: "",
      classList: { add() {} },
      querySelector(selector: string) {
        if (selector === ".wall-footer" && !host.innerHTML.includes('class="wall-footer"')) return null;
        return { addEventListener: (_: string, fn: () => void) => { listeners[selector] = fn; } };
      },
    };
    return { host: host as unknown as HTMLElement, raw: host, listeners };
  }
  const base = { current: () => newProgress(), day: () => 300, game: "shuji" as const, playable: () => true, open() {}, playtest: false };

  it("renders the footer line and calls credits when given credits", () => {
    let opened = 0;
    const { host, raw, listeners } = stubHost();
    mountWall(host, { ...base, credits: () => { opened++; } });
    expect(plain(raw.innerHTML)).toContain("書き順：KanjiVG（CC BY-SA 3.0） ›");
    listeners[".wall-footer"]();
    expect(opened).toBe(1);
  });

  it("renders no footer without credits", () => {
    const { host, raw } = stubHost();
    mountWall(host, base);
    expect(raw.innerHTML).not.toContain("wall-footer");
  });
});
