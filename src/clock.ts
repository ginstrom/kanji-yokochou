export const playtestClockKey = "kanji-no-sanpo:playtest-days";
const maxOffset = 10_000;

export function readClockOffset(storage: Storage): number | null {
  const raw = storage.getItem(playtestClockKey);
  if (raw === null) return null;

  const days = Number(raw);
  return Number.isInteger(days) && days >= 0 && days <= maxOffset ? days : null;
}

export function localDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

export function makeClock(enabled: boolean) {
  let days = 0;
  function offset(): number {
    if (!enabled) return 0;
    try {
      days = readClockOffset(localStorage) ?? days;
    } catch {
      // The test clock also works in memory.
    }
    return days;
  }

  return {
    today(): number {
      return localDay(new Date()) + offset();
    },
    advance(count = 1): void {
      if (!enabled) return;
      days = Math.min(offset() + count, maxOffset);
      try {
        localStorage.setItem(playtestClockKey, String(days));
      } catch {
        // Continue with the in-memory date.
      }
    },
  };
}
