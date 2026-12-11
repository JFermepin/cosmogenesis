/**
 * Capas de la era cuántica. `foam` (burbujas de espuma) y `echoRings` (ecos de los toques) viven en
 * el shader: modulan el propio plasma (ver `uniforms.ts`). Acá van las que nacen de los actores: los
 * tríos de quarks se enganchan a las chispas reales y los hilos de gluones las unen entre sí.
 */
import type { Actor } from '../../actors';
import { SCENE_LAYERS } from '../../scene-layers';
import { addPoint } from '../points';
import { hash01 } from '../sequences/cooling';
import {
  MAX_SPARKS,
  SCRATCH_SPARKS_AT,
  WHITE,
  layerFade,
  layerTime,
  nthOfKind,
  shown,
  sparkAt,
  type LayerTarget,
} from './common';

const TWO_PI = Math.PI * 2;
/** Un trío de quarks: radio del triángulo, en celdas. */
const TRIO_RADIUS = 2.4;
/** Los hilos de gluones se tienden entre chispas a menos de esto, en celdas, y con este tope de puntos. */
export const GLUON_REACH = 34;
export const GLUON_MAX_STEPS = 12;
/** Colores del trío: rosa, azul claro y blanco (los quarks). */
const TRIO_COLORS = [6, 4, WHITE];

/** Tríos de rosa, azul y blanco girando en triángulo; cada uno rodea a una chispa real si hay. */
function drawTrios(r: LayerTarget, actors: Actor[], t: number, cap: number, fade: number): void {
  'worklet';
  const n = shown(cap, fade);
  const out = r.scratch;
  for (let i = 0; i < n; i++) {
    const at = nthOfKind(actors, 'spark', i);
    let x: number;
    let y: number;
    if (at >= 0) {
      sparkAt(r, actors[at], out);
      x = out[0];
      y = out[1];
    } else {
      // Sin chispa de la que nacer, el trío orbita el núcleo por su cuenta.
      const a = hash01(i, 31) * TWO_PI + t * (0.3 + 0.4 * hash01(i, 32));
      const radius = 8 + hash01(i, 33) * 26;
      x = r.cx + Math.cos(a) * radius;
      y = r.cy + Math.sin(a) * radius * 0.6;
    }
    const spin = t * 1.6 + i;
    for (let k = 0; k < 3; k++) {
      const a = spin + k * (TWO_PI / 3);
      addPoint(
        r,
        TRIO_COLORS[k],
        x + Math.cos(a) * TRIO_RADIUS,
        y + Math.sin(a) * TRIO_RADIUS,
        false,
      );
    }
  }
}

/** Índice (entre las `count` chispas medidas) de la vecina más cercana a la `i`, o -1 si está lejos. */
function nearestSpark(scratch: number[], count: number, i: number): number {
  'worklet';
  let best = -1;
  let bestD = GLUON_REACH;
  for (let j = 0; j < count; j++) {
    if (j === i) continue;
    const d = Math.hypot(
      scratch[SCRATCH_SPARKS_AT + j * 2] - scratch[SCRATCH_SPARKS_AT + i * 2],
      scratch[SCRATCH_SPARKS_AT + j * 2 + 1] - scratch[SCRATCH_SPARKS_AT + i * 2 + 1],
    );
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return best;
}

/** Hilos de luz entre cada chispa y su vecina más cercana (a menos de `GLUON_REACH` celdas). */
function drawGluons(r: LayerTarget, actors: Actor[], t: number, cap: number, fade: number): void {
  'worklet';
  const limit = shown(cap, fade);
  if (limit === 0) return;
  const s = r.scratch;
  let count = 0;
  for (let i = 0; i < actors.length && count < MAX_SPARKS; i++) {
    if (actors[i].kind !== 'spark') continue;
    sparkAt(r, actors[i], s);
    // Las posiciones van después de los dos huecos de salida; hay que copiar antes de la próxima.
    s[SCRATCH_SPARKS_AT + count * 2] = s[0];
    s[SCRATCH_SPARKS_AT + count * 2 + 1] = s[1];
    count++;
  }
  const flicker = Math.floor(t * 12);
  let lines = 0;
  for (let i = 0; i < count && lines < limit; i++) {
    const j = nearestSpark(s, count, i);
    if (j < 0) continue;
    // Un par que se eligen mutuamente se dibuja una sola vez.
    if (j < i && nearestSpark(s, count, j) === i) continue;
    lines++;
    const x1 = s[SCRATCH_SPARKS_AT + i * 2];
    const y1 = s[SCRATCH_SPARKS_AT + i * 2 + 1];
    const x2 = s[SCRATCH_SPARKS_AT + j * 2];
    const y2 = s[SCRATCH_SPARKS_AT + j * 2 + 1];
    const steps = Math.min(
      GLUON_MAX_STEPS,
      Math.max(2, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 2)),
    );
    for (let k = 1; k < steps; k++) {
      const f = k / steps;
      // Un trozo de cada tres relampaguea en blanco, corriendo por el hilo.
      addPoint(
        r,
        (k + flicker) % 3 === 0 ? WHITE : 6,
        x1 + (x2 - x1) * f,
        y1 + (y2 - y1) * f,
        false,
      );
    }
  }
}

/** Dibuja las capas de puntos de la cuántica que haya entre `layers`. `keep` apaga las capas en una transición. */
export function drawQuantumLayers(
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
    if (def === undefined || def.era !== 'quantum') continue;
    const fade = layerFade(r, layers[i], rm) * keep;
    if (def.kind === 'quarkTrios') drawTrios(r, actors, tt, def.cap, fade);
    else if (def.kind === 'gluonThreads') drawGluons(r, actors, tt, def.cap, fade);
  }
}
