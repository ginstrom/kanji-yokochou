import { describe, expect, it } from "vitest";
import { scheduleReview } from "./reading";

const clean = { hinted: false, retried: false };

describe("scheduleReview", () => {
  it("resets to tomorrow when hinted or retried", () => {
    const expected = { due: 6, lastDay: 5, streak: 0 };
    expect(scheduleReview(undefined, { hinted: true, retried: false }, 5)).toEqual(expected);
    expect(scheduleReview({ due: 9, lastDay: 2, streak: 3 }, { hinted: false, retried: true }, 5)).toEqual(expected);
  });

  it("widens intervals 1, 3, 7 over unaided days and caps the streak at 3", () => {
    const r1 = scheduleReview(undefined, clean, 1);
    expect(r1).toEqual({ due: 2, lastDay: 1, streak: 1 });
    const r2 = scheduleReview(r1, clean, 2);
    expect(r2).toEqual({ due: 5, lastDay: 2, streak: 2 });
    const r3 = scheduleReview(r2, clean, 5);
    expect(r3).toEqual({ due: 12, lastDay: 5, streak: 3 });
    expect(scheduleReview(r3, clean, 12)).toEqual({ due: 19, lastDay: 12, streak: 3 });
  });

  it("returns the previous review unchanged on a same-day repeat", () => {
    const prev = { due: 5, lastDay: 2, streak: 2 };
    expect(scheduleReview(prev, clean, 2)).toBe(prev);
  });
});
