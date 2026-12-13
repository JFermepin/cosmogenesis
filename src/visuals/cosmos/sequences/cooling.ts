/**
 * Dibujo de la transición `cooling` (cuántica a nucleosíntesis), "Tres minutos": el caos que se
 * acelera (`chaos`), el corte en seco y el silencio (`cut`) y tres choques de fusión cada vez más
 * grandes (`hit1`, `hit2`, `hit3`: helio). Los puntos nacen de lo que había en el universo (los
 * `seeds`) y el fondo (shader) vive la secuencia: se calienta en `chaos`, se apaga en `cut`, y cada golpe
 * lo ilumina con un pulso y una onda (`coolingBackdrop`). Todo en celdas, con colores de la paleta
 * (5..7) o blanco (8): sin alfa, los fundidos son tramados. Nada es aleatorio dentro del frame: cada posición y cada
 * temblor salen de un hash por índice o por número de frame, así el dibujo se repite igual. Las
 * funciones son worklets y solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import {
  COOLING_IMPACT_AT,
  COOLING_SWAP_AFTER_MS,
  SEQUENCES,
  ease,
  phaseProgress,
  phaseStart,
} from '../../sequence/timeline';
import { addCross, addPoint } from '../points';
import type { FlatTarget } from './prologue';

export const COOLING_CHAOS_POINTS = 260;
/** Cuántos puntos de partida (actores y estrellas del universo viejo) guarda el renderer. */
export const COOLING_SEEDS = 16;
/** Retraso del cambio de paleta tras empezar `hit3`: el pico del destello. */
export { COOLING_SWAP_AFTER_MS };
/** Cuántos puntos pide, como mucho, un frame de la secuencia (el test lo verifica). */
export const COOLING_MAX_POINTS = 420;

export type CoolingPhase = 'chaos' | 'cut' | 'hit1' | 'hit2' | 'hit3';

/** El dibujo necesita además el ancho y alto de la zona del cosmos, en celdas. */
export interface CoolingTarget extends FlatTarget {
  zw: number;
  zh: number;
  /** Posiciones (x, y, en celdas) de lo que había en el universo viejo; `seedCount` son válidas. */
  seeds: number[];
  seedCount: number;
}

const WHITE = 8;
const TWO_PI = Math.PI * 2;
const CHAOS_SECONDS = SEQUENCES.cooling[0].ms / 1000;
/** Temblor de cámara, en celdas, de cada golpe al chocar. */
const SHAKE_HIT1 = 2;
const SHAKE_HIT2 = 4;
const SHAKE_HIT3 = 6;
/** Cuánto se oscurece el fondo, como mucho, en el silencio (0 = nada, 1 = negro). */
const COOLING_CUT_DIM = 0.3;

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

/** Desplazamiento horizontal del temblor de cámara, en celdas (el mismo para puntos y fondo). */
export function coolingShakeX(phase: CoolingPhase, u: number, t: number): number {
  'worklet';
  const amount = coolingShakeAmount(phase, u);
  return amount > 0 ? Math.round((hash01(Math.floor(t * 60), 11) - 0.5) * 2 * amount) : 0;
}

export function coolingShakeY(phase: CoolingPhase, u: number, t: number): number {
  'worklet';
  const amount = coolingShakeAmount(phase, u);
  return amount > 0 ? Math.round((hash01(Math.floor(t * 60), 12) - 0.5) * 2 * amount) : 0;
}

/** Punto de partida `i` (del universo viejo) o, si no hay, el de reserva. */
function seedX(r: CoolingTarget, i: number, fallback: number): number {
  'worklet';
  return r.seedCount > 0 ? r.seeds[(i % r.seedCount) * 2] : fallback;
}

function seedY(r: CoolingTarget, i: number, fallback: number): number {
  'worklet';
  return r.seedCount > 0 ? r.seeds[(i % r.seedCount) * 2 + 1] : fallback;
}

/**
 * Cientos de puntos que nacen de lo que ya había (actores y estrellas) y chocan cada vez más
 * rápido, más densos y más juntos; con la intensidad se vuelven blancos, como el fondo.
 */
function drawChaos(r: CoolingTarget, u: number, ox: number, oy: number): void {
  'worklet';
  const pull = 1 - 0.55 * u;
  const seconds = u * CHAOS_SECONDS;
  // Velocidad angular proporcional a `1 + 8 u²`: su integral es el avance acumulado.
  const travelled =
    seconds + (8 * seconds * seconds * seconds) / (3 * CHAOS_SECONDS * CHAOS_SECONDS);
  const shown = Math.round(COOLING_CHAOS_POINTS * (0.25 + 0.75 * u));
  const spreadX = Math.min(r.zw * 0.45, 40);
  const spreadY = Math.min(r.zh * 0.4, 30);
  for (let i = 0; i < shown; i++) {
    const w = 4 + hash01(i, 2) * 6;
    const phase = hash01(i, 3) * TWO_PI;
    const wobble = 3 + 6 * (1 - u);
    const bx = seedX(r, i, r.cx + (hash01(i, 1) - 0.5) * 2 * spreadX);
    const by = seedY(r, i, r.cy + (hash01(i, 5) - 0.5) * 2 * spreadY);
    const x = r.cx + (bx - r.cx) * pull + Math.sin(phase + w * travelled) * wobble;
    const y = r.cy + (by - r.cy) * pull + Math.cos(phase * 1.7 + w * travelled) * wobble;
    const hot = hash01(i, 6) < u * 0.5;
    addPoint(r, hot ? WHITE : 5 + (i % 3), x + ox, y + oy, i % 10 === 0);
  }
}

/**
 * Dos bloques de `n` salen de dos puntos del universo, se atraen (`ease.in3`) y chocan en `impact`;
 * después queda uno de `n + 1` y un destello en cruz. El brillo y la onda los pone el fondo.
 */
function drawCollision(
  r: CoolingTarget,
  u: number,
  n: number,
  first: number,
  ox: number,
  oy: number,
): void {
  'worklet';
  const x = r.cx + ox;
  const y = r.cy + oy;
  if (u < COOLING_IMPACT_AT) {
    const k = ease.in3(u / COOLING_IMPACT_AT);
    const ax = seedX(r, first, r.cx - 22);
    const ay = seedY(r, first, r.cy);
    const bx = seedX(r, first + 1, r.cx + 22);
    const by = seedY(r, first + 1, r.cy);
    drawBlock(r, 7, ax + (x - n - ax) * k, ay + (y - ay) * k, n, 0);
    drawBlock(r, 6, bx + (x + n - bx) * k, by + (y - by) * k, n, 0);
    return;
  }
  const since = (u - COOLING_IMPACT_AT) / (1 - COOLING_IMPACT_AT);
  drawBlock(r, since < 0.12 ? WHITE : 7, x, y, n + 1, 0);
  if (since < 0.12) addCross(r, WHITE, x, y, n + 2);
  else if (since < 0.5) addCross(r, 7, x, y, n);
}

/** El helio: 8 × 8 celdas (color 7, borde 6), un sol pequeño; el fondo lo ilumina de naranja. */
function drawHit3(r: CoolingTarget, u: number, ox: number, oy: number): void {
  'worklet';
  const x = r.cx + ox;
  const y = r.cy + oy;
  if (u < 0.12) addCross(r, WHITE, x, y, 6);
  // Borde (6) y relleno (7): el bloque de 4 × 4 puntos con el contorno en 6.
  const fade = clamp01((u - 0.65) / 0.35);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      if (fade > 0 && hash01(j * 4 + i, 9) < fade) continue;
      const edge = i === 0 || j === 0 || i === 3 || j === 3;
      addPoint(r, edge ? 6 : 7, x - 3 + 2 * i, y - 3 + 2 * j, true);
    }
  }
}

/**
 * Lo que se dibuja encima de la escena en la fase `phase`; `u` 0..1 dentro de ella y `t` el
 * tiempo visual (solo da el número de frame del temblor, que es un offset determinista). `cut` no
 * dibuja nada: es el universo conteniendo el aliento (lo hace el fondo).
 */
export function drawCooling(r: CoolingTarget, u: number, phase: CoolingPhase, t: number): void {
  'worklet';
  const ox = coolingShakeX(phase, u, t);
  const oy = coolingShakeY(phase, u, t);
  if (phase === 'chaos') drawChaos(r, u, ox, oy);
  else if (phase === 'hit1') drawCollision(r, u, 1, 0, ox, oy);
  else if (phase === 'hit2') drawCollision(r, u, 2, 2, ox, oy);
  else if (phase === 'hit3') drawHit3(r, u, ox, oy);
}

/** Radio final del frente, en anchos: pasa de sobra las esquinas de la escena. */
export const COOLING_FRONT_REACH = 2.4;
/** Hasta dónde llega el frente con el primer y el segundo golpe. */
const FRONT_HIT1 = 0.4;
const FRONT_HIT2 = 0.9;
const FRONT_HIT1_MS = 450;
const FRONT_HIT2_MS = 360;
const FRONT_HIT3_MS = 700;

/**
 * Radio del frente de onda (en anchos, desde el centro): detrás es la nucleosíntesis, por delante la
 * cuántica. Cada golpe lo empuja desde su impacto (`hit1` y `hit2`, ya pasada la mitad) y el tercero lo
 * lleva hasta cubrir toda la escena. 0 antes del primer impacto (la escena de siempre) y
 * `COOLING_FRONT_REACH` desde que termina `hit3` + 700 ms.
 */
export function coolingFront(ms: number): number {
  'worklet';
  const at1 = phaseStart('cooling', 'hit1') + COOLING_IMPACT_AT * SEQUENCES.cooling[2].ms;
  const at2 = phaseStart('cooling', 'hit2') + COOLING_IMPACT_AT * SEQUENCES.cooling[3].ms;
  const at3 = phaseStart('cooling', 'hit3');
  if (ms <= at1) return 0;
  if (ms < at1 + FRONT_HIT1_MS) return FRONT_HIT1 * ease.out3((ms - at1) / FRONT_HIT1_MS);
  if (ms <= at2) return FRONT_HIT1;
  if (ms < at2 + FRONT_HIT2_MS) {
    return FRONT_HIT1 + (FRONT_HIT2 - FRONT_HIT1) * ease.out3((ms - at2) / FRONT_HIT2_MS);
  }
  if (ms <= at3) return FRONT_HIT2;
  if (ms < at3 + FRONT_HIT3_MS) {
    return FRONT_HIT2 + (COOLING_FRONT_REACH - FRONT_HIT2) * ease.out3((ms - at3) / FRONT_HIT3_MS);
  }
  return COOLING_FRONT_REACH;
}

/** Cuántos uniformes del shader escribe `coolingBackdrop` (`fxA` y `fxB`, 2 × float4). */
export const COOLING_BACKDROP_FLOATS = 8;

/**
 * Brillo de las estrellas del cielo durante `cooling`: el normal hasta el corte, baja hasta el brillo
 * del silencio (`quiet`) a lo largo del corte, y queda ahí. Antes pasaban de uno a otro de golpe.
 */
export function coolingStarAlpha(ms: number, base: number, quiet: number): number {
  'worklet';
  const cutAt = phaseStart('cooling', 'cut');
  const u = clamp01((ms - cutAt) / SEQUENCES.cooling[1].ms);
  return base + (quiet - base) * ease.inOut(u);
}

/**
 * El fondo (shader) de la secuencia, en `out[at..at+7]`: `fxA` = (pulso de brillo, radio de la onda,
 * fuerza de la onda, oscurecimiento) y `fxB` = (calor, x y del impacto, brillo del sol). Todo en 0
 * es la escena de siempre. `ms` desde el inicio de la secuencia; el impacto es el centro.
 */
export function coolingBackdrop(
  out: number[],
  at: number,
  ms: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  const phase = coolingPhaseAt(ms);
  const u = phaseProgress('cooling', phase, ms);
  let pulse = 0;
  let radius = 0;
  let strength = 0;
  let dim = 0;
  let hot = 0;
  let sun = 0;
  if (phase === 'chaos') {
    hot = ease.in2(u);
  } else if (phase === 'cut') {
    // El silencio apenas baja la luz: el fondo siempre se ve (nada desaparece de golpe). El calor del
    // caos (1 al terminar) se enfría durante el corte: sin este tramo el fondo saltaba del caliente al normal.
    dim = COOLING_CUT_DIM * ease.inOut(u);
    hot = 1 - ease.inOut(u);
  } else if (phase === 'hit1' || phase === 'hit2') {
    const first = phase === 'hit1';
    dim = first ? COOLING_CUT_DIM * (1 - 0.5 * u) : COOLING_CUT_DIM * 0.5 * (1 - u);
    if (u >= COOLING_IMPACT_AT) {
      const s = ((u - COOLING_IMPACT_AT) * SEQUENCES.cooling[first ? 2 : 3].ms) / 1000;
      pulse = (first ? 0.35 : 0.6) * Math.exp(-s * (first ? 8 : 7));
      radius = s * (first ? 0.9 : 1.1);
      strength = (first ? 0.5 : 0.7) * Math.exp(-s * (first ? 3.5 : 3));
    }
  } else {
    const t3 = ms - phaseStart('cooling', 'hit3');
    // Sube al pico justo cuando cambia la paleta y después decae: el destello es el cambio.
    pulse =
      t3 < COOLING_SWAP_AFTER_MS
        ? (1.2 * t3) / COOLING_SWAP_AFTER_MS
        : 1.2 * Math.exp(-((t3 - COOLING_SWAP_AFTER_MS) / 1000) * 5);
    radius = (t3 / 1000) * 1.6;
    strength = 0.9 * Math.exp(-(t3 / 1000) * 2.2);
    sun = 0.6 * ease.out3(t3 / 250) * (1 - ease.inOut((u - 0.6) / 0.4));
  }
  out[at] = pulse;
  out[at + 1] = radius;
  out[at + 2] = strength;
  out[at + 3] = dim;
  out[at + 4] = hot;
  out[at + 5] = cx;
  out[at + 6] = cy;
  out[at + 7] = sun;
}
