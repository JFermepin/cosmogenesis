import { DEFAULT_SOUND_SETTINGS } from '@/audio/sound-policy';
import { isLanguage, type Language } from '@/i18n/languages';
import {
  isQualityLevel,
  isQualitySetting,
  type QualityLevel,
  type QualitySetting,
} from '@/visuals/quality';
import { isRecord } from './serialize';
import type { KeyValueStorage } from './storage';

export const SETTINGS_KEY = 'settings';

/** Los ajustes de encendido/apagado. */
export interface Toggles {
  sfx: boolean;
  music: boolean;
  haptics: boolean;
  /** Sacudidas de pantalla. */
  shake: boolean;
}

export type ToggleKey = keyof Toggles;

export const DEFAULT_TOGGLES: Readonly<Toggles> = { ...DEFAULT_SOUND_SETTINGS, shake: true };

/** Cantidad de pasos del tutorial (= `TUTORIAL_STEPS.length`, lo verifica un test): el valor "terminado". */
export const MAX_TUTORIAL_STEP = 6;

/**
 * Animaciones largas que la primera vez no se pueden saltear (ver `seen-store`): el revelado del vacío y las
 * secuencias a pantalla completa. Los ids de secuencia son los de `SequenceKind`.
 */
export const SEEN_ANIMATIONS = [
  'reveal',
  'detonation',
  'cooling',
  'darkAges',
  'galaxy',
  'dawn',
  'disk',
  'approach',
  'ocean',
  'finale',
  'crunch',
] as const;
export type SeenAnimation = (typeof SEEN_ANIMATIONS)[number];

function seenList(value: unknown): SeenAnimation[] {
  if (!Array.isArray(value)) return [];
  return SEEN_ANIMATIONS.filter((id) => value.includes(id));
}

/** Preferencias del jugador, independientes de la partida. */
export interface Settings extends Toggles {
  /** Sin elegir: manda el idioma del dispositivo. */
  language?: Language;
  /** Progreso del tutorial (0..MAX_TUTORIAL_STEP); sin guardar: empieza en 0. */
  tutorialStep?: number;
  /** Animaciones que el jugador ya vio completas: desde entonces se pueden saltear. */
  seenAnimations?: SeenAnimation[];
  /** Calidad gráfica elegida; sin guardar: automática. */
  quality?: QualitySetting;
  /** Último nivel bueno que midió el automático en este dispositivo; arranca ahí. */
  autoQuality?: QualityLevel;
}

function isTutorialStep(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_TUTORIAL_STEP
  );
}

/** Nunca tira: cada campo faltante o inválido toma su valor por defecto. */
export function loadSettings(storage: KeyValueStorage): Settings {
  try {
    const raw = storage.getString(SETTINGS_KEY);
    if (raw === undefined) return { ...DEFAULT_TOGGLES };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { ...DEFAULT_TOGGLES };
    const toggle = (key: ToggleKey): boolean => {
      const value = parsed[key];
      return typeof value === 'boolean' ? value : DEFAULT_TOGGLES[key];
    };
    return {
      ...(isLanguage(parsed.language) ? { language: parsed.language } : {}),
      ...(isTutorialStep(parsed.tutorialStep) ? { tutorialStep: parsed.tutorialStep } : {}),
      ...(Array.isArray(parsed.seenAnimations)
        ? { seenAnimations: seenList(parsed.seenAnimations) }
        : {}),
      ...(isQualitySetting(parsed.quality) ? { quality: parsed.quality } : {}),
      ...(isQualityLevel(parsed.autoQuality) ? { autoQuality: parsed.autoQuality } : {}),
      sfx: toggle('sfx'),
      music: toggle('music'),
      haptics: toggle('haptics'),
      shake: toggle('shake'),
    };
  } catch {
    return { ...DEFAULT_TOGGLES };
  }
}

export function saveSettings(storage: KeyValueStorage, settings: Settings): void {
  storage.set(SETTINGS_KEY, JSON.stringify(settings));
}
