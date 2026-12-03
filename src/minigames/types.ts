import type { BrushMode } from "../brush";
import type { Kanji10, Task } from "../curriculum";
import type { Place, Progress } from "../progress";
import type { MinigameId } from "../ranks";

// The minigame adapter contract (C6). Types only.

export interface Minigame {
  id: MinigameId; place: Place; tasks: readonly Task[];
  content(kanji: Kanji10, task: Task): boolean; mount(host: HTMLElement, deps: MinigameDeps): MinigameView;
}
/** Step 07b: the sounds a minigame may ask for; the host plays them only when the sound setting is on. */
export type MinigameCue = "clear" | "progress" | "start";
export interface MinigameDeps {
  current: () => Progress; persist: () => boolean; leave: () => void; day: () => number;
  /** Step 06 (PD25): the kanji the page chrome must mask while a write answer is hidden, or null to restore it. */
  maskChrome?: (target: Kanji10 | null) => void;
  /** Step 07b: asks for a short cue; `main.ts` supplies it, gated by the sound setting. */
  cue?: (name: MinigameCue) => void;
  /** Step 07: `?playtest` is on, so the wall shows its playtest line. */
  playtest?: boolean;
  /** Step 12 (C11): opens the credits panel; the 習字 wall shows its KanjiVG footer line only when this is given. */
  credits?: () => void;
}
export type MinigameTarget = "study" | "wall" | { focus: Kanji10; task?: Task; mode?: BrushMode };
export interface MinigameView { open(target: MinigameTarget): void; render(): void }
