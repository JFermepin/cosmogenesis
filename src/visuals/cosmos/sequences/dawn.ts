/**
 * Dibujo de `dawn`, "el amanecer": la cámara entra en la galaxia hasta que todo se apaga (`dive`), del
 * negro sale el disco solar visto desde adentro y el Sol se enciende (`ignite`), y la cámara sube hasta
 * verlo de frente (`rise`). Todo pasa en el programa deep: la entrada de la cámara (`deepA.w`) es la de
 * la galáctica en `dive` y la de la solar después (negativa mientras el Sol está apagado). El cambio de
 * escena es una disolución corta en el negro. Las funciones son worklets.
 */
import { ease, phaseStart, SEQUENCES } from '../../sequence/timeline';

export type DawnPhase = 'dive' | 'ignite' | 'rise';

/** Cuándo (ms desde el inicio) aparece el disco solar: se suelta la galaxia. */
export const DAWN_IGNITE_AT = phaseStart('dawn', 'ignite');
const RISE_AT = phaseStart('dawn', 'rise');
const IGNITE_MS = RISE_AT - DAWN_IGNITE_AT;
const RISE_MS = SEQUENCES.dawn[SEQUENCES.dawn.length - 1].ms;
/** El cambio de escena, en el negro. */
export const DAWN_DISSOLVE_SECONDS = 0.3;
/** Hasta dónde entra la cámara en la galaxia y cuándo empieza el apagón (fracción de `dive`). */
const DIVE_ENTRY = 0.3;
const DARK_FROM = 0.55;

/** Nombre de la fase para `ms` desde el inicio (la última pasado el final). */
export function dawnPhaseAt(ms: number): DawnPhase {
  'worklet';
  if (ms < DAWN_IGNITE_AT) return 'dive';
  if (ms < RISE_AT) return 'ignite';
  return 'rise';
}

/** La entrada de la cámara de la escena que se ve: la galaxia que se acerca, después la solar. */
export function dawnEntry(ms: number): number {
  'worklet';
  if (ms < DAWN_IGNITE_AT) return 1 - (1 - DIVE_ENTRY) * ease.in2(ms / DAWN_IGNITE_AT);
  if (ms < RISE_AT) return -1 + ease.inOut((ms - DAWN_IGNITE_AT) / IGNITE_MS);
  return ease.inOut((ms - RISE_AT) / RISE_MS);
}

/** El fondo de `dawn`: solo el apagón (`fxA.w`) alrededor del cambio de escena. */
export function dawnBackdrop(
  out: number[],
  fxAt: number,
  crunchAt: number,
  ms: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  let dark = 0;
  if (ms < DAWN_IGNITE_AT) {
    const q = ms / DAWN_IGNITE_AT;
    dark = ease.inOut((q - DARK_FROM) / (1 - DARK_FROM));
  } else if (ms < RISE_AT) {
    // Negro entero mientras cambia la escena; después aclara mientras el Sol se enciende.
    const swap = DAWN_DISSOLVE_SECONDS * 1000;
    dark = 1 - ease.inOut((ms - DAWN_IGNITE_AT - swap) / (IGNITE_MS * 0.8 - swap));
  }
  for (let i = 0; i < 8; i++) out[fxAt + i] = 0;
  out[fxAt + 3] = dark;
  out[fxAt + 5] = cx;
  out[fxAt + 6] = cy;
  for (let i = 0; i < 4; i++) out[crunchAt + i] = 0;
}
