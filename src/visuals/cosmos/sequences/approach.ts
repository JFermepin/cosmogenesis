/**
 * `approach`, "el acercamiento": en la escena solar, la cámara se centra en la futura Tierra (el embrión
 * del medio de la capa de Zona habitable) y la sigue mientras gira (`follow`), se zambulle hasta ×14 con
 * un zoom exponencial (`dive`) y un destello fundido con el fondo cambia a la paleta de la planetaria:
 * el embrión es el globo de lava, que se asienta a su tamaño (`ember`). Todo lo hace el programa deep: la
 * cámara es el uniform `apprA` = (zoom, x, z del punto que sigue, embriones forzados) y la entrada del
 * globo es `deepA.w`. El punto que sigue sale de `embryoPosition`, la misma cuenta que usa el dibujo de la
 * capa (y el shader), así la cámara no salta al empezar. Las funciones son worklets.
 */
import { EARTH_EMBRYO, embryoPosition } from '../../embryo-orbit';
import {
  APPROACH_SWAP_AFTER_MS,
  SEQUENCES,
  ease,
  phaseStart,
  totalMs,
} from '../../sequence/timeline';

export type ApproachPhase = 'follow' | 'dive' | 'ember';

/** Hasta cuánto se acerca la cámara (veces) al terminar `dive`. */
export const APPROACH_ZOOM = 14;
const DIVE_AT = phaseStart('approach', 'dive');
const EMBER_AT = phaseStart('approach', 'ember');
const FOLLOW_MS = SEQUENCES.approach[0].ms;
const DIVE_MS = SEQUENCES.approach[1].ms;
const EMBER_MS = SEQUENCES.approach[2].ms;
const TOTAL_MS = totalMs('approach', false);
const LOG_ZOOM = Math.log(APPROACH_ZOOM);
/** Cuándo (ms desde el inicio) se suelta la solar: el pico del destello, donde cambia la paleta. */
export const APPROACH_SWAP_AT = EMBER_AT + APPROACH_SWAP_AFTER_MS;
/** El cambio de escena: del embrión al globo de lava, ya con el destello encima. */
export const APPROACH_DISSOLVE_SECONDS = 0.5;
/** Cuánto de `follow` tardan en aparecer los embriones si la capa no es del jugador (la vista previa). */
const EMBRYO_FADE_MS = 700;
/** Tamaño con el que nace el globo (0..1): el del embrión a ×14. */
const ENTRY_FROM = 0.42;
/** Cuánto antes del pico empieza a subir el destello. */
const FLASH_RISE_MS = 360;

/** Nombre de la fase para `ms` desde el inicio (la última pasado el final). */
export function approachPhaseAt(ms: number): ApproachPhase {
  'worklet';
  if (ms < DIVE_AT) return 'follow';
  if (ms < EMBER_AT) return 'dive';
  return 'ember';
}

/**
 * Escribe en `out[at..at+3]` el uniform `apprA`: zoom (1 al empezar `follow`, ×14 al terminar `dive`), la
 * posición (x, z) de la futura Tierra que la cámara sigue (0 al empezar, entera al terminar `follow`) y
 * cuánto se fuerzan los embriones (0..1). `time`: el reloj de las capas (`deepA.y`).
 */
export function approachCamera(out: number[], at: number, ms: number, time: number): void {
  'worklet';
  const follow = ease.inOut(ms / FOLLOW_MS);
  const k = ease.inOut((ms - DIVE_AT) / DIVE_MS);
  const earth = embryoPosition(EARTH_EMBRYO, time);
  out[at] = Math.exp(k * k * LOG_ZOOM);
  out[at + 1] = earth.x * follow;
  out[at + 2] = earth.z * follow;
  out[at + 3] = ease.inOut(ms / EMBRYO_FADE_MS);
}

/** El tamaño del globo de la planetaria (`deepA.w`): nace del tamaño del embrión y se asienta en 1. */
export function approachEntry(ms: number): number {
  'worklet';
  if (ms < APPROACH_SWAP_AT) return ENTRY_FROM;
  return (
    ENTRY_FROM +
    (1 - ENTRY_FROM) * ease.out3((ms - APPROACH_SWAP_AT) / (TOTAL_MS - APPROACH_SWAP_AT))
  );
}

/** Qué fracción de los actores y las capas se ve: se apagan en `follow` y vuelven con la planetaria. */
export function approachActorKeep(ms: number): number {
  'worklet';
  if (ms < FOLLOW_MS) return 1 - ease.inOut(ms / FOLLOW_MS);
  if (ms < APPROACH_SWAP_AT) return 0;
  return ease.inOut((ms - APPROACH_SWAP_AT) / (EMBER_MS - APPROACH_SWAP_AFTER_MS));
}

/**
 * El fondo de la secuencia: el destello, fundido con él. En `out[at..at+7]`: `fxA.x` suma luz a toda la
 * escena y `fxB.w` un resplandor desde el centro de la mira (`fxB.yz`), donde queda la Tierra. Sube justo
 * antes del pico (el cambio de paleta) y decae después hasta apagarse del todo antes del final.
 */
export function approachBackdrop(
  out: number[],
  at: number,
  ms: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  let flash = 0;
  if (ms >= APPROACH_SWAP_AT - FLASH_RISE_MS) {
    flash =
      ms < APPROACH_SWAP_AT
        ? ease.in2((ms - (APPROACH_SWAP_AT - FLASH_RISE_MS)) / FLASH_RISE_MS)
        : Math.exp(-((ms - APPROACH_SWAP_AT) / 1000) * 3.2);
    // Se apaga del todo antes del final: el fondo normal no debe dar un salto al soltar la secuencia.
    flash *= 1 - ease.inOut((ms - (TOTAL_MS - 300)) / 300);
  }
  for (let i = 0; i < 8; i++) out[at + i] = 0;
  out[at] = 0.3 * flash;
  out[at + 5] = cx;
  out[at + 6] = cy;
  out[at + 7] = 1.1 * flash;
}
