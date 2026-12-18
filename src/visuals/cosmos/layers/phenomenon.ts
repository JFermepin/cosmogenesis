/**
 * Los fenómenos en el fondo (frente 1): el renderer recuerda, por cuadrante, cuándo vio aparecer
 * cada uno y cuándo estalló, y escribe `phenA[]`/`phenB[]` (ver `COSMOS_SKSL`). Todo son worklets y
 * deterministas.
 */
import { PHENOMENON_SLOTS } from '@/engine';
import {
  PHENOMENON_DRIFT_SECONDS,
  PHENOMENON_KIND,
  PHENOMENON_RADIUS_DP,
  phenomenonMoves,
  phenomenonOnScene,
} from '../../phenomenon-spot';
import { PHEN_LANES, PHEN_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import type { SceneInput, ScenePhenomenon } from '../types';

/** Segundos en que el fenómeno aparece completo. */
export const PHENOMENON_FADE_IN_SECONDS = 0.6;
/** Diferencia (s) entre la vida propia y la que informa la escena a partir de la cual se corrige. */
const RESYNC_SECONDS = 0.5;
/** Segundos que dura el estallido al cazarlo. */
export const PHENOMENON_BURST_SECONDS = 0.9;

/** Índice en `u` del `phenA` del carril `lane` (los `PHEN_LANES` phenA van primero). */
export function phenLaneAt(at: number, lane: number): number {
  'worklet';
  return at + 4 * lane;
}

/** Índice en `u` del `phenB` del carril `lane` (después de todos los phenA). */
export function phenLaneBt(at: number, lane: number): number {
  'worklet';
  return at + 4 * PHEN_LANES + 4 * lane;
}

/** Lo que el renderer recuerda de un cuadrante (posiciones en celdas, tiempos en `clock.time`). */
export interface PhenomenonTrack {
  /** `id` del último fenómeno visto (NaN: ninguno). */
  id: number;
  /**
   * El `input` vivo no tuvo fenómeno en este cuadrante desde el último visto: el siguiente es
   * nuevo aunque su id coincida (tras "Reiniciar progreso" los ids se repiten).
   */
  empty: boolean;
  bornAt: number;
  /** Último `elapsed` leído de la escena: solo si cambia se vuelve a sincronizar `bornAt`. */
  seenElapsed: number;
  /**
   * El fenómeno que ya no es el vivo de este cuadrante pero una escena congelada todavía dibuja (su
   * `id`, NaN: ninguno) y su propio reloj: sigue su curso y se apaga solo, sin volver a empezar.
   */
  drawnId: number;
  drawnBornAt: number;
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
    empty: false,
    bornAt: 0,
    seenElapsed: 0,
    drawnId: Number.NaN,
    drawnBornAt: 0,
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
 * Sincroniza el reloj propio con el fenómeno vivo (el `input` real, no la escena congelada de una
 * cinemática). Un id nuevo arranca con lo que lleva visible en el juego; con el mismo id, un
 * `elapsed` mayor que el ya visto corrige `bornAt` si el reloj se desfasó más de medio segundo.
 * Si el cuadrante estuvo vacío en el `input` vivo, el siguiente es nuevo aunque el id coincida (toma
 * su `elapsed` real: uno que sigue vivo no reinicia su vida). Nunca retrocede: un `elapsed` igual o menor ya se vio.
 */
export function syncPhenomenonClock(
  track: PhenomenonTrack,
  p: ScenePhenomenon | null,
  time: number,
): void {
  'worklet';
  if (p === null) {
    track.empty = true;
    return;
  }
  if (track.id !== p.id || track.empty) {
    track.empty = false;
    // El anterior sigue con su reloj por si una escena congelada todavía lo dibuja.
    if (!Number.isNaN(track.id) && track.id !== p.id) {
      track.drawnId = track.id;
      track.drawnBornAt = track.bornAt;
    }
    track.id = p.id;
    // La vida arranca ya con lo que lleva visible en el juego (acotado a su duración).
    track.bornAt = time - Math.min(Math.max(p.elapsed ?? 0, 0), p.seconds);
    track.seenElapsed = p.elapsed ?? 0;
  } else if (p.elapsed !== undefined && p.elapsed > track.seenElapsed) {
    // El canvas se pausó (Ajustes, segundo plano) o la cinemática frenó el reloj y el juego
    // siguió: el `input` trae un `elapsed` nuevo. Con una escena vieja no cambia y no se toca nada.
    track.seenElapsed = p.elapsed;
    const born = time - Math.min(p.elapsed, p.seconds);
    if (Math.abs(born - track.bornAt) > RESYNC_SECONDS) track.bornAt = born;
  }
}

/**
 * Cuándo nació (en `clock.time`) el fenómeno `p` que se dibuja en el cuadrante de `track`: el vivo
 * usa el reloj del cuadrante; uno que ya no es el vivo (escena congelada) usa el suyo, que sigue su
 * curso. Uno que nunca se vio arranca con lo que lleva visible según su escena.
 */
function bornOf(track: PhenomenonTrack, p: ScenePhenomenon, time: number): number {
  'worklet';
  if (track.id === p.id) return track.bornAt;
  if (track.drawnId !== p.id) {
    track.drawnId = p.id;
    track.drawnBornAt = time - Math.min(Math.max(p.elapsed ?? 0, 0), p.seconds);
  }
  return track.drawnBornAt;
}

/** El fenómeno de la lista que ocupa el cuadrante `slot`, o null. */
function inSlot(list: readonly ScenePhenomenon[], slot: number): ScenePhenomenon | null {
  'worklet';
  for (let i = 0; i < list.length; i++) {
    if (list[i].slot === slot) return list[i];
  }
  return null;
}

/**
 * Escribe `phenA[]`/`phenB[]` en `u` desde `at` (`PHEN_UNIFORM_FLOATS` floats): un carril vivo por
 * cuadrante (carriles 0..PHENOMENON_SLOTS - 1) y uno de estallido por cuadrante (los siguientes), así un
 * estallido y un fenómeno nuevo del mismo cuadrante se ven a la vez. `tracks` tiene un seguimiento por
 * cuadrante. `keep` apaga todo en las transiciones (como las capas). `live`: los fenómenos del `input`
 * real (por defecto los de `scene`); con la escena congelada por una cinemática difieren. Con
 * movimiento reducido no respiran ni estallan.
 */
export function fillPhenomenonUniforms(
  u: number[],
  at: number,
  tracks: readonly PhenomenonTrack[],
  geo: PhenomenonGeometry,
  scene: SceneInput,
  time: number,
  rm: boolean,
  keep: number,
  live: readonly ScenePhenomenon[] = scene.phenomena ?? [],
): void {
  'worklet';
  // Los relojes siguen a los fenómenos vivos en cada frame, aunque la escena esté congelada o no se
  // dibuje.
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    syncPhenomenonClock(tracks[slot], inSlot(live, slot), time);
  }
  for (let i = 0; i < PHEN_UNIFORM_FLOATS; i++) u[at + i] = 0;
  // Una escena que no coincide con ninguna: ningún carril toca nada.
  for (let lane = 0; lane < PHEN_LANES; lane++) u[phenLaneBt(at, lane)] = -9;
  if (scene.prologue || keep <= 0 || geo.cell <= 0) return;
  const radius = PHENOMENON_RADIUS_DP / geo.cell;
  const drawn = scene.phenomena ?? [];
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    const track = tracks[slot];
    // Solo se dibuja el fenómeno que corresponde a la escena (`phenomenonOnScene`: el de una era
    // igual o anterior a la de la escena). `scenePhenomena` aplica la misma regla: lo que no se
    // dibuja tampoco se puede cazar.
    const p = inSlot(drawn, slot);
    if (p !== null && (p.preview === true || phenomenonOnScene(p.era, scene.era))) {
      // La escena congelada puede mostrar otro fenómeno que el vivo (el del mismo cuadrante que ya
      // se fue): ese usa su propio reloj, sin tocar el del vivo.
      const age = time - bornOf(track, p, time);
      const life = phenomenonLife(age, p.seconds) * keep;
      if (life > 0) {
        const a = phenLaneAt(at, slot);
        const bt = phenLaneBt(at, slot);
        const kind = PHENOMENON_KIND[p.era];
        u[a] = geo.zx + p.x * geo.zw;
        u[a + 1] = geo.zy + p.y * geo.zh;
        u[a + 2] = life;
        u[bt] = SCENE_IDS[scene.era];
        u[bt + 1] = kind;
        u[bt + 2] = radius;
        // Con movimiento reducido no respira; el que se mueve queda quieto en su lugar (media vida).
        u[bt + 3] = rm ? (phenomenonMoves(kind) ? PHENOMENON_DRIFT_SECONDS / 2 : 0) : age;
      }
    }
    const burstAge = time - track.burstAt;
    if (!rm && burstAge >= 0 && burstAge < PHENOMENON_BURST_SECONDS) {
      const lane = PHENOMENON_SLOTS + slot;
      const a = phenLaneAt(at, lane);
      const bt = phenLaneBt(at, lane);
      u[a] = track.burstX;
      u[a + 1] = track.burstY;
      u[a + 2] = 0;
      u[a + 3] = (1 - burstAge / PHENOMENON_BURST_SECONDS) * keep;
      u[bt] = SCENE_IDS[scene.era];
      u[bt + 1] = track.burstKind;
      u[bt + 2] = radius;
      u[bt + 3] = burstAge;
    }
  }
}
