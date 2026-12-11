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
}

export function createBatches(): Batch[] {
  'worklet';
  const batches: Batch[] = [];
  for (let i = 0; i < BIG * 2; i++) batches.push({ pool: [], used: 0, list: [] });
  return batches;
}

export function addPoint(r: DrawTarget, color: number, x: number, y: number, big: boolean): void {
  'worklet';
  const X = x + (r.cx - x) * r.k;
  const Y = y + (r.cy - y) * r.k;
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
