import { describe, expect, it } from "vitest";
import { splitQuests } from "./notebook-layout";
import type { QuestEntry, QuestId, QuestState } from "./quests";

const e = (id: QuestId, state: QuestState): QuestEntry => ({ id, state, title: id, status: "", icon: "garden", target: null });

describe("splitQuests", () => {
  it("shows the first four open entries and folds the rest", () => {
    const list = [e("trial", "new"), e("park", "new"), e("paint", "new"), e("brush", "new"), e("sprout", "tomorrow"), e("plant", "done"), e("mugi", "done")];
    const split = splitQuests(list);
    expect(split.visible.map((x) => x.id)).toEqual(["trial", "park", "paint", "brush"]);
    expect(split.more.map((x) => x.id)).toEqual(["sprout"]);
    expect(split.done.map((x) => x.id)).toEqual(["plant", "mugi"]);
  });
  it("has empty folds when nothing is left over", () => {
    expect(splitQuests([e("mugi", "new")])).toEqual({ visible: [e("mugi", "new")], more: [], done: [] });
    expect(splitQuests([e("mugi", "done")]).visible).toEqual([]);
  });
});
