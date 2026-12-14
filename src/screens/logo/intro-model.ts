import type { EraId } from '@/engine';
import { PALETTES } from '@/visuals/palettes';
import { REVEAL_SECONDS } from '@/visuals/sequence/timeline';
import { LOGO_MS, LOGO_OUT_AT, LOGO_REDUCED_MS } from './logo-model';

/**
 * La intro del arranque en frío: el logo de JFG Labs y, debajo, el juego que se revela.
 * - `prologue`: no hay universo todavía (partida nueva o tras un Big Crunch): el vacío reaparece del negro.
 * - `resume`: hay partida en curso: el logo, teñido con el tono de la era, se funde sobre el juego vivo.
 */
export type IntroProfile = 'prologue' | 'resume';

/** Cuánto tarda el vacío del prólogo en reaparecer del todo, tras el logo (el mismo del Big Crunch). */
export const INTRO_REVEAL_S = REVEAL_SECONDS;
/** Con movimiento reducido el vacío reaparece con el fundido corto de siempre. */
export const INTRO_REVEAL_REDUCED_S = 0.3;
/** Cuánto se funde el logo sobre el juego en curso (perfil `resume`). */
export const RESUME_FADE_MS = 1800;
export const RESUME_FADE_REDUCED_MS = 400;

export function introProfile(bigBangDone: boolean): IntroProfile {
  return bigBangDone ? 'resume' : 'prologue';
}

/** Duración total del logo: en `resume` suma el fundido largo sobre el juego. */
export function logoDurationMs(profile: IntroProfile, reduceMotion: boolean): number {
  const base = reduceMotion ? LOGO_REDUCED_MS : LOGO_MS;
  if (profile === 'prologue') return base;
  return base + (reduceMotion ? RESUME_FADE_REDUCED_MS : RESUME_FADE_MS);
}

/** Instante (0..1 del logo) en que el logo empieza a apagarse. */
export function logoOutAt(profile: IntroProfile, reduceMotion: boolean): number {
  if (profile === 'prologue') return LOGO_OUT_AT;
  return (reduceMotion ? LOGO_REDUCED_MS : LOGO_MS) / logoDurationMs(profile, reduceMotion);
}

/** Cuánto dura el revelado del vacío, en segundos. */
export function revealSeconds(reduceMotion: boolean): number {
  return reduceMotion ? INTRO_REVEAL_REDUCED_S : INTRO_REVEAL_S;
}

/**
 * Cuánto espera el vacío (negro) antes de empezar a reaparecer: hasta que el logo empieza a apagarse,
 * para que lo que se ve debajo cuando el logo se funde sea el mismo negro.
 */
export function revealHoldMs(reduceMotion: boolean): number {
  return (reduceMotion ? LOGO_REDUCED_MS : LOGO_MS) * LOGO_OUT_AT;
}

/** Color del velo del logo en `resume`: el nivel más oscuro de la paleta de la era (debajo se asoma su escena viva). */
export function logoTint(era: EraId): string {
  return PALETTES[era][0];
}
