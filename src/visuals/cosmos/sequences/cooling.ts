/**
 * Dibujo de la transición `cooling` (cuántica a nucleosíntesis), "Tres minutos": el caos que se
 * acelera (`chaos`), el corte en seco y el silencio (`cut`) y tres choques de fusión cada vez más
 * grandes (`hit1`, `hit2`, `hit3`: helio). Todo en celdas, con colores de la paleta (5..7) o blanco
 * (8): sin alfa, los fundidos son tramados. Nada es aleatorio dentro del frame: cada posición y cada
 * temblor salen de un hash por índice o por número de frame, así el dibujo se repite igual. Las
 * funciones son worklets y solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { COOLING_IMPACT_AT, SEQUENCES, ease, phaseStart } from '../../sequence/timeline';
import { addCross, addPoint } from '../points';
import { drawFlashCross, type FlatTarget } from './prologue';

export const COOLING_CHAOS_POINTS = 260;
export const COOLING_THREAD_POINTS = 12;
/** Cuántos puntos pide, como mucho, un frame de la secuencia (el test lo verifica). */
export const COOLING_MAX_POINTS = 420;

export type CoolingPhase = 'chaos' | 'cut' | 'hit1' | 'hit2' | 'hit3';

/** El dibujo necesita además el ancho y alto de la zona del cosmos, en celdas. */
export interface CoolingTarget extends FlatTarget {
  zw: number;
  zh: number;
}

const WHITE = 8;
const TWO_PI = Math.PI * 2;
const CHAOS_SECONDS = SEQUENCES.cooling[0].ms / 1000;
/** Fracción de `hit3` que dura el destello a pantalla completa (~150 ms). */
const HIT3_FLASH = 150 / 900;
/** Temblor de cámara, en celdas, de cada golpe al chocar. */
const SHAKE_HIT1 = 2;
const SHAKE_HIT2 = 4;
const SHAKE_HIT3 = 6;

/** Número 0..1 fijo para (índice, sal): el mismo siempre. */
export function hash01(i: number, salt: number): number {
  'worklet';
  const s = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function coolingPhaseAt(ms: number): CoolingPhase {
  'worklet';
  if (ms < phaseStart('cooling', 'cut')) return 'chaos';
  if (ms < phaseStart('cooling', 'hit1')) return 'cut';
  if (ms < phaseStart('cooling', 'hit2')) return 'hit1';
  if (ms < phaseStart('cooling', 'hit3')) return 'hit2';
  return 'hit3';
}

/** Cuánto avanza el fondo: vibra y se acelera en `chaos`, se congela en `cut` y vuelve en `hit3`. */
export function coolingPhaseScale(ms: number): number {
  'worklet';
  const chaosMs = SEQUENCES.cooling[0].ms;
  const hit3At = phaseStart('cooling', 'hit3');
  if (ms < chaosMs) return 1 + 3 * ease.in2(ms / chaosMs);
  if (ms < phaseStart('cooling', 'hit1')) return 0;
  if (ms < hit3At) return 0.2;
  return 0.2 + 0.8 * ease.inOut((ms - hit3At) / SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms);
}

/** Qué fracción (0..1) de los actores de la era se dibuja: el caos se los traga; vuelven en `hit3`. */
export function coolingActorKeep(ms: number): number {
  'worklet';
  const chaosMs = SEQUENCES.cooling[0].ms;
  const hit3At = phaseStart('cooling', 'hit3');
  if (ms < chaosMs) return 1 - clamp01((ms / chaosMs) * 1.5);
  if (ms < hit3At) return 0;
  return clamp01((ms - hit3At) / SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms);
}

/** Temblor 0..1 que decae desde el choque (`since` = fracción de la fase ya pasada del impacto). */
function decay(u: number, impact: number): number {
  'worklet';
  if (u < impact) return 0;
  const v = 1 - (u - impact) / (1 - impact);
  return v * v;
}

/** Amplitud del temblor de cámara, en celdas. `cut` no tiembla: es el contraste. */
export function coolingShakeAmount(phase: CoolingPhase, u: number): number {
  'worklet';
  if (phase === 'chaos') return u;
  if (phase === 'hit1') return SHAKE_HIT1 * decay(u, COOLING_IMPACT_AT);
  if (phase === 'hit2') return SHAKE_HIT2 * decay(u, COOLING_IMPACT_AT);
  if (phase === 'hit3') return SHAKE_HIT3 * decay(u, 0);
  return 0;
}

/** Un bloque de `n` × `n` puntos de 2 × 2 celdas centrado en (x, y). */
function drawBlock(
  r: FlatTarget,
  color: number,
  x: number,
  y: number,
  n: number,
  fade: number,
): void {
  'worklet';
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (fade > 0 && hash01(j * 8 + i, 8) < fade) continue;
      addPoint(r, color, x - n + 1 + 2 * i, y - n + 1 + 2 * j, true);
    }
  }
}

function drawRing(r: FlatTarget, x: number, y: number, radius: number, color: number): void {
  'worklet';
  const count = Math.min(80, Math.max(8, Math.round(radius * 5)));
  for (let j = 0; j < count; j += 2) {
    const a = (j / count) * TWO_PI;
    addPoint(r, color, x + Math.cos(a) * radius, y + Math.sin(a) * radius, false);
  }
}

/** Cientos de puntos que chocan cada vez más rápido, más densos y más juntos. */
function drawChaos(r: CoolingTarget, u: number, ox: number, oy: number): void {
  'worklet';
  const ax = Math.min(r.zw * 0.45, 40) * (1 - 0.55 * u);
  const ay = Math.min(r.zh * 0.4, 30) * (1 - 0.55 * u);
  const seconds = u * CHAOS_SECONDS;
  // Velocidad angular proporcional a `1 + 8 u²`: su integral es el avance acumulado.
  const travelled =
    seconds + (8 * seconds * seconds * seconds) / (3 * CHAOS_SECONDS * CHAOS_SECONDS);
  const shown = Math.round(COOLING_CHAOS_POINTS * (0.25 + 0.75 * u));
  for (let i = 0; i < shown; i++) {
    const w = 4 + hash01(i, 2) * 6;
    const phase = hash01(i, 3) * TWO_PI;
    const wobble = 3 + 6 * (1 - u);
    const x = r.cx + (hash01(i, 1) - 0.5) * 2 * ax + Math.sin(phase + w * travelled) * wobble;
    const y = r.cy + (hash01(i, 5) - 0.5) * 2 * ay + Math.cos(phase * 1.7 + w * travelled) * wobble;
    addPoint(r, 5 + (i % 3), x + ox, y + oy, i % 10 === 0);
  }
}

/** El corte: casi negro y solo un hilo tenue de puntos inmóviles. Sin temblor. */
function drawCut(r: CoolingTarget): void {
  'worklet';
  for (let j = 0; j < COOLING_THREAD_POINTS; j++) {
    addPoint(r, 5, r.cx - COOLING_THREAD_POINTS + 1 + 2 * j, r.cy, false);
  }
}

/** Dos bloques de `n` se atraen (`ease.in3`) y chocan en `impact`; después queda uno de `n + 1`. */
function drawCollision(
  r: CoolingTarget,
  u: number,
  n: number,
  start: number,
  ox: number,
  oy: number,
): void {
  'worklet';
  const x = r.cx + ox;
  const y = r.cy + oy;
  if (u < COOLING_IMPACT_AT) {
    const k = ease.in3(u / COOLING_IMPACT_AT);
    const reach = (start - n) * (1 - k) + n;
    drawBlock(r, 7, x - reach, y, n, 0);
    drawBlock(r, 6, x + reach, y, n, 0);
    return;
  }
  const since = (u - COOLING_IMPACT_AT) / (1 - COOLING_IMPACT_AT);
  drawBlock(r, since < 0.12 ? WHITE : 7, x, y, n + 1, 0);
  if (since < 0.12) addCross(r, WHITE, x, y, n + 2);
  else if (since < 0.5) addCross(r, 7, x, y, n + 1);
  if (n > 1 && since < 0.5) drawRing(r, x, y, 3 + (since / 0.5) * 12, since < 0.2 ? WHITE : 6);
}

/** El helio: 8 × 8 celdas (color 7, borde 6) tras el destello a pantalla completa. */
function drawHit3(r: CoolingTarget, u: number, ox: number, oy: number): void {
  'worklet';
  const x = r.cx + ox;
  const y = r.cy + oy;
  if (u < HIT3_FLASH) {
    drawFlashCross(r, u / HIT3_FLASH);
    addCross(r, WHITE, x, y, 6);
  }
  // Borde (6) y relleno (7): el bloque de 4 × 4 puntos con las esquinas y bordes en 6.
  const fade = clamp01((u - 0.65) / 0.35);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      if (fade > 0 && hash01(j * 4 + i, 9) < fade) continue;
      const edge = i === 0 || j === 0 || i === 3 || j === 3;
      addPoint(r, edge ? 6 : 7, x - 3 + 2 * i, y - 3 + 2 * j, true);
    }
  }
  if (u > HIT3_FLASH && u < 0.7) drawRing(r, x, y, 4 + ((u - HIT3_FLASH) / 0.55) * 36, 7);
}

/**
 * Lo que se dibuja encima de la escena en la fase `phase`; `u` 0..1 dentro de ella y `t` el
 * tiempo visual (solo da el número de frame del temblor, que es un offset determinista).
 */
export function drawCooling(r: CoolingTarget, u: number, phase: CoolingPhase, t: number): void {
  'worklet';
  const amount = coolingShakeAmount(phase, u);
  const frame = Math.floor(t * 60);
  const ox = amount > 0 ? Math.round((hash01(frame, 11) - 0.5) * 2 * amount) : 0;
  const oy = amount > 0 ? Math.round((hash01(frame, 12) - 0.5) * 2 * amount) : 0;
  if (phase === 'chaos') drawChaos(r, u, ox, oy);
  else if (phase === 'cut') drawCut(r);
  else if (phase === 'hit1') drawCollision(r, u, 1, 22, ox, oy);
  else if (phase === 'hit2') drawCollision(r, u, 2, 26, ox, oy);
  else drawHit3(r, u, ox, oy);
}
