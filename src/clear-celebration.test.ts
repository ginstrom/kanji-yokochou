import { describe, expect, it } from "vitest";
import { celebration, celebrationCopy, panelContent, confettiCount, confettiMs, confettiPieces } from "./clear-celebration";
import { deskCopy } from "./brush-desk";
import type { Visit } from "./visit";

const visit = (source: Visit["source"], card: Visit["card"] = "雨:order"): Visit => ({
  card, source, checks: 1, best: 60, correct: false, firstCorrect: false, peeked: false, traced: false, revealed: false,
});
const shown = { kanji: true };

describe("celebration (CN0, CN5)", () => {
  it("is null unless a tier was cleared, and a capped check is not a clear", () => {
    expect(celebration({ cleared: null, capped: false, acorns: 0 }, visit("queue"), shown)).toBeNull();
    expect(celebration({ cleared: null, capped: true, acorns: 0 }, visit("queue"), shown)).toBeNull();
  });
  it("names the tier, the kanji and picks the buttons by where the visit came from", () => {
    for (const source of ["queue", "new"] as const) {
      expect(celebration({ cleared: "C", capped: false, acorns: 0 }, visit(source), shown))
        .toEqual({ kanji: "雨", rank: "C", showKanji: true, wall: "wall", next: "next", firstClear: false });
    }
    expect(celebration({ cleared: "D", capped: false, acorns: 0 }, visit("focus"), shown))
      .toEqual({ kanji: "雨", rank: "D", showKanji: true, wall: "back", next: "return", firstClear: false });
  });
  it("shows the kanji on a write card only once the desk shows it", () => {
    const write = visit("queue", "雨:write");
    expect(celebration({ cleared: "D", capped: false, acorns: 0 }, write, { kanji: false })?.showKanji).toBe(false);
    expect(celebration({ cleared: "D", capped: false, acorns: 0 }, write, { kanji: true })?.showKanji).toBe(true);
  });
});

describe("celebration copy and confetti (CN1, CN4)", () => {
  it("holds the existing and new strings", () => {
    expect(celebrationCopy.wall).toBe(deskCopy.emptyWall);
    expect(celebrationCopy.wallBack).toBe(deskCopy.focusWall);
    expect(celebrationCopy.nextReturn).toBe(deskCopy.focusQueue);
    expect(celebrationCopy.next).toBe(deskCopy.next.replace('<span aria-hidden="true"> ›</span>', ""));
    expect(celebrationCopy.sub).toContain("よく");
    expect(celebrationCopy.sub).not.toMatch(/失敗|だめ|まちがい/);
  });
  it("makes 24 coloured pieces, none under reduced motion", () => {
    expect(confettiCount).toBe(24);
    expect(confettiMs).toBe(1600);
    const pieces = confettiPieces(false);
    expect(pieces).toHaveLength(24);
    expect(new Set(pieces.map((p) => p.color)).size).toBeGreaterThanOrEqual(4);
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(p.delayMs + p.durationMs).toBeLessThanOrEqual(confettiMs + 100);
    }
    expect(confettiPieces(true)).toEqual([]);
  });
});

describe("panelContent (review round 2, finding 1)", () => {
  it("names the kanji only while shown, and holds nothing when hidden", () => {
    const c = celebration({ cleared: "D", capped: false, acorns: 0 }, visit("queue"), shown)!;
    const open = panelContent(c);
    expect(open.label).toContain("雨");
    expect(open.heading).toContain("雨");
    const none = panelContent(null);
    expect(none).toEqual({ label: "", heading: "", badge: "", rank: "", wall: "", next: "", teacher: "" });
    expect(JSON.stringify(none)).not.toMatch(/\p{Script=Han}/u);
  });
});

describe("first rank-up note (natural play C8, R11)", () => {
  const cleared = { cleared: "D", capped: false, acorns: 0 } as const;
  const plain = (html: string) => html.replace(/<rt[^>]*>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");

  it("carries firstClear, false unless told", () => {
    expect(celebration(cleared, visit("queue"), shown)?.firstClear).toBe(false);
    expect(celebration(cleared, visit("queue"), shown, true)?.firstClear).toBe(true);
    expect(celebration({ cleared: null, capped: false, acorns: 0 }, visit("queue"), shown, true)).toBeNull();
  });
  it("shows no note unless it is the first clear of the game", () => {
    expect(panelContent(null).teacher).toBe("");
    expect(panelContent(celebration(cleared, visit("queue"), shown)).teacher).toBe("");
  });
  it("shows three lines and a lit ladder on the first clear", () => {
    const content = panelContent(celebration(cleared, visit("queue"), shown, true));
    const text = plain(content.teacher);
    expect(text).toContain("先生「はじめての ランクアップ！」");
    expect(text).toContain("同じ 字を また 書くと、次の ランクに 進めるよ。");
    expect(text).toContain("字の 壁で、全部の 字の ランクが 見られるよ。");
    expect([...content.teacher.matchAll(/class="rank-medal" data-rank="(\w)"/g)].map((m) => m[1])).toEqual(["D", "C", "B", "A", "S"]);
    expect(content.teacher.match(/data-lit/g)).toHaveLength(1);
    expect(content.teacher).toContain('data-rank="D" data-lit');
    expect(content.teacher).toContain('role="img" aria-label="ランク D、C、B、A、S。今は D"');
    expect(content.teacher).toMatch(/<img [^>]*alt=""/);
  });
  it("lights the cleared rank and keeps the other fields", () => {
    const c = celebration({ ...cleared, cleared: "C" }, visit("queue"), shown, true)!;
    expect(panelContent(c).teacher).toContain('data-rank="C" data-lit');
    const base = panelContent({ ...c, firstClear: false });
    const on = panelContent(c);
    expect({ ...on, teacher: "" }).toEqual(base);
  });
  it("labels the ladder bare and gives every kanji ruby", () => {
    expect(celebrationCopy.teacher.ladderLabel("D")).toBe("ランク D、C、B、A、S。今は D");
    for (const line of celebrationCopy.teacher.lines) {
      expect(line.replace(/<ruby>.*?<\/ruby>/g, "")).not.toMatch(/\p{Script=Han}/u);
    }
  });
});
