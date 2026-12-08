import { isRunningInExpoGo } from 'expo';
import type { KeyValueStorage } from '@/persistence';

let storage: KeyValueStorage | null = null;

/**
 * `require` y no `import`: cargar MMKV en Expo Go tira un error, porque su código nativo no está.
 */
function createStorage(): KeyValueStorage {
  if (isRunningInExpoGo()) {
    const expoGo =
      require('@/persistence/expo-go-storage') as typeof import('@/persistence/expo-go-storage');
    return expoGo.createExpoGoStorage();
  }
  const mmkv = require('@/persistence/mmkv-storage') as typeof import('@/persistence/mmkv-storage');
  return mmkv.createMmkvStorage();
}

/** Instancia única del almacenamiento, creada al primer uso. */
export function appStorage(): KeyValueStorage {
  storage ??= createStorage();
  return storage;
}
