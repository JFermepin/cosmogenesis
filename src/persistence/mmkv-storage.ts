import { createMMKV } from 'react-native-mmkv';
import type { KeyValueStorage } from './storage';

/**
 * Almacenamiento de la app (MMKV: síncrono, en disco).
 * `recover-on-error`: ante un CRC inválido o una longitud de archivo incorrecta (p. ej. tras
 * un apagado brusco) MMKV intenta recuperar los datos en vez de descartar todo el archivo.
 */
export function createMmkvStorage(): KeyValueStorage {
  const mmkv = createMMKV({ id: 'cosmogenesis', recoveryStrategy: 'recover-on-error' });
  return {
    getString: (key) => mmkv.getString(key),
    set: (key, value) => mmkv.set(key, value),
  };
}
