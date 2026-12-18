/**
 * El bloque del programa de las eras nuevas (`DEEP_UNIFORM_ORDER`): rasgos de los generadores, ×2,
 * sus pulsos y el estado de la escena de la que viene una disolución. Todo son worklets.
 */
import { GENERATORS_BY_ERA, type EraId } from '@/engine';
import { LENS_SECONDS, featureId, featureLevel } from '../../deep-features';
export { LENS_SECONDS };
import { SCENE_LAYERS } from '../../scene-layers';
import {
  DEEP_B_AT,
  MECH_A_AT,
  MECH_B_AT,
  BOOST_A_AT,
  BOOST_B_AT,
  BOOST_P_AT,
  DEEP_A_AT,
  FEAT_A_AT,
  FEAT_B_AT,
  LAYER_TIME_PERIOD,
  UNIFORM_COUNT,
  DEEP_UNIFORM_COUNT,
} from '../scene-uniforms';
import type { SceneInput } from '../types';
import { layerFade, layerTime, type LayerTarget } from './common';

/** Segundos que tarda un rasgo en alcanzar el nivel de sus unidades nuevas. */
export const FEATURE_EASE_SECONDS = 1.5;
/** Segundos del pulso de luz del rasgo cuando llega el proyectil de una compra. */
export const FEATURE_PULSE_SECONDS = 0.8;
export const DEEP_SLOTS = 4;
/** Segundos que dura lo que se ve de una fusión (cae el satélite, se enciende el núcleo, reaparece). */
export const MERGE_SECONDS = 9;
/** Satélites que orbitan la galaxia (siempre tres: el que cae reaparece). */
export const SATELLITES = 3;
/** Segundos que tarda Júpiter en pasar de una órbita a la otra. */
export const ORBIT_TRAVEL_SECONDS = 2;
/** Segundos que tardan las grietas en pasar de presión 0 a llena (siguen a la de la partida). */
export const PRESSURE_EASE_SECONDS = 1;
/** Segundos que se ve el estallido de las grietas al liberar la presión. */
export const RELEASE_SECONDS = 3;
/** Cuánto tiene que bajar la presión de golpe para que sea una liberación. */
const RELEASE_DROP = 0.1;
/** Edad que se escribe para La Tierra ya hecha sin pulso (una carga, movimiento reducido). */
const FORMED_LONG_AGO = 99;

export interface DeepTrack {
  era: EraId | null;
  /** Nivel visible de cada rasgo (0..1) y al que va. */
  level: number[];
  target: number[];
  /** El nivel de los rasgos y de los ×2 de la era anterior (para la disolución). */
  prevLevel: number[];
  prevBoost: number[];
  boost: number[];
  lastTime: number;
  /** Fusiones vistas (-1 = todavía ninguna lectura) y cuándo empezó la última. */
  merges: number;
  mergeAt: number;
  /** Dónde se ve Júpiter (0 adentro, 1 afuera; -1 = todavía ninguna lectura) y dónde estaba en la era anterior. */
  orbit: number;
  prevOrbit: number;
  /** La presión que se ve (-1 = todavía ninguna lectura), la de la partida, la de la era anterior y cuándo se liberó. */
  pressure: number;
  pressureIn: number;
  /** La autocopia que se ve (-1 = todavía ninguna lectura) y la de la era anterior. */
  copy: number;
  prevCopy: number;
  prevPressure: number;
  releaseAt: number;
}

export function createDeepTrack(): DeepTrack {
  'worklet';
  return {
    era: null,
    level: [0, 0, 0, 0],
    target: [0, 0, 0, 0],
    prevLevel: [0, 0, 0, 0],
    prevBoost: [0, 0, 0, 0],
    boost: [0, 0, 0, 0],
    lastTime: 0,
    merges: -1,
    mergeAt: -1e9,
    orbit: -1,
    prevOrbit: 0,
    pressure: -1,
    pressureIn: 0,
    copy: -1,
    prevCopy: 0,
    prevPressure: 0,
    releaseAt: -1e9,
  };
}

/** Lo que necesita del renderer: las capas, el reloj, lo escondido hasta que llega y lo que llegó. */
export interface DeepTarget extends LayerTarget {
  /** El reloj de la escena, con el momento en que se formó La Tierra (-Infinity: en esta sesión no). */
  clock: LayerTarget['clock'] & { planetBorn: number };
  hidden: { id: string; until: number }[];
  born: { id: string; at: number }[];
  deepTrack: DeepTrack;
  /** `clock.time` del último evento `lens`; muy atrás = no hay. */
  lensAt: number;
}

function isHiddenId(r: DeepTarget, id: string): boolean {
  'worklet';
  for (let i = 0; i < r.hidden.length; i++) if (r.hidden[i].id === id) return true;
  return false;
}

/**
 * Escribe el bloque deep en `d` (desde `UNIFORM_COUNT`). `pixelScale`: celdas de mundo por píxel del
 * programa deep. `keep` apaga los ×2 con los actores en una transición, como las capas.
 */
export function fillDeepUniforms(
  d: number[],
  r: DeepTarget,
  scene: SceneInput,
  pixelScale: number,
  rm: boolean,
  keep: number,
): void {
  'worklet';
  for (let i = UNIFORM_COUNT; i < DEEP_UNIFORM_COUNT; i++) d[i] = 0;
  const t = r.clock.time;
  d[DEEP_A_AT] = pixelScale;
  d[DEEP_A_AT + 1] = layerTime(t, rm) % LAYER_TIME_PERIOD;
  // El vaivén de la cámara: quieto con movimiento reducido.
  d[DEEP_A_AT + 2] = rm ? 0 : 1;
  d[DEEP_A_AT + 3] = 1;
  const k = r.deepTrack;
  const gens = GENERATORS_BY_ERA[scene.era];
  if (k.era !== scene.era) {
    // Otra era: la que se va queda como "la de antes" y la nueva arranca en su nivel, sin crecer.
    for (let i = 0; i < DEEP_SLOTS; i++) {
      k.prevLevel[i] = k.level[i];
      k.prevBoost[i] = k.boost[i];
      const n = scene.features[i] ?? 0;
      k.level[i] = featureLevel(n);
      k.target[i] = k.level[i];
    }
    k.era = scene.era;
    k.lastTime = t;
    k.prevOrbit = Math.max(k.orbit, 0);
    k.orbit = -1;
    k.prevPressure = Math.max(k.pressure, 0);
    k.pressure = -1;
    k.prevCopy = Math.max(k.copy, 0);
    k.copy = -1;
  }
  // Fusionar: el satélite de turno cae sobre el núcleo. Una carga o un cambio de era no la dispara.
  const merges = scene.mechanics.merges;
  if (k.merges >= 0 && merges > k.merges) k.mergeAt = t;
  k.merges = merges;
  const mergeAge = t - k.mergeAt;
  if (!rm && mergeAge > 0 && mergeAge < MERGE_SECONDS) d[DEEP_B_AT + 1] = mergeAge;
  d[MECH_A_AT] = merges > 0 ? (merges - 1) % SATELLITES : 0;
  const lensAge = t - r.lensAt;
  if (!rm && lensAge > 0 && lensAge < LENS_SECONDS) d[DEEP_B_AT] = lensAge;
  const dt = Math.max(0, t - k.lastTime);
  k.lastTime = t;
  // Júpiter viaja a la órbita elegida; al cargar (o con movimiento reducido) ya está ahí.
  const orbitTo = scene.mechanics.orbitOuter ? 1 : 0;
  if (k.orbit < 0 || rm) k.orbit = orbitTo;
  else {
    const step = dt / ORBIT_TRAVEL_SECONDS;
    k.orbit =
      Math.abs(orbitTo - k.orbit) <= step ? orbitTo : k.orbit + Math.sign(orbitTo - k.orbit) * step;
  }
  d[MECH_A_AT + 1] = k.orbit;
  d[MECH_B_AT + 1] = k.prevOrbit;
  // Las grietas siguen la presión; si baja de golpe, se liberó (una carga o un cambio de era, no).
  const pressureTo = scene.mechanics.pressure;
  if (k.pressure < 0 || rm) k.pressure = pressureTo;
  else {
    if (pressureTo < k.pressureIn - RELEASE_DROP) k.releaseAt = t;
    const step = dt / PRESSURE_EASE_SECONDS;
    k.pressure =
      Math.abs(pressureTo - k.pressure) <= step
        ? pressureTo
        : k.pressure + Math.sign(pressureTo - k.pressure) * step;
  }
  k.pressureIn = pressureTo;
  d[MECH_A_AT + 2] = k.pressure;
  d[MECH_B_AT + 2] = k.prevPressure;
  const releaseAge = t - k.releaseAt;
  if (!rm && releaseAge >= 0 && releaseAge < RELEASE_SECONDS) {
    d[DEEP_B_AT + 2] = Math.max(releaseAge, 0.001);
  }
  // Los remolinos siguen a la autocopia (una tormenta cazada la adelanta: crecen de a poco).
  const copyTo = scene.mechanics.copy;
  if (k.copy < 0 || rm) k.copy = copyTo;
  else {
    const step = dt / PRESSURE_EASE_SECONDS;
    k.copy =
      Math.abs(copyTo - k.copy) <= step ? copyTo : k.copy + Math.sign(copyTo - k.copy) * step;
  }
  d[MECH_A_AT + 3] = k.copy;
  d[MECH_B_AT + 3] = k.prevCopy;
  // La Tierra: segundos desde que se formó (el pulso), o una edad larga si ya estaba (solo el borde).
  if (scene.planetFormed) {
    const formedAge = t - r.clock.planetBorn;
    d[DEEP_B_AT + 3] =
      rm || !(formedAge < FORMED_LONG_AGO) ? FORMED_LONG_AGO : Math.max(formedAge, 0.001);
  }
  for (let i = 0; i < DEEP_SLOTS; i++) {
    // Una compra en vuelo no hace crecer el rasgo hasta que el proyectil llega.
    if (i < gens.length && !isHiddenId(r, featureId(gens[i]))) {
      k.target[i] = featureLevel(scene.features[i] ?? 0);
    }
    const step = rm ? 1 : dt / FEATURE_EASE_SECONDS;
    const gap = k.target[i] - k.level[i];
    k.level[i] = Math.abs(gap) <= step ? k.target[i] : k.level[i] + Math.sign(gap) * step;
    d[FEAT_A_AT + i] = k.level[i];
    d[FEAT_B_AT + i] = k.prevLevel[i];
    d[BOOST_B_AT + i] = k.prevBoost[i];
    k.boost[i] = 0;
  }
  for (let i = 0; i < scene.layers.length; i++) {
    const def = SCENE_LAYERS[scene.layers[i] as keyof typeof SCENE_LAYERS];
    if (def === undefined || def.era !== scene.era || def.slot === undefined) continue;
    const fade = layerFade(r, scene.layers[i], rm) * keep;
    k.boost[def.slot] = fade;
    d[BOOST_A_AT + def.slot] = fade;
    // El pulso de compra: sube y baja mientras la capa aparece.
    if (!rm && fade > 0 && fade < 1) d[BOOST_P_AT + def.slot] = Math.sin(Math.PI * fade);
  }
  if (rm) return;
  // El pulso del rasgo cuando llega el proyectil de una compra.
  for (let i = 0; i < r.born.length; i++) {
    const age = t - r.born[i].at;
    if (age < 0 || age >= FEATURE_PULSE_SECONDS) continue;
    for (let g = 0; g < gens.length && g < DEEP_SLOTS; g++) {
      if (r.born[i].id !== featureId(gens[g])) continue;
      const p = 1 - age / FEATURE_PULSE_SECONDS;
      if (p > d[BOOST_P_AT + g]) d[BOOST_P_AT + g] = p;
    }
  }
}
