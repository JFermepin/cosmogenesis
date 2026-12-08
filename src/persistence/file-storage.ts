import type { KeyValueStorage } from './storage';

/** Lo que se usa de un archivo de texto (cumple la clase `File` de expo-file-system). */
export interface TextFile {
  readonly exists: boolean;
  textSync(): string;
  writeSync(content: string): void;
}

/** Almacenamiento clave-valor con un archivo por clave. */
export function createFileStorage(open: (name: string) => TextFile): KeyValueStorage {
  const fileFor = (key: string) => open(encodeURIComponent(key));
  return {
    getString: (key) => {
      const file = fileFor(key);
      return file.exists ? file.textSync() : undefined;
    },
    set: (key, value) => fileFor(key).writeSync(value),
  };
}
