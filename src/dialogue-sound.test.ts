import { afterEach, describe, expect, it, vi } from "vitest";
import { cueIfSound, cueNotes, drumHits, makeDialogueSound } from "./dialogue-sound";

/** A recording AudioContext: counts oscillators and keeps their frequency calls. */
function fakeAudio() {
  const oscillators: { type: string; sets: [number, number][]; ramps: [number, number][]; started: number }[] = [];
  class FakeContext {
    state = "running";
    currentTime = 0;
    destination = {};
    resume = async () => {};
    createOscillator() {
      const osc = { type: "", sets: [] as [number, number][], ramps: [] as [number, number][], started: -1 };
      oscillators.push(osc);
      return {
        set type(v: string) { osc.type = v; },
        frequency: {
          setValueAtTime: (v: number, t: number) => osc.sets.push([v, t]),
          exponentialRampToValueAtTime: (v: number, t: number) => osc.ramps.push([v, t]),
        },
        connect() {}, disconnect() {}, addEventListener() {},
        start: (t: number) => { osc.started = t; }, stop() {},
      };
    }
    createGain() {
      return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} };
    }
  }
  vi.stubGlobal("AudioContext", FakeContext);
  return oscillators;
}

afterEach(() => vi.unstubAllGlobals());

describe("clear cue (CN2)", () => {
  it("is four ascending notes between 200 and 2000 Hz", () => {
    expect(cueNotes.clear.length).toBeGreaterThanOrEqual(3);
    expect(cueNotes.clear).toEqual([523, 659, 784, 1047]);
    cueNotes.clear.forEach((hz, i) => {
      expect(hz).toBeGreaterThanOrEqual(200);
      expect(hz).toBeLessThanOrEqual(2000);
      if (i > 0) expect(hz).toBeGreaterThan(cueNotes.clear[i - 1]);
    });
  });
  it("plays four sine notes and leaves the others as they were", async () => {
    const oscillators = fakeAudio();
    await makeDialogueSound().play("clear");
    expect(oscillators).toHaveLength(4);
    expect(oscillators.every((o) => o.type === "sine")).toBe(true);
    expect(oscillators.map((o) => o.sets[0][0])).toEqual([523, 659, 784, 1047]);
    expect(cueNotes.mugi).toEqual([294, 330, 294]);
  });
});

describe("taiko cues (PF5, PF5b)", () => {
  it("has the don, don-do-ko table and the softer two-hit start", () => {
    expect(drumHits.progress).toEqual([
      { at: 0, gain: 0.16 }, { at: 0.30, gain: 0.16 }, { at: 0.46, gain: 0.10 }, { at: 0.58, gain: 0.12 },
    ]);
    expect(drumHits.start).toEqual([{ at: 0, gain: 0.10 }, { at: 0.22, gain: 0.08 }]);
    for (const hits of [drumHits.progress, drumHits.start]) {
      hits.forEach((hit, i) => {
        expect(hit.at).toBeGreaterThanOrEqual(0);
        expect(hit.at).toBeLessThanOrEqual(1);
        expect(hit.gain).toBeLessThanOrEqual(0.16);
        if (i > 0) expect(hit.at).toBeGreaterThan(hits[i - 1].at);
      });
    }
  });
  it("plays one oscillator per hit, each ramping 190 to 62 Hz", async () => {
    for (const [cue, count] of [["progress", 4], ["start", 2]] as const) {
      const oscillators = fakeAudio();
      await makeDialogueSound().play(cue);
      expect(oscillators).toHaveLength(count);
      for (const o of oscillators) {
        expect(o.sets[0][0]).toBe(190);
        expect(o.ramps[0][0]).toBe(62);
        expect(o.ramps[0][1] - o.sets[0][1]).toBeCloseTo(0.12, 5);
      }
      expect(oscillators.map((o) => o.started)).toEqual(drumHits[cue].map((h) => h.at + 0.01));
    }
  });
});

describe("cueIfSound (the sound setting)", () => {
  it("plays nothing when the sound is off, for every minigame cue", () => {
    const play = vi.fn();
    for (const name of ["clear", "progress", "start"] as const) cueIfSound(false, play, name);
    expect(play).not.toHaveBeenCalled();
    for (const name of ["clear", "progress", "start"] as const) cueIfSound(true, play, name);
    expect(play.mock.calls.map(([n]) => n)).toEqual(["clear", "progress", "start"]);
  });
});

describe("river cues (river fishing step 07)", () => {
  it("cast, bite and splash each have notes between 200 and 2000 Hz", () => {
    for (const cue of ["cast", "bite", "splash"] as const) {
      expect(cueNotes[cue].length).toBeGreaterThanOrEqual(2);
      for (const hz of cueNotes[cue]) {
        expect(hz).toBeGreaterThanOrEqual(200);
        expect(hz).toBeLessThanOrEqual(2000);
      }
    }
  });
  it("each plays one sine note per entry", async () => {
    for (const cue of ["cast", "bite", "splash"] as const) {
      const oscillators = fakeAudio();
      await makeDialogueSound().play(cue);
      expect(oscillators.map((o) => o.sets[0][0])).toEqual([...cueNotes[cue]]);
      expect(oscillators.every((o) => o.type === "sine")).toBe(true);
    }
  });
});

describe("teacher cue (natural play step 06, PD5)", () => {
  it("has no notes and plays no oscillator", async () => {
    expect(Object.keys(cueNotes)).not.toContain("teacher");
    const oscillators = fakeAudio();
    await makeDialogueSound().play("teacher");
    expect(oscillators).toHaveLength(0);
  });
});
