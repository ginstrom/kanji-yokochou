// Ignores taps that arrive too soon after the last accepted one (step 17 review B1). Each board action redraws the
// action row, so the next step's button lands under the finger: a double tap would otherwise run two actions.

export interface TapGuard {
  /** True (and starts a new quiet period) when the tap may act; false within `ms` of the last accepted tap. */
  allow(): boolean;
  /** Starts a quiet period without a tap. */
  arm(): void;
}

export function createTapGuard(now: () => number, ms = 400): TapGuard {
  let last = -Infinity;
  return {
    allow() {
      const t = now();
      if (t - last < ms) return false;
      last = t;
      return true;
    },
    arm() { last = now(); },
  };
}
