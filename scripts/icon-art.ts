/// <reference types="node" />
import zlib from 'node:zlib';

import { PALETTES } from '../src/visuals/palettes';

/**
 * "Singularidad": un punto blanco y anillos tramados que van del azul cuántico al magenta y a
 * la brasa. Todo se dibuja en celdas de una grilla chica y se escala sin suavizar.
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

export const BACKGROUND_HEX = PALETTES.quantum[0];

const WHITE = rgba(PALETTES.quantum[7]);
const PALE = rgba(PALETTES.quantum[5]);
const SKY = rgba(PALETTES.quantum[4]);
const BLUE = rgba(PALETTES.quantum[3]);
const DEEP = rgba(PALETTES.quantum[2]);
const MAGENTA = rgba(PALETTES.quantum[6]);
const PLUM = rgba(PALETTES.stellar[4]);
const EMBER = rgba(PALETTES.planet[5]);
const RUST = rgba(PALETTES.planet[4]);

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

function setPixel(image: Image, x: number, y: number, color: Rgba): void {
  image.data.set(color, (y * image.width + x) * 4);
}

/**
 * Una onda en expansión. Los radios son fracciones del radio del motivo: la cola se espesa en
 * trama desde `tail` hasta `from`, y de ahí al frente (`to`) es maciza. El borde de afuera es
 * neto y el de adentro se deshace: así los anillos se leen en movimiento y no como una diana.
 */
interface Wave {
  tail: number;
  from: number;
  to: number;
  color: Rgba;
  tailColor: Rgba;
}

const WAVES: readonly Wave[] = [
  { tail: 0.3, from: 0.46, to: 0.54, color: BLUE, tailColor: DEEP },
  { tail: 0.56, from: 0.71, to: 0.77, color: MAGENTA, tailColor: PLUM },
  { tail: 0.79, from: 0.92, to: 1, color: EMBER, tailColor: RUST },
];

const CORE_RADIUS = 0.15;
const GLOW_SOLID = 0.21;
const GLOW_END = 0.34;
/** Largo de los cuatro destellos del punto. */
const SPIKE = 0.4;

/** El destello en cruz: de dos celdas de ancho, porque el centro cae entre celdas. */
function onSpike(dx: number, dy: number, r: number): boolean {
  return r <= SPIKE && Math.min(Math.abs(dx), Math.abs(dy)) < 1;
}

function motifColor(r: number, spike: boolean, threshold: number): Rgba | null {
  if (r <= CORE_RADIUS || (spike && r <= 0.3)) return WHITE;
  if (spike) return PALE;
  if (r <= GLOW_SOLID) return PALE;
  if (r < GLOW_END) {
    const density = (GLOW_END - r) / (GLOW_END - GLOW_SOLID);
    if (density > threshold) return density > 0.5 ? PALE : SKY;
  }
  for (const wave of WAVES) {
    if (r < wave.tail || r > wave.to) continue;
    if (r >= wave.from) return wave.color;
    // Dos escalones parejos (25 % y 50 %): a esta escala una rampa continua se ve como ruido.
    const near = r >= (wave.tail + wave.from) / 2;
    if ((near ? 0.5 : 0.25) > threshold) return near ? wave.color : wave.tailColor;
  }
  return null;
}

/**
 * El motivo en una grilla de `grid` × `grid` celdas, centrado, sobre transparente.
 * `radius` está en celdas: ningún píxel opaco queda más lejos que eso del centro.
 */
export function drawMotif(grid: number, radius: number): Image {
  const image = createImage(grid, grid);
  const center = grid / 2;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const r = Math.hypot(dx, dy) / radius;
      if (r > 1) continue;
      const threshold = (BAYER[y % 4][x % 4] + 0.5) / 16;
      const color = motifColor(r, onSpike(dx, dy, r), threshold);
      if (color) setPixel(image, x, y, color);
    }
  }
  return image;
}

/**
 * Ícono temático de Android: el sistema solo mira el alfa y lo pinta de un color, así que van
 * formas macizas (la trama se volvería una mancha): el punto con sus destellos y dos anillos,
 * el de afuera más fino.
 */
export function drawMonochrome(grid: number, radius: number): Image {
  const image = createImage(grid, grid);
  const center = grid / 2;
  const shapes = [
    [0, 0.22],
    [0.57, 0.71],
    [0.89, 0.98],
  ];
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const r = Math.hypot(dx, dy) / radius;
      if (onSpike(dx, dy, r) || shapes.some(([from, to]) => r >= from && r <= to)) {
        setPixel(image, x, y, WHITE);
      }
    }
  }
  return image;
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
