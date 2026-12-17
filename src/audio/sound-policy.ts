import type { EraId } from '@/engine/content/ids';

/**
 * Qué suena y qué vibra según el evento, la era y los ajustes. Puro: lo usan la facade y
 * `scripts/generate-sounds.ts`, que genera un WAV por cada id de `ALL_SOUND_IDS`.
 */

export interface SoundSettings {
  sfx: boolean;
  music: boolean;
  haptics: boolean;
}

export const DEFAULT_SOUND_SETTINGS: Readonly<SoundSettings> = {
  sfx: true,
  music: false,
  haptics: true,
};

/** Eras con sonidos propios en `assets/sounds`. */
export const SOUND_ERAS = ['quantum', 'nucleosynthesis', 'stellar', 'planet'] as const;
export type SoundEra = (typeof SOUND_ERAS)[number];

/** Los sonidos que usa cada era. Provisorio: las nuevas toman prestados los de una vecina. */
const SOUND_ERA: Readonly<Record<EraId, SoundEra>> = {
  quantum: 'quantum',
  nucleosynthesis: 'nucleosynthesis',
  stellar: 'stellar',
  galactic: 'stellar',
  solar: 'planet',
  planet: 'planet',
  livingEarth: 'planet',
};

export const EFFECT_VOLUME = 0.6;
export const MUSIC_VOLUME = 0.25;

/** El tono del toque sube en escalones pre-renderizados, de un tono entero cada uno. */
export const TAP_PITCH_STEPS = 7;
export const TAP_SEMITONES_PER_STEP = 2;
/** Dos toques más juntos que esto suenan (y vibran) como uno solo. */
export const TAP_MIN_INTERVAL_MS = 60;

export const THRESHOLDS = [10, 25, 50, 100] as const;
export type Threshold = (typeof THRESHOLDS)[number];

export type SoundEvent =
  | { type: 'tap'; heat: number }
  | { type: 'buy' }
  | { type: 'land' }
  | { type: 'nope' }
  | { type: 'hot' }
  | { type: 'newEra' }
  | { type: 'milestone'; supernova: boolean }
  | { type: 'threshold'; threshold: Threshold }
  | { type: 'crunch' }
  | { type: 'prologueTap' }
  | { type: 'bigBang' }
  /** Un latido de vibración de la tensión de la detonación (solo háptica, sin sonido): 1 suave, 3 fuerte. */
  | { type: 'rumble'; level: 1 | 2 | 3 }
  /** Un choque de la fusión (`cooling`): nivel 1 = primero, 2 = segundo. */
  | { type: 'fusionHit'; level: 1 | 2 }
  /** Una estrella se enciende (`darkAges`). */
  | { type: 'ignite' };

export type SfxId =
  | `tap-${SoundEra}-${number}`
  | `buy-${SoundEra}`
  | `land-${SoundEra}`
  | `era-${SoundEra}`
  | `milestone-${SoundEra}`
  | `threshold-${SoundEra}-${Threshold}`
  | 'nope'
  | 'hot'
  | 'supernova'
  | 'crunch'
  | 'prologue-tap'
  | 'big-bang'
  | 'fusion-hit'
  | 'ignite';
export type MusicId = `music-${SoundEra}`;
export type SoundId = SfxId | MusicId;

export type HapticKind = 'light' | 'medium' | 'heavy' | 'reject';

export function tapStep(heat: number): number {
  const clamped = Number.isFinite(heat) ? Math.min(1, Math.max(0, heat)) : 0;
  return Math.round(clamped * (TAP_PITCH_STEPS - 1));
}

export function tapAllowed(lastAt: number | null, now: number): boolean {
  return lastAt === null || now < lastAt || now - lastAt >= TAP_MIN_INTERVAL_MS;
}

export function soundFor(event: SoundEvent, of: EraId, settings: SoundSettings): SfxId | null {
  if (!settings.sfx) return null;
  const era = SOUND_ERA[of];
  switch (event.type) {
    case 'tap':
      return `tap-${era}-${tapStep(event.heat)}`;
    case 'buy':
      return `buy-${era}`;
    case 'land':
      return `land-${era}`;
    case 'newEra':
      return `era-${era}`;
    case 'milestone':
      return event.supernova ? 'supernova' : `milestone-${era}`;
    case 'threshold':
      return `threshold-${era}-${event.threshold}`;
    case 'nope':
    case 'hot':
    case 'crunch':
      return event.type;
    case 'prologueTap':
      return 'prologue-tap';
    case 'bigBang':
      return 'big-bang';
    case 'rumble':
      return null;
    case 'fusionHit':
      return 'fusion-hit';
    case 'ignite':
      return 'ignite';
  }
}

export function musicFor(era: EraId, settings: SoundSettings): MusicId | null {
  return settings.music ? `music-${SOUND_ERA[era]}` : null;
}

const HAPTICS: Readonly<Record<SoundEvent['type'], HapticKind>> = {
  tap: 'light',
  buy: 'medium',
  land: 'light',
  nope: 'reject',
  hot: 'heavy',
  newEra: 'heavy',
  milestone: 'heavy',
  threshold: 'heavy',
  crunch: 'heavy',
  prologueTap: 'light',
  bigBang: 'heavy',
  // Se resuelve por nivel en `hapticFor`.
  rumble: 'light',
  // Se resuelve por nivel en `hapticFor`.
  fusionHit: 'medium',
  ignite: 'light',
};

export function hapticFor(event: SoundEvent, settings: SoundSettings): HapticKind | null {
  if (!settings.haptics) return null;
  if (event.type === 'fusionHit') return event.level === 1 ? 'medium' : 'heavy';
  if (event.type === 'rumble')
    return event.level === 1 ? 'light' : event.level === 2 ? 'medium' : 'heavy';
  return HAPTICS[event.type];
}

/** Los efectos de una era que suenan seguido: conviene tenerlos cargados de antemano. */
export function frequentSounds(of: EraId): SfxId[] {
  const era = SOUND_ERA[of];
  const taps = Array.from({ length: TAP_PITCH_STEPS }, (_, step): SfxId => `tap-${era}-${step}`);
  // Incluye los golpes de las secuencias: un impacto tardío rompe el momento.
  return [...taps, `buy-${era}`, `land-${era}`, 'nope', 'prologue-tap', 'big-bang', 'fusion-hit'];
}

export const ALL_SOUND_IDS: readonly SoundId[] = [
  ...SOUND_ERAS.flatMap((era): SoundId[] => [
    ...Array.from({ length: TAP_PITCH_STEPS }, (_, step): SoundId => `tap-${era}-${step}`),
    `buy-${era}`,
    `land-${era}`,
    `era-${era}`,
    `milestone-${era}`,
    ...THRESHOLDS.map((t): SoundId => `threshold-${era}-${t}`),
    `music-${era}`,
  ]),
  'nope',
  'hot',
  'supernova',
  'crunch',
  'prologue-tap',
  'big-bang',
  'fusion-hit',
  'ignite',
];
