import { describe, expect, it } from "vitest";
import { appendStroke, brushLessons, clearDraft, hasGuide } from "../brush";
import type { BrushCharacter, Ink } from "../brush";
import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { practiceWriteItem } from "../curriculum-items";
import { newProgress, readSave, saveKey, writeProgress } from "../progress";
import type { Progress } from "../progress";
import { memoryStorage } from "../test-support/memory-storage";
import { smallInk } from "../test-support/fixtures/saves";
import { chipFor, clearedLine, createOkeiko, emptyLine, orderFilter, queueLine, restEvery, shuji, toastFor } from "./shuji";
import type { MinigameDeps } from "./types";

const day = 300;

/** A fresh v4 save that has planted (the story's 「習字をのぞく」 point). */
const planted = (): Progress => {
  const p = newProgress(day);
  p.garden = { stage: "planted", seed: "flower", plantedOn: day };
  return p;
};

/** Desk deps over one in-memory progress; `writes` counts persist calls. */
function harness(p: Progress = planted(), today = () => day) {
  const state = { p, writes: 0 };
  const deps: MinigameDeps = {
    current: () => state.p,
    persist: () => { state.writes++; return true; },
    leave: () => {},
    day: today,
  };
  return { state, deps };
}

/** Draws `ink` stroke by stroke on the open sheet, as the desk's ink input does. */
function draw(p: Progress, ink: Ink): void {
  for (const stroke of ink) appendStroke(p.brush, structuredClone(stroke));
}

const guide = (k: BrushCharacter): Ink => structuredClone(brushLessons[k].guide);

describe("shuji adapter (C6)", () => {
  it("plays order for every guided kanji and write only where a practice write item is served", () => {
    expect(shuji.id).toBe("shuji");
    expect(shuji.place).toBe("brush");
    expect(shuji.tasks).toEqual(["order", "write"]);
    for (const k of ["雨", "土", "水"] as const) expect(shuji.content(k, "order")).toBe(true);
    expect(shuji.content("火", "order")).toBe(false);
    for (const k of kanji10) {
      expect(shuji.content(k, "write")).toBe(hasGuide(k) && !!practiceWriteItem(k));
      expect(shuji.content(k, "read")).toBe(false);
    }
  });

  it("queues only order cards in this step", () => {
    expect(orderFilter.tasks).toEqual(["order"]);
    expect(orderFilter.playable("雨", "order")).toBe(true);
    expect(orderFilter.playable("火", "order")).toBe(false);
  });
});

describe("copy helpers (§A.1)", () => {
  it("maps the returning day to the toast", () => {
    const result = (due: number) => ({ grade: "good" as const, due, points: 0, skill: "雨:order" as const });
    expect(toastFor(result(day), day)).toBe("また すぐ でるよ");
    expect(toastFor(result(day + 1), day)).toBe("あした また");
    expect(toastFor(result(day + 3), day)).toBe("3<ruby>日<rt>にち</rt></ruby>ご に また");
  });

  it("writes the queue line, adding the new count only when there is one", () => {
    expect(queueLine({ due: 3, fresh: 1 })).toBe("きょう あと 4まい ・ あたらしい 1");
    expect(queueLine({ due: 2, fresh: 0 })).toBe("きょう あと 2まい");
  });

  it("names each card source with its chip", () => {
    expect(chipFor("queue")).toBe("ふくしゅう");
    expect(chipFor("new")).toBe("あたらしい <ruby>字<rt>じ</rt></ruby>");
    expect(chipFor("focus")).toBe("えらんだ <ruby>字<rt>じ</rt></ruby>");
  });

  it("writes the empty-state lines, keeping each kanji's highest rank today", () => {
    expect(emptyLine(2)).toBe("せんせい「きょうの おけいこは おしまい！ 2まい かいたね。」");
    expect(clearedLine([])).toBeNull();
    expect(clearedLine([{ kanji: "土", rank: "D" }, { kanji: "水", rank: "D" }, { kanji: "土", rank: "C" }]))
      .toBe("きょう あがった ランク: 土 C ・ 水 D");
  });
});

describe("おけいこ flow (AC1, AC2)", () => {
  it("opens 雨 order as a new card on a fresh planted save, with one write", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open("study");
    expect(desk.screen()).toBe("card");
    expect(state.p.brush.study).toMatchObject({ card: "雨:order", source: "new", checks: 0 });
    expect(state.p.brush.character).toBe("雨");
    expect(state.writes).toBe(1);
  });

  it("commits a good grade at つぎへ after a 55 in おてほん, toasts あした また and opens the next card", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    expect(desk.check()).toEqual({ cleared: "D", capped: false });
    expect(desk.clearLine()).toBe("雨 D クリア！");
    const writes = state.writes;
    desk.next();
    expect(state.writes).toBe(writes + 1);
    expect(state.p.srs.done).toBe(1);
    expect(state.p.srs.cards["雨:order"]).toMatchObject({ due: day + 1, reps: 1, lastDay: day });
    expect(desk.toast()).toBe("あした また");
    expect(desk.clearLine()).toBeNull();
    expect(state.p.brush.study?.card).not.toBe("雨:order");
    expect(state.p.brush.study?.source).toBe("new");
    expect(desk.screen()).toBe("card");
  });

  it("skips with no check: cards byte-identical, no toast, next card opened", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open("study");
    const before = JSON.stringify(state.p.srs);
    desk.next();
    expect(JSON.stringify(state.p.srs)).toBe(before);
    expect(desk.toast()).toBeNull();
    expect(state.p.brush.study).toMatchObject({ source: "new" });
    expect(state.p.brush.study?.card).not.toBe("雨:order");
  });

  it("toggles back to writing without a second check or a write of evidence", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 60 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    expect(state.p.brush.checked).toBe(true);
    expect(desk.check()).toBeNull();
    expect(state.p.brush.checked).toBe(false);
    expect(state.p.brush.study?.checks).toBe(1);
    expect(state.p.learning.skills["雨:order"]?.hinted).toBe(1);
  });

  it("resumes the same card, best result and draft after a save and reload", () => {
    const storage = memoryStorage();
    const { state, deps } = harness();
    const persist = () => { writeProgress(storage, saveKey, state.p); return true; };
    const desk = createOkeiko({ ...deps, persist }, { score: () => 66 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    const ink = structuredClone(state.p.brush.draft);

    const reloaded = readSave(storage, saveKey, day).progress;
    const again = harness(reloaded);
    const resumed = createOkeiko(again.deps);
    resumed.open("study");
    expect(reloaded.brush.study).toMatchObject({ card: "雨:order", source: "new", checks: 1, best: 66 });
    expect(reloaded.brush.draft).toEqual(ink);
    expect(reloaded.brush.checked).toBe(true);
    expect(resumed.screen()).toBe("card");
  });

  it("resumes on render without a write when a visit is already open", () => {
    const { state, deps } = harness();
    createOkeiko(deps).open("study");
    const reloaded = harness(structuredClone(state.p));
    const desk = createOkeiko(reloaded.deps);
    desk.show();
    expect(reloaded.state.writes).toBe(0);
    expect(reloaded.state.p.brush.study?.card).toBe("雨:order");
  });

  it("opens the first card on render with one write when none is open (a v3 save on the desk)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.show();
    expect(state.writes).toBe(1);
    expect(state.p.brush.study?.card).toBe("雨:order");
    desk.show();
    expect(state.writes).toBe(1);
  });

  it("shows the rest card after every 10th card, and つづける opens the next", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    expect(restEvery).toBe(10);
    // Slice 1 has three playable kanji, so after the queue runs dry the cards are focused ones (any card counts).
    const kanji = ["雨", "土", "水"] as const;
    for (let n = 1; n <= 10; n++) {
      if (desk.screen() !== "card") desk.open({ focus: kanji[n % 3] });
      expect(desk.screen()).toBe("card");
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
      expect(desk.screen()).not.toBe(n < 10 ? "rest" : "card");
    }
    expect(desk.screen()).toBe("rest");
    expect(state.p.brush.study).toBeNull();
    desk.show();
    expect(desk.screen()).toBe("rest");
    expect(state.p.brush.study).toBeNull();
    const writes = state.writes;
    desk.resume();
    expect(state.writes).toBe(writes + 1);
    expect(desk.screen()).not.toBe("rest");

  });

  it("shows the empty state when nothing is left, with today's count and ranks", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    for (let n = 0; n < 3; n++) {
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
    }
    expect(desk.screen()).toBe("empty");
    expect(state.p.brush.study).toBeNull();
    expect(desk.today().cards).toBe(3);
    expect(clearedLine(desk.today().cleared)).toBe("きょう あがった ランク: 雨 D ・ 水 D ・ 土 D");
    expect(desk.remaining()).toEqual({ due: 0, fresh: 0 });
  });

  it("opens a trial errand focus in なぞり as えらんだ 字 (PD8)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open({ focus: "水", mode: "trace" });
    expect(state.p.brush.study).toMatchObject({ card: "水:order", source: "focus" });
    expect(chipFor(state.p.brush.study!.source)).toBe("えらんだ <ruby>字<rt>じ</rt></ruby>");
    expect(state.p.brush.mode).toBe("trace");
    expect(state.p.brush.character).toBe("水");
    expect(state.writes).toBe(1);
  });

  it("commits a checked visit before a focus opens another kanji, and drops an unchecked one", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 70 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.open({ focus: "土" });
    expect(state.p.srs.cards["雨:order"]).toBeDefined();
    expect(state.p.brush.study?.card).toBe("土:order");
    const before = JSON.stringify(state.p.srs);
    desk.open({ focus: "水" });
    expect(JSON.stringify(state.p.srs)).toBe(before);
  });

  it("ignores a focus on a kanji 習字 cannot play and opens the queue instead", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open({ focus: "火" as Kanji10, mode: "trace" });
    expect(state.p.brush.study?.card).toBe("雨:order");
  });

  it("treats the legacy じぶんで mode as おてほん on an order card", () => {
    const p = planted();
    p.brush.mode = "recall";
    const { state, deps } = harness(p);
    createOkeiko(deps).open("study");
    expect(state.p.brush.mode).toBe("model");
  });

  it("keeps the open visit across a day change and grades it against the new day", () => {
    let today = day;
    const { state, deps } = harness(planted(), () => today);
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    today = day + 1;
    desk.show();
    expect(state.p.brush.study?.card).toBe("雨:order");
    desk.next();
    expect(state.p.srs.cards["雨:order"]).toMatchObject({ lastDay: day + 1, due: day + 2 });
  });

  it("rebuilds the queue on a new day, so cards shown yesterday come back when due", () => {
    let today = day;
    const { state, deps } = harness(planted(), () => today);
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    for (let n = 0; n < 3; n++) {
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
    }
    expect(desk.screen()).toBe("empty");
    today = day + 1;
    desk.show();
    expect(desk.screen()).toBe("card");
    expect(state.p.brush.study).toMatchObject({ card: "雨:order", source: "queue" });
    expect(desk.today().cards).toBe(0);
  });
});

describe("なぞり cap (C2, PD3, N5, N6)", () => {
  /** 土 at C, open on the desk. */
  function atC() {
    const p = planted();
    p.ranks.shuji.土 = { cleared: 2, best: 0 };
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "土" });
    return { state, desk };
  }

  it("caps a なぞり check at C and shows the hint; the same score in おてほん clears B", () => {
    const traced = atC();
    traced.desk.setMode("trace");
    expect(traced.desk.capHint()).toBe(true);
    draw(traced.state.p, guide("土"));
    expect(traced.desk.check()).toEqual({ cleared: null, capped: true });
    expect(traced.state.p.ranks.shuji.土).toEqual({ cleared: 2, best: 0 });
    expect(traced.desk.capHint()).toBe(true);
    expect(traced.desk.clearLine()).toBeNull();

    const model = atC();
    expect(model.desk.capHint()).toBe(false);
    draw(model.state.p, guide("土"));
    expect(model.desk.check()).toEqual({ cleared: "B", capped: false });
    expect(model.state.p.ranks.shuji.土).toMatchObject({ cleared: 3 });
    expect(model.desk.clearLine()).toBe("土 B クリア！");
  });

  it("keeps the cap after switching to おてほん on a sheet drawn in なぞり, until あたらしい かみ", () => {
    const { state, desk } = atC();
    desk.setMode("trace");
    draw(state.p, guide("土").slice(0, 1));
    desk.setMode("model");
    draw(state.p, guide("土").slice(1));
    expect(desk.capHint()).toBe(true);
    expect(desk.check()).toEqual({ cleared: null, capped: true });
    expect(state.p.ranks.shuji.土).toEqual({ cleared: 2, best: 0 });
    expect(desk.capHint()).toBe(true);

    clearDraft(state.p.brush);   // あたらしい かみ
    expect(desk.capHint()).toBe(false);
    draw(state.p, guide("土"));
    expect(desk.check()).toEqual({ cleared: "B", capped: false });
    expect(state.p.ranks.shuji.土).toMatchObject({ cleared: 3 });
  });

  it("keeps the sheet's trace flag across a reload", () => {
    const { state, desk } = atC();
    desk.setMode("trace");
    draw(state.p, smallInk(1));
    desk.setMode("model");
    const storage = memoryStorage();
    writeProgress(storage, saveKey, state.p);
    const reloaded = readSave(storage, saveKey, day).progress;
    const again = harness(reloaded);
    const resumed = createOkeiko(again.deps, { score: () => 95 });
    resumed.show();
    draw(reloaded, guide("土").slice(1));
    expect(resumed.check()).toEqual({ cleared: null, capped: true });
  });

  it("lets a traced sheet still clear D and C", () => {
    const p = planted();
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    draw(state.p, guide("土"));
    expect(desk.check()).toEqual({ cleared: "D", capped: false });
    desk.check();
    expect(desk.check()).toEqual({ cleared: "C", capped: false });
    expect(desk.capHint()).toBe(true);
  });
});

describe("step 05 review round 1", () => {
  it("brings an again card back after the others on a blank, unchecked sheet, and grades it at つぎへ (B1, AC2)", () => {
    const { state, deps } = harness();
    let checks = 0;
    const desk = createOkeiko(deps, { score: () => (checks++ === 0 ? null : 55) });   // the first check is unscorable
    desk.open("study");
    const seen: string[] = [];
    for (let n = 0; n < 3; n++) {
      seen.push(state.p.brush.study!.card);
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
    }
    expect(seen).toEqual(["雨:order", "水:order", "土:order"]);
    expect(desk.screen()).toBe("card");
    expect(state.p.brush.study).toMatchObject({ card: "雨:order", checks: 0 });
    expect(state.p.brush.draft).toEqual([]);
    expect(state.p.brush.checked).toBe(false);
    expect(state.p.brush.passedRank).toBeNull();
    draw(state.p, guide("雨"));
    expect(desk.check()).not.toBeNull();
    const done = state.p.srs.done;
    desk.next();
    expect(state.p.srs.done).toBe(done + 1);
    expect(desk.toast()).toBe("あした また");
  });

  it("opens a next-day review on a blank sheet, not yesterday's checked one (B1)", () => {
    let today = day;
    const { state, deps } = harness(planted(), () => today);
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    expect(state.p.brush.study?.card).not.toBe("雨:order");
    today = day + 1;
    desk.open({ focus: "雨" });
    expect(state.p.brush.study?.card).toBe("雨:order");
    expect(state.p.brush.draft).toEqual([]);
    expect(state.p.brush.checked).toBe(false);
  });

  it("keeps the sheet when the open visit is resumed", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.open("study");
    desk.open({ focus: "雨" });
    expect(state.p.brush.draft.length).toBe(guide("雨").length);
    expect(state.p.brush.checked).toBe(true);
  });

  it("offers skipped cards again in skip order before おしまい, also after leaving to the map (B2)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    const skipped = [state.p.brush.study!.card];
    desk.next();
    skipped.push(state.p.brush.study!.card);
    desk.next();
    expect(desk.screen()).toBe("card");
    expect(state.p.brush.study).toMatchObject({ card: skipped[0], source: "new" });
    expect(desk.remaining()).toEqual({ due: 0, fresh: 2 });
    desk.open("study");   // back from the map: the same card
    expect(state.p.brush.study?.card).toBe(skipped[0]);
    desk.next();
    expect(state.p.brush.study?.card).toBe(skipped[1]);
    draw(state.p, guide(state.p.brush.character));
    desk.check();
    desk.next();
    expect(state.p.brush.study?.card).toBe(skipped[0]);
    desk.next();
    expect(desk.screen()).toBe("card");
  });

  it("never shows おしまい while the queue line still counts cards (B2)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    for (let n = 0; n < 12; n++) {
      if (desk.screen() === "empty") break;
      if (n % 2 === 0) {
        draw(state.p, guide(state.p.brush.character));
        desk.check();
      }
      desk.next();
      const { due, fresh } = desk.remaining();
      if (desk.screen() === "empty") expect(due + fresh).toBe(0);
    }
    expect(desk.screen()).toBe("empty");
  });

  it("counts today's cards from the save, so おしまい survives a reload (PD9 override)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    for (let n = 0; n < 3; n++) {
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
    }
    const reloaded = harness(structuredClone(state.p));
    const again = createOkeiko(reloaded.deps);
    again.show();
    expect(again.screen()).toBe("empty");
    expect(again.today()).toEqual({ cards: 3, cleared: [] });
    expect(clearedLine(again.today().cleared)).toBeNull();
  });

  it("hides the なぞり cap hint at S, where nothing is left to clear", () => {
    const p = planted();
    p.ranks.shuji.土 = { cleared: 5, best: 0 };
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    expect(desk.capHint()).toBe(false);
    draw(state.p, guide("土"));
    expect(desk.check()).toEqual({ cleared: null, capped: true });
    expect(desk.capHint()).toBe(false);
  });

  it("toasts like つぎへ when a focus grades the checked visit it replaces", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.open({ focus: "土" });
    expect(desk.toast()).toBe("あした また");
    desk.open({ focus: "水" });   // unchecked 土: a skip, no toast
    expect(desk.toast()).toBeNull();
  });

  it("never writes brush.practice", () => {
    const p = planted();
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    expect(state.p.brush.practice).toBeUndefined();

    const legacy = planted();
    legacy.brush.practice = { 雨: { cleared: 2, best: 30 } };
    const old = harness(legacy);
    const oldDesk = createOkeiko(old.deps, { score: () => 95 });
    oldDesk.open("study");
    draw(old.state.p, guide("雨"));
    oldDesk.check();
    oldDesk.next();
    expect(old.state.p.brush.practice).toEqual({ 雨: { cleared: 2, best: 30 } });
  });
});
