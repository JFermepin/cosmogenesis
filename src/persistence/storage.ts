/** Lo único que la persistencia necesita de un almacenamiento clave-valor (MMKV en la app). */
export interface KeyValueStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
}

/** Implementación en memoria para tests. */
export function createMemoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    getString: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value);
    },
  };
}
