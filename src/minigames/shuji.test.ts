import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openingGarden } from "../test-support/fixtures/gardens";
import { guideFor, registerGuidesForTest } from "../strokes";
import { appendStroke, clearDraft, hasGuide, validBrush } from "../brush";
import type { BrushCharacter, Ink } from "../brush";
import { kanji10 } from "../curriculum";
import type { Kanji10 } from "../curriculum";
import { practiceWriteItem } from "../curriculum-items";
import { servedKanji } from "../strokes/served";
import { newProgress, readSave, saveKey, writeProgress } from "../progress";
import type { Progress } from "../progress";
import { memoryStorage } from "../test-support/memory-storage";
import { smallInk } from "../test-support/fixtures/saves";
import { chipFor, clearedLine, createOkeiko, dayReading, emptyLine, queueFilter, queueLine, restEvery, shuji, toastFor, writeCopy, writePrompt } from "./shuji";
import { maskTarget } from "./mask";
import { firstAttemptLine, praiseLine, rankBar } from "../rank-bar";
import { rankOf } from "../ranks";
import { gradedToday } from "../play";
import { newAllowance } from "../scheduler";
import { recordAnswer } from "../learning";
import { items } from "../curriculum-items";
import { ruby } from "../scenes";
import { gainHtml } from "../balance-view";
import type { MinigameDeps } from "./types";

const day = 300;
/** Served from step 11 on, with KanjiVG-derived guides. */
const newlyServed: Kanji10[] = ["一", "右", "円", "王", "音", "下", "火", "花", "貝"];

/** A fresh v4 save that has planted (the story's 「習字をのぞく」 point). */
const planted = (): Progress => {
  const p = newProgress(day);
  p.garden = openingGarden("planted", "flower", day);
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

const guide = (k: BrushCharacter): Ink => structuredClone(guideFor(k)!.strokes);
const tomorrow = `${ruby("明日", "あした")} また ${ruby("出", "で")}るよ`;

describe("shuji adapter (C6)", () => {
  it("plays order for every guided kanji and write only where a practice write item is served", () => {
    expect(shuji.id).toBe("shuji");
    expect(shuji.place).toBe("brush");
    expect(shuji.tasks).toEqual(["order", "write"]);
    for (const k of ["雨", "土", "水"] as const) expect(shuji.content(k, "order")).toBe(true);
    expect(shuji.content("火", "order")).toBe(true);    // step 11: served and guided
    expect(shuji.content("森", "order")).toBe(false);   // guided, not served
    for (const k of servedKanji) expect(shuji.content(k, "write")).toBe(true);
    expect(shuji.content("森", "write")).toBe(false);   // has a prompt and a guide, not served
    expect(practiceWriteItem("森")).toBeDefined();
    for (const k of kanji10) {
      expect(shuji.content(k, "write")).toBe(hasGuide(k) && !!practiceWriteItem(k));
      expect(shuji.content(k, "read")).toBe(false);
    }
  });

  it("queues order and write cards (step 06), for served kanji only", () => {
    expect(queueFilter.tasks).toEqual(["order", "write"]);
    expect(queueFilter.playable("雨", "order")).toBe(true);
    expect(queueFilter.playable("火", "order")).toBe(true);
    expect(queueFilter.playable("森", "order")).toBe(false);
    for (const k of servedKanji) expect(queueFilter.playable(k, "write")).toBe(true);
    expect(queueFilter.playable("森", "write")).toBe(false);
  });
});

const tomorrowText = `${ruby("明日", "あした")} また ${ruby("出", "で")}るよ`;

describe("copy helpers (§A.1, revised 2026-12-03)", () => {
  it("maps the returning day to the toast", () => {
    const result = (due: number) => ({ grade: "good" as const, due, points: 0, skill: "雨:order" as const });
    expect(toastFor(result(day), day)).toBe(`また すぐ ${ruby("出", "で")}るよ`);
    expect(toastFor(result(day + 1), day)).toBe(`${ruby("明日", "あした")} また ${ruby("出", "で")}るよ`);
    expect(toastFor(result(day + 3), day)).toBe(`${ruby("3日", "みっか")}${ruby("後", "ご")}に また ${ruby("出", "で")}るよ`);
    expect(toastFor(result(day + 3), day)).toContain("<ruby>3日<rt aria-hidden=\"true\">みっか</rt></ruby>");
    expect(toastFor(result(day + 11), day)).toBe(`11${ruby("日", "にち")}${ruby("後", "ご")}に また ${ruby("出", "で")}るよ`);
  });

  it("adds 「+n」 beside the toast only when the commit paid", () => {
    const paid = { grade: "good" as const, due: day + 1, points: 1, skill: "雨:order" as const };
    expect(toastFor(paid, day)).toBe(`${tomorrowText} ${gainHtml(1)}`);
    expect(toastFor({ ...paid, points: 6 }, day)).toContain(gainHtml(6));
    expect(toastFor({ ...paid, points: 0 }, day)).toBe(tomorrowText);
  });

  it("reads day counts with their counting reading, and にち otherwise", () => {
    expect(dayReading(2)).toBe("ふつか");
    expect(dayReading(3)).toBe("みっか");
    expect(dayReading(7)).toBe("なのか");
    expect(dayReading(10)).toBe("とおか");
    expect(dayReading(11)).toBeNull();
    expect(dayReading(14)).toBe("じゅうよっか");
    expect(dayReading(20)).toBe("はつか");
    expect(dayReading(24)).toBe("にじゅうよっか");
  });

  it("writes the queue line, adding the new count only when there is one", () => {
    const left = `${ruby("今日", "きょう")}は あと`;
    expect(queueLine({ due: 3, fresh: 1 })).toBe(`${left} 4${ruby("枚", "まい")} ・ ${ruby("新", "あたら")}しい ${ruby("字", "じ")} 1`);
    expect(queueLine({ due: 2, fresh: 0 })).toBe(`${left} 2${ruby("枚", "まい")}`);
  });

  it("names each card source with its chip", () => {
    expect(chipFor("queue")).toBe(ruby("復習", "ふくしゅう"));
    expect(chipFor("new")).toBe(`${ruby("新", "あたら")}しい ${ruby("字", "じ")}`);
    expect(chipFor("focus")).toBe(`${ruby("選", "えら")}んだ ${ruby("字", "じ")}`);
  });

  it("writes the empty-state lines, dropping the count at 0 and keeping each kanji's highest rank today", () => {
    const done = `${ruby("先生", "せんせい")}「${ruby("今日", "きょう")}の おけいこは おしまい！`;
    expect(emptyLine(2)).toBe(`${done} 2${ruby("枚", "まい")} ${ruby("書", "か")}いたね。」`);
    expect(emptyLine(1)).toContain("1<ruby>枚<rt aria-hidden=\"true\">まい</rt></ruby>");
    expect(emptyLine(0)).toBe(`${done}」`);
    expect(clearedLine([])).toBeNull();
    expect(clearedLine([{ kanji: "土", rank: "D" }, { kanji: "水", rank: "D" }, { kanji: "土", rank: "C" }]))
      .toBe(`${ruby("今日", "きょう")} ${ruby("上", "あ")}がった ランク： ${ruby("土", "つち")} C ・ ${ruby("水", "みず")} D`);
  });
});

describe("おけいこ flow (AC1, AC2)", () => {
  // These flows were written for the three hand-guided kanji; step 11 serves 9 more. Keep the original 3-card queue
  // by dropping the newly served guides for the block (the 12-kanji queue is tested in strokes/strokes.test.ts).
  let restore = () => {};
  beforeEach(() => { restore = registerGuidesForTest(Object.fromEntries(newlyServed.map((k) => [k, null]))); });
  afterEach(() => restore());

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
    expect(desk.check()).toMatchObject({ cleared: "D", capped: false });
    expect(desk.clearLine()).toBe(`${ruby("雨", "あめ")} D クリア！ ${gainHtml(3)}`);
    const writes = state.writes;
    desk.next();
    expect(state.writes).toBe(writes + 1);
    expect(state.p.srs.done).toBe(1);
    expect(state.p.srs.cards["雨:order"]).toMatchObject({ due: day + 1, reps: 1, lastDay: day });
    expect(desk.toast()).toBe(`${tomorrow} ${gainHtml(1)}`);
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
    expect(clearedLine(desk.today().cleared)).toBe(
      `${ruby("今日", "きょう")} ${ruby("上", "あ")}がった ランク： ${ruby("雨", "あめ")} D ・ ${ruby("水", "みず")} D ・ ${ruby("土", "つち")} D`);
    expect(desk.remaining()).toEqual({ due: 0, fresh: 0 });
  });

  it("opens a trial errand focus in なぞり as えらんだ 字 (PD8)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open({ focus: "水", mode: "trace" });
    expect(state.p.brush.study).toMatchObject({ card: "水:order", source: "focus" });
    expect(chipFor(state.p.brush.study!.source)).toBe(`${ruby("選", "えら")}んだ ${ruby("字", "じ")}`);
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
    desk.open({ focus: "森", mode: "trace" });   // guided (step 11) but not served
    expect(state.p.brush.study?.card).toBe("雨:order");
  });

  it("saves only the desk modes: a write card's じぶんで check never becomes the saved mode", () => {
    const p = planted();
    p.srs.cards["雨:order"] = { due: day + 3, interval: 4, ease: 2.5, reps: 1, lapses: 0, lastDay: day - 1 };
    p.srs.intro = { day: day - 1, kanji: ["雨"] };
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    expect(state.p.brush.study?.card).toBe("雨:write");
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    desk.setMode("trace");
    expect(state.p.brush.mode).toBe("trace");
    expect(validBrush(state.p.brush)).toBe(true);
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
    expect(traced.desk.check()).toMatchObject({ cleared: null, capped: true, acorns: 0 });
    expect(traced.state.p.ranks.shuji.土).toEqual({ cleared: 2, best: 0 });
    expect(traced.desk.capHint()).toBe(true);
    expect(traced.desk.clearLine()).toBeNull();

    const model = atC();
    expect(model.desk.capHint()).toBe(false);
    draw(model.state.p, guide("土"));
    expect(model.desk.check()).toMatchObject({ cleared: "B", capped: false });
    expect(model.state.p.ranks.shuji.土).toMatchObject({ cleared: 3 });
    expect(model.desk.clearLine()).toBe(`${ruby("土", "つち")} B クリア！ ${gainHtml(8)}`);
  });

  it("keeps the cap after switching to おてほん on a sheet drawn in なぞり, until あたらしい かみ", () => {
    const { state, desk } = atC();
    desk.setMode("trace");
    draw(state.p, guide("土").slice(0, 1));
    desk.setMode("model");
    draw(state.p, guide("土").slice(1));
    expect(desk.capHint()).toBe(true);
    expect(desk.check()).toMatchObject({ cleared: null, capped: true, acorns: 0 });
    expect(state.p.ranks.shuji.土).toEqual({ cleared: 2, best: 0 });
    expect(desk.capHint()).toBe(true);

    clearDraft(state.p.brush);   // あたらしい かみ
    expect(desk.capHint()).toBe(false);
    draw(state.p, guide("土"));
    expect(desk.check()).toMatchObject({ cleared: "B", capped: false });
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
    expect(resumed.check()).toMatchObject({ cleared: null, capped: true, acorns: 0 });
  });

  it("lets a traced sheet still clear D and C", () => {
    const p = planted();
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    draw(state.p, guide("土"));
    expect(desk.check()).toMatchObject({ cleared: "D", capped: false });
    desk.check();
    expect(desk.check()).toMatchObject({ cleared: "C", capped: false });
    expect(desk.capHint()).toBe(true);
  });
});

describe("step 05 review round 1", () => {
  // These flows were written for the three hand-guided kanji; step 11 serves 9 more. Keep the original 3-card queue
  // by dropping the newly served guides for the block (the 12-kanji queue is tested in strokes/strokes.test.ts).
  let restore = () => {};
  beforeEach(() => { restore = registerGuidesForTest(Object.fromEntries(newlyServed.map((k) => [k, null]))); });
  afterEach(() => restore());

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
    expect(desk.toast()).toBe(`${tomorrow} ${gainHtml(5)}`);   // the card paid earlier today: only the bonus lands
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

  it("counts today's 習字 visits from daily.shuji, so おしまい survives a reload (C16)", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    for (let n = 0; n < 2; n++) {
      draw(state.p, guide(state.p.brush.character));
      desk.check();
      desk.next();
    }
    const storage = memoryStorage();
    writeProgress(storage, saveKey, state.p);
    const reloaded = harness(readSave(storage, saveKey, day).progress);
    const again = createOkeiko(reloaded.deps, { score: () => 55 });
    again.show();
    draw(reloaded.state.p, guide(reloaded.state.p.brush.character));
    again.check();
    again.next();
    expect(again.screen()).toBe("empty");
    expect(again.today().cards).toBe(3);
    expect(again.today().cleared).toHaveLength(1);   // the rank line stays in memory (PD9)
  });

  it("counts only 習字 visits: not trial or errand grades, and a second visit to the same card again", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    expect(desk.today().cards).toBe(1);
    // A trial or errand write answer for 雨 today grades the 習字 write card but not the 習字 count.
    state.p.srs.cards["雨:write"] = { reps: 1, interval: 1, ease: 2.5, lapses: 0, due: day, lastDay: day - 1 };
    recordAnswer(state.p.learning, items["t10-write-ame-01"], { outcome: "correct", hinted: false, retried: false }, day, state.p.srs);
    expect(state.p.srs.cards["雨:write"]?.lastDay).toBe(day);
    expect(desk.today().cards).toBe(1);
    // A second graded visit to 雨 the same day counts again.
    desk.open({ focus: "雨" });
    draw(state.p, guide("雨"));
    desk.check();
    desk.next();
    expect(desk.today().cards).toBe(2);
    expect(gradedToday(state.p, "shuji", day)).toBe(2);
  });

  it("hides the なぞり cap hint at S, where nothing is left to clear", () => {
    const p = planted();
    p.ranks.shuji.土 = { cleared: 5, best: 0 };
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    expect(desk.capHint()).toBe(false);
    draw(state.p, guide("土"));
    expect(desk.check()).toMatchObject({ cleared: null, capped: true, acorns: 0 });
    expect(desk.capHint()).toBe(false);
  });

  it("toasts like つぎへ when a focus grades the checked visit it replaces", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    desk.open({ focus: "土" });
    expect(desk.toast()).toBe(`${tomorrow} ${gainHtml(1)}`);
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
    expect(state.p.brush).not.toHaveProperty("practice");

    // A stray key on a current save is tolerated and kept (PD6), never read.
    type Stray = Progress["brush"] & { practice?: unknown };
    const stray = planted();
    (stray.brush as Stray).practice = { 雨: { cleared: 2, best: 30 } };
    const old = harness(stray);
    const oldDesk = createOkeiko(old.deps, { score: () => 95 });
    oldDesk.open("study");
    draw(old.state.p, guide("雨"));
    oldDesk.check();
    oldDesk.next();
    expect((old.state.p.brush as Stray).practice).toEqual({ 雨: { cleared: 2, best: 30 } });
  });
});

describe("write cards (step 06)", () => {
  /** 雨 order graded yesterday and not due again yet, so the queue opens 雨 write first. */
  function writeDue(p: Progress = planted(), kanji: Kanji10 = "雨"): Progress {
    p.srs.cards[`${kanji}:order`] = { due: day + 3, interval: 4, ease: 2.5, reps: 1, lapses: 0, lastDay: day - 1 };
    p.srs.intro = { day: day - 1, kanji: [kanji] };
    return p;
  }

  it("opens a due 雨 write card from the queue as 復習 with the answer hidden, leaving the order mode alone", () => {
    const p = writeDue();
    p.brush.mode = "trace";
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps);
    desk.open("study");
    expect(state.p.brush.study).toMatchObject({ card: "雨:write", source: "queue", checks: 0 });
    expect(desk.answerHidden()).toBe(true);
    expect(desk.hiddenTarget()).toBe("雨");
    expect(desk.canPeek()).toBe(true);
    expect(desk.canReveal()).toBe(false);
    expect(state.p.brush.mode).toBe("trace");
  });

  it("a correct first check without a peek shows the answer, and つぎへ grades easy with unaided evidence", () => {
    const { state, deps } = harness(writeDue());
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    expect(desk.check()).toMatchObject({ cleared: "D", capped: false });
    expect(state.p.brush.study).toMatchObject({ checks: 1, correct: true, firstCorrect: true, traced: false });
    expect(desk.answerHidden()).toBe(false);
    expect(desk.hiddenTarget()).toBeNull();
    expect(desk.canPeek()).toBe(false);
    expect(desk.clearLine()).toBe(`${ruby("雨", "あめ")} D クリア！ ${gainHtml(3)}`);
    desk.next();
    expect(state.p.srs.cards["雨:write"]).toMatchObject({ reps: 1, lastDay: day });
    expect(state.p.learning.skills["雨:write"]).toMatchObject({ unaided: 1, hinted: 0, missed: 0 });
    expect(state.p.learning.items["p10-write-ame-01"]).toEqual({ day, outcome: "correct", hinted: false });
  });

  it("counts 40 as correct and 39 as an incorrect check (the trial's accept score)", () => {
    for (const [score, correct] of [[40, true], [39, false]] as const) {
      const { state, deps } = harness(writeDue());
      const desk = createOkeiko(deps, { score: () => score });
      desk.open("study");
      draw(state.p, guide("雨"));
      desk.check();
      expect(state.p.brush.study?.correct).toBe(correct);
      expect(desk.canReveal()).toBe(!correct);
    }
  });

  it("peek persists peeked once, is not offered after a correct check, and grades the visit hard", () => {
    const { state, deps } = harness(writeDue());
    const desk = createOkeiko(deps, { score: () => 70 });
    desk.open("study");
    const writes = state.writes;
    expect(desk.peek()).toBe(true);
    expect(state.writes).toBe(writes + 1);
    expect(state.p.brush.study?.peeked).toBe(true);
    draw(state.p, guide("雨"));
    desk.check();
    expect(desk.canPeek()).toBe(false);
    expect(desk.peek()).toBe(false);
    desk.next();
    expect(state.p.srs.cards["雨:write"]?.reps).toBe(1);
    expect(state.p.learning.skills["雨:write"]).toMatchObject({ unaided: 0, hinted: 1 });
  });

  it("offers 答えを 見る after an unscorable check; revealing shows the answer and grades again", () => {
    const { state, deps } = harness(writeDue());
    const desk = createOkeiko(deps, { score: () => null });
    desk.open("study");
    expect(desk.reveal()).toBe(false);   // not before a check
    draw(state.p, [[{ x: 10, y: 10 }, { x: 20, y: 12 }]]);
    desk.check();
    expect(desk.answerHidden()).toBe(true);
    expect(desk.canReveal()).toBe(true);
    expect(desk.reveal()).toBe(true);
    expect(state.p.brush.study?.revealed).toBe(true);
    expect(desk.answerHidden()).toBe(false);
    expect(desk.canPeek()).toBe(false);
    expect(desk.canReveal()).toBe(false);
    desk.next();
    expect(state.p.srs.cards["雨:write"]).toMatchObject({ reps: 0, lastDay: day });
    expect(state.p.learning.skills["雨:write"]).toMatchObject({ unaided: 0, hinted: 0, missed: 1 });
  });

  it("checks a write card untraced even on a なぞり sheet, so it clears B, and shows no cap hint", () => {
    const p = writeDue();
    p.ranks.shuji.雨 = { cleared: 2, best: 0 };
    p.brush.mode = "trace";
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 80 });
    desk.open("study");
    draw(state.p, guide("雨"));
    expect(desk.check()).toMatchObject({ cleared: "B", capped: false });
    expect(desk.capHint()).toBe(false);
  });

  it("resumes the prompt, ink and flags after a reload mid-visit (after a peek and one check)", () => {
    const storage = memoryStorage();
    const { state, deps } = harness(writeDue());
    const persist = () => { writeProgress(storage, saveKey, state.p); return true; };
    const desk = createOkeiko({ ...deps, persist }, { score: () => 20 });
    desk.open("study");
    desk.peek();
    draw(state.p, guide("雨"));
    desk.check();
    const ink = structuredClone(state.p.brush.draft);

    const reloaded = readSave(storage, saveKey, day).progress;
    const resumed = createOkeiko(harness(reloaded).deps);
    resumed.open("study");
    expect(reloaded.brush.study).toMatchObject({ card: "雨:write", checks: 1, peeked: true, correct: false, revealed: false });
    expect(reloaded.brush.draft).toEqual(ink);
    expect(resumed.answerHidden()).toBe(true);
    expect(resumed.canReveal()).toBe(true);
  });

  it("writes the prompt with the kana boxed (brackets in the text) and never the answer", () => {
    expect(writePrompt(practiceWriteItem("雨")!)).toBe(
      `<span class="write-target"><span class="write-bracket">［</span>あめ<span class="write-bracket">］</span></span>の ${ruby("中", "なか")}を あるく。`);
    for (const k of servedKanji) expect(writePrompt(practiceWriteItem(k)!)).not.toContain(k);
  });

  it("uses the §A.1 copy, and the 一 card masks 一度 to kana while 書 keeps its ruby", () => {
    expect(writeCopy.heading).toBe(`${ruby("言葉", "ことば")}を ${ruby("漢字", "かんじ")}で ${ruby("書", "か")}こう`);
    expect(writeCopy.peek).toBe(`お${ruby("手本", "てほん")}を ちらっと ${ruby("見", "み")}る`);
    expect(writeCopy.reveal).toBe(`${ruby("答", "こた")}えを ${ruby("見", "み")}る`);
    expect(writeCopy.unclear).toBe(
      `うーん、よく ${ruby("見", "み")}えなかったよ。もう ${ruby("一度", "いちど")} ${ruby("書", "か")}いてみよう。`);
    expect(writeCopy.correct).toBe(`${ruby("正解", "せいかい")}！`);
    expect(maskTarget(writeCopy.unclear, "一")).toBe(
      `うーん、よく ${ruby("見", "み")}えなかったよ。もう いちど ${ruby("書", "か")}いてみよう。`);
  });
});

describe("chrome mask (step 06, PD25)", () => {
  function writeDueBoth(): Progress {
    const p = planted();
    for (const k of ["雨", "土"] as const) p.srs.cards[`${k}:order`] = { due: day + 3, interval: 4, ease: 2.5, reps: 1, lapses: 0, lastDay: day - 1 };
    p.srs.intro = { day: day - 1, kanji: ["雨", "土"] };
    return p;
  }
  function masked(p: Progress, score: number | null) {
    const { state, deps } = harness(p);
    const calls: (Kanji10 | null)[] = [];
    const desk = createOkeiko({ ...deps, maskChrome: (k) => calls.push(k) }, { score: () => score });
    return { state, desk, calls, last: () => calls.at(-1) };
  }

  it("asks for the write target while its answer is hidden, and clears it on a correct check", () => {
    const { state, desk, last } = masked(writeDueBoth(), 60);
    desk.open("study");
    const first = state.p.brush.study!.card.split(":")[0];
    expect(last()).toBe(first);
    desk.peek();
    expect(last()).toBe(first);
    draw(state.p, guide(first as Kanji10));
    desk.check();
    expect(last()).toBeNull();
    desk.next();
    expect(last()).toBe(state.p.brush.study!.card.split(":")[0]);
    expect(last()).not.toBe(first);
  });

  it("clears it on a reveal, and on render or open of an order card", () => {
    const { state, desk, last, calls } = masked(writeDueBoth(), null);
    desk.show();
    expect(last()).toBe(state.p.brush.study!.card.split(":")[0]);
    draw(state.p, [[{ x: 10, y: 10 }, { x: 20, y: 12 }]]);
    desk.check();
    expect(last()).not.toBeNull();
    desk.reveal();
    expect(last()).toBeNull();
    desk.open({ focus: "水" });
    expect(state.p.brush.study?.card).toBe("水:order");
    expect(last()).toBeNull();
    expect(calls.length).toBeGreaterThan(3);
  });
});

describe("えらんだ 字 from the wall (step 07)", () => {
  /** A planted save with `introduced` kanji already counted today, so the queue is never the thing under test. */
  const withIntro = (kanji: Kanji10[]) => {
    const p = planted();
    p.srs.intro = { day, kanji };
    return p;
  };

  it("uses a new-kanji slot only once a focus visit is graded, not on opening alone", () => {
    const { state, deps } = harness(withIntro(["一", "右", "円", "王"]));
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open({ focus: "火" });
    expect(newAllowance(state.p.srs, day)).toBe(1);
    desk.leaveToWall();   // no check: a skip
    expect(newAllowance(state.p.srs, day)).toBe(1);
    expect(state.p.srs.intro.kanji).toEqual(["一", "右", "円", "王"]);

    desk.open({ focus: "火" });
    draw(state.p, guide("火"));
    desk.check();
    desk.leaveToWall();
    expect(newAllowance(state.p.srs, day)).toBe(0);
    expect(desk.remaining().fresh).toBe(0);
  });

  it("holds the same-day guard: a second good focus visit leaves interval and due as after the first", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 75 });
    for (let visit = 0; visit < 2; visit++) {
      desk.open({ focus: "土" });
      draw(state.p, guide("土"));
      desk.check();
      desk.leaveToWall();
      if (visit === 0) var first = structuredClone(state.p.srs.cards["土:order"]!);
    }
    const again = state.p.srs.cards["土:order"]!;
    expect({ interval: again.interval, due: again.due }).toEqual({ interval: first!.interval, due: first!.due });
  });

  it("leaves the wall after one persist: toast for a graded visit, none for a skip, no card open", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open({ focus: "土" });
    draw(state.p, guide("土"));
    desk.check();
    const writes = state.writes;
    desk.leaveToWall();
    expect(state.writes).toBe(writes + 1);
    expect(desk.toast()).toBe(`${tomorrow} ${gainHtml(1)}`);
    expect(state.p.srs.cards["土:order"]).toMatchObject({ lastDay: day });
    expect(state.p.brush.study).toBeNull();
    desk.open({ focus: "水" });
    const srs = JSON.stringify(state.p.srs);
    desk.leaveToWall();
    expect(JSON.stringify(state.p.srs)).toBe(srs);
    expect(desk.toast()).toBeNull();
  });

  it("offers the toggle only on a focus visit whose kanji has a write card", () => {
    const { deps } = harness();
    const queued = createOkeiko(deps);
    queued.open("study");
    expect(queued.isFocus()).toBe(false);
    expect(queued.canToggle()).toBe(false);
    const { deps: other } = harness();
    const focused = createOkeiko(other);
    focused.open({ focus: "雨" });
    expect(focused.isFocus()).toBe(true);
    expect(focused.canToggle()).toBe(true);
    focused.toggle();   // now on the write card: the toggle stays so the player can go back
    expect(focused.canToggle()).toBe(true);
  });

  it("toggles before a check without grading: the order card is byte-identical and the write card opens", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open({ focus: "雨" });
    const srs = JSON.stringify(state.p.srs);
    const done = state.p.srs.done;
    desk.toggle();
    expect(state.p.brush.study).toMatchObject({ card: "雨:write", source: "focus", checks: 0 });
    expect(JSON.stringify(state.p.srs)).toBe(srs);
    expect(state.p.srs.done).toBe(done);
    desk.toggle();
    expect(state.p.brush.study?.card).toBe("雨:order");
    expect(JSON.stringify(state.p.srs)).toBe(srs);
  });

  it("toggles after a check by committing the visit first", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open({ focus: "雨" });
    draw(state.p, guide("雨"));
    desk.check();
    desk.toggle();
    expect(state.p.srs.done).toBe(1);
    expect(state.p.srs.cards["雨:order"]).toMatchObject({ lastDay: day });
    expect(state.p.brush.study).toMatchObject({ card: "雨:write", source: "focus", checks: 0 });
    expect(desk.hiddenTarget()).toBe("雨");
  });

  it("tells the chrome mask what is hidden when the wall opens over a hidden write card", () => {
    const { state, deps } = harness();
    const seen: (Kanji10 | null)[] = [];
    const desk = createOkeiko({ ...deps, maskChrome: (k) => seen.push(k) });
    desk.open({ focus: "雨", task: "write" });
    seen.length = 0;
    desk.sync();
    expect(seen).toEqual(["雨"]);
    expect(state.p.brush.study?.card).toBe("雨:write");
  });
});

describe("step 07b: celebration, bar and cues", () => {
  let restore = () => {};
  beforeEach(() => { restore = registerGuidesForTest(Object.fromEntries(newlyServed.map((k) => [k, null]))); });
  afterEach(() => restore());

  /** A desk on 雨 whose next score is `score.value`; `cues` records the requested cues in order. */
  function scored(p: Progress = planted(), withCue = true) {
    const { state, deps } = harness(p);
    const cues: string[] = [];
    const score = { value: 0 as number | null };
    const desk = createOkeiko(withCue ? { ...deps, cue: (name) => cues.push(name) } : deps, { score: () => score.value });
    desk.open({ focus: "雨" });
    draw(state.p, guide("雨"));
    /** One more check at `value`: leave the checked state, then check again. */
    const check = (value: number | null) => {
      score.value = value;
      if (state.p.brush.checked) desk.check();
      return desk.check();
    };
    return { state, desk, cues, check };
  }

  it("asks for the clear cue once per cleared tier, and for nothing on a capped, unscorable or no-clear check", () => {
    const a = scored();
    expect(a.check(55)).toMatchObject({ cleared: "D", capped: false });
    expect(a.cues).toEqual(["clear"]);
    expect(a.desk.celebration()).toMatchObject({ kanji: "雨", rank: "D", showKanji: true, wall: "back", next: "return" });
    a.check(55);   // 55 is below C's goal: a new best for C, not a second D clear
    expect(a.cues).toEqual(["clear", "progress"]);
    expect(a.desk.celebration()).toBeNull();

    const b = scored();
    b.check(null);
    expect(b.cues).toEqual([]);
    expect(b.desk.celebration()).toBeNull();

    const p = planted();
    p.ranks.shuji.土 = { cleared: 2, best: 0 };
    const { state, deps } = harness(p);
    const cues: string[] = [];
    const desk = createOkeiko({ ...deps, cue: (n) => cues.push(n) }, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    draw(state.p, guide("土"));
    expect(desk.check()).toMatchObject({ cleared: null, capped: true, acorns: 0 });
    expect(cues).toEqual([]);
    expect(desk.celebration()).toBeNull();
  });

  it("celebrates a clear from a queue or new card with the wall and つぎへ buttons", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps, { score: () => 55 });
    desk.open("study");
    draw(state.p, guide("雨"));
    desk.check();
    expect(desk.celebration()).toMatchObject({ rank: "D", wall: "wall", next: "next" });
    desk.check();
    expect(desk.celebration()).toBeNull();   // leaving the checked state closes it
  });

  it("welcomes the first scored check with the fixed line and the start cue, whatever the score", () => {
    const a = scored();
    a.check(3);
    expect(a.desk.cheerLine()).toBe(firstAttemptLine);
    expect(a.cues).toEqual(["start"]);
    expect(a.desk.progressChange()).toMatchObject({ kind: "improved", first: true });
    expect(a.desk.progressChange()!.to.percent).toBe(6);
    expect(a.state.p.ranks.shuji.雨).toEqual({ cleared: 0, best: 3 });
    // A second check does not repeat it; a new best gets the rotation from its first line.
    a.check(44);
    expect(a.cues).toEqual(["start", "progress"]);
    expect(a.desk.cheerLine()).toBe(praiseLine(0, "D"));
    a.check(46);
    expect(a.desk.cheerLine()).toBe(praiseLine(1, "D"));
    expect(a.cues).toEqual(["start", "progress", "progress"]);
  });

  it("welcomes a first check scoring 31, then praises 44 and stays silent for a lower or equal score", () => {
    const a = scored();
    a.check(31);
    expect(a.cues).toEqual(["start"]);
    a.check(44);
    expect(a.desk.cheerLine()).toBe(praiseLine(0, "D"));
    expect(a.desk.progressChange()).toMatchObject({ kind: "improved", praise: true });
    expect([a.desk.progressChange()!.from.percent, a.desk.progressChange()!.to.percent]).toEqual([62, 88]);
    a.check(44);
    expect(a.desk.cheerLine()).toBeNull();
    expect(a.desk.progressChange()!.kind).toBe("same");
    a.check(20);
    expect(a.desk.cheerLine()).toBeNull();
    expect(a.cues).toEqual(["start", "progress"]);
  });

  it("gives a later gain below the praise floor no line and no cue, only a moving bar", () => {
    const p = planted();
    p.ranks.shuji.雨 = { cleared: 0, best: 10 };
    const a = scored(p);
    a.check(20);
    expect(a.cues).toEqual([]);
    expect(a.desk.cheerLine()).toBeNull();
    expect(a.desk.progressChange()).toMatchObject({ kind: "improved", praise: false });
  });

  it("gives a first check that clears D the celebration only", () => {
    const a = scored();
    a.check(55);
    expect(a.cues).toEqual(["clear"]);
    expect(a.desk.cheerLine()).toBeNull();
    const change = a.desk.progressChange()!;
    expect(change.kind).toBe("cleared");
    expect(change.then).toMatchObject({ target: "C", percent: 0, goal: 62 });
  });

  it("never lets a first-attempt line repeat for the same kanji in this page load, even at a score of 0", () => {
    const a = scored();
    a.check(0);
    expect(a.cues).toEqual(["start"]);
    expect(a.state.p.ranks.shuji.雨).toBeUndefined();
    a.check(0);
    expect(a.cues).toEqual(["start"]);
    expect(a.desk.cheerLine()).toBeNull();
  });

  it("shows no first line for a kanji that already has a rank entry, including after a reload", () => {
    const a = scored();
    a.check(31);
    const storage = memoryStorage();
    writeProgress(storage, saveKey, a.state.p);
    const reloaded = readSave(storage, saveKey, day).progress;
    const again = scored(reloaded);
    again.check(33);
    expect(again.cues).toEqual(["progress"]);   // 33 beats the saved 31: a praised gain, not a first attempt
  });

  it("keeps the cap quiet: a traced check at C gives no line, no cue and a locked bar, and changes no rank", () => {
    const p = planted();
    p.ranks.shuji.土 = { cleared: 2, best: 0 };
    const { state, deps } = harness(p);
    const cues: string[] = [];
    const desk = createOkeiko({ ...deps, cue: (n) => cues.push(n) }, { score: () => 95 });
    desk.open({ focus: "土", mode: "trace" });
    draw(state.p, guide("土"));
    const ranks = JSON.stringify(state.p.ranks);
    desk.check();
    expect(desk.progressChange()).toMatchObject({ kind: "same", praise: false, first: false });
    expect(cues).toEqual([]);
    expect(desk.cheerLine()).toBeNull();
    expect(desk.capHint()).toBe(true);
    expect(JSON.stringify(state.p.ranks)).toBe(ranks);
    expect(rankBar(rankOf(state.p.ranks, "shuji", "土"))).toMatchObject({ target: "B", percent: 0 });
  });

  it("does not lock a traced check below the cap", () => {
    const p = planted();
    p.ranks.shuji.土 = { cleared: 1, best: 0 };
    const { state, deps } = harness(p);
    const cues: string[] = [];
    const desk = createOkeiko({ ...deps, cue: (n) => cues.push(n) }, { score: () => 30 });
    desk.open({ focus: "土", mode: "trace" });
    draw(state.p, guide("土"));
    desk.check();
    expect(desk.capHint()).toBe(false);
    expect(desk.progressChange()).toMatchObject({ kind: "improved", praise: true });
    expect(cues).toEqual(["progress"]);
  });

  it("changes no saved state: the same checks give the same Progress with and without the feedback, one persist per check", () => {
    const run = (withCue: boolean) => {
      const a = scored(planted(), withCue);
      const start = a.state.writes;
      for (const value of [31, 44, 20, 44, 55]) a.check(value);
      return { json: JSON.stringify(a.state.p), writes: a.state.writes - start };
    };
    const on = run(true);
    const off = run(false);
    expect(on.json).toBe(off.json);
    expect(on.writes).toBe(off.writes);
    expect(on.writes).toBe(9);   // five checks and four steps back to writing, one persist each
  });

  it("clears the feedback at the next card, the wall and a tab change", () => {
    const a = scored();
    a.check(31);
    expect(a.desk.cheerLine()).toBe(firstAttemptLine);
    a.desk.sync();
    expect(a.desk.cheerLine()).toBeNull();
    expect(a.desk.progressChange()).toBeNull();
    a.check(33);
    a.desk.next();
    expect(a.desk.cheerLine()).toBeNull();
    expect(a.desk.progressChange()).toBeNull();
  });

  it("keeps a hidden write card's target out of every new string", () => {
    const { state, deps } = harness();
    const cues: string[] = [];
    const desk = createOkeiko({ ...deps, cue: (n) => cues.push(n) }, { score: () => 30 });
    desk.open({ focus: "雨", task: "write" });
    draw(state.p, guide("雨"));
    expect(desk.answerHidden()).toBe(true);
    desk.check();   // 30 is below the accept score: still hidden
    expect(desk.answerHidden()).toBe(true);
    expect(desk.cheerLine()).toBe(firstAttemptLine);
    for (const text of [desk.cheerLine() ?? "", JSON.stringify(rankBar(rankOf(state.p.ranks, "shuji", "雨")))]) expect(text).not.toContain("雨");
    expect(cues).toEqual(["start"]);
  });

  it("opens the open queue card as えらんだ 字 when its wall cell is tapped, keeping the sheet", () => {
    const { state, deps } = harness();
    const desk = createOkeiko(deps);
    desk.open("study");
    expect(state.p.brush.study).toMatchObject({ card: "雨:order", source: "new" });
    draw(state.p, guide("雨").slice(0, 2));
    desk.open({ focus: "雨" });
    expect(state.p.brush.study).toMatchObject({ card: "雨:order", source: "focus" });
    expect(desk.isFocus()).toBe(true);
    expect(state.p.brush.draft).toHaveLength(2);
  });

  it("drops the stale clear line at the next check, so a praised gain shows its own line (review round 2, finding 3)", () => {
    const a = scored();
    a.check(55);   // clears D: the clear line is set
    expect(a.desk.clearLine()).toContain("D クリア！");
    a.check(40);   // C's goal is 62: a new best of 40 for C, praised
    expect(a.desk.progressChange()).toMatchObject({ kind: "improved", praise: true });
    expect(a.desk.clearLine()).toBeNull();
    expect(a.desk.cheerLine()).toBe(praiseLine(0, "C"));
    expect(a.cues).toEqual(["clear", "progress"]);
  });
});

describe("first clear of the game (natural play C8)", () => {
  let restore = () => {};
  beforeEach(() => { restore = registerGuidesForTest(Object.fromEntries(newlyServed.map((k) => [k, null]))); });
  afterEach(() => restore());

  function firstCheck(setup: (p: Progress) => void) {
    const p = planted();
    setup(p);
    const { state, deps } = harness(p);
    const desk = createOkeiko(deps, { score: () => 95 });
    desk.open({ focus: "雨" });
    draw(state.p, guide("雨"));
    return { state, desk };
  }

  it("is true for the first clearing check of an empty save", () => {
    const { desk } = firstCheck(() => {});
    expect(desk.check()).toMatchObject({ cleared: "D" });
    expect(desk.celebration()?.firstClear).toBe(true);
  });
  it("is true when earlier entries have cleared nothing", () => {
    const { desk } = firstCheck((p) => { p.ranks.shuji.土 = { cleared: 0, best: 20 }; });
    desk.check();
    expect(desk.celebration()?.firstClear).toBe(true);
  });
  it("is false once any kanji has cleared a tier", () => {
    const { desk } = firstCheck((p) => { p.ranks.shuji.土 = { cleared: 1, best: 0 }; });
    desk.check();
    expect(desk.celebration()).toMatchObject({ rank: "D", firstClear: false });
  });
  it("is false for the second clear after a first one", () => {
    const { desk } = firstCheck(() => {});
    desk.check();
    expect(desk.celebration()?.firstClear).toBe(true);
    desk.check();   // leave the checked state
    expect(desk.check()).toMatchObject({ cleared: "C" });
    expect(desk.celebration()?.firstClear).toBe(false);
  });
  it("persists as before and adds no save key", () => {
    const { desk, state } = firstCheck(() => {});
    const keys = Object.keys(state.p).sort();
    const writes = state.writes;
    desk.check();
    expect(state.writes - writes).toBe(1);
    expect(Object.keys(state.p).sort()).toEqual(keys);
  });
});
