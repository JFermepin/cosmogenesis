/**
 * Dibujo del prólogo (el punto de luz que crece y late) y del destello de la detonación. Todo en
 * celdas y con colores de la paleta (0..7) o blanco (8): sin alfa. Las funciones son worklets y solo
 * llaman a lo importado con `'worklet'`. La onda expansiva y las partículas de la detonación las
 * lanza el renderer con `addRing` y `burst`: acá solo va lo que se repinta en cada frame.
 */
import { ease } from '../../sequence/timeline';
import { addCross, addPoint, type DrawTarget } from '../points';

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

/**
 * La cruz blanca del destello: una barra horizontal y una vertical que cruzan la pantalla, más
 * finas y más ralas (tramado) a medida que `u` (0..1) avanza.
 */
export function drawFlashCross(r: FlatTarget, u: number): void {
  'worklet';
  const half = Math.round(2 * (1 - u));
  const sparse = u > 0.5;
  for (let i = -half; i <= half; i++) {
    for (let x = 0; x < r.wCells; x++) {
      if (sparse && (x + i) % 2 !== 0) continue;
      addPoint(r, WHITE, x, r.cy + i, false);
    }
    for (let y = 0; y < r.hCells; y++) {
      if (sparse && (y + i) % 2 !== 0) continue;
      addPoint(r, WHITE, r.cx + i, y, false);
    }
  }
}
