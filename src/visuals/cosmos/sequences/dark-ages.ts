/**
 * Dibujo de la transición `darkAges` (nucleosíntesis a estelar), "Edad oscura y primera luz": el
 * propio fondo se apaga hasta casi negro (`fade`), la telaraña cósmica emerge como filamentos que
 * iluminan el fondo (`web`), nueve estrellas se encienden una por una y cada una manda un pulso de
 * luz desde su nudo (`ignite`), y al final la luz inunda el fondo y la paleta cambia en el pico del
 * destello (`light`). El fondo (shader) hace casi todo: `darkAgesBackdrop` le pasa las aristas, las
 * estrellas encendidas y el apagón; acá solo van los puntos que se repintan (granos sobre los
 * filaments y las estrellas). La telaraña es una grilla de 3 × 3 nudos con sus 12 aristas (6
 * horizontales y 6 verticales); cada nudo se pega a una estrella real si hay una cerca. Todo en
 * celdas, con colores de la paleta (3..7) o blanco (8), sin alfa. Nada es aleatorio dentro del
 * frame: todo sale de un hash por índice. Las funciones son worklets y solo llaman a lo importado
 * con `'worklet'` o definido más arriba.
 */
import {
  DARK_AGES_IGNITE_STEP_MS,
  DARK_AGES_SWAP_AFTER_MS,
  SEQUENCES,
  ease,
  phaseProgress,
  phaseStart,
} from '../../sequence/timeline';
import { addCross, addPoint } from '../points';
import { hash01 } from './cooling';
import type { FlatTarget } from './prologue';

export const DARK_AGES_NODES = 9;
export const DARK_AGES_EDGES = 12;
/** Tope de puntos de los filamentos (aristas y nudos) en un frame. */
export const DARK_AGES_POINTS = 260;
/** Tope de puntos de todo un frame de la secuencia (el test lo verifica). */
export const DARK_AGES_MAX_POINTS = 420;
/** Cuántos uniformes escribe `darkAgesBackdrop`: fxA y fxB (8), 12 aristas (48), 9 luces (27) y la telaraña (2). */
export const DARK_AGES_BACKDROP_FLOATS = 8 + DARK_AGES_EDGES * 4 + DARK_AGES_NODES * 3 + 2;

export type DarkAgesPhase = 'fade' | 'web' | 'ignite' | 'light';

/** Lo que el dibujo necesita además de los lotes: la zona del cosmos y la telaraña ya armada. */
export interface DarkAgesTarget extends FlatTarget {
  zw: number;
  zh: number;
  /** Posición (x, y, en celdas) de cada nudo, en el orden de la grilla (fila a fila). */
  web: number[];
  /** Orden en que se enciende cada nudo (0 = el primero, el más cercano al centro). */
  webRank: number[];
}

const WHITE = 8;
const FADE_MS = SEQUENCES.darkAges[0].ms;
const WEB_MS = SEQUENCES.darkAges[1].ms;
const LIGHT_MS = SEQUENCES.darkAges[3].ms;
const WEB_AT = phaseStart('darkAges', 'web');
const IGNITE_AT = phaseStart('darkAges', 'ignite');
const LIGHT_AT = phaseStart('darkAges', 'light');
/** Cuánto oscurece el fondo (fracción): casi negro, no negro. */
const DIM = 0.95;
/** Puntos máximos por arista y curvatura del arco (fracción de su largo). */
const EDGE_POINTS = 20;
const BOW = 0.12;
/** Cuánto puede alejarse una estrella real de su casilla para que el nudo se pegue a ella. */
const SNAP_RADIUS = 0.12;

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function darkAgesPhaseAt(ms: number): DarkAgesPhase {
  'worklet';
  if (ms < WEB_AT) return 'fade';
  if (ms < IGNITE_AT) return 'web';
  if (ms < LIGHT_AT) return 'ignite';
  return 'light';
}

/** Velocidad del fondo: se frena con el apagón y vuelve con la luz. */
export function darkAgesPhaseScale(ms: number): number {
  'worklet';
  if (ms < FADE_MS) return 1 - 0.85 * ease.inOut(ms / FADE_MS);
  if (ms < LIGHT_AT) return 0.15;
  return 0.15 + 0.85 * ease.inOut((ms - LIGHT_AT) / LIGHT_MS);
}

/** Qué fracción (0..1) de los actores viejos se dibuja: se apagan con el gas y vuelven tras el destello. */
export function darkAgesActorKeep(ms: number): number {
  'worklet';
  if (ms < FADE_MS) return 1 - clamp01((ms / FADE_MS) * 2);
  const back = LIGHT_AT + DARK_AGES_SWAP_AFTER_MS;
  if (ms < back) return 0;
  return clamp01((ms - back) / (LIGHT_MS - DARK_AGES_SWAP_AFTER_MS));
}

/**
 * Arma la telaraña: 9 nudos en una grilla de 3 × 3 de la zona (`zx`, `zy`, `zw`, `zh`) con un
 * temblor fijo por nudo; cada uno se pega a la estrella real libre más cercana a su casilla (las
 * `starCount` de `stars`, pares x, y) si está a menos de `SNAP_RADIUS`. `rank` queda con el orden
 * de encendido: por distancia al centro (`cx`, `cy`).
 */
export function layoutWeb(
  web: number[],
  rank: number[],
  zx: number,
  zy: number,
  zw: number,
  zh: number,
  cx: number,
  cy: number,
  stars: number[],
  starCount: number,
): void {
  'worklet';
  const reach = SNAP_RADIUS * Math.min(zw, zh);
  const chosen: number[] = [];
  for (let n = 0; n < DARK_AGES_NODES; n++) {
    const col = n % 3;
    const row = Math.floor(n / 3);
    let x = zx + zw * (0.2 + 0.3 * col + (hash01(n, 31) - 0.5) * 0.12);
    let y = zy + zh * (0.2 + 0.3 * row + (hash01(n, 32) - 0.5) * 0.12);
    let best = -1;
    let bestDist = reach;
    for (let s = 0; s < starCount; s++) {
      if (chosen.indexOf(s) >= 0) continue;
      const d = Math.hypot(stars[s * 2] - x, stars[s * 2 + 1] - y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (best >= 0) {
      chosen.push(best);
      x = stars[best * 2];
      y = stars[best * 2 + 1];
    }
    web[n * 2] = x;
    web[n * 2 + 1] = y;
  }
  for (let n = 0; n < DARK_AGES_NODES; n++) {
    const d = Math.hypot(web[n * 2] - cx, web[n * 2 + 1] - cy);
    let before = 0;
    for (let m = 0; m < DARK_AGES_NODES; m++) {
      const dm = Math.hypot(web[m * 2] - cx, web[m * 2 + 1] - cy);
      if (dm < d || (dm === d && m < n)) before++;
    }
    rank[n] = before;
  }
}

/** Nudo donde empieza la arista `i`: 0..5 horizontales (fila, columna) y 6..11 verticales. */
function edgeStart(i: number): number {
  'worklet';
  return i < 6 ? Math.floor(i / 2) * 3 + (i % 2) : i - 6;
}

function edgeEnd(i: number): number {
  'worklet';
  return i < 6 ? edgeStart(i) + 1 : i - 6 + 3;
}

/** Cuánto de la arista `i` ya creció (0..1, desde sus dos nudos hacia el medio); las aristas se escalonan. */
export function edgeGrowth(i: number, growth: number): number {
  'worklet';
  const stagger = i * 0.37 - Math.floor(i * 0.37);
  return clamp01(growth * 1.5 - stagger * 0.5);
}

/** Lado del arco de la arista `i` (el mismo signo que usa el shader). */
function edgeSide(i: number): number {
  'worklet';
  return i % 2 === 0 ? -1 : 1;
}

/** Posición del punto `t` (0..1) de la arista `i`: la recta entre sus nudos con un arco que se curva hacia un lado. */
export function edgeX(web: number[], i: number, t: number): number {
  'worklet';
  const a = edgeStart(i);
  const b = edgeEnd(i);
  const ax = web[a * 2];
  const ay = web[a * 2 + 1];
  const dx = web[b * 2] - ax;
  const dy = web[b * 2 + 1] - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return ax;
  return ax + dx * t + (-dy / len) * edgeSide(i) * BOW * len * Math.sin(Math.PI * t);
}

export function edgeY(web: number[], i: number, t: number): number {
  'worklet';
  const a = edgeStart(i);
  const b = edgeEnd(i);
  const ax = web[a * 2];
  const ay = web[a * 2 + 1];
  const dx = web[b * 2] - ax;
  const dy = web[b * 2 + 1] - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return ay;
  return ay + dy * t + (dx / len) * edgeSide(i) * BOW * len * Math.sin(Math.PI * t);
}

/** Cuánto creció la telaraña (0..1) en `ms`: durante `web`, con frenada al final. */
function webGrowth(ms: number): number {
  'worklet';
  if (ms < WEB_AT) return 0;
  return ease.out3((ms - WEB_AT) / WEB_MS);
}

/** Brillo de los filamentos en el fondo: sube con `web`, queda en `ignite` y se va con la luz. */
function webBrightness(ms: number): number {
  'worklet';
  if (ms < WEB_AT) return 0;
  if (ms < IGNITE_AT)
    return 0.9 * ease.in2((ms - WEB_AT) / WEB_MS) + 0.1 * ((ms - WEB_AT) / WEB_MS);
  return 1 - ease.in2(phaseProgress('darkAges', 'light', ms));
}

/** Segundos que lleva encendida la estrella de orden `rank` en `ms` (0 si todavía no). */
export function starAge(ms: number, rank: number): number {
  'worklet';
  const age = (ms - IGNITE_AT - rank * DARK_AGES_IGNITE_STEP_MS) / 1000;
  return age > 0 ? age : 0;
}

/** Puntos de los filamentos: granos sobre cada arista que crece, más brillantes cerca de los nudos. */
function drawFilaments(r: DarkAgesTarget, ms: number): void {
  'worklet';
  const growth = webGrowth(ms);
  if (growth <= 0) return;
  const tick = Math.floor(ms / 120);
  for (let i = 0; i < DARK_AGES_EDGES; i++) {
    const reach = edgeGrowth(i, growth);
    if (reach <= 0) continue;
    for (let j = 0; j < EDGE_POINTS; j++) {
      const t = (j + 0.5) / EDGE_POINTS;
      const near = 1 - 2 * Math.min(t, 1 - t);
      if (1 - near > reach) continue;
      if (hash01(i * EDGE_POINTS + j + tick * 7, 22) > 0.8) continue;
      const color = near > 0.6 ? 5 : near > 0.25 ? 4 : 3;
      addPoint(r, color, edgeX(r.web, i, t), edgeY(r.web, i, t), false);
    }
  }
  for (let n = 0; n < DARK_AGES_NODES; n++) addPoint(r, 5, r.web[n * 2], r.web[n * 2 + 1], false);
}

/** Las estrellas encendidas: una cruz blanca que se achica hasta quedar un punto que se queda. */
function drawStars(r: DarkAgesTarget, ms: number): void {
  'worklet';
  // Tras el pico del destello se disuelven (tramado) para ceder el lugar a las estrellas reales.
  const gone = clamp01(
    (ms - LIGHT_AT - DARK_AGES_SWAP_AFTER_MS) / (LIGHT_MS - DARK_AGES_SWAP_AFTER_MS),
  );
  for (let n = 0; n < DARK_AGES_NODES; n++) {
    const age = starAge(ms, r.webRank[n]);
    if (age <= 0 || (gone > 0 && hash01(n, 33) < gone)) continue;
    const x = r.web[n * 2];
    const y = r.web[n * 2 + 1];
    if (age < 0.12) addCross(r, WHITE, x, y, 5);
    else if (age < 0.4) addCross(r, 5, x, y, 2);
    addPoint(r, age < 0.25 ? WHITE : 7, x, y, true);
  }
}

/**
 * Lo que se dibuja encima de la escena en `ms` desde el inicio. `fade` no dibuja nada: es el fondo
 * apagándose (shader). En `light` ya no hay filamentos (los borra el destello): solo quedan las
 * estrellas, que se disuelven tras el pico.
 */
export function drawDarkAges(r: DarkAgesTarget, ms: number): void {
  'worklet';
  if (ms < WEB_AT) return;
  if (ms < LIGHT_AT) drawFilaments(r, ms);
  if (ms >= IGNITE_AT) drawStars(r, ms);
}

/**
 * El fondo (shader) de la secuencia, en `out[at..at+DARK_AGES_BACKDROP_FLOATS-1]`:
 * `fxA` = (inundación de luz, 0, 0, oscurecimiento), `fxB` = (0, cx, cy, 0), después las 12 aristas
 * (x1, y1, x2, y2), las 9 luces (x, y, segundos desde que se encendió; 0 = apagada) y la telaraña
 * (crecimiento, brillo). Todo en 0 es la escena de siempre.
 */
export function darkAgesBackdrop(
  out: number[],
  at: number,
  ms: number,
  web: number[],
  rank: number[],
  cx: number,
  cy: number,
): void {
  'worklet';
  let flood = 0;
  let dim = 0;
  if (ms < FADE_MS) {
    dim = DIM * ease.inOut(ms / FADE_MS);
  } else if (ms < LIGHT_AT) {
    dim = DIM;
  } else {
    const t = ms - LIGHT_AT;
    const swap = DARK_AGES_SWAP_AFTER_MS;
    // Sube al pico justo cuando cambia la paleta y después decae: el destello es el cambio.
    flood = t < swap ? 1.2 * ease.in2(t / swap) : 1.2 * Math.exp(-((t - swap) / 1000) * 5);
    dim = t < swap ? DIM * (1 - ease.inOut(t / swap)) : 0;
  }
  out[at] = flood;
  out[at + 1] = 0;
  out[at + 2] = 0;
  out[at + 3] = dim;
  out[at + 4] = 0;
  out[at + 5] = cx;
  out[at + 6] = cy;
  out[at + 7] = 0;
  const edges = at + 8;
  for (let i = 0; i < DARK_AGES_EDGES; i++) {
    const a = edgeStart(i);
    const b = edgeEnd(i);
    out[edges + i * 4] = web[a * 2];
    out[edges + i * 4 + 1] = web[a * 2 + 1];
    out[edges + i * 4 + 2] = web[b * 2];
    out[edges + i * 4 + 3] = web[b * 2 + 1];
  }
  const lights = edges + DARK_AGES_EDGES * 4;
  for (let n = 0; n < DARK_AGES_NODES; n++) {
    out[lights + n * 3] = web[n * 2];
    out[lights + n * 3 + 1] = web[n * 2 + 1];
    out[lights + n * 3 + 2] = starAge(ms, rank[n]);
  }
  const webAt = lights + DARK_AGES_NODES * 3;
  out[webAt] = webGrowth(ms);
  out[webAt + 1] = webBrightness(ms);
}
