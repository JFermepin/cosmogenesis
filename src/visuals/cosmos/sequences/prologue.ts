/**
 * Dibujo del prólogo: el punto de luz que crece y late, las estrellas del vacío (que tiemblan y son
 * atraídas hacia el punto a medida que se toca) y el fondo (shader) que se va agrietando. Todo en celdas
 * y con colores de la paleta (0..7) o blanco (8): sin alfa. La detonación está en `detonation.ts`. Las
 * funciones son worklets y solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { ease } from '../../sequence/timeline';
import { addCross, addPoint, type DrawTarget } from '../points';
import { hash01 } from './cooling';

const WHITE = 8;
/** Radio del punto sin toques y cuánto suma el progreso completo, en celdas. */
const DOT_MIN = 1;
const DOT_GROWTH = 7;

/** Lo que el dibujo necesita del renderer además de los lotes de puntos. */
export interface FlatTarget extends DrawTarget {
  wCells: number;
  hCells: number;
}

/**
 * El punto de luz. `progress` 0..1 (toques / meta); `punch` 0..1 el latido de un toque reciente;
 * `trembling` lo hace temblar una celda (la pausa antes de colapsar); `collapse` 0..1 lo contrae a
 * una sola celda. Con movimiento reducido: sin latido ni temblor, solo un destello de una celda.
 */
export function drawPrologueDot(
  r: DrawTarget,
  t: number,
  rm: boolean,
  progress: number,
  punch: number,
  trembling: boolean,
  collapse: number,
): void {
  'worklet';
  const beat = rm ? 0 : Math.sin(t * (4 + progress * 6)) * 0.4 + punch * 1.5;
  const radius = Math.max(0, (DOT_MIN + progress * DOT_GROWTH + beat) * (1 - ease.in2(collapse)));
  const ox = trembling && !rm ? Math.round(Math.sin(t * 53)) : 0;
  const oy = trembling && !rm ? Math.round(Math.cos(t * 61)) : 0;
  const x = r.cx + ox;
  const y = r.cy + oy;
  const reach = Math.ceil(radius);
  const inner = Math.max(0, radius - 1.2);
  for (let yy = -reach; yy <= reach; yy++) {
    for (let xx = -reach; xx <= reach; xx++) {
      const d2 = xx * xx + yy * yy;
      if (d2 > radius * radius) continue;
      addPoint(r, d2 > inner * inner ? 5 : 7, x + xx, y + yy, false);
    }
  }
  addPoint(r, WHITE, x, y, false);
  if (rm && punch > 0.3) addCross(r, 7, x, y, 1);
}

/** Una estrella del vacío (la misma lista que el cielo del renderer): x e y en 0..1 del canvas. */
export interface VoidStar {
  x: number;
  y: number;
  p: number;
  big: boolean;
}

export interface StarTarget extends FlatTarget {
  stars: VoidStar[];
}

/** Cuántas estrellas tiene el cielo del vacío (las del renderer). */
export const STAR_COUNT = 46;

/** Cuántos puntos pide, como mucho, un frame del prólogo (estrellas + punto de luz). El test lo verifica. */
export const PROLOGUE_MAX_POINTS = 600;
/** Fracción del camino hacia el punto que recorren las estrellas con todos los toques. */
const STAR_PULL = 0.3;
/** Temblor de las estrellas, en celdas: con todos los toques y en la pausa de la detonación. */
const STAR_TREMBLE_TAPS = 1.4;
const STAR_TREMBLE_HOLD = 1.6;

/**
 * Las estrellas del vacío: titilan como siempre, pero con los toques (`progress` 0..1) se acercan al
 * punto y tiemblan; `tremble` 0..1 las hace temblar más (la pausa antes de colapsar). Sin nada de eso
 * se ven como el cielo quieto. El temblor sale de un hash por estrella y por cuadro (determinista).
 */
export function drawVoidStars(
  r: StarTarget,
  t: number,
  alpha: number,
  progress: number,
  tremble: number,
): void {
  'worklet';
  if (alpha <= 0.05) return;
  const tick = Math.floor(t * 12) * 0.618;
  const frame = Math.floor(t * 30);
  const pull = STAR_PULL * progress;
  const amp = progress * STAR_TREMBLE_TAPS + tremble * STAR_TREMBLE_HOLD;
  for (let i = 0; i < r.stars.length; i++) {
    const s = r.stars[i];
    if ((s.p * 7.31 + tick) % 1 > alpha) continue;
    const bx = s.x * r.wCells;
    const by = s.y * r.hCells;
    let x = bx + (r.cx - bx) * pull;
    let y = by + (r.cy - by) * pull;
    if (amp > 0) {
      x += Math.round((hash01(i, frame) - 0.5) * 2 * amp);
      y += Math.round((hash01(i + 97, frame) - 0.5) * 2 * amp);
    }
    const twinkle = Math.sin(t * 1.5 + s.p);
    addPoint(r, twinkle > 0.2 ? 7 : 5, x, y, false);
    if (s.big && twinkle > 0.8) addCross(r, 5, x, y, 1);
  }
}

/** Cuántos uniformes escribe `prologueBackdrop` / `detonationBackdrop` en el bloque de transiciones (`fxA` y `fxB`). */
export const BACKDROP_FX_FLOATS = 8;
/** Y en el de la detonación (`bangA` y `bangB`). */
export const BACKDROP_BANG_FLOATS = 6;

/**
 * El fondo del prólogo (shader): las grietas del vacío crecen con el avance de los toques y la onda
 * del último toque corre por ellas desde donde tocaste. `fxA` = (pulso, radio de la onda, fuerza de la
 * onda, 0), `fxB` = (0, x e y del toque, 0), `bangA` = (avance de las grietas, brillo, 0, 0) y `bangB`
 * (temblor) en 0. Todo en 0 es el vacío de siempre. `tapAge` son los segundos desde el último toque.
 */
export function prologueBackdrop(
  out: number[],
  fxAt: number,
  bangAt: number,
  progress: number,
  tapAge: number,
  tapX: number,
  tapY: number,
): void {
  'worklet';
  const wave = tapAge >= 0 && tapAge < 2;
  out[fxAt] = wave ? 0.1 * Math.exp(-tapAge * 9) : 0;
  out[fxAt + 1] = wave ? tapAge * 0.9 : 0;
  out[fxAt + 2] = wave ? (0.45 + 0.4 * progress) * Math.exp(-tapAge * 2.4) : 0;
  out[fxAt + 3] = 0;
  out[fxAt + 4] = 0;
  out[fxAt + 5] = wave ? tapX : 0;
  out[fxAt + 6] = wave ? tapY : 0;
  out[fxAt + 7] = 0;
  out[bangAt] = progress;
  out[bangAt + 1] = progress > 0 ? 0.3 + progress * 0.5 : 0;
  out[bangAt + 2] = 0;
  out[bangAt + 3] = 0;
  out[bangAt + 4] = 0;
  out[bangAt + 5] = 0;
}
