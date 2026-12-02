import type { Speaker } from "./dialogue";

type Cue = Speaker | "seed";

const notes: Record<Cue, readonly number[]> = {
  mugi: [294, 330, 294],
  pup: [392, 494, 440],
  seed: [440, 587],
};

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
      const start = audio.currentTime + 0.01;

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
