import type { Speaker } from "./dialogue";
import type { MinigameCue } from "./minigames/types";
import type { ToyId } from "./catalog";

/** The river's cues (river fishing step 07): the cast's plop, the bite and the release splash. */
export type RiverCue = "cast" | "bite" | "splash";
type Cue = Speaker | "seed" | MinigameCue | ToyId | RiverCue;
type NoteCue = Exclude<Cue, "progress" | "start" | "teacher">;

const notes: Record<NoteCue, readonly number[]> = {
  mugi: [294, 330, 294],
  pup: [392, 494, 440],
  seed: [440, 587],
  clear: [523, 659, 784, 1047],   // C5 E5 G5 C6: a rising jingle for a rank clear (step 07b)
  // Step 23b: one soft cue as each toy's scene starts (sound on only).
  sparkler: [1568, 2093, 1760, 2349, 1976],   // a high crackle
  bubbles: [698, 880, 1047, 880],             // floating up and back
  pinwheel: [587, 659, 740, 784, 880, 988],   // a turning run
  balloon: [392, 523, 392, 523],              // ぽーん、ぽーん
  // River fishing step 07 (sound on only; the status and live lines are their text).
  cast: [523, 330],                           // ぽちゃん: the bobber lands
  bite: [880, 740, 880, 740],                 // ピクピク: two quick dips
  splash: [1175, 988, 784, 587],              // the fish swims off
};
/** The note cues, for tests. */
export const cueNotes = notes;

/**
 * Taiko hits (step 07b, PF5): each is one sine thump falling 190 to 62 Hz. `progress` is don, don-do-ko for a new
 * personal best; `start` is the softer ドン、ドコ for a first attempt.
 */
export const drumHits = {
  progress: [{ at: 0, gain: 0.16 }, { at: 0.30, gain: 0.16 }, { at: 0.46, gain: 0.10 }, { at: 0.58, gain: 0.12 }],
  start: [{ at: 0, gain: 0.10 }, { at: 0.22, gain: 0.08 }],
} as const satisfies Record<"progress" | "start", readonly { at: number; gain: number }[]>;

/** Plays a minigame cue only when the player's sound setting is on (the one place that setting is read for cues). */
export function cueIfSound(soundEnabled: boolean, play: (cue: MinigameCue) => unknown, name: MinigameCue): void {
  if (soundEnabled) void play(name);
}

export function makeDialogueSound() {
  let context: AudioContext | undefined;
  let sources: OscillatorNode[] = [];
  let sequence = 0;

  function stop(): void {
    sequence += 1;
    for (const source of sources) source.stop();
    sources = [];
  }

  async function play(cue: Cue): Promise<void> {
    stop();
    const current = sequence;

    try {
      const audio = context ??= new AudioContext();
      if (audio.state !== "running") await audio.resume();
      if (audio.state !== "running" || current !== sequence) return;
      if (cue === "teacher") return;   // 先生 has no voice (PD5)
      const start = audio.currentTime + 0.01;

      if (cue === "progress" || cue === "start") {
        for (const hit of drumHits[cue]) {
          const at = start + hit.at;
          const source = audio.createOscillator();
          const volume = audio.createGain();
          source.type = "sine";
          source.frequency.setValueAtTime(190, at);
          source.frequency.exponentialRampToValueAtTime(62, at + 0.12);
          volume.gain.setValueAtTime(0, at);
          volume.gain.linearRampToValueAtTime(hit.gain, at + 0.006);
          volume.gain.exponentialRampToValueAtTime(0.0005, at + 0.24);
          source.connect(volume);
          volume.connect(audio.destination);
          source.addEventListener("ended", () => {
            source.disconnect();
            volume.disconnect();
            sources = sources.filter((playing) => playing !== source);
          }, { once: true });
          source.start(at);
          source.stop(at + 0.25);
          sources.push(source);
        }
        return;
      }

      for (const [index, frequency] of notes[cue].entries()) {
        const at = start + index * 0.082;
        const source = audio.createOscillator();
        const volume = audio.createGain();
        source.type = "sine";
        source.frequency.setValueAtTime(frequency, at);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(0.065, at + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0005, at + 0.073);
        source.connect(volume);
        volume.connect(audio.destination);
        source.addEventListener("ended", () => {
          source.disconnect();
          volume.disconnect();
          sources = sources.filter((playing) => playing !== source);
        }, { once: true });
        source.start(at);
        source.stop(at + 0.076);
        sources.push(source);
      }
    } catch {
      // Dialogue stays available when the browser cannot play audio.
    }
  }

  return { play, stop };
}
