import { describe, expect, it } from "vitest";
import type { Kanji10 } from "./curriculum";
import { wallCopy } from "./kanji-wall";
import { boardCells, creatureIds, creatures, fish, fishIds, riverKanji, spotNames } from "./river";
import { currentSaves } from "./test-support/fixtures/saves";
import { createOkeiko, shujiPlayable } from "./minigames/shuji";
import mainSource from "./main.ts?raw";
import { creatureTapLine, fishCellName, fishTapLine, zukanCopy, zukanHtml } from "./zukan-view";

const plain = (html: string): string => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<\/?(ruby|rt)[^>]*>/g, "")
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const all = (): boolean => true;
/** The opening tag (attributes) of the button for `attr`, and its whole element. */
const cell = (html: string, attr: string, id: string): string => {
  const at = html.indexOf(`${attr}="${id}"`);
  const start = html.lastIndexOf("<button", at);
  return html.slice(start, html.indexOf("</button>", at) + 9);
};
const label = (html: string): string => /aria-label="([^"]*)"/.exec(html)?.[1] ?? "";
const fresh = () => { const p = currentSaves.garden("sprout"); p.place = "river"; p.mapOpen = false; return p; };
const full = () => {
  const p = currentSaves.angler();
  for (const id of fishIds) p.fishing.catches[id] = { first: 5, count: 2, best: fish[id].tier === 2 ? 2 : 1 };
  for (const id of creatureIds) p.fishing.seen[id] = 5;
  return p;
};

describe("川の ずかん sheet, empty board", () => {
  const p = fresh();
  const html = zukanHtml(p, null, all);
  it("has the title, the back button and the counts, with ruby", () => {
    expect(plain(html)).toContain("‹ 川へ");
    expect(plain(html)).toContain("川の ずかん");
    expect(html).toContain('id="zukan-title"');
    expect(html).toContain("data-zukan-close");
    expect(plain(/<p id="zukan-counts"[\s\S]*?<\/p>/.exec(html)![0])).toBe("つれた 魚 0/11 ・ 見つけた 生きもの 0/5");
    expect(zukanCopy.counts(0, 11, 0, 5)).toContain("<ruby>魚");
  });
  it("lists the fish in fishIds order with tier 1 empty and tier 2 needing the rod", () => {
    expect([...html.matchAll(/data-zukan-fish="(\w+)"/g)].map((m) => m[1])).toEqual([...fishIds]);
    for (const id of fishIds) expect(cell(html, "data-zukan-fish", id)).toContain(`data-state="${fish[id].tier === 2 ? "needs-rod" : "empty"}"`);
  });
  it("lists five creatures as ？ named まだ", () => {
    expect([...html.matchAll(/data-zukan-creature="(\w+)"/g)].map((m) => m[1])).toEqual([...creatureIds]);
    for (const id of creatureIds) {
      const c = cell(html, "data-zukan-creature", id);
      expect(label(c)).toBe("まだ");
      expect(plain(c)).toBe("？");
    }
  });
  it("names the cells for the reader", () => {
    expect(label(cell(html, "data-zukan-fish", "medaka"))).toBe("まだ、草の 中");
    expect(label(cell(html, "data-zukan-fish", "koi"))).toBe("まだ、リールの つりざお");
  });
  it("has the section headings, the kanji row and the status line", () => {
    for (const h of ["つれた 魚", "見つけた 生きもの", "川で 見た 字"]) expect(plain(html)).toContain(h);
    expect(html).toMatch(/<p id="zukan-status"[^>]*role="status"/);
  });
});

describe("川の ずかん sheet, partly filled board", () => {
  const p = currentSaves.angler();
  const board = boardCells(p);
  const html = zukanHtml(p, null, all);
  it("shows each caught fish with its name and best size stamp, and a found creature's name", () => {
    expect(board.caught).toBeGreaterThan(0);
    for (const c of board.fish.filter((f) => f.state === "caught")) {
      const el = cell(html, "data-zukan-fish", c.id);
      expect(plain(el)).toContain(fish[c.id].name);
      expect(label(el)).toBe(fishCellName(c));
      expect(label(el)).toMatch(/^.+、[小中大]$/);
      expect(el).toContain('data-state="caught"');
    }
    expect(plain(cell(html, "data-zukan-creature", "kame"))).toContain("カメ");
  });
  it("counts match boardCells", () => {
    expect(plain(/<p id="zukan-counts"[\s\S]*?<\/p>/.exec(html)![0])).toBe(`つれた 魚 ${board.caught}/11 ・ 見つけた 生きもの ${board.found}/5`);
  });
  it("shows the 中 stamp for メダカ with a best of 中", () => {
    const q = fresh();
    q.fishing.catches.medaka = { first: 5, count: 3, best: 1 };
    const el = cell(zukanHtml(q, null, all), "data-zukan-fish", "medaka");
    expect(label(el)).toBe("メダカ、中");
    expect(plain(el)).toContain("中");
  });
});

describe("川の ずかん sheet, full board", () => {
  const html = zukanHtml(full(), null, all);
  it("is 11/11 and 5/5 with no silhouette or needs-rod cell", () => {
    expect(plain(/<p id="zukan-counts"[\s\S]*?<\/p>/.exec(html)![0])).toBe("つれた 魚 11/11 ・ 見つけた 生きもの 5/5");
    expect(html).not.toContain('data-state="needs-rod"');
    expect(html).not.toContain('data-state="empty"');
    expect(html).not.toContain("？");
  });
  it("has no percentage, banner or rarity text", () => {
    expect(html).not.toMatch(/%|％|コンプリート|おめでとう|レア|complete/i);
  });
});

describe("tap lines", () => {
  const p = currentSaves.angler();
  const caught = boardCells(p).fish.find((c) => c.state === "caught")!;
  it("caught fish: name, spot and count", () => {
    expect(plain(fishTapLine(p, caught.id))).toBe(`${fish[caught.id].name} ・ ${plain(spotNames[caught.spot])} ・ ${caught.count}ひき つったよ`);
  });
  it("empty fish: the spot hint; needs-rod adds the rod line", () => {
    expect(plain(fishTapLine(fresh(), "medaka"))).toBe("草の 中に いるよ。");
    expect(plain(fishTapLine(fresh(), "koi"))).toBe("大きな 木の 下に いるよ。リールの つりざおが いるよ。");
  });
  it("creatures: the hint, with the name once found", () => {
    expect(plain(creatureTapLine(fresh(), "kame"))).toBe("石の 上で ひなたぼっこ して いるよ。");
    expect(plain(creatureTapLine(p, "kame"))).toBe(`カメ ・ 石の 上で ひなたぼっこ して いるよ。`);
    expect(creatures.kame.name).toBe("カメ");
  });
});

describe("kanji row", () => {
  const tried = "川" as Kanji10;
  it("has the ten river kanji in order with the wall's states", () => {
    const p = currentSaves.angler();
    p.ranks.shuji["水" as Kanji10] = { cleared: 3, best: 0 };
    p.ranks.shuji[tried] = { cleared: 0, best: 10 };
    const html = zukanHtml(p, null, (k) => k !== "石");
    expect([...html.matchAll(/data-zukan-kanji="(.)"/g)].map((m) => m[1])).toEqual([...riverKanji]);
    expect(cell(html, "data-zukan-kanji", "石")).toContain('data-state="locked"');
    expect(cell(html, "data-zukan-kanji", "石")).toContain('aria-disabled="true"');
    expect(cell(html, "data-zukan-kanji", "草")).toContain('data-state="untried"');
    expect(cell(html, "data-zukan-kanji", "川")).toContain('data-state="tried"');
    expect(cell(html, "data-zukan-kanji", "水")).toContain('data-state="B"');
    expect(label(cell(html, "data-zukan-kanji", "石"))).toBe("石、準備中");
  });
  it("uses the wall's locked line", () => {
    expect(zukanCopy.lockedTap).toBe(wallCopy.lockedTap);
  });
});

describe("kanji row wiring (C10: the 字の 壁's predicate)", () => {
  it("main.ts gives the board shujiPlayable, the predicate shuji.mount gives the wall", () => {
    const mount = mainSource.slice(mainSource.indexOf("mountZukan("));
    expect(/playable:\s*([^,\n]+),/.exec(mount)?.[1]).toBe("shujiPlayable");
  });
  it("an unserved river kanji is locked and says 準備中; a served one is playable", () => {
    const html = zukanHtml(currentSaves.angler(), null, shujiPlayable);
    expect(shujiPlayable("川" as Kanji10)).toBe(false);
    expect(cell(html, "data-zukan-kanji", "川")).toContain('aria-disabled="true"');
    expect(label(cell(html, "data-zukan-kanji", "川"))).toBe("川、準備中");
    for (const k of ["水", "下"] as Kanji10[]) {
      expect(shujiPlayable(k)).toBe(true);
      expect(cell(html, "data-zukan-kanji", k)).not.toContain("aria-disabled");
    }
  });
  it("a served river kanji opens that same kanji on the desk (えらんだ 字)", () => {
    const state = { p: currentSaves.angler() };
    const desk = createOkeiko({ current: () => state.p, persist: () => true, leave: () => {}, day: () => 300 });
    desk.open({ focus: "下" });
    expect(state.p.brush.character).toBe("下");
    expect(state.p.brush.study).toMatchObject({ card: "下:order", source: "focus" });
  });
});

describe("accessibility", () => {
  it("no aria-label carries ruby text and the status line shows what it is given", () => {
    const html = zukanHtml(full(), "<ruby>字<rt aria-hidden=\"true\">じ</rt></ruby>", all);
    for (const m of html.matchAll(/aria-label="([^"]*)"/g)) expect(m[1]).not.toMatch(/[ぁ-ん]{3,}\s*$|<rt/);
    expect(html).toContain('<ruby>字<rt aria-hidden="true">じ</rt></ruby></p>');
    expect(html).not.toMatch(/<rt>/);
  });
});
