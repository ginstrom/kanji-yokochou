import { describe, expect, it } from "vitest";
import { introCard, introLadder } from "../brush-desk";
import { teacherCopy, teacherIntro } from "../dialogue";
import { readSave, saveKey, writeProgress } from "../progress";
import type { Progress } from "../progress";
import { ruby } from "../scenes";
import { currentSaves, fixtureDay } from "../test-support/fixtures/saves";
import { memoryStorage } from "../test-support/memory-storage";
import { plainText } from "./mask";
import { createOkeiko, createShujiIntro, shujiIntroDue } from "./shuji";
import type { MinigameDeps } from "./types";

// Natural play step 07 (C7, AC8): 先生's first-visit scene on the 習字 desk and its replay.

const day = fixtureDay;
/** A fresh street-open save: planted, no 習字 work. */
const streetOpen = (): Progress => currentSaves.garden("planted");

/** The desk's logic over one progress, with the real save path; `writes` counts persists. */
function desk(p: Progress = streetOpen()) {
  const storage = memoryStorage();
  const state = { p, writes: 0 };
  const deps: MinigameDeps = {
    current: () => state.p,
    persist: () => { state.writes++; writeProgress(storage, saveKey, state.p); return true; },
    leave: () => {},
    day: () => day,
  };
  const okeiko = createOkeiko(deps);
  const intro = createShujiIntro(deps, okeiko);
  const stored = () => readSave(storage, saveKey, day).progress;
  return { state, okeiko, intro, stored };
}

describe("shujiIntroDue (C7)", () => {
  it("is due on a fresh street-open save with no 習字 work", () => {
    expect(shujiIntroDue(streetOpen())).toBe(true);
  });

  it("is not due once guide.shujiIntro is set", () => {
    const p = streetOpen();
    p.guide = { shujiIntro: true };
    expect(shujiIntroDue(p)).toBe(false);
  });

  it("is not due with srs.done > 0 or any ranks.shuji entry", () => {
    const done = streetOpen();
    done.srs.done = 1;
    expect(shujiIntroDue(done)).toBe(false);
    const ranked = streetOpen();
    ranked.ranks.shuji = { 雨: { cleared: 0, best: 10 } } as Progress["ranks"]["shuji"];
    expect(shujiIntroDue(ranked)).toBe(false);
    expect(shujiIntroDue(currentSaves.rich())).toBe(false);
  });
});

describe("the scene's pages (C7, Appendix A.2)", () => {
  const pages = (replay: boolean) => teacherIntro.map((_, page) => introCard(page, replay, "ポチ"));

  it("speaks S1–S6 with the 先生 nameplate, 次へ on pages 1–5 and はじめる on page 6", () => {
    const html = pages(false);
    expect(html).toHaveLength(6);
    const lines = [
      "ようこそ、習字の 教室へ。毎日 少しずつ、字を 書いて 覚えようね。",
      "新しい 字は 1日 5つ。前に 書いた 字も、また 出てくるよ。",
      "上手に 書けると、字の ランクが 上がるよ。D から 始まって、一番 上は S！",
      "はじめは お手本を なぞろう。上手に なったら、自分の 力で 書いてね。",
      "どんぐりも、書くと 増えるよ。書いた 字は 「字の 壁」で 見られるよ。",
      "さあ、書いてみよう！",
    ];
    html.forEach((card, page) => {
      expect(card).toContain(`<span class="dialogue-name">${ruby("先生", "せんせい")}</span>`);
      expect(plainText(card.match(/<span class="dialogue-line">(.*?)<\/span>\n/s)![1])).toBe(`「${lines[page]}」`);
      const next = plainText(card.match(/<span class="dialogue-next">(.*?) <span/s)![1]);
      expect(next).toBe(page < 5 ? "次へ" : "はじめる");
    });
    expect(teacherCopy.start).toBe("はじめる");
  });

  it("reads 戻る on page 6 in a replay", () => {
    expect(plainText(pages(true)[5].match(/<span class="dialogue-next">(.*?) <span/s)![1])).toBe("戻る");
    expect(pages(true).slice(0, 5).every((card) => card.includes(`${ruby("次", "つぎ")}へ`))).toBe(true);
  });

  it("uses the desk's own actions, so Mugi's greeting handler never sees them", () => {
    for (const card of pages(false)) {
      expect(card).toContain('data-action="shuji-intro-next"');
      expect(card).toContain('data-action="shuji-intro-skip" aria-label="会話を スキップ"');
      expect(card).not.toContain('data-action="dialogue-next"');
      expect(card).not.toContain('data-action="dialogue-skip"');
    }
  });

  it("shows the D–S ladder (five medals, aria-hidden) on page 3 only", () => {
    const medals = [...introLadder.matchAll(/<span class="rank-medal" data-rank="([DCBAS])">\1<\/span>/g)].map((m) => m[1]);
    expect(medals).toEqual(["D", "C", "B", "A", "S"]);
    pages(false).forEach((card, page) => {
      expect(card.includes('<span class="dialogue-illustration" aria-hidden="true">'), `page ${page + 1}`).toBe(page === 2);
      expect(card.includes(introLadder)).toBe(page === 2);
    });
  });
});

describe("arrival, ending and replay (C7, AC8)", () => {
  it("arrives on a due save with one save and no card, and the save read back is still due (a reload starts at page 1)", () => {
    const { state, intro, stored } = desk();
    expect(intro.arrive()).toBe(true);
    expect(state.writes).toBe(1);
    expect(intro.page()).toBe(0);
    expect(intro.showing()).toBe(true);
    expect(state.p.brush.study).toBeNull();
    expect(state.p.guide?.shujiIntro).toBeUndefined();

    intro.next();
    intro.next();
    expect(intro.page()).toBe(2);
    // A reload: a new desk over the stored save shows the scene again from page 1, writing nothing.
    const reloaded = desk(stored());
    expect(reloaded.intro.resume()).toBe(true);
    expect(reloaded.intro.page()).toBe(0);
    expect(reloaded.state.writes).toBe(0);
    expect(reloaded.state.p.brush.study).toBeNull();
  });

  it("pages through S1–S6, then the last page sets the flag and opens the first card in one save", () => {
    const { state, intro, stored } = desk();
    intro.arrive();
    for (let page = 1; page < 6; page++) {
      expect(intro.next()).toBe("page");
      expect(intro.page()).toBe(page);
    }
    expect(state.writes).toBe(1);
    expect(intro.next()).toBe("opened");
    expect(state.writes).toBe(2);
    expect(intro.showing()).toBe(false);
    expect(intro.page()).toBeNull();
    expect(stored().guide?.shujiIntro).toBe(true);
    expect(stored().brush.study?.source).toBe("new");
    // After the scene, the desk goes straight to the card.
    expect(desk(stored()).intro.resume()).toBe(false);
    expect(desk(stored()).intro.arrive()).toBe(false);
  });

  it(">> on page 2 ends the scene the same way: one save, flag set, a card open", () => {
    const { state, intro, stored } = desk();
    intro.arrive();
    intro.next();
    expect(intro.skip()).toBe("opened");
    expect(state.writes).toBe(2);
    expect(stored().guide?.shujiIntro).toBe(true);
    expect(stored().brush.study).not.toBeNull();
  });

  it("sets the flag silently on a non-due first visit, in the same single save as the card", () => {
    const p = currentSaves.rich();
    expect(p.guide?.shujiIntro).toBeUndefined();
    const { state, intro, okeiko, stored } = desk(p);
    expect(intro.arrive()).toBe(false);
    expect(state.writes).toBe(0);
    okeiko.open("study");
    expect(state.writes).toBe(1);
    expect(stored().guide?.shujiIntro).toBe(true);
    expect(intro.showing()).toBe(false);
  });

  it("leaves a save with the flag unchanged on arrival", () => {
    const p = streetOpen();
    p.guide = { shujiIntro: true };
    const { state, intro } = desk(p);
    const before = structuredClone(state.p);
    expect(intro.arrive()).toBe(false);
    expect(state.writes).toBe(0);
    expect(state.p).toEqual(before);
  });

  it("replays from page 1 with 戻る, writes nothing and leaves progress deep-equal", () => {
    const p = streetOpen();
    p.guide = { shujiIntro: true };
    const { state, intro } = desk(p);
    const before = structuredClone(state.p);
    intro.replay();
    expect(intro.showing()).toBe(true);
    expect(intro.replaying()).toBe(true);
    expect(intro.page()).toBe(0);
    for (let page = 1; page < 6; page++) expect(intro.next()).toBe("page");
    expect(intro.next()).toBe("replayEnded");
    expect(intro.showing()).toBe(false);
    expect(intro.replaying()).toBe(false);
    intro.replay();
    expect(intro.skip()).toBe("replayEnded");
    expect(state.writes).toBe(0);
    expect(state.p).toEqual(before);
  });

  it("stops a replay without a save (the back button)", () => {
    const p = streetOpen();
    p.guide = { shujiIntro: true };
    const { state, intro } = desk(p);
    intro.replay();
    intro.stop();
    expect(intro.showing()).toBe(false);
    expect(intro.replaying()).toBe(false);
    expect(state.writes).toBe(0);
  });
});

describe("the 手帳 replay button and main.ts wiring (C7)", () => {
  it("puts #replay-teacher (S8, hidden) in 思い出 right after #replay-mugi", async () => {
    const { default: page } = await import("../../index.html?raw");
    const mugi = page.indexOf('id="replay-mugi"');
    const button = page.match(/<button type="button" id="replay-teacher" hidden>([\s\S]*?)<\/button>/);
    expect(button?.[1]).toBe(`${ruby("先生", "せんせい")}の お${ruby("話", "はなし")}を ${ruby("聞", "き")}く`);
    expect(page.indexOf('id="replay-teacher"')).toBeGreaterThan(mugi);
    expect(page.slice(mugi, page.indexOf('id="replay-teacher"'))).not.toContain("</div>");
  });

  it("shows #replay-teacher in renderNotebook only once guide.shujiIntro is set", async () => {
    const { default: source } = await import("../neighborhood.ts?raw");
    expect(source).toContain('querySelector<HTMLButtonElement>("#replay-teacher")');
    expect(source).toMatch(/teacherReplay\.hidden = !state\.guide\?\.shujiIntro;/);
  });

  it("exports teacherSceneShowing from main.ts for step 10", async () => {
    const { default: source } = await import("../main.ts?raw");
    expect(source).toMatch(/export const teacherSceneShowing = \(\): boolean =>/);
  });
});
