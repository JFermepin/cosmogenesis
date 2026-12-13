import type { EraId } from '@/engine';
import { PALETTES } from '@/visuals/palettes';
import { LOGO_MS, LOGO_OUT_AT, LOGO_REDUCED_MS } from './logo-model';

/**
 * La intro del arranque en frío: el logo de JFG Labs y, debajo, el juego que se revela.
 * - `prologue`: no hay universo todavía (partida nueva o tras un Big Crunch): el vacío reaparece del negro.
 * - `resume`: hay partida en curso: el logo, teñido con el tono de la era, se funde sobre el juego vivo.
 */
export type IntroProfile = 'prologue' | 'resume';

/** Cuánto tarda el vacío del prólogo en reaparecer del todo (el "Tocá" llega al final). */
export const INTRO_REVEAL_S = 5;
/** Con movimiento reducido el vacío reaparece con el fundido corto de siempre. */
export const INTRO_REVEAL_REDUCED_S = 0.3;
/** Fracción del revelado a la que aparece el "Tocá". */
export const INTRO_HINT_AT = 0.9;
/** Cuánto se funde el logo sobre el juego en curso (perfil `resume`). */
export const RESUME_FADE_MS = 1200;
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

/** Tono del logo en `resume`: el segundo nivel de la paleta de la era (oscuro, pero distinto del negro). */
export function logoTint(era: EraId): string {
  return PALETTES[era][1];
}

export interface IntroRun {
  /** `Date.now()` del arranque. */
  startedAt: number;
  holdMs: number;
  seconds: number;
}

/** ms (desde `Date.now()`) a los que aparece el "Tocá". */
export function hintAt(run: IntroRun): number {
  return run.startedAt + run.holdMs + run.seconds * 1000 * INTRO_HINT_AT;
}

/** El vacío todavía está reapareciendo. */
export function introRunning(run: IntroRun | null, now: number): boolean {
  return run !== null && now < run.startedAt + run.holdMs + run.seconds * 1000;
}

/** ms que faltan para el "Tocá" (0 si ya es hora o no hay intro). */
export function hintDelayMs(run: IntroRun | null, now: number): number {
  return run === null ? 0 : Math.max(0, hintAt(run) - now);
}
