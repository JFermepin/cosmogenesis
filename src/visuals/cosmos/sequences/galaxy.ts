/**
 * Dibujo de `galaxy`, "la gran galaxia": la cámara se aleja de la era estelar y sus estrellas se juntan
 * en el centro sin girar (`pull`), queda un punto de luz blanco sobre negro (`point`) y ese punto
 * resulta ser el núcleo de la galaxia, cuyo disco se despliega a su alrededor mientras la cámara
 * termina de alejarse (`unfold`). El fondo usa el estiramiento y la luz del Big Crunch (sin el giro ni
 * el rojo); la galaxia, la entrada de la cámara del programa deep (`deepA.w`). Las funciones son
 * worklets y solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { ease, phaseStart, SEQUENCES } from '../../sequence/timeline';

export type GalaxyPhase = 'pull' | 'point' | 'unfold';

const POINT_AT = phaseStart('galaxy', 'point');
/** Cuándo (ms desde el inicio) el punto pasa a ser el núcleo: se suelta el universo viejo. */
export const GALAXY_UNFOLD_AT = phaseStart('galaxy', 'unfold');
const POINT_MS = GALAXY_UNFOLD_AT - POINT_AT;
const UNFOLD_MS = SEQUENCES.galaxy[SEQUENCES.galaxy.length - 1].ms;
/** La disolución entre programas al desplegarse: corta, el resto del despliegue es la cámara. */
export const GALAXY_DISSOLVE_SECONDS = 1;
/** Entrada de la cámara al empezar el despliegue: el núcleo todavía es chico, como el punto. */
export const GALAXY_ENTRY_FROM = 0.55;

/** Hasta dónde cae (0..1) lo viejo al terminar `pull`; el resto lo cierra `point`. */
const PULL_FALL = 0.94;
/** Estiramiento del fondo viejo hacia el centro (el `pinch` del crunch) al final de `pull` y de `point`. */
const PULL_PINCH = 2.2;
const POINT_PINCH = 3;
/** Oscurecimiento del fondo viejo al final de `pull`; `point` lo lleva a negro. */
const PULL_DIM = 0.55;
/** Luz del punto al final de `pull`; en `point` llega a 1. */
const PULL_CORE = 0.75;

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio (la última pasado el final). */
export function galaxyPhaseAt(ms: number): GalaxyPhase {
  'worklet';
  if (ms < POINT_AT) return 'pull';
  if (ms < GALAXY_UNFOLD_AT) return 'point';
  return 'unfold';
}

/** Cuánto cayeron hacia el centro las estrellas y los actores viejos (sin giro); 0 al desplegarse. */
export function galaxyFall(ms: number): number {
  'worklet';
  if (ms < POINT_AT) return PULL_FALL * ease.in2(ms / POINT_AT);
  if (ms < GALAXY_UNFOLD_AT) return PULL_FALL + (1 - PULL_FALL) * ((ms - POINT_AT) / POINT_MS);
  return 0;
}

/** Qué fracción de los actores y las capas se ve: los viejos se apagan en el punto, las capas vuelven. */
export function galaxyKeep(ms: number): number {
  'worklet';
  if (ms < POINT_AT) return 1;
  if (ms < GALAXY_UNFOLD_AT) return 1 - ease.inOut((ms - POINT_AT) / POINT_MS);
  return ease.inOut((ms - GALAXY_UNFOLD_AT) / UNFOLD_MS);
}

/** Entrada de la cámara del programa deep: de un núcleo chico a la distancia de siempre. */
export function galaxyEntry(ms: number): number {
  'worklet';
  const u = ease.inOut((ms - GALAXY_UNFOLD_AT) / UNFOLD_MS);
  return u >= 1 ? 1 : GALAXY_ENTRY_FROM + (1 - GALAXY_ENTRY_FROM) * u;
}

/**
 * El fondo de `galaxy` (shader): `out[fxAt..fxAt+7]` (`fxA`, `fxB`) y `out[crunchAt..crunchAt+3]`
 * (`crunchA` = giro, estiramiento, rojo, luz del punto). Hasta el despliegue es la escena vieja que se
 * achica y se apaga alrededor de un punto blanco; en el despliegue solo queda la luz, que se apaga
 * sobre el núcleo nuevo (el renderer deja negro el fondo viejo de la disolución).
 */
export function galaxyBackdrop(
  out: number[],
  fxAt: number,
  crunchAt: number,
  ms: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  let dark = 0;
  let pinch = 0;
  let core = 0;
  if (ms < POINT_AT) {
    const q = ms / POINT_AT;
    dark = PULL_DIM * ease.in2(q);
    pinch = PULL_PINCH * ease.in2(q);
    core = PULL_CORE * ease.in3(q);
  } else if (ms < GALAXY_UNFOLD_AT) {
    const q = ease.inOut((ms - POINT_AT) / POINT_MS);
    dark = PULL_DIM + (1 - PULL_DIM) * q;
    pinch = PULL_PINCH + (POINT_PINCH - PULL_PINCH) * q;
    core = PULL_CORE + (1 - PULL_CORE) * q;
  } else {
    core = 1 - ease.inOut(clamp01((ms - GALAXY_UNFOLD_AT) / UNFOLD_MS));
  }
  out[fxAt] = 0;
  out[fxAt + 1] = 0;
  out[fxAt + 2] = 0;
  out[fxAt + 3] = dark;
  out[fxAt + 4] = 0;
  out[fxAt + 5] = cx;
  out[fxAt + 6] = cy;
  out[fxAt + 7] = 0;
  out[crunchAt] = 0;
  out[crunchAt + 1] = pinch;
  out[crunchAt + 2] = 0;
  out[crunchAt + 3] = core;
}
