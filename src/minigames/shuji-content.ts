import { hasGuide } from "../brush";
import type { Kanji10, Task } from "../curriculum";
import { practiceWriteItem } from "../curriculum-items";
import type { QueueFilter } from "../scheduler";

// What 習字 can play, without the desk: `shuji.ts` (the adapter) and `quests.ts` (the 手帳 count) both read it, and
// neither this file nor `quests.ts` may pull in DOM or asset modules. `hasGuide` is the served-kanji gate (C9).

export const tasks: readonly Task[] = ["order", "write"];

export function content(kanji: Kanji10, task: Task): boolean {
  if (task === "order") return hasGuide(kanji);
  return task === "write" && hasGuide(kanji) && !!practiceWriteItem(kanji);
}

/** The おけいこ queue: `order` and `write` cards for every kanji 習字 can play (step 06). */
export const shujiFilter: QueueFilter = { tasks, playable: (k, t) => content(k, t) };
