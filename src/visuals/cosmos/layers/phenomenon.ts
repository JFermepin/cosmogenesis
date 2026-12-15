/**
 * El fenómeno en el fondo (frente 1): el renderer recuerda cuándo vio aparecer cada uno y cuándo
 * estalló, y escribe `phenA`/`phenB` (ver `COSMOS_SKSL`). Todo son worklets y deterministas.
 */
import { PHENOMENON_KIND, PHENOMENON_RADIUS_DP, phenomenonOnScene } from '../../phenomenon-spot';
import { PHEN_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import type { SceneInput } from '../types';

/** Segundos en que el fenómeno aparece completo. */
export const PHENOMENON_FADE_IN_SECONDS = 0.6;
/** Diferencia (s) entre la vida propia y la que informa la escena a partir de la cual se corrige. */
const RESYNC_SECONDS = 0.5;
/** Segundos que dura el estallido al cazarlo. */
export const PHENOMENON_BURST_SECONDS = 0.9;

/** Lo que el renderer recuerda del fenómeno (posiciones en celdas, tiempos en `clock.time`). */
export interface PhenomenonTrack {
  /** `id` del último fenómeno visto (NaN: ninguno). */
  id: number;
  bornAt: number;
  /** Último `elapsed` leído de la escena: solo si cambia se vuelve a sincronizar `bornAt`. */
  seenElapsed: number;
  burstAt: number;
  burstX: number;
  burstY: number;
  burstKind: number;
}

export function createPhenomenonTrack(): PhenomenonTrack {
  'worklet';
  // NaN como "ninguno": `NaN !== x` es siempre verdadero, así que ningún id (ni -1 ni 0) lo iguala.
  return {
    id: Number.NaN,
    bornAt: 0,
    seenElapsed: 0,
    burstAt: -1e9,
    burstX: 0,
    burstY: 0,
    burstKind: 0,
  };
}

/**
 * Brillo 0..1 de un fenómeno de `seconds` de vida a los `age` segundos: aparece en
 * `PHENOMENON_FADE_IN_SECONDS` y se apaga a lo largo de su segunda mitad (avisa que se va).
 */
export function phenomenonLife(age: number, seconds: number): number {
  'worklet';
  if (!(seconds > 0) || age < 0 || age >= seconds) return 0;
  const fadeIn = Math.min(1, age / PHENOMENON_FADE_IN_SECONDS);
  const half = seconds / 2;
  const fadeOut = age <= half ? 1 : 1 - (age - half) / half;
  return fadeIn * fadeOut;
}

/** Arranca el estallido en (x, y) celdas. */
export function startPhenomenonBurst(
  track: PhenomenonTrack,
  time: number,
  x: number,
  y: number,
  kind: number,
): void {
  'worklet';
  track.burstAt = time;
  track.burstX = x;
  track.burstY = y;
  track.burstKind = kind;
}

/** Geometría de la zona del cosmos en celdas, y el tamaño de la celda en dp. */
export interface PhenomenonGeometry {
  zx: number;
  zy: number;
  zw: number;
  zh: number;
  cell: number;
}

/**
 * Escribe `phenA`/`phenB` en `u` desde `at` (`PHEN_UNIFORM_FLOATS` floats). `keep` apaga el
 * fenómeno en las transiciones (como las capas). Con movimiento reducido no respira ni estalla.
 */
export function fillPhenomenonUniforms(
  u: number[],
  at: number,
  track: PhenomenonTrack,
  geo: PhenomenonGeometry,
  scene: SceneInput,
  time: number,
  rm: boolean,
  keep: number,
): void {
  'worklet';
  for (let i = 0; i < PHEN_UNIFORM_FLOATS; i++) u[at + i] = 0;
  // Una escena que no coincide con ninguna: el fenómeno no toca nada.
  u[at + 4] = -9;
  if (scene.prologue || keep <= 0 || geo.cell <= 0) return;
  const radius = PHENOMENON_RADIUS_DP / geo.cell;
  // Solo se dibuja el fenómeno que corresponde a la escena (`phenomenonOnScene`: el de la era de
  // frente; la planeta conserva los de la estelar). `scenePhenomenon` aplica la misma regla: lo que
  // no se dibuja tampoco se puede cazar.
  const p = scene.phenomenon ?? null;
  if (p !== null && (p.preview === true || phenomenonOnScene(p.era, scene.era))) {
    if (track.id !== p.id) {
      track.id = p.id;
      // La vida arranca ya con lo que lleva visible en el juego (acotado a su duración).
      const elapsed = Math.min(Math.max(p.elapsed ?? 0, 0), p.seconds);
      track.bornAt = time - elapsed;
      track.seenElapsed = p.elapsed ?? 0;
    } else if (p.elapsed !== undefined && p.elapsed !== track.seenElapsed) {
      // El canvas se pausó (Ajustes, segundo plano, cinemática) y el juego siguió: la escena se
      // refrescó con un `elapsed` nuevo. Si el reloj propio se desfasó, se corrige; con una escena
      // vieja `elapsed` no cambia y no se toca nada.
      track.seenElapsed = p.elapsed;
      const born = time - Math.min(Math.max(p.elapsed, 0), p.seconds);
      if (Math.abs(born - track.bornAt) > RESYNC_SECONDS) track.bornAt = born;
    }
    const age = time - track.bornAt;
    const life = phenomenonLife(age, p.seconds) * keep;
    if (life > 0) {
      u[at] = geo.zx + p.x * geo.zw;
      u[at + 1] = geo.zy + p.y * geo.zh;
      u[at + 2] = life;
      u[at + 4] = SCENE_IDS[scene.era];
      u[at + 5] = PHENOMENON_KIND[p.era];
      u[at + 6] = radius;
      u[at + 7] = rm ? 0 : age;
    }
  }
  const burstAge = time - track.burstAt;
  if (!rm && burstAge >= 0 && burstAge < PHENOMENON_BURST_SECONDS) {
    u[at] = track.burstX;
    u[at + 1] = track.burstY;
    u[at + 2] = 0;
    u[at + 3] = (1 - burstAge / PHENOMENON_BURST_SECONDS) * keep;
    u[at + 4] = SCENE_IDS[scene.era];
    u[at + 5] = track.burstKind;
    u[at + 6] = radius;
    u[at + 7] = burstAge;
  }
}
