/**
 * Puntos por lotes de color: lo que comparten el renderer y los módulos de dibujo de secuencias y
 * capas. Todo son worklets: un worklet solo puede llamar a funciones con `'worklet'` o definidas
 * más arriba. Los lotes 0..8 son puntos de 1 celda y los 9..17 los mismos colores de 2 × 2.
 */
import { PointMode, type SkCanvas, type SkColor, type SkPaint } from '@shopify/react-native-skia';

/** Los lotes 9..17 son los mismos colores en puntos de 2 × 2 celdas. */
export const BIG = 9;

export interface Batch {
  pool: { x: number; y: number }[];
  used: number;
  list: { x: number; y: number }[];
}

/** Lo mínimo del renderer que necesitan las funciones de dibujo de puntos. */
export interface DrawTarget {
  pointPaint: SkPaint;
  batches: Batch[];
  /** Tamaño de una celda en dp. */
  cell: number;
  /** Centro de la zona, en celdas, y caída al centro del crunch (0..1). */
  cx: number;
  cy: number;
  k: number;
  /** Giro (rad) con que la caída del Big Crunch arrastra todo en espiral; falta o 0 = caída recta. */
  twist?: number;
}

export function createBatches(): Batch[] {
  'worklet';
  const batches: Batch[] = [];
  for (let i = 0; i < BIG * 2; i++) batches.push({ pool: [], used: 0, list: [] });
  return batches;
}

/** Un punto en (X, Y) tal cual (celdas), sin la caída del crunch: ya viene calculado. */
export function addPlainPoint(
  r: DrawTarget,
  color: number,
  X: number,
  Y: number,
  big: boolean,
): void {
  'worklet';
  const batch = r.batches[color + (big ? BIG : 0)];
  let point = batch.pool[batch.used];
  if (point === undefined) {
    point = { x: 0, y: 0 };
    batch.pool.push(point);
  }
  // Un punto de 1 celda se centra en la celda; uno de 2 × 2, en la esquina compartida.
  const offset = big ? 1 : 0.5;
  point.x = (Math.round(X) + offset) * r.cell;
  point.y = (Math.round(Y) + offset) * r.cell;
  batch.used++;
}

export function addPoint(r: DrawTarget, color: number, x: number, y: number, big: boolean): void {
  'worklet';
  const twist = r.twist;
  if (twist === undefined || twist === 0) {
    addPlainPoint(r, color, x + (r.cx - x) * r.k, y + (r.cy - y) * r.k, big);
    return;
  }
  // La caída con giro: el punto se acerca al centro (1 - k) y gira `twist` radianes alrededor de él.
  const dx = (x - r.cx) * (1 - r.k);
  const dy = (y - r.cy) * (1 - r.k);
  const c = Math.cos(twist);
  const s = Math.sin(twist);
  addPlainPoint(r, color, r.cx + dx * c - dy * s, r.cy + dx * s + dy * c, big);
}

export function addCross(r: DrawTarget, color: number, x: number, y: number, arm: number): void {
  'worklet';
  for (let i = -arm; i <= arm; i++) {
    addPoint(r, color, x + i, y, false);
    if (i !== 0) addPoint(r, color, x, y + i, false);
  }
}

export function flushBatches(r: DrawTarget, canvas: SkCanvas, colors: SkColor[]): void {
  'worklet';
  for (let i = 0; i < r.batches.length; i++) {
    const batch = r.batches[i];
    if (batch.used === 0) continue;
    batch.list.length = 0;
    for (let j = 0; j < batch.used; j++) batch.list.push(batch.pool[j]);
    r.pointPaint.setColor(colors[i % BIG]);
    r.pointPaint.setStrokeWidth(i >= BIG ? r.cell * 2 : r.cell);
    canvas.drawPoints(PointMode.Points, batch.list, r.pointPaint);
    batch.used = 0;
  }
}

export function discardBatches(r: DrawTarget): void {
  'worklet';
  for (let i = 0; i < r.batches.length; i++) r.batches[i].used = 0;
}
