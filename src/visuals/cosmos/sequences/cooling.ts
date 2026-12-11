/**
 * Dibujo de la transición `cooling` (cuántica a nucleosíntesis): tríos de quarks que convergen en
 * protones y neutrones, y estos que se funden en núcleos. Todo en celdas, con colores de la paleta
 * (5..7) o blanco (8): sin alfa, los fundidos son tramados. Nada es aleatorio dentro del frame:
 * cada posición sale de un hash por índice, así el dibujo se repite igual. Las funciones son
 * worklets y solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { ease, phaseStart, SEQUENCES } from '../../sequence/timeline';
import { addCross, addPoint } from '../points';
import type { FlatTarget } from './prologue';

export const COOLING_TRIOS = 14;
export const COOLING_FLASHES = 3;
/** Cuántos puntos pide, como mucho, un frame de la secuencia (el test lo verifica). */
export const COOLING_MAX_POINTS = 420;

export type CoolingPhase = 'slow' | 'trios' | 'fuse' | 'warm';

/** El dibujo necesita además el ancho y alto de la zona del cosmos, en celdas. */
export interface CoolingTarget extends FlatTarget {
  zw: number;
  zh: number;
}

const WHITE = 8;
const QUARK_COLORS = [6, 7, 5];
/** Desfase entre los destellos encadenados, como fracción de la fase `fuse` (150 ms de 1300). */
const FLASH_GAP = 150 / 1300;
/** Fracción de la fase `trios` en que se ve el chispazo de un trío al llegar. */
const SPARK_WINDOW = 0.07;
const TWO_PI = Math.PI * 2;

/** Número 0..1 fijo para (índice, sal): el mismo siempre. */
export function hash01(i: number, salt: number): number {
  'worklet';
  const s = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function coolingPhaseAt(ms: number): CoolingPhase {
  'worklet';
  if (ms < phaseStart('cooling', 'trios')) return 'slow';
  if (ms < phaseStart('cooling', 'fuse')) return 'trios';
  if (ms < phaseStart('cooling', 'warm')) return 'fuse';
  return 'warm';
}

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Cuánto del fondo sigue andando: frena en `slow`, queda lento y vuelve en `warm`. */
export function coolingPhaseScale(ms: number): number {
  'worklet';
  const slow = SEQUENCES.cooling[0].ms;
  const warmAt = phaseStart('cooling', 'warm');
  if (ms < slow) return 1 - 0.8 * ease.out3(ms / slow);
  if (ms < warmAt) return 0.2;
  const warm = SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms;
  return 0.2 + 0.8 * ease.inOut((ms - warmAt) / warm);
}

/** Qué fracción (0..1) de los actores de la era se dibuja: se apagan en `slow` y vuelven en `warm`. */
export function coolingActorKeep(ms: number): number {
  'worklet';
  const slow = SEQUENCES.cooling[0].ms;
  const warmAt = phaseStart('cooling', 'warm');
  if (ms < slow) return 1 - clamp01(ms / slow);
  if (ms < warmAt) return 0;
  return clamp01((ms - warmAt) / SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms);
}

/** Punto de la zona donde termina el trío `i`. */
function triosX(r: CoolingTarget, i: number): number {
  'worklet';
  return r.cx + (hash01(i, 1) - 0.5) * 2 * Math.min(r.zw * 0.36, 34);
}

function triosY(r: CoolingTarget, i: number): number {
  'worklet';
  return r.cy + (hash01(i, 2) - 0.5) * 2 * Math.min(r.zh * 0.3, 24);
}

/** Avance 0..1 del trío `i`: cada uno sale a su hora y todos llegan antes de `u = 1`. */
function triosLocal(u: number, i: number): number {
  'worklet';
  return clamp01((u * 1.4 - hash01(i, 4) * 0.4) / 1);
}

/** Cada trío termina de llegar en esta `u` de la fase. */
function triosArrival(i: number): number {
  'worklet';
  return (1 + hash01(i, 4) * 0.4) / 1.4;
}

function drawRing(r: FlatTarget, x: number, y: number, radius: number, color: number): void {
  'worklet';
  const count = Math.min(60, Math.max(8, Math.round(radius * 5)));
  for (let j = 0; j < count; j += 2) {
    const a = (j / count) * TWO_PI;
    addPoint(r, color, x + Math.cos(a) * radius, y + Math.sin(a) * radius, false);
  }
}

/** Un núcleo mayor: 4 × 4 celdas, hecho de cuatro puntos de 2 × 2. */
function drawNucleus(r: FlatTarget, color: number, x: number, y: number): void {
  'worklet';
  addPoint(r, color, x - 1, y - 1, true);
  addPoint(r, color, x + 1, y - 1, true);
  addPoint(r, color, x - 1, y + 1, true);
  addPoint(r, color, x + 1, y + 1, true);
}

function drawTrios(r: CoolingTarget, u: number): void {
  'worklet';
  const far = Math.hypot(r.wCells, r.hCells) / 2;
  for (let i = 0; i < COOLING_TRIOS; i++) {
    const tx = triosX(r, i);
    const ty = triosY(r, i);
    const local = triosLocal(u, i);
    if (local >= 1) {
      addPoint(r, i % 2 === 0 ? 7 : 6, tx, ty, true);
      const since = u - triosArrival(i);
      if (since >= 0 && since < SPARK_WINDOW) addCross(r, WHITE, tx, ty, 1);
      continue;
    }
    if (local <= 0) continue;
    const angle = hash01(i, 3) * TWO_PI;
    const sx = r.cx + Math.cos(angle) * far;
    const sy = r.cy + Math.sin(angle) * far;
    const k = ease.out3(local);
    // Los tres quarks llegan en triángulo y se juntan: la separación se cierra con `k`.
    const spread = 3 * (1 - k);
    for (let q = 0; q < 3; q++) {
      const a = (q / 3) * TWO_PI + hash01(i, 5) * TWO_PI;
      addPoint(
        r,
        QUARK_COLORS[q],
        sx + (tx - sx) * k + Math.cos(a) * spread,
        sy + (ty - sy) * k + Math.sin(a) * spread,
        false,
      );
    }
  }
}

/** Pareja `p` de la fase `fuse`: se atraen, chocan y quedan en un núcleo mayor en el punto medio. */
function drawFuse(r: CoolingTarget, u: number): void {
  'worklet';
  for (let p = 0; p < COOLING_TRIOS / 2; p++) {
    const ax = triosX(r, p * 2);
    const ay = triosY(r, p * 2);
    const bx = triosX(r, p * 2 + 1);
    const by = triosY(r, p * 2 + 1);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    // Las tres primeras parejas chocan encadenadas (con destello); las demás, sueltas y sin destello.
    const chain = p < COOLING_FLASHES;
    const hit = chain ? 0.42 + p * FLASH_GAP : 0.35 + hash01(p, 6) * 0.35;
    if (u < hit) {
      const k = ease.in2(u / hit);
      addPoint(r, 7, ax + (mx - ax) * k, ay + (my - ay) * k, true);
      addPoint(r, 6, bx + (mx - bx) * k, by + (my - by) * k, true);
      continue;
    }
    drawNucleus(r, p % 2 === 0 ? 7 : 6, mx, my);
    const since = u - hit;
    if (chain && since < 0.2) {
      drawRing(r, mx, my, 2 + (since / 0.2) * 9, since < 0.08 ? WHITE : 7);
      if (since < 0.1) addCross(r, WHITE, mx, my, 2);
    } else if (since < 0.05) {
      addCross(r, WHITE, mx, my, 1);
    }
  }
}

/** Los núcleos flotan y se funden (tramado) en los actores de la era que vuelven. */
function drawWarm(r: CoolingTarget, u: number, t: number): void {
  'worklet';
  for (let p = 0; p < COOLING_TRIOS / 2; p++) {
    if (hash01(p, 7) < u) continue;
    const mx = (triosX(r, p * 2) + triosX(r, p * 2 + 1)) / 2;
    const my = (triosY(r, p * 2) + triosY(r, p * 2 + 1)) / 2;
    drawNucleus(
      r,
      p % 2 === 0 ? 7 : 6,
      mx + Math.sin(t * 1.3 + p) * 2,
      my + Math.cos(t * 1.1 + p * 1.7) * 1.5,
    );
  }
}

/**
 * Lo que se dibuja encima de la escena en la fase `phase`; `u` 0..1 dentro de ella y `t` el
 * tiempo visual (solo para que floten los núcleos). `slow` no dibuja nada: es el fondo que frena.
 */
export function drawCooling(r: CoolingTarget, u: number, phase: CoolingPhase, t: number): void {
  'worklet';
  if (phase === 'trios') drawTrios(r, u);
  else if (phase === 'fuse') drawFuse(r, u);
  else if (phase === 'warm') drawWarm(r, u, t);
}
