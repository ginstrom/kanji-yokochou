import type { QuestEntry } from "./quests";

const visibleCount = 4;

/** Splits `quests()` output into the first four open entries, the further open ones, and the done ones. */
export function splitQuests(list: QuestEntry[]): { visible: QuestEntry[]; more: QuestEntry[]; done: QuestEntry[] } {
  const open = list.filter((entry) => entry.state !== "done");
  return { visible: open.slice(0, visibleCount), more: open.slice(visibleCount), done: list.filter((entry) => entry.state === "done") };
}
