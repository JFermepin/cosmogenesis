/**
 * Mejoras con identidad (frente 2): lo que el renderer recuerda de sus reacciones a los fenómenos
 * (la oleada de poros, la brasa que viaja, el brote) y el bloque `idA`/`idB`/`idC`/`idLights[]` del
 * shader (ver `COSMOS_SKSL`). Todo son worklets y deterministas: las brasas y las estrellas salen de
 * la cantidad guardada y del índice. Unidades: celdas y segundos de `clock.time`.
 */
import type { Actor } from '../../actors';
import { SCENE_LAYERS } from '../../scene-layers';
import { IDENTITY_LIGHTS, IDENTITY_UNIFORM_FLOATS, LAYER_TIME_PERIOD } from '../scene-shader';
import { hash01 } from '../sequences/cooling';
import type { SceneInput, SceneSurge } from '../types';
import { layerFade, zoneSpot, type LayerTarget } from './common';

/** Segundos que se ve la oleada de poros (el shader la apaga antes de este tope). */
export const PORE_WAVE_SECONDS = 2.6;
/** Pulso de luz al comprar una mejora con identidad. */
const PULSE_GAIN = 0.35;
const PULSE_DECAY = 2.4;
/** Una traza nueva es la del último destello cazado si pasó menos que esto. */
const EMBER_MATCH_SECONDS = 0.5;
/** La brasa se queda un instante donde nació y viaja a su grupo. */
const EMBER_HOLD_SECONDS = 0.5;
const EMBER_TRAVEL_SECONDS = 1.8;
/** Viajes en curso que se recuerdan a la vez (cazas seguidas) y cuándo se olvida uno ya terminado. */
const EMBER_MAX_JOURNEYS = 3;
const EMBER_FORGET_SECONDS = 5;
/** Centros (0..1 de la zona) de los 5 grupos de brasas, y radio del grupo en celdas. */
export const EMBER_HOMES: readonly (readonly [number, number])[] = [
  [0.2, 0.2],
  [0.8, 0.16],
  [0.13, 0.62],
  [0.84, 0.55],
  [0.45, 0.86],
];
const EMBER_RADIUS = 4.2;
const EMBER_REST = 0.85;
/** Centros (0..1 de la zona) de los 5 cúmulos del brote: los mismos que `clusterGlow` del shader. */
export const CLUSTER_HOMES: readonly (readonly [number, number])[] = [
  [0.24, 0.2],
  [0.78, 0.3],
  [0.3, 0.55],
  [0.72, 0.68],
  [0.28, 0.85],
];
/** Subida del brote, caída a lo largo de su vida y apagado al final. */
const SURGE_RISE_SECONDS = 0.25;
const SURGE_FADE = 0.75;
const SURGE_END_SECONDS = 0.6;
const SURGE_REDUCED = 0.5;

/** Un cráter cazado en esta sesión: su índice, cuándo y dónde cayó el meteorito (en celdas). */
export interface CraterSpot {
  index: number;
  at: number;
  x: number;
  y: number;
}

/** Una brasa en viaje: su índice, cuándo nació y dónde (el destello cazado). */
export interface EmberJourney {
  index: number;
  at: number;
  x: number;
  y: number;
}

export interface IdentityTrack {
  /** Oleada de poros: cuándo empezó y de dónde a dónde va. */
  waveAt: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** El último destello de fusión cazado: de ahí nace la próxima brasa. */
  caughtAt: number;
  caughtX: number;
  caughtY: number;
  /** Trazas ya vistas (-1: ninguna escena todavía) y las brasas en viaje (cada una con su origen). */
  traces: number;
  journeys: EmberJourney[];
  /** Los cráteres cazados en esta sesión: conservan el lugar donde cayó su meteorito. */
  craters: CraterSpot[];
  /** Brote: el fin en tiempo de juego (lo identifica), lo último que quedaba y sus tiempos propios. */
  surgeEndsAt: number;
  surgeLeft: number;
  surgeFrom: number;
  surgeUntil: number;
  surgeTotal: number;
}

export function createIdentityTrack(): IdentityTrack {
  'worklet';
  return {
    waveAt: -1e9,
    fromX: 0,
    fromY: 0,
    toX: 0,
    toY: 0,
    caughtAt: -1e9,
    caughtX: 0,
    caughtY: 0,
    traces: -1,
    journeys: [],
    craters: [],
    surgeEndsAt: 0,
    surgeLeft: 0,
    surgeFrom: -1e9,
    surgeUntil: -1e9,
    surgeTotal: 1,
  };
}

/** Arranca la oleada de poros desde la burbuja cazada hasta donde va a brotar su eco. */
export function startPoreWave(
  track: IdentityTrack,
  time: number,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): void {
  'worklet';
  track.waveAt = time;
  track.fromX = fromX;
  track.fromY = fromY;
  track.toX = toX;
  track.toY = toY;
}

/** Anota dónde se cazó un fenómeno que deja traza (el destello de fusión, el meteorito). */
export function noteFusionCatch(track: IdentityTrack, time: number, x: number, y: number): void {
  'worklet';
  track.caughtAt = time;
  track.caughtX = x;
  track.caughtY = y;
}

/**
 * Sigue la cantidad de trazas de la escena: si sube, la última es una brasa recién cazada y viaja desde
 * donde se cazó el destello (si fue hace poco). Cada viaje guarda su propio origen: una caza nueva no
 * mueve a las brasas que ya van en camino. La primera vez (al cargar) y cuando baja (Big Crunch,
 * reinicio) todas están ya en su grupo.
 */
export function syncTraces(track: IdentityTrack, traces: number, time: number): void {
  'worklet';
  const journeys = track.journeys;
  for (let i = journeys.length - 1; i >= 0; i--) {
    if (time - journeys[i].at > EMBER_FORGET_SECONDS) journeys.splice(i, 1);
  }
  if (traces === track.traces) return;
  if (track.traces >= 0 && traces > track.traces) {
    if (Math.abs(time - track.caughtAt) < EMBER_MATCH_SECONDS) {
      journeys.push({ index: traces - 1, at: time, x: track.caughtX, y: track.caughtY });
      if (journeys.length > EMBER_MAX_JOURNEYS) journeys.shift();
      track.craters.push({ index: traces - 1, at: time, x: track.caughtX, y: track.caughtY });
      if (track.craters.length > IDENTITY_LIGHTS) track.craters.shift();
    }
  } else {
    journeys.length = 0;
    track.craters.length = 0;
  }
  track.traces = traces;
}

/**
 * Sigue el brote de la escena con un reloj propio. Cazar otra nube durante el brote lo alarga sin que
 * la luz baje y vuelva a subir. Con el mismo brote, un `left` menor (el canvas estuvo en pausa) corrige.
 */
export function syncSurge(track: IdentityTrack, surge: SceneSurge | null, time: number): void {
  'worklet';
  if (surge === null || surge.left <= 0 || surge.total <= 0) {
    track.surgeEndsAt = 0;
    track.surgeUntil = -1e9;
    return;
  }
  if (surge.endsAt !== track.surgeEndsAt) {
    const running = track.surgeUntil > time;
    track.surgeFrom = running
      ? time - SURGE_RISE_SECONDS
      : time - Math.max(0, surge.total - surge.left);
  } else if (surge.left >= track.surgeLeft) return;
  track.surgeEndsAt = surge.endsAt;
  track.surgeLeft = surge.left;
  track.surgeTotal = surge.total;
  track.surgeUntil = time + surge.left;
}

/** Fuerza 0..1 del brote en `time`: sube rápido, baja a medida que se agota y se apaga al final. */
export function surgeStrength(track: IdentityTrack, time: number, rm: boolean): number {
  'worklet';
  const left = track.surgeUntil - time;
  if (left <= 0) return 0;
  if (rm) return SURGE_REDUCED;
  const rise = Math.min(1, Math.max(0, time - track.surgeFrom) / SURGE_RISE_SECONDS);
  const spent = Math.min(1, Math.max(0, 1 - left / track.surgeTotal));
  return rise * (1 - SURGE_FADE * spent) * Math.min(1, left / SURGE_END_SECONDS);
}

/**
 * El cráter `i` en la luz `at`: (x, y) donde cayó su meteorito y la hora de la caza en el reloj de las
 * capas (el shader la usa para el giro del globo de entonces); z = -1 si no se cazó en esta sesión.
 */
function writeCrater(u: number[], at: number, track: IdentityTrack, i: number): void {
  'worklet';
  u[at + 2] = -1;
  for (let k = 0; k < track.craters.length; k++) {
    const c = track.craters[k];
    if (c.index !== i) continue;
    u[at] = c.x;
    u[at + 1] = c.y;
    u[at + 2] = c.at % LAYER_TIME_PERIOD;
  }
}

/** Escribe en `u[at..at+2]` la brasa `i`: (x, y, fuerza). */
function writeEmber(u: number[], at: number, r: LayerTarget, i: number, rm: boolean): void {
  'worklet';
  const track = r.identity;
  const group = i % EMBER_HOMES.length;
  const ring = Math.floor(i / EMBER_HOMES.length);
  const angle = ring * 1.26 + group;
  const reach = ring === 0 ? 0 : EMBER_RADIUS;
  const homeX = r.zx + EMBER_HOMES[group][0] * r.zw + Math.cos(angle) * reach;
  const homeY = r.zy + EMBER_HOMES[group][1] * r.zh + Math.sin(angle) * reach;
  let journey: EmberJourney | null = null;
  for (let j = 0; j < track.journeys.length; j++) {
    if (track.journeys[j].index === i) journey = track.journeys[j];
  }
  const age = journey === null ? 0 : r.clock.time - journey.at;
  if (rm || journey === null || age < 0) {
    u[at] = homeX;
    u[at + 1] = homeY;
    u[at + 2] = EMBER_REST;
    return;
  }
  const k = Math.min(1, Math.max(0, (age - EMBER_HOLD_SECONDS) / EMBER_TRAVEL_SECONDS));
  const eased = k * k * (3 - 2 * k);
  u[at] = journey.x + (homeX - journey.x) * eased;
  u[at + 1] = journey.y + (homeY - journey.y) * eased;
  u[at + 2] = Math.min(1, age / 0.4) * (EMBER_REST + 1.2 * Math.exp(-1.5 * age));
}

/**
 * Escribe las `cap` estrellas que encienden el gas. Son las de menor `phase` (sale del id): comprar
 * más estrellas no mueve el gas ya encendido, salvo que una nueva entre entre las elegidas.
 */
function writeHalos(
  u: number[],
  at: number,
  r: LayerTarget,
  actors: readonly Actor[],
  cap: number,
): void {
  'worklet';
  let used = 0;
  const picked: Actor[] = [];
  for (let i = 0; i < actors.length; i++) {
    const actor = actors[i];
    if (actor.kind !== 'star') continue;
    let p = used;
    while (p > 0 && picked[p - 1].phase > actor.phase) p--;
    if (p >= cap) continue;
    picked.splice(p, 0, actor);
    if (picked.length > cap) picked.pop();
    used = picked.length;
  }
  const out = r.scratch;
  for (let i = 0; i < cap; i++) {
    if (i < used) {
      u[at + i * 3] = r.zx + picked[i].x * r.zw;
      u[at + i * 3 + 1] = r.zy + picked[i].y * r.zh;
      u[at + i * 3 + 2] = 0.75 + 0.5 * (picked[i].speed * 0.5 + 0.5);
    } else {
      zoneSpot(r, i, 71, out);
      u[at + i * 3] = out[0];
      u[at + i * 3 + 1] = out[1];
      u[at + i * 3 + 2] = 0.75 + 0.5 * hash01(i, 73);
    }
  }
}

/**
 * Escribe el bloque de identidad en `u` desde `at` (`IDENTITY_UNIFORM_FLOATS` floats). `keep` lo apaga
 * con las demás capas en una transición. Con movimiento reducido no hay pulso, oleada ni viaje.
 */
export function fillIdentityUniforms(
  u: number[],
  at: number,
  r: LayerTarget,
  scene: SceneInput,
  actors: readonly Actor[],
  rm: boolean,
  keep: number,
): void {
  'worklet';
  const track = r.identity;
  const time = r.clock.time;
  syncTraces(track, scene.traces ?? 0, time);
  syncSurge(track, scene.surge ?? null, time);
  for (let i = 0; i < IDENTITY_UNIFORM_FLOATS; i++) u[at + i] = 0;
  const layers = scene.layers;
  if (layers.length === 0 || scene.prologue || keep <= 0) return;
  // Las tres de cada era: el lugar en `idA` sale del tipo de capa.
  let pulse = 0;
  let any = false;
  const lightsAt = at + 12;
  for (let i = 0; i < layers.length; i++) {
    const def = SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS];
    if (def === undefined || def.era !== scene.era) continue;
    let slot = -1;
    // Las de zona habitable, campo magnético y mareas no ocupan uno de los tres lugares: su fade va en idB.x.
    let gate = false;
    switch (def.kind) {
      case 'stretchedPlasma':
      case 'furnaceCurrents':
      case 'litGas':
      case 'satellites':
      case 'jupiter':
      case 'cracks':
      case 'bigSeas':
        slot = 0;
        break;
      case 'setMatter':
      case 'antimatterIslands':
      case 'remnants':
      case 'spiralArms':
      case 'radioGrains':
      case 'moon':
      case 'swirls':
        slot = 1;
        break;
      case 'vacuumPores':
      case 'embers':
      case 'starClusters':
      case 'jet':
      case 'iceBelt':
      case 'craters':
      case 'warmPools':
        slot = 2;
        break;
      case 'embryos':
      case 'aurora':
      case 'tides':
        gate = true;
        break;
    }
    if (slot < 0 && !gate) continue;
    const fade = layerFade(r, layers[i], rm) * keep;
    if (fade <= 0) continue;
    any = true;
    if (gate) u[at + 4] = fade;
    else u[at + slot] = fade;
    const born = r.layerAt[layers[i]];
    if (!rm && born !== undefined) {
      const age = time - born;
      pulse = Math.max(pulse, PULSE_GAIN * Math.exp(-PULSE_DECAY * age) * Math.min(1, age * 12));
    }
    if (def.kind === 'litGas') writeHalos(u, lightsAt, r, actors, def.cap);
    else if (def.kind === 'embers') {
      const n = Math.min(track.traces, def.cap, IDENTITY_LIGHTS);
      for (let e = 0; e < n; e++) writeEmber(u, lightsAt + e * 3, r, e, rm);
    } else if (def.kind === 'craters') {
      // Los cráteres: cuántos y, en las luces, dónde cayó cada uno de esta sesión (z = -1: su lugar fijo).
      const n = Math.min(track.traces, def.cap, IDENTITY_LIGHTS);
      u[at + 7] = n;
      for (let e = 0; e < n; e++) writeCrater(u, lightsAt + e * 3, track, e);
    } else if (def.kind === 'starClusters' || def.kind === 'jet' || def.kind === 'warmPools') {
      // El brote: los cúmulos se encienden, el chorro se alarga y las charcas tibias brillan.
      u[at + 6] = surgeStrength(track, time, rm);
    } else if (def.kind === 'vacuumPores') {
      const age = time - track.waveAt;
      if (!rm && age > 0 && age < PORE_WAVE_SECONDS) {
        u[at + 4] = age;
        u[at + 8] = track.fromX;
        u[at + 9] = track.fromY;
        u[at + 10] = track.toX;
        u[at + 11] = track.toY;
      }
    }
  }
  if (!any) return;
  u[at + 3] = pulse * keep;
  u[at + 5] = r.zh;
}
