/**
 * Dibujo del Big Crunch, "el universo se contrae": el Big Bang al revés. La tensión crece (`pull`: el
 * fondo se tuerce en remolino, se enrojece y se oscurece, y llegan pulsos de onda que van hacia el
 * centro, cada vez más seguidos), todo cae en espiral a un punto de luz cada vez más chico y brillante
 * (`fall`) y un silencio negro total (`silence`) deja paso al prólogo. Casi todo lo pone el fondo
 * (shader, `crunchBackdrop`) y la propia caída de los puntos reales (`addPoint` con `k` y giro): acá
 * solo van las estelas de los actores y las estrellas que se llevó el remolino y la chispa final.
 * Nada es aleatorio dentro del frame: todo sale de un hash por índice. Las funciones son worklets y
 * solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { CRUNCH_PULSES, crunchPulseCurve, ease, phaseStart } from '../../sequence/timeline';
import { addPlainPoint, type DrawTarget } from '../points';
import { hash01 } from './cooling';

export type CrunchPhase = 'pull' | 'fall' | 'silence';

const FALL_AT = phaseStart('crunch', 'fall');
/** Cuándo (ms desde el inicio) empieza el silencio negro: el universo ya es un punto. */
export const CRUNCH_SILENCE_AT = phaseStart('crunch', 'silence');
/** Cuántos ms antes del silencio empieza a apagarse todo menos el punto de luz. */
const BLACKOUT_MS = 350;

/** Giro total (rad) de la caída: el remolino da casi dos tercios de vuelta (el fondo gira más adentro). */
export const CRUNCH_TWIST = 4.2;
/** Cuántos actores y estrellas dejan estela, cuántos puntos de estela cada uno y cuánto de `k` los separa. */
export const CRUNCH_TRAILS = 20;
export const CRUNCH_TRAIL_LEN = 3;
const TRAIL_STEP = 0.05;
/** Cuántos puntos pide, como mucho, un frame del crunch (estelas y chispa). El test lo verifica. */
export const CRUNCH_MAX_POINTS = 80;
/** Temblor de cámara, en celdas: arranca apenas perceptible y crece hasta el apagón final. */
const SHAKE_MIN = 0.4;
const SHAKE_GAIN = 2.4;
/** Floats que escribe `crunchBackdrop`: fxA y fxB (8) y crunchA (4). */
export const CRUNCH_BACKDROP_FLOATS = 12;

/** Cuánto más rápido corre el plasma al final de la caída. */
const PHASE_BOOST = 10;
/** Oscurecimiento del fondo durante la caída (el apagón final lo lleva a 1). */
const DIM_FALL = 0.35;
const REDDEN_MAX = 0.8;
/** Brillo de la chispa blanca a partir del cual se dibuja y cuándo le salen los brazos. */
const SPARK_AT = 0.4;
const SPARK_ARMS_AT = 0.8;

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function crunchPhaseAt(ms: number): CrunchPhase {
  'worklet';
  if (ms < FALL_AT) return 'pull';
  if (ms < CRUNCH_SILENCE_AT) return 'fall';
  return 'silence';
}

/** Lo mínimo de la secuencia activa del renderer que hace falta para saber si el crunch terminó. */
export interface CrunchSeqState {
  kind: string;
  done: boolean;
  /** Segundos de dibujo. */
  t: number;
  durationMs: number;
}

/**
 * ¿Terminó la secuencia `crunch` que dibuja el renderer? Sí si ya no hay (o es otra), si el director
 * la cerró (`done`) o si el reloj del renderer llegó a su duración.
 */
export function crunchSequenceOver(seq: CrunchSeqState | null): boolean {
  'worklet';
  return seq === null || seq.kind !== 'crunch' || seq.done || seq.t * 1000 >= seq.durationMs;
}

/**
 * Cómo sale el prólogo del crunch: del negro (sin disolver) si terminó solo; disolviendo desde el
 * universo viejo si el director lo cortó con un salteo o un reemplazo (`skipped`).
 */
export function crunchExitsFromBlack(skipped: boolean): boolean {
  'worklet';
  return !skipped;
}

/** La caída (0..1) que usa el renderer como `k`: acelera hasta que todo es un punto. */
export function crunchFall(ms: number): number {
  'worklet';
  const u = clamp01(ms / CRUNCH_SILENCE_AT);
  return 0.5 * ease.in2(u) + 0.5 * ease.in3(u);
}

/** El plasma de fondo corre cada vez más rápido. */
export function crunchPhaseScale(ms: number): number {
  'worklet';
  return 1 + PHASE_BOOST * crunchFall(ms);
}

/** Cuántos pulsos de onda ya empezaron: cada uno llega antes que el anterior. */
export function crunchPulsesStarted(ms: number): number {
  'worklet';
  const q = clamp01(ms / CRUNCH_SILENCE_AT);
  return Math.floor(CRUNCH_PULSES * crunchPulseCurve(q));
}

/** Posición (en celdas) de un punto de (x, y) que cayó `k` hacia (cx, cy) girando: igual que `addPoint`. */
export function crunchSpiralX(x: number, y: number, cx: number, cy: number, k: number): number {
  'worklet';
  const a = CRUNCH_TWIST * k;
  return cx + (x - cx) * (1 - k) * Math.cos(a) - (y - cy) * (1 - k) * Math.sin(a);
}

export function crunchSpiralY(x: number, y: number, cx: number, cy: number, k: number): number {
  'worklet';
  const a = CRUNCH_TWIST * k;
  return cy + (x - cx) * (1 - k) * Math.sin(a) + (y - cy) * (1 - k) * Math.cos(a);
}

/**
 * El fondo del crunch (shader): `out[fxAt..fxAt+7]` (`fxA` y `fxB`) y `out[crunchAt..crunchAt+3]`
 * (`crunchA`). `fxA` = (brillo de cada pulso al llegar, radio de la onda, su fuerza, oscurecimiento)
 * y `fxB` = (0, x, y del centro, 0); `crunchA` = (giro, estiramiento hacia el centro, rojo, luz del
 * punto). En 0 es la escena de siempre; en el silencio es negro total.
 */
export function crunchBackdrop(
  out: number[],
  fxAt: number,
  crunchAt: number,
  ms: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  let pulse = 0;
  let radius = 0;
  let strength = 0;
  let dark = 1;
  let twist = 0;
  let pinch = 0;
  let red = 0;
  let core = 0;
  if (ms < CRUNCH_SILENCE_AT) {
    const q = clamp01(ms / CRUNCH_SILENCE_AT);
    const k = crunchFall(ms);
    // El pulso número n llega al centro cuando `frac` da la vuelta: la onda viene de afuera.
    const n = CRUNCH_PULSES * crunchPulseCurve(q);
    const frac = n - Math.floor(n);
    radius = 1.15 * (1 - frac);
    strength = (0.2 + 0.6 * q) * (frac < 0.1 ? frac / 0.1 : 1);
    // Antes de la primera onda no hay nada (la tensión empieza callada).
    if (ms < 150) strength = 0;
    pulse = frac > 0.8 ? (0.08 * q * (frac - 0.8)) / 0.2 : 0;
    const tail = clamp01((ms - (CRUNCH_SILENCE_AT - BLACKOUT_MS)) / BLACKOUT_MS);
    dark = DIM_FALL * q + (1 - DIM_FALL * q) * ease.in2(tail);
    twist = CRUNCH_TWIST * k;
    pinch = 2 * k;
    red = REDDEN_MAX * ease.in2(q);
    core = ease.in3(q);
  }
  out[fxAt] = pulse;
  out[fxAt + 1] = radius;
  out[fxAt + 2] = strength;
  out[fxAt + 3] = dark;
  out[fxAt + 4] = 0;
  out[fxAt + 5] = cx;
  out[fxAt + 6] = cy;
  out[fxAt + 7] = 0;
  out[crunchAt] = twist;
  out[crunchAt + 1] = pinch;
  out[crunchAt + 2] = red;
  out[crunchAt + 3] = core;
}

/** Con movimiento reducido: solo el fundido a negro (`u` 0..1 de la secuencia). */
export function crunchFade(
  out: number[],
  fxAt: number,
  crunchAt: number,
  u: number,
  cx: number,
  cy: number,
): void {
  'worklet';
  out[fxAt] = 0;
  out[fxAt + 1] = 0;
  out[fxAt + 2] = 0;
  out[fxAt + 3] = ease.inOut(u);
  out[fxAt + 4] = 0;
  out[fxAt + 5] = cx;
  out[fxAt + 6] = cy;
  out[fxAt + 7] = 0;
  out[crunchAt] = 0;
  out[crunchAt + 1] = 0;
  out[crunchAt + 2] = 0;
  out[crunchAt + 3] = 0;
}

/** Amplitud del temblor de cámara (celdas): crece con la tensión y se apaga con el apagón (el silencio no tiembla). */
export function crunchShakeAmount(ms: number): number {
  'worklet';
  if (ms < 0 || ms >= CRUNCH_SILENCE_AT) return 0;
  const q = clamp01(ms / CRUNCH_SILENCE_AT);
  const tail = clamp01((ms - (CRUNCH_SILENCE_AT - BLACKOUT_MS)) / BLACKOUT_MS);
  return (SHAKE_MIN + SHAKE_GAIN * ease.in2(q)) * (1 - tail);
}

/** Desplazamiento (en celdas enteras) del temblor en el cuadro de `ms`; el mismo para el fondo y los puntos. */
export function crunchShakeX(ms: number): number {
  'worklet';
  const amount = crunchShakeAmount(ms);
  return amount > 0 ? Math.round((hash01(Math.floor(ms * 0.06), 61) - 0.5) * 2 * amount) : 0;
}

export function crunchShakeY(ms: number): number {
  'worklet';
  const amount = crunchShakeAmount(ms);
  return amount > 0 ? Math.round((hash01(Math.floor(ms * 0.06), 62) - 0.5) * 2 * amount) : 0;
}

/** Lo que `drawCrunch` necesita del renderer: los puntos y las semillas del universo viejo. */
export interface CrunchTarget extends DrawTarget {
  /** Posiciones (x, y) en celdas de los actores y estrellas del universo viejo (`captureSeeds`). */
  seeds: number[];
  seedCount: number;
}

/**
 * Las estelas: los actores y estrellas reales del universo viejo (las semillas) dejan atrás los puntos
 * por los que ya pasaron en su espiral, y antes del silencio una chispa blanca con cuatro brazos marca
 * el punto al que cae todo. Los actores y las capas mismos los dibuja el renderer (ya caen con `k`).
 */
export function drawCrunch(r: CrunchTarget, ms: number): void {
  'worklet';
  if (ms >= CRUNCH_SILENCE_AT) return;
  const k = crunchFall(ms);
  if (k > TRAIL_STEP) {
    const count = Math.min(r.seedCount, CRUNCH_TRAILS);
    for (let i = 0; i < count; i++) {
      const x = r.seeds[i * 2];
      const y = r.seeds[i * 2 + 1];
      for (let j = 1; j <= CRUNCH_TRAIL_LEN; j++) {
        // Más lejos de la cabeza, más tramado: la estela se deshace.
        if (hash01(i * 8 + j, 41) < 0.2 * j) continue;
        const kj = Math.max(0, k - j * TRAIL_STEP);
        addPlainPoint(
          r,
          j === 1 ? 6 : 5,
          crunchSpiralX(x, y, r.cx, r.cy, kj),
          crunchSpiralY(x, y, r.cx, r.cy, kj),
          false,
        );
      }
    }
  }
  const core = ease.in3(clamp01(ms / CRUNCH_SILENCE_AT));
  if (core > SPARK_AT) addPlainPoint(r, 8, r.cx, r.cy, false);
  if (core > SPARK_ARMS_AT) {
    addPlainPoint(r, 7, r.cx - 1, r.cy, false);
    addPlainPoint(r, 7, r.cx + 1, r.cy, false);
    addPlainPoint(r, 7, r.cx, r.cy - 1, false);
    addPlainPoint(r, 7, r.cx, r.cy + 1, false);
  }
}

/** Tras el silencio, el vacío del prólogo emerge del negro en este tiempo (con movimiento reducido, uno corto). */
export const CRUNCH_REBIRTH_SECONDS = 1.6;
export const REDUCED_REBIRTH_SECONDS = 0.3;
/** Cuántas veces más rápido corre la reaparición del vacío si el jugador toca durante ella. */
export const REBIRTH_RUSH = 4;
/** Desde qué avance (0..1) vuelve el punto de luz: antes solo hay fondo. */
const REBIRTH_DOT_AT = 0.4;

/** Avance 0..1 de la reaparición del vacío, `elapsed` segundos después del silencio. */
export function rebirthProgress(
  elapsed: number,
  reduceMotion: boolean,
  seconds: number = CRUNCH_REBIRTH_SECONDS,
): number {
  'worklet';
  const total = reduceMotion ? REDUCED_REBIRTH_SECONDS : seconds;
  return clamp01(elapsed / total);
}

/** Cuánto ha crecido el punto de luz (0..1) en la intro: nace de una celda cuando el fondo ya se ve. */
export function introDotGrow(u: number): number {
  'worklet';
  return ease.out3(clamp01((u - REBIRTH_DOT_AT) / 0.4));
}

/** Cuánto sigue apagado el vacío (1 = negro, 0 = como siempre): sube despacio y se asienta (`bangA.w`). */
export function rebirthDim(u: number): number {
  'worklet';
  return 1 - ease.inOut(clamp01(u));
}

/** Un único latido tenue del fondo (`fxA.x`) a mitad de la reaparición: el vacío "respira". */
export function rebirthPulse(u: number): number {
  'worklet';
  if (u <= 0 || u >= 1) return 0;
  const x = (u - 0.55) / 0.14;
  return 0.06 * Math.exp(-x * x);
}

/** Cuánto se ven las estrellas del vacío (0..1): aparecen con la luz, tramadas por el propio dibujo. */
export function rebirthStars(u: number): number {
  'worklet';
  return ease.in2(clamp01(u));
}

/** El punto de luz del prólogo vuelve cuando el fondo ya se ve. */
export function rebirthDotVisible(u: number): boolean {
  'worklet';
  return u >= REBIRTH_DOT_AT;
}
