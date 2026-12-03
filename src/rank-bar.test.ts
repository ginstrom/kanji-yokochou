import { describe, expect, it } from "vitest";
import { animateValue, barChange, barMs, isFirstAttempt, praiseFloor, praiseLine, rankBar } from "./rank-bar";
import type { Frames } from "./rank-bar";
import type { RankProgress } from "./ranks";

const none = { cleared: null, capped: false, acorns: 0 } as const;
const p = (cleared: number, best: number): RankProgress => ({ cleared, best });

describe("rankBar (PF0)", () => {
  it("reads the target tier, goal and percent from the best since the last clear", () => {
    expect(rankBar(p(0, 0))).toEqual({ target: "D", best: 0, goal: 50, percent: 0 });
    expect(rankBar(p(0, 31.8))).toEqual({ target: "D", best: 31, goal: 50, percent: 63 });
    expect(rankBar(p(2, 36.5))).toEqual({ target: "B", best: 36, goal: 73, percent: 50 });
    expect(rankBar(p(5, 0))).toEqual({ target: null, best: 0, goal: null, percent: 100 });
  });
});

describe("barChange (PF0, PF3, PF4)", () => {
  it("improves when the best rises without a clear, and praises from the floor up", () => {
    const change = barChange(p(0, 31), p(0, 44), none, false);
    expect(change).toMatchObject({ kind: "improved", praise: true, first: false, then: null });
    expect([change.from.percent, change.to.percent]).toEqual([62, 88]);
    expect(barChange(p(0, 20), p(0, 22), none, false)).toMatchObject({ kind: "improved", praise: false });
    expect(praiseFloor).toBe(25);
    expect(barChange(p(0, 10), p(0, 25), none, false).praise).toBe(true);
    expect(barChange(p(0, 10), p(0, 24), none, false).praise).toBe(false);
  });

  it("stays the same for a lower or equal score, a capped check, a locked sheet and an unscorable check", () => {
    expect(barChange(p(0, 40), p(0, 40), none, false).kind).toBe("same");
    expect(barChange(p(0, 40), p(0, 40), { cleared: null, capped: true, acorns: 0 }, false).kind).toBe("same");
    expect(barChange(p(0, 40), p(0, 44), none, true).kind).toBe("same");   // locked, even if best differs
    const same = barChange(p(2, 10), p(2, 10), { cleared: null, capped: true, acorns: 0 }, true);
    expect(same).toMatchObject({ kind: "same", praise: false, then: null });
    expect(same.from).toEqual(same.to);
  });

  it("fills to 100 on a clear, then shows the next tier at 0%, with no praise", () => {
    const change = barChange(p(0, 40), p(1, 0), { cleared: "D", capped: false, acorns: 0 }, false);
    expect(change.kind).toBe("cleared");
    expect(change.from).toEqual({ target: "D", best: 40, goal: 50, percent: 80 });
    expect(change.to).toEqual({ target: "D", best: 50, goal: 50, percent: 100 });
    expect(change.then).toEqual({ target: "C", best: 0, goal: 62, percent: 0 });
    expect(change.praise).toBe(false);
    expect(barChange(p(4, 80), p(5, 0), { cleared: "S", capped: false, acorns: 0 }, false).then)
      .toEqual({ target: null, best: 0, goal: null, percent: 100 });
  });

  it("marks the first scored attempt whatever the score, except a clear", () => {
    for (const score of [3, 24, 49]) {
      const change = barChange(p(0, 0), p(0, score), none, false, "shuji", true);
      expect(change).toMatchObject({ kind: "improved", first: true, praise: false });
    }
    expect(barChange(p(0, 0), p(0, 30), none, false, "shuji", true).praise).toBe(false);   // not the rotation
    expect(barChange(p(0, 0), p(1, 0), { cleared: "D", capped: false, acorns: 0 }, false, "shuji", true).first).toBe(false);
    expect(barChange(p(0, 0), p(0, 0), none, false, "shuji", false).first).toBe(false);
  });

  it("keeps a locked or capped first check still, and still welcomes it", () => {
    const change = barChange(p(0, 0), p(0, 0), { cleared: null, capped: true, acorns: 0 }, true, "shuji", true);
    expect(change).toMatchObject({ kind: "same", first: true });
    expect(change.from).toEqual(change.to);
  });
});

describe("isFirstAttempt (PF4b)", () => {
  it("needs no rank entry, a score, and no earlier welcome in this page load", () => {
    expect(isFirstAttempt(undefined, 3, false)).toBe(true);
    expect(isFirstAttempt(undefined, 0, false)).toBe(true);
    expect(isFirstAttempt(undefined, null, false)).toBe(false);
    expect(isFirstAttempt(undefined, 3, true)).toBe(false);
    expect(isFirstAttempt({ cleared: 0, best: 0 }, 3, false)).toBe(false);
  });
});

describe("praiseLine (PF4, PF7)", () => {
  const lines = (target: "C" | "D" | null) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => praiseLine(i, target));
  it("rotates the four lines in order and wraps", () => {
    const got = lines("C");
    expect(got.slice(0, 4)).toEqual([
      "いいぞ！", "その <ruby>調子<rt aria-hidden=\"true\">ちょうし</rt></ruby>！",
      "<ruby>前<rt aria-hidden=\"true\">まえ</rt></ruby>より <ruby>上手<rt aria-hidden=\"true\">じょうず</rt></ruby>に なったね！",
      "C に <ruby>近<rt aria-hidden=\"true\">ちか</rt></ruby>づいたよ！",
    ]);
    expect(got.slice(4)).toEqual(got.slice(0, 4));
  });
  it("falls back to line 1 at line 4 when no rank is left", () => {
    expect(praiseLine(3, null)).toBe("いいぞ！");
  });
  it("never repeats a line twice in a row and has no failure wording", () => {
    for (const target of ["D", null] as const) {
      const got = lines(target);
      got.forEach((line, i) => { if (i > 0) expect(line === got[i - 1] && target === "D").toBe(false); });
      for (const line of got) expect(line).not.toMatch(/失敗|だめ|まちがい|もっと/);
    }
  });
  it("animates over 700 ms", () => {
    expect(barMs).toBe(700);
  });
});

/** A fake clock and frame queue: `tick(ms)` advances the clock and runs the queued frame. */
function fakeFrames() {
  let time = 0;
  let nextId = 1;
  const queue = new Map<number, (t: number) => void>();
  let requested = 0;
  const frames: Frames = {
    request: (cb) => { requested++; queue.set(nextId, cb); return nextId++; },
    cancel: (id) => { queue.delete(id); },
    now: () => time,
  };
  const tick = (ms: number) => {
    time += ms;
    const [id, cb] = [...queue][0] ?? [];
    if (id !== undefined) { queue.delete(id); cb!(time); }
  };
  return { frames, tick, pending: () => queue.size, requested: () => requested };
}

describe("animateValue (PF2)", () => {
  it("rises monotonically and lands exactly on the target at barMs", () => {
    const f = fakeFrames();
    const seen: number[] = [];
    animateValue(f.frames, { from: 62, to: 88, reduced: false, set: (v) => seen.push(v) });
    for (let i = 0; i < 60 && f.pending(); i++) f.tick(16);
    expect(seen[0]).toBe(62);
    expect(seen.at(-1)).toBe(88);
    expect(seen.every((v, i) => i === 0 || v >= seen[i - 1])).toBe(true);
    expect(seen.length).toBeGreaterThan(10);
    expect(f.pending()).toBe(0);
  });

  it("snaps to the end on stop, leaving no pending frame", () => {
    const f = fakeFrames();
    const seen: number[] = [];
    const run = animateValue(f.frames, { from: 0, to: 80, reduced: false, set: (v) => seen.push(v) });
    f.tick(100);
    run.stop();
    expect(seen.at(-1)).toBe(80);
    expect(f.pending()).toBe(0);
    run.stop();
    expect(seen.filter((v) => v === 80).length).toBe(1);
  });

  it("lands at once under reduced motion with no frame requested", () => {
    const f = fakeFrames();
    const seen: number[] = [];
    animateValue(f.frames, { from: 0, to: 80, reduced: true, set: (v) => seen.push(v) });
    expect(seen).toEqual([80]);
    expect(f.requested()).toBe(0);
  });

  it("does nothing to move when from equals to", () => {
    const f = fakeFrames();
    animateValue(f.frames, { from: 40, to: 40, reduced: false, set: () => {} });
    expect(f.requested()).toBe(0);
  });
});
