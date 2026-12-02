import { describe, expect, it } from "vitest";
import { backupUnreadableSave, playtestSaveKey, saveKey, unreadableSuffix } from "./progress";
import { memoryStorage } from "./test-support/memory-storage";

describe("backupUnreadableSave", () => {
  it("uses the :unreadable suffix", () => {
    expect(unreadableSuffix).toBe(":unreadable");
  });

  it("copies the raw string to the backup key", () => {
    const storage = memoryStorage({ [saveKey]: "{oops" });
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("{oops");
    expect(storage.getItem(saveKey)).toBe("{oops");
  });

  it("does not overwrite an existing backup", () => {
    const storage = memoryStorage({ [saveKey]: "first" });
    backupUnreadableSave(storage, saveKey);
    storage.setItem(saveKey, "second");
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBe("first");
  });

  it("does nothing when the key is absent", () => {
    const storage = memoryStorage();
    backupUnreadableSave(storage, saveKey);
    expect(storage.getItem(saveKey + unreadableSuffix)).toBeNull();
  });

  it("does not throw when writes fail", () => {
    const storage = memoryStorage({ [saveKey]: "x" }, { failWrites: true });
    expect(() => backupUnreadableSave(storage, saveKey)).not.toThrow();
  });

  it("does not throw when reads fail", () => {
    const storage = memoryStorage();
    storage.getItem = () => { throw new Error("blocked"); };
    expect(() => backupUnreadableSave(storage, saveKey)).not.toThrow();
  });

  it("works for the playtest key", () => {
    const storage = memoryStorage({ [playtestSaveKey]: "bad" });
    backupUnreadableSave(storage, playtestSaveKey);
    expect(storage.getItem(playtestSaveKey + unreadableSuffix)).toBe("bad");
  });
});
