import { describe, expect, it } from "vitest";
import { createTapGuard } from "./tap-guard";

describe("tap guard (step 17 review B1: a double tap must not run the next action)", () => {
  it("lets the first tap through and ignores taps within 400 ms of it", () => {
    let now = 1000;
    const guard = createTapGuard(() => now);
    expect(guard.allow()).toBe(true);
    now += 150;
    expect(guard.allow()).toBe(false);
    now += 249; // 399 ms after the first
    expect(guard.allow()).toBe(false);
    now += 1; // 400 ms
    expect(guard.allow()).toBe(true);
  });

  it("measures from the last allowed tap, not from ignored ones", () => {
    let now = 0;
    const guard = createTapGuard(() => now, 400);
    guard.allow();
    now = 300;
    expect(guard.allow()).toBe(false);
    now = 450;
    expect(guard.allow()).toBe(true);
    now = 700;
    expect(guard.allow()).toBe(false);
  });

  it("can be armed without a tap (an action that redrew the row)", () => {
    let now = 0;
    const guard = createTapGuard(() => now);
    guard.arm();
    now = 100;
    expect(guard.allow()).toBe(false);
  });
});
