/**
 * Dibujo de la detonación, "Todo el universo estalla": el punto aguanta y vibra mientras el fondo se
 * agrieta al máximo (`hold`), todo cae hacia él (`collapse`), un silencio negro con un solo punto
 * (`silence`), el destello blanco que inunda toda la pantalla con la onda expansiva, el temblor y las
 * estrellas despedidas (`blast`) y la luz que se enfría a la paleta cuántica del fondo real (`cool`).
 * El destello, la onda y el temblor los pone el fondo (shader, `detonationBackdrop`); acá solo van las
 * estrellas que salen disparadas. Nada es aleatorio dentro del frame: todo sale de un hash por índice o
 * por número de cuadro, así el dibujo se repite igual. Las funciones son worklets y solo llaman a lo
 * importado con `'worklet'` o definido más arriba.
 */
import {
  DETONATION_PEAK_AFTER_MS,
  SEQUENCES,
  ease,
  phaseProgress,
  phaseStart,
} from '../../sequence/timeline';
import { addPoint } from '../points';
import { hash01 } from './cooling';
import type { StarTarget } from './prologue';

export type DetonationPhase = 'hold' | 'collapse' | 'silence' | 'blast' | 'cool';

const WHITE = 8;
const HOLD_MS = SEQUENCES.detonation[0].ms;
const COLLAPSE_AT = phaseStart('detonation', 'collapse');
const SILENCE_AT = phaseStart('detonation', 'silence');
/** Cuándo (ms desde el inicio de la secuencia) empieza el golpe, y cuándo llega el pico del destello. */
export const DETONATION_BLAST_AT = phaseStart('detonation', 'blast');
export const DETONATION_PEAK_AT = DETONATION_BLAST_AT + DETONATION_PEAK_AFTER_MS;
const COOL_AT = phaseStart('detonation', 'cool');

/** El destello pasa de 1 (todo blanco): con 1.3 el blanco queda lleno un rato antes de enfriarse. */
const WHITE_PEAK = 1.3;
const WHITE_HOLD_MS = 120;
const WHITE_FADE_MS = 1300;
/** La disolución del vacío a la escena real empieza en el pico y termina antes de que se apague el blanco. */
export const DETONATION_DISSOLVE_SECONDS = 1.2;
/** Temblor de cámara, en celdas: el golpe arranca en 8 y decae; la pausa vibra suave. */
const SHAKE_BLAST = 8;
const SHAKE_BLAST_MS = 900;
const SHAKE_HOLD_MIN = 0.6;
const SHAKE_HOLD_GAIN = 1.4;
/** Estrellas despedidas: cuánto tardan en irse y cuántos puntos dejan de estela. */
const FLUNG_MS = 1400;
const FLUNG_TRAIL = 3;
/** Cuántos puntos pide, como mucho, un frame de la detonación (las estrellas despedidas). El test lo verifica. */
export const DETONATION_MAX_POINTS = 200;
/** Cuántos uniformes escribe `detonationBackdrop` (`fxA`, `fxB`, `bangA`, `bangB`). */
export const DETONATION_BACKDROP_FLOATS = 8;
export const DETONATION_BANG_FLOATS = 6;

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function detonationPhaseAt(ms: number): DetonationPhase {
  'worklet';
  if (ms < COLLAPSE_AT) return 'hold';
  if (ms < SILENCE_AT) return 'collapse';
  if (ms < DETONATION_BLAST_AT) return 'silence';
  if (ms < COOL_AT) return 'blast';
  return 'cool';
}

/**
 * Cuánto "se armó" el prólogo durante la pausa (0..1): sirve para que una vista previa sin toques
 * llegue al punto grande y al vacío agrietado al máximo, como después de los 15 toques.
 */
export function detonationBuild(ms: number): number {
  'worklet';
  return ease.out3(phaseProgress('detonation', 'hold', ms));
}

/** La caída del colapso (0..1) que usa el renderer como `k`: todo el universo hacia el punto. Vuelve a 0 con el golpe. */
export function detonationFall(ms: number): number {
  'worklet';
  if (ms < COLLAPSE_AT || ms >= DETONATION_BLAST_AT) return 0;
  return ease.in3(phaseProgress('detonation', 'collapse', ms));
}

/** Temblor de las estrellas y del punto (0..1): crece en la pausa y se apaga con el colapso. */
export function detonationTremble(ms: number): number {
  'worklet';
  if (ms < COLLAPSE_AT) return ease.in2(phaseProgress('detonation', 'hold', ms));
  if (ms < SILENCE_AT) return 1 - clamp01(phaseProgress('detonation', 'collapse', ms) * 2);
  return 0;
}

/** Amplitud del temblor de cámara, en celdas. El silencio no tiembla: es el contraste. */
export function detonationShakeAmount(ms: number): number {
  'worklet';
  if (ms < COLLAPSE_AT) return SHAKE_HOLD_MIN + SHAKE_HOLD_GAIN * detonationTremble(ms);
  if (ms < DETONATION_BLAST_AT) return 0;
  const v = 1 - (ms - DETONATION_BLAST_AT) / SHAKE_BLAST_MS;
  return v > 0 ? SHAKE_BLAST * v * v : 0;
}

/** Desplazamiento horizontal (en celdas enteras) del temblor en el cuadro de `ms`. */
export function detonationShakeX(ms: number): number {
  'worklet';
  const amount = detonationShakeAmount(ms);
  return amount > 0 ? Math.round((hash01(Math.floor(ms * 0.06), 11) - 0.5) * 2 * amount) : 0;
}

export function detonationShakeY(ms: number): number {
  'worklet';
  const amount = detonationShakeAmount(ms);
  return amount > 0 ? Math.round((hash01(Math.floor(ms * 0.06), 12) - 0.5) * 2 * amount) : 0;
}

/**
 * El blanco que inunda la pantalla (0..WHITE_PEAK), `since` ms desde que empieza el golpe: sube en
 * el pico, queda lleno un instante y se enfría. Con 1 o más, toda celda es blanca (ver el shader).
 */
export function detonationWhite(since: number): number {
  'worklet';
  if (since <= 0) return 0;
  if (since < DETONATION_PEAK_AFTER_MS) return (WHITE_PEAK * since) / DETONATION_PEAK_AFTER_MS;
  const held = DETONATION_PEAK_AFTER_MS + WHITE_HOLD_MS;
  if (since < held) return WHITE_PEAK;
  return WHITE_PEAK * (1 - ease.inOut((since - held) / WHITE_FADE_MS));
}

/**
 * El fondo de la detonación (shader), en `out[fxAt..fxAt+7]` (`fxA` y `fxB`) y `out[bangAt..bangAt+5]`
 * (`bangA` y `bangB`). `ms` desde el inicio de la secuencia; `progress` 0..1 el avance de las grietas
 * (los toques; en una vista previa sin toques, `detonationBuild`); (cx, cy) el punto.
 * - `hold`: grietas al máximo que laten (pulsos desde el punto, cada vez más fuertes) y el fondo vibra.
 * - `collapse`: el vacío se apaga (con la caída `k` se contrae hacia el punto); `silence`: todo negro.
 * - `blast`/`cool`: onda expansiva que deforma el plasma, destello blanco, calor y pulso que se enfrían.
 */
export function detonationBackdrop(
  out: number[],
  fxAt: number,
  bangAt: number,
  ms: number,
  cx: number,
  cy: number,
  progress: number,
): void {
  'worklet';
  let pulse = 0;
  let radius = 0;
  let strength = 0;
  let hot = 0;
  let white = 0;
  let voidDim = 0;
  let bright = 1;
  if (ms < COLLAPSE_AT) {
    const u = phaseProgress('detonation', 'hold', ms);
    bright = 0.7 + 0.3 * u;
    // Un latido cada 260 ms: el pulso corre por las grietas, cada vez más fuerte.
    const age = (ms % 260) / 1000;
    pulse = 0.05 * u * Math.exp(-age * 12);
    radius = age * 1.1;
    strength = (0.3 + 0.5 * u) * Math.exp(-age * 7);
  } else if (ms < SILENCE_AT) {
    voidDim = ease.in2(phaseProgress('detonation', 'collapse', ms));
  } else {
    voidDim = 1;
    if (ms >= DETONATION_BLAST_AT) {
      const since = ms - DETONATION_BLAST_AT;
      const s = since / 1000;
      radius = s * 1.6;
      strength = 0.9 * Math.exp(-s * 2.2);
      white = detonationWhite(since);
      if (since >= DETONATION_PEAK_AFTER_MS) {
        const sp = (since - DETONATION_PEAK_AFTER_MS) / 1000;
        pulse = 0.45 * Math.exp(-sp * 2.2);
        hot = Math.exp(-sp * 1.6);
      }
    }
  }
  out[fxAt] = pulse;
  out[fxAt + 1] = radius;
  out[fxAt + 2] = strength;
  out[fxAt + 3] = 0;
  out[fxAt + 4] = hot;
  out[fxAt + 5] = cx;
  out[fxAt + 6] = cy;
  out[fxAt + 7] = 0;
  out[bangAt] = progress;
  out[bangAt + 1] = bright;
  out[bangAt + 2] = white;
  out[bangAt + 3] = voidDim;
  out[bangAt + 4] = detonationShakeX(ms);
  out[bangAt + 5] = detonationShakeY(ms);
}

/**
 * Las estrellas del vacío salen disparadas desde el punto, cada una por su propio rumbo (el que tenía
 * respecto del centro), con una estela corta; se desvanecen (tramado) hacia el final. `ox` y `oy` son el
 * temblor de cámara. Antes del golpe no dibuja nada.
 */
export function drawFlungStars(r: StarTarget, ms: number, ox: number, oy: number): void {
  'worklet';
  const since = ms - DETONATION_BLAST_AT;
  if (since < 0) return;
  const u = clamp01(since / FLUNG_MS);
  const cover = Math.hypot(r.wCells, r.hCells) / 2;
  const fade = clamp01((u - 0.6) / 0.4);
  for (let i = 0; i < r.stars.length; i++) {
    const star = r.stars[i];
    let dx = star.x * r.wCells - r.cx;
    let dy = star.y * r.hCells - r.cy;
    let len = Math.hypot(dx, dy);
    if (len < 0.001) {
      dx = Math.cos(star.p * Math.PI * 2);
      dy = Math.sin(star.p * Math.PI * 2);
      len = 1;
    }
    const reach = cover * (0.9 + 0.8 * hash01(i, 21));
    for (let k = 0; k < FLUNG_TRAIL; k++) {
      if (fade > 0 && hash01(i * FLUNG_TRAIL + k, 22) < fade) continue;
      const d = ease.out3(Math.max(0, u - k * 0.035)) * reach;
      addPoint(
        r,
        k === 0 ? WHITE : k === 1 ? 7 : 5,
        r.cx + (dx / len) * d + ox,
        r.cy + (dy / len) * d + oy,
        k === 0 && star.big,
      );
    }
  }
}
