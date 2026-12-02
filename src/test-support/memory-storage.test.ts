import { describe, expect, it } from "vitest";
import { memoryStorage } from "./memory-storage";

describe("memoryStorage", () => {
  it("reads seeded values", () => {
    const s = memoryStorage({ a: "1", b: "2" });
    expect(s.getItem("a")).toBe("1");
    expect(s.length).toBe(2);
  });

  it("returns null for a missing key", () => {
    expect(memoryStorage().getItem("nope")).toBeNull();
  });

  it("sets, overwrites, removes and clears like Storage", () => {
    const s = memoryStorage();
    s.setItem("a", "1");
    s.setItem("b", "2");
    s.setItem("a", "3");
    expect(s.getItem("a")).toBe("3");
    expect(s.length).toBe(2);
    expect(s.key(0)).toBe("a");
    expect(s.key(1)).toBe("b");
    expect(s.key(2)).toBeNull();
    s.removeItem("a");
    expect(s.getItem("a")).toBeNull();
    expect(s.length).toBe(1);
    s.clear();
    expect(s.length).toBe(0);
  });

  it("throws on setItem with failWrites and leaves contents unchanged", () => {
    const s = memoryStorage({ a: "1" }, { failWrites: true });
    expect(() => s.setItem("a", "2")).toThrow(expect.objectContaining({ name: "QuotaExceededError" }));
    expect(() => s.setItem("b", "2")).toThrow();
    expect(s.getItem("a")).toBe("1");
    expect(s.getItem("b")).toBeNull();
    expect(s.length).toBe(1);
  });
});
