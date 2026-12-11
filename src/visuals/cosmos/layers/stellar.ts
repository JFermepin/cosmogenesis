/**
 * Capas de la era estelar. `gasClouds` y `galaxyBand` viven en el shader (nubes y banda tenues sobre
 * el negro; la banda suma además unos puntos que titilan) y `starColors` cambia el color de las
 * estrellas reales en `drawActors`. Acá van las protoestrellas y las gigantes rojas, que nacen de las
 * estrellas de la escena (con el mismo zoom de `disk`).
 */
import type { Actor } from '../../actors';
import { SCENE_LAYERS } from '../../scene-layers';
import { BAND_DX, BAND_DY } from '../scene-shader';
import { addCross, addPoint } from '../points';
import { hash01 } from '../sequences/cooling';
import {
  layerFade,
  layerTime,
  nthOfKind,
  shown,
  staticAt,
  zoneSpot,
  type LayerTarget,
} from './common';

const TWO_PI = Math.PI * 2;
/** Una de cada tantas estrellas se infla en gigante roja; la que cae en este resto. */
export const GIANT_EVERY = 6;
const GIANT_REMAINDER = 2;
/** Radio mínimo y máximo de una gigante (celdas): late entre uno y otro. */
const GIANT_MIN = 2;
const GIANT_MAX = 4;
/** Elipse del disco de una protoestrella: 6 puntos, radios en celdas. */
const DISK_POINTS = 6;
const DISK_RX = 3.2;
const DISK_RY = 1.4;

/** Protoestrellas: un punto brillante con un disco chico de 6 puntos, junto a estrellas reales. */
function drawProtostars(
  r: LayerTarget,
  actors: Actor[],
  t: number,
  zoom: number,
  cap: number,
  fade: number,
): void {
  'worklet';
  const n = shown(cap, fade);
  const out = r.scratch;
  for (let i = 0; i < n; i++) {
    const at = nthOfKind(actors, 'star', i);
    if (at >= 0) staticAt(r, actors[at], zoom, out);
    else zoneSpot(r, i, 51, out);
    const x = out[0];
    const y = out[1];
    // Brilla: el centro alterna entre dos amarillos/rosas según una pulsación lenta.
    addPoint(r, Math.sin(t * 3 + i * 1.7) > 0 ? 7 : 5, x, y, false);
    const spin = t * 1.2 + hash01(i, 52) * TWO_PI;
    for (let k = 0; k < DISK_POINTS; k++) {
      const a = spin + (k / DISK_POINTS) * TWO_PI;
      addPoint(r, k % 2 === 0 ? 5 : 4, x + Math.cos(a) * DISK_RX, y + Math.sin(a) * DISK_RY, false);
    }
  }
}

/** Gigantes rojas: una de cada `GIANT_EVERY` estrellas se infla en un anillo que late, rojo y rosa. */
function drawGiants(
  r: LayerTarget,
  actors: Actor[],
  t: number,
  zoom: number,
  cap: number,
  fade: number,
): void {
  'worklet';
  const limit = shown(cap, fade);
  const out = r.scratch;
  let stars = 0;
  let giants = 0;
  for (let i = 0; i < actors.length && giants < limit; i++) {
    const actor = actors[i];
    if (actor.kind !== 'star') continue;
    const isGiant = stars % GIANT_EVERY === GIANT_REMAINDER;
    stars++;
    if (!isGiant) continue;
    giants++;
    staticAt(r, actor, zoom, out);
    const x = out[0];
    const y = out[1];
    const radius =
      GIANT_MIN + (GIANT_MAX - GIANT_MIN) * (0.5 + 0.5 * Math.sin(t * 2.2 + actor.phase * TWO_PI));
    const count = Math.max(8, Math.round(radius * 6));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * TWO_PI;
      addPoint(r, k % 2 === 0 ? 4 : 5, x + Math.cos(a) * radius, y + Math.sin(a) * radius, false);
    }
    addCross(r, 5, x, y, 1);
  }
}

/** Galaxias lejanas: unos puntos muy tenues sobre la banda diagonal del fondo (el shader pone la luz). */
function drawBand(r: LayerTarget, t: number, cap: number, fade: number): void {
  'worklet';
  const n = shown(cap, fade);
  const half = r.wCells * 0.65;
  const spread = r.wCells * 0.07 * 1.4;
  const tick = Math.floor(t * 3) * 0.618;
  for (let i = 0; i < n; i++) {
    // Cada punto titila: se ve el 55 % del tiempo, cambiando unas tres veces por segundo.
    if ((hash01(i, 63) * 7.31 + tick) % 1 > 0.55) continue;
    const along = (hash01(i, 61) - 0.5) * 2 * half;
    const perp = (hash01(i, 62) - 0.5) * 2 * spread;
    addPoint(
      r,
      hash01(i, 64) < 0.3 ? 4 : 3,
      r.cx + BAND_DX * along - BAND_DY * perp,
      r.cy + BAND_DY * along + BAND_DX * perp,
      false,
    );
  }
}

/** Dibuja las capas de puntos de la era estelar que haya entre `layers`. */
export function drawStellarLayers(
  r: LayerTarget,
  layers: readonly string[],
  actors: Actor[],
  t: number,
  keep: number,
  zoom: number,
  rm: boolean,
): void {
  'worklet';
  const tt = layerTime(t, rm);
  for (let i = 0; i < layers.length; i++) {
    const def = SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS];
    if (def === undefined || def.era !== 'stellar') continue;
    const fade = layerFade(r, layers[i], rm) * keep;
    if (def.kind === 'protostarDisks') drawProtostars(r, actors, tt, zoom, def.cap, fade);
    else if (def.kind === 'redGiants') drawGiants(r, actors, tt, zoom, def.cap, fade);
    else if (def.kind === 'galaxyBand') drawBand(r, tt, def.cap, fade);
  }
}
