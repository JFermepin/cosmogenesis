/// <reference types="node" />
import zlib from 'node:zlib';

import { PALETTES } from '../src/visuals/palettes';

/**
 * "Agujero negro": un disco de acreción amarillo y magenta cruza un agujero negro, y la lente
 * gravitacional curva la parte de atrás del disco en un arco sobre él. Todo se dibuja en celdas
 * de una grilla chica y se escala sin suavizar.
 *
 * Las medidas están en celdas y valen para cualquier grilla: el motivo queda centrado y fue
 * diseñado en una de 48 celdas, que es lo que muestra el launcher (los 72 dp centrales del
 * ícono adaptativo). Así, a 48 px reales cada celda es un píxel.
 */

export interface Image {
  width: number;
  height: number;
  /** RGBA, fila por fila. */
  data: Uint8Array;
}

export type Rgba = readonly [number, number, number, number];

export function rgba(hex: string, alpha = 255): Rgba {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

const Q = PALETTES.quantum;
const ST = PALETTES.stellar;

export const BACKGROUND_HEX = Q[0];

/** Grilla en la que se diseñó el motivo: la parte visible del ícono adaptativo. */
export const DESIGN_GRID = 48;
/**
 * Radio de la zona segura en celdas de la grilla de diseño: 33 dp de los 36 visibles. Ningún
 * píxel del motivo pasa de ahí, así ninguna máscara de launcher recorta las puntas del disco.
 */
export const SAFE_RADIUS = (33 / 36) * (DESIGN_GRID / 2);

const INK = '#07020f';
const WHITE = '#ffffff';
const MAGENTA = '#ff4f9a';
const MAGENTA_DARK = '#9c1f5a';
const YELLOW = '#ffd23f';
const TURQUOISE = '#3fe0d0';
const EMBER = '#ff8a5c';
const CREAM = '#fff6c8';

/** Semiejes del disco y radio del agujero. */
const DISK_A = 20.6;
const DISK_B = 4.4;
const HOLE = 7.4;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function createImage(width: number, height: number, fill?: Rgba): Image {
  const data = new Uint8Array(width * height * 4);
  if (fill) for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  return { width, height, data };
}

// --- Capas de celdas: un color hex o vacío ---

type Cell = string | null;

interface Layer {
  size: number;
  cells: Cell[];
}

const layer = (size: number): Layer => ({ size, cells: new Array<Cell>(size * size).fill(null) });

function get(l: Layer, x: number, y: number): Cell {
  return x >= 0 && y >= 0 && x < l.size && y < l.size ? l.cells[y * l.size + x] : null;
}

function set(l: Layer, x: number, y: number, color: Cell): void {
  if (color && x >= 0 && y >= 0 && x < l.size && y < l.size) l.cells[y * l.size + x] = color;
}

const threshold = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

/** Rampa tramada: `t` de 0 a 1 elige entre `colors`, mezclando vecinos con Bayer. */
function ramp(colors: readonly string[], t: number, x: number, y: number): string {
  const p = Math.min(Math.max(t, 0), 1) * (colors.length - 1);
  const i = Math.floor(p);
  if (i >= colors.length - 1) return colors[colors.length - 1];
  return p - i > threshold(x, y) ? colors[i + 1] : colors[i];
}

/** Pinta cada celda según `paint`, que recibe la celda y su centro relativo al del lienzo. */
function fill(l: Layer, paint: (x: number, y: number, dx: number, dy: number) => Cell): void {
  const mid = l.size / 2;
  for (let y = 0; y < l.size; y++) {
    for (let x = 0; x < l.size; x++) set(l, x, y, paint(x, y, x + 0.5 - mid, y + 0.5 - mid));
  }
}

/** Contorno de una celda (4 vecinos) alrededor de lo pintado. */
function outlined(l: Layer, color = INK): Layer {
  const out = { size: l.size, cells: l.cells.slice() };
  for (let y = 0; y < l.size; y++) {
    for (let x = 0; x < l.size; x++) {
      if (get(l, x, y)) continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => get(l, x + dx, y + dy));
      if (near) out.cells[y * l.size + x] = color;
    }
  }
  return out;
}

function over(base: Layer, top: Layer): Layer {
  return { size: base.size, cells: base.cells.map((c, i) => top.cells[i] ?? c) };
}

/** Destello de cuatro puntas, con el centro en la celda (x, y). */
function sparkle(l: Layer, x: number, y: number, arm: number, tip: string): void {
  for (let i = -arm; i <= arm; i++) {
    set(l, x + i, y, Math.abs(i) <= 1 ? WHITE : tip);
    set(l, x, y + i, Math.abs(i) <= 1 ? WHITE : tip);
  }
}

function toImage(l: Layer): Image {
  const image = createImage(l.size, l.size);
  l.cells.forEach((c, i) => {
    if (c) image.data.set(rgba(c), i * 4);
  });
  return image;
}

// --- El fondo ---

/** Generador pseudoaleatorio fijo, para que las estrellas salgan siempre iguales. */
function random(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/**
 * Fondo opaco de `grid` celdas: azul de la era cuántica con un halo cuyo borde va tramado,
 * estrellas sueltas y dos destellos. Lo que cae en la grilla de diseño sale igual en cualquier
 * tamaño; fuera de ella solo se agregan estrellas.
 */
export function drawBackdrop(grid: number): Image {
  const l = layer(grid);
  const half = DESIGN_GRID / 2;
  fill(l, (x, y, dx, dy) => {
    const d = Math.hypot(dx, dy) / half;
    return ramp([Q[0], '#120c34', '#1e1550'], (0.8 - d) / 0.36, x, y);
  });
  const start = Math.floor((grid - DESIGN_GRID) / 2);
  const rand = random(7);
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rand() * DESIGN_GRID);
    const y = Math.floor(rand() * DESIGN_GRID);
    set(l, start + x, start + y, Q[4]);
  }
  const extra = Math.floor((grid * grid - DESIGN_GRID * DESIGN_GRID) / 180);
  for (let i = 0; i < extra; i++) {
    const x = Math.floor(rand() * grid);
    const y = Math.floor(rand() * grid);
    const inside = [x, y].every((v) => v >= start && v < start + DESIGN_GRID);
    if (!inside) set(l, x, y, Q[4]);
  }
  sparkle(l, start + 40, start + 9, 2, TURQUOISE);
  sparkle(l, start + 8, start + 38, 2, Q[5]);
  return toImage(l);
}

// --- El motivo ---

/** Color del disco en (dx, dy), o null si cae afuera o donde el agujero lo tapa. */
function diskColor(dx: number, dy: number, x: number, y: number): Cell {
  const rho = Math.hypot(dx / DISK_A, dy / DISK_B);
  if (rho > 1) return null;
  if (Math.abs(dx) < HOLE + 1.5 && Math.abs(dy) < 2.2 && dy < 0) return null;
  // Doppler: el lado izquierdo se acerca y brilla más.
  const t = 1 - Math.abs(dx) / DISK_A - (dx / DISK_A) * 0.35 - rho * 0.2;
  return ramp([ST[3], MAGENTA, EMBER, YELLOW, CREAM, WHITE], t, x, y);
}

function motifLayer(grid: number): Layer {
  // La parte de atrás del disco, curvada por la lente en un arco sobre el agujero.
  const halo = layer(grid);
  fill(halo, (x, y, dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d < HOLE) return null;
    const outer = 15.5 - 6.5 * Math.max(0, dy / d);
    if (d > outer) return null;
    const t = 1 - (d - HOLE) / (outer - HOLE);
    return ramp([MAGENTA_DARK, MAGENTA, EMBER, YELLOW, CREAM], t * 1.15 + 0.05, x, y);
  });
  let l = outlined(halo);
  const back = layer(grid);
  fill(back, (x, y, dx, dy) => (dy < 0 ? diskColor(dx, dy, x, y) : null));
  l = over(l, back);
  // El agujero, con el anillo de fotones arriba.
  const core = layer(grid);
  fill(core, (_x, _y, dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d > HOLE) return null;
    return d > HOLE - 1.1 && dy < 0 ? WHITE : INK;
  });
  l = over(l, core);
  const front = layer(grid);
  fill(front, (x, y, dx, dy) => (dy >= 0 ? diskColor(dx, dy, x, y) : null));
  return over(l, outlined(front));
}

/** El agujero negro sobre transparente, centrado en una grilla de `grid` celdas. */
export function drawMotif(grid: number): Image {
  return toImage(motifLayer(grid));
}

/**
 * Ícono temático de Android: el sistema solo mira el alfa y lo pinta de un color, así que el
 * dibujo es de líneas y no de rellenos: el agujero queda hueco, rodeado por el anillo de fotones
 * y el arco de la lente, y el disco lo cruza por delante separado por una celda vacía.
 */
export function drawMonochrome(grid: number): Image {
  const shape = layer(grid);
  fill(shape, (_x, _y, dx, dy) => {
    const d = Math.hypot(dx, dy);
    const ring = d >= HOLE + 0.6 && d <= HOLE + 3.4;
    const arc = d >= HOLE + 5 && d <= 15.5 - 6.5 * Math.max(0, dy / d) && dy < -1;
    return ring || arc ? WHITE : null;
  });
  const disk = layer(grid);
  fill(disk, (_x, _y, dx, dy) => {
    if (Math.hypot(dx / DISK_A, dy / DISK_B) > 1) return null;
    return dy >= 0 || Math.abs(dx) > HOLE + 4.4 ? WHITE : null;
  });
  const gap = outlined(disk, INK);
  const image = createImage(grid, grid);
  shape.cells.forEach((c, i) => {
    const cell = disk.cells[i] ?? (gap.cells[i] ? null : c);
    if (cell) image.data.set(rgba(WHITE), i * 4);
  });
  return image;
}

/** Compone `top` sobre `base` (misma medida). */
export function composite(base: Image, top: Image): Image {
  const out = createImage(base.width, base.height);
  for (let i = 0; i < out.data.length; i += 4) {
    const a = top.data[i + 3] / 255;
    for (let c = 0; c < 3; c++) out.data[i + c] = top.data[i + c] * a + base.data[i + c] * (1 - a);
    out.data[i + 3] = Math.max(base.data[i + 3], top.data[i + 3]);
  }
  return out;
}

/** Copia `source` agrandado `cell` veces (sin suavizar) al centro de un lienzo de `size`. */
export function upscaleOnCanvas(source: Image, cell: number, size: number, fill?: Rgba): Image {
  const canvas = createImage(size, size, fill);
  const offset = Math.floor((size - source.width * cell) / 2);
  for (let y = 0; y < source.height * cell; y++) {
    for (let x = 0; x < source.width * cell; x++) {
      const i = (Math.floor(y / cell) * source.width + Math.floor(x / cell)) * 4;
      if (source.data[i + 3] === 0) continue;
      const cx = x + offset;
      const cy = y + offset;
      if (cx < 0 || cy < 0 || cx >= size || cy >= size) continue;
      canvas.data.set(source.data.subarray(i, i + 4), (cy * size + cx) * 4);
    }
  }
  return canvas;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
}

/** PNG de 8 bits. Con `opaque` se guarda sin canal alfa (lo pide el ícono de las tiendas). */
export function encodePng(image: Image, { opaque = false } = {}): Buffer {
  const channels = opaque ? 3 : 4;
  const stride = image.width * channels + 1;
  const raw = Buffer.alloc(stride * image.height);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const i = (y * image.width + x) * 4;
      raw.set(image.data.subarray(i, i + channels), y * stride + 1 + x * channels);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8;
  header[9] = opaque ? 2 : 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}
