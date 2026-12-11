/**
 * Capas de la nucleosíntesis. `lightRays` y `coolPalette` viven en el shader (los rayos iluminan el
 * fondo y la paleta se enfría) y `greyDrift` cambia cómo se dibujan los átomos reales (ver
 * `drawActors`). Acá van los pares de partículas que orbitan, que nacen de los átomos.
 */
import type { Actor } from '../../actors';
import { SCENE_LAYERS } from '../../scene-layers';
import { addPoint } from '../points';
import { hash01 } from '../sequences/cooling';
import {
  atomAt,
  layerFade,
  layerTime,
  nthOfKind,
  shown,
  zoneSpot,
  type LayerTarget,
} from './common';

const TWO_PI = Math.PI * 2;
/** Radio de la órbita de un par (deuterio), en celdas, y a cuánto del átomo flota. */
const PAIR_RADIUS = 2;
const PAIR_DISTANCE = 6;

/** Pares de puntos que orbitan entre sí, cada uno junto a un átomo real (o sueltos si faltan). */
function drawPairsOrbit(
  r: LayerTarget,
  actors: Actor[],
  t: number,
  cap: number,
  fade: number,
): void {
  'worklet';
  const n = shown(cap, fade);
  const out = r.scratch;
  for (let i = 0; i < n; i++) {
    const at = nthOfKind(actors, 'atom', i);
    let x: number;
    let y: number;
    if (at >= 0) {
      atomAt(r, actors[at], t, 1, out);
      const side = hash01(i, 41) * TWO_PI;
      x = out[0] + Math.cos(side) * PAIR_DISTANCE;
      y = out[1] + Math.sin(side) * PAIR_DISTANCE * 0.6;
    } else {
      zoneSpot(r, i, 43, out);
      x = out[0] + Math.sin(t * 0.3 + i) * 3;
      y = out[1] + Math.cos(t * 0.25 + i) * 2;
    }
    const a = t * (2.2 + hash01(i, 42)) + i;
    const dx = Math.cos(a) * PAIR_RADIUS;
    const dy = Math.sin(a) * PAIR_RADIUS;
    addPoint(r, 7, x + dx, y + dy, false);
    addPoint(r, 6, x - dx, y - dy, false);
  }
}

/** Dibuja las capas de puntos de la nucleosíntesis que haya entre `layers`. */
export function drawNucleosynthesisLayers(
  r: LayerTarget,
  layers: readonly string[],
  actors: Actor[],
  t: number,
  keep: number,
  rm: boolean,
): void {
  'worklet';
  const tt = layerTime(t, rm);
  for (let i = 0; i < layers.length; i++) {
    const def = SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS];
    if (def === undefined || def.era !== 'nucleosynthesis') continue;
    if (def.kind === 'orbitPairs') {
      drawPairsOrbit(r, actors, tt, def.cap, layerFade(r, layers[i], rm) * keep);
    }
  }
}
