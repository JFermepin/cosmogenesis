import type { TFunction } from 'i18next';
import { cosmicTimeParts } from './format-cosmic-time';

/** Tiempo cósmico ya traducido ("9,2 mil millones de años"), con la coma decimal en español. */
export function cosmicTimeText(t: TFunction, language: string, seconds: number): string {
  const parts = cosmicTimeParts(seconds);
  const value = language.startsWith('es') ? parts.value.replace('.', ',') : parts.value;
  return t(`hud.cosmic.${parts.key}`, { value });
}
