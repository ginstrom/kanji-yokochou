export interface MemoryStorageOptions {
  failWrites?: boolean;
}

export function memoryStorage(initial: Record<string, string> = {}, options: MemoryStorageOptions = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      if (options.failWrites) {
        const error = new Error("The quota has been exceeded.");
        error.name = "QuotaExceededError";
        throw error;
      }
      data.set(key, String(value));
    },
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
  };
}
