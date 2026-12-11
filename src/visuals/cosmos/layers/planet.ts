/**
 * Capas de la era del planeta. `goldDust` dora el polvo del disco: granos dorados que viajan junto
 * a los reales, y el shader hace brillar el anillo. `kilonovaFlashes` es un destello lejano cada
 * ~5 s: el shader pulsa el fondo (ver `uniforms.ts`) y acá va la cruz y el anillo de puntos, en el
 * mismo sitio y momento (los dos salen de `kilonovaFlash`).
 */
import type { Actor } from '../../actors';
import { SCENE_LAYERS } from '../../scene-layers';
import { addCross, addPoint } from '../points';
import { hash01 } from '../sequences/cooling';
import { WHITE, layerFade, layerTime, nthOfKind, shown, type LayerTarget } from './common';

const TWO_PI = Math.PI * 2;
/** Cada destello dura esto, se repite cada `KILONOVA_PERIOD` y el segundo va a media vuelta del primero. */
export const KILONOVA_PERIOD = 5;
export const KILONOVA_SECONDS = 1.2;

/**
 * Estado del destello `i` en el tiempo `t`: escribe en `out` (x, y en celdas, avance 0..1, fuerza
 * 0..1); la fuerza es 0 si no está activo. El lugar es fijo para cada vuelta: sale de un hash.
 */
export function kilonovaFlash(r: LayerTarget, i: number, t: number, out: number[]): void {
  'worklet';
  const k = t + i * (KILONOVA_PERIOD / 2);
  const cycle = Math.floor(k / KILONOVA_PERIOD);
  const age = k - cycle * KILONOVA_PERIOD;
  out[0] = r.zx + r.zw * (0.1 + 0.8 * hash01(cycle * 2 + i, 71));
  out[1] = r.zy + r.zh * (0.1 + 0.8 * hash01(cycle * 2 + i, 72));
  if (age >= KILONOVA_SECONDS) {
    out[2] = 1;
    out[3] = 0;
    return;
  }
  const u = age / KILONOVA_SECONDS;
  out[2] = u;
  out[3] = (1 - u) * (1 - u);
}

/** Granos dorados que viajan junto al polvo real, un poco más afuera. */
function drawGold(r: LayerTarget, actors: Actor[], t: number, cap: number, fade: number): void {
  'worklet';
  const n = shown(cap, fade);
  for (let i = 0; i < n; i++) {
    const at = nthOfKind(actors, 'dust', i);
    // Igual que el polvo de `drawActors`, con otro radio y un poco adelantado.
    const base = at >= 0 ? actors[at].x : hash01(i, 81);
    const speed = at >= 0 ? actors[at].speed : hash01(i, 82) * 2 - 1;
    const phase = at >= 0 ? actors[at].phase * TWO_PI : hash01(i, 83) * TWO_PI;
    const rr = (0.45 + base * 0.6) * 1.06;
    const w = 0.3 + Math.abs(speed) * 0.4;
    const a = phase + w * t + 0.15;
    addPoint(r, 7, r.cx + Math.cos(a) * 24 * rr, r.cy + Math.sin(a) * 6.5 * rr, false);
  }
}

/** La cruz y el anillo del destello lejano (el fondo ya pulsa por el shader). */
function drawKilonovae(r: LayerTarget, t: number, cap: number, fade: number): void {
  'worklet';
  const n = shown(cap, fade);
  const out = r.scratch;
  for (let i = 0; i < n; i++) {
    kilonovaFlash(r, i, t, out);
    if (out[3] <= 0) continue;
    const u = out[2];
    addCross(r, u < 0.3 ? WHITE : 7, out[0], out[1], Math.round(4 * (1 - u)) + 1);
    const radius = 2 + u * 10;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TWO_PI + u;
      addPoint(r, 7, out[0] + Math.cos(a) * radius, out[1] + Math.sin(a) * radius, false);
    }
  }
}

/** Dibuja las capas de puntos de la era del planeta que haya entre `layers`. */
export function drawPlanetLayers(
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
    if (def === undefined || def.era !== 'planet') continue;
    const fade = layerFade(r, layers[i], rm) * keep;
    if (def.kind === 'goldDust') drawGold(r, actors, tt, def.cap, fade);
    else if (def.kind === 'kilonovaFlashes') drawKilonovae(r, tt, def.cap, fade);
  }
}
