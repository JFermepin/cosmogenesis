import type { KeyValueStorage } from '@/persistence';
import { createMmkvStorage } from '@/persistence/mmkv-storage';

let storage: KeyValueStorage | null = null;

/** Instancia única de MMKV, creada al primer uso. */
export function appStorage(): KeyValueStorage {
  storage ??= createMmkvStorage();
  return storage;
}
