import { File, Paths } from 'expo-file-system';
import { createFileStorage } from './file-storage';
import type { KeyValueStorage } from './storage';

/**
 * Solo para desarrollar en Expo Go, que no incluye MMKV. Las apps compiladas (también las de la
 * tienda) usan MMKV; las dos partidas son independientes.
 */
export function createExpoGoStorage(): KeyValueStorage {
  return createFileStorage((name) => new File(Paths.document, `expo-go-${name}`));
}
