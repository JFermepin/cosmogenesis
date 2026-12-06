import { isLanguage, type Language } from '@/i18n/languages';
import { isRecord } from './serialize';
import type { KeyValueStorage } from './storage';

export const SETTINGS_KEY = 'settings';

/** Preferencias del jugador, independientes de la partida. */
export interface Settings {
  language?: Language;
}

/** Nunca tira: un contenido roto da ajustes vacíos. */
export function loadSettings(storage: KeyValueStorage): Settings {
  try {
    const raw = storage.getString(SETTINGS_KEY);
    if (raw === undefined) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    return isLanguage(parsed.language) ? { language: parsed.language } : {};
  } catch {
    return {};
  }
}

export function saveSettings(storage: KeyValueStorage, settings: Settings): void {
  storage.set(SETTINGS_KEY, JSON.stringify(settings));
}
