/// <reference types="node" />
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PALETTES } from '../src/visuals/palettes';
import { type Image, createImage, encodePng, rgba } from './icon-art';

/**
 * Ocho conceptos de ícono (A–H) para elegir. Cada uno se dibuja en una grilla de 48 × 48 celdas
 * que equivale a lo que muestra el launcher (los 72 dp centrales del ícono adaptativo): a 48 px
 * reales cada celda es un píxel. El motivo queda dentro de un radio de 22 celdas, la zona segura
 * de 66 dp. Uso: npx tsx scripts/icon-options.ts
 */
const OUT = fileURLToPath(
  new URL('../docs/superpowers/specs/prototipos/2026-12-07-icono-opciones.png', import.meta.url),
);

const N = 48;
const MID = N / 2;

type Cell = string | null;
type Layer = Cell[];

const Q = PALETTES.quantum;
const NU = PALETTES.nucleosynthesis;
const ST = PALETTES.stellar;
const PL = PALETTES.planet;

const INK = '#07020f';
const WHITE = '#ffffff';
const MAGENTA = '#ff4f9a';
const MAGENTA_DARK = '#9c1f5a';
const YELLOW = '#ffd23f';
const TURQUOISE = '#3fe0d0';
const CARD_EDGE = '#7a3ea0';
const MUTED = '#4f2a6e';

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

// --- Herramientas de dibujo en celdas ---

const layer = (): Layer => new Array<Cell>(N * N).fill(null);
const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;
const get = (l: Layer, x: number, y: number): Cell => (inGrid(x, y) ? l[y * N + x] : null);

function set(l: Layer, x: number, y: number, color: Cell): void {
  if (inGrid(x, y) && color) l[y * N + x] = color;
}

const threshold = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

/** Rampa tramada: `t` de 0 a 1 elige entre `colors`, mezclando vecinos con Bayer. */
function ramp(colors: readonly string[], t: number, x: number, y: number): string {
  const p = Math.min(Math.max(t, 0), 1) * (colors.length - 1);
  const i = Math.floor(p);
  if (i >= colors.length - 1) return colors[colors.length - 1];
  return p - i > threshold(x, y) ? colors[i + 1] : colors[i];
}

/** Pinta cada celda cuyo centro cumple `paint` (que devuelve el color o null). */
function fill(l: Layer, paint: (x: number, y: number, cx: number, cy: number) => Cell): void {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) set(l, x, y, paint(x, y, x + 0.5, y + 0.5));
}

/** Contorno de 1 celda alrededor de lo pintado (4 vecinos, o 8 con `corners`). */
function outlined(l: Layer, color = INK, corners = false): Layer {
  const out = l.slice();
  const near = corners
    ? [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]
    : [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (get(l, x, y)) continue;
      if (near.some(([dx, dy]) => get(l, x + dx, y + dy))) out[y * N + x] = color;
    }
  }
  return out;
}

function over(base: Layer, top: Layer): Layer {
  return base.map((c, i) => top[i] ?? c);
}

/** Sprite a mano: cada carácter es una celda; '.' y ' ' quedan vacíos. */
function sprite(
  l: Layer,
  rows: readonly string[],
  x0: number,
  y0: number,
  key: Record<string, string>,
): void {
  rows.forEach((row, y) => [...row].forEach((ch, x) => set(l, x0 + x, y0 + y, key[ch] ?? null)));
}

/** Luz de una esfera desde arriba a la izquierda: 0 (sombra) a 1 (brillo). */
function sphere(cx: number, cy: number, r: number, px: number, py: number): number | null {
  const nx = (px - cx) / r;
  const ny = (py - cy) / r;
  const d = nx * nx + ny * ny;
  if (d > 1) return null;
  const nz = Math.sqrt(1 - d);
  const lx = -0.55;
  const ly = -0.6;
  const lz = 0.58;
  return Math.max(0, nx * lx + ny * ly + nz * lz);
}

/** Destello de cuatro puntas, como cruz con centro. */
function sparkle(l: Layer, x: number, y: number, arm: number, tip: string, core = WHITE): void {
  for (let i = -arm; i <= arm; i++) {
    set(l, x + i, y, Math.abs(i) <= 1 ? core : tip);
    set(l, x, y + i, Math.abs(i) <= 1 ? core : tip);
  }
}

/**
 * Fondo: color plano con un halo detrás del motivo; solo el borde del halo va tramado, así la
 * trama se lee como estilo y no como ruido. Unas pocas estrellas.
 */
function backdrop(colors: readonly string[], stars: string, seed = 1, halo = 0.62): Layer {
  const l = layer();
  fill(l, (x, y, cx, cy) => {
    const d = Math.hypot(cx - MID, cy - MID) / MID;
    const t = (halo + 0.18 - d) / 0.36;
    return ramp(colors, t, x, y);
  });
  let s = seed * 9301 + 49297;
  const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rand() * N);
    const y = Math.floor(rand() * N);
    set(l, x, y, stars);
  }
  return l;
}

/** Línea de una celda de ancho (Bresenham). */
function line(l: Layer, x0: number, y0: number, x1: number, y1: number, color: string): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    set(l, x0, y0, color);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Coordenadas en el marco de una elipse rotada `angle` radianes. */
function rotate(px: number, py: number, cx: number, cy: number, angle: number): [number, number] {
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [dx * c + dy * s, -dx * s + dy * c];
}

// --- A: Singu, la singularidad con cara ---

function drawMascot(): Layer {
  let l = backdrop([Q[0], Q[1], Q[2]], Q[4], 3);
  const cx = 24;
  const cy = 25;
  const r = 14.2;
  const tilt = -0.42;
  const orbit = (part: 'back' | 'front') => {
    const o = layer();
    fill(o, (_x, _y, px, py) => {
      const [u, v] = rotate(px, py, cx, cy, tilt);
      const rho = Math.hypot(u / 21, v / 6.2);
      if (rho < 0.9 || rho > 1.04) return null;
      const front = v > 0;
      if ((part === 'front') !== front) return null;
      return part === 'front' ? TURQUOISE : '#1f8f8a';
    });
    return o;
  };
  l = over(l, orbit('back'));
  const body = layer();
  fill(body, (x, y, px, py) => {
    const light = sphere(cx, cy, r, px, py);
    if (light === null) return null;
    return ramp(['#3a0a24', MAGENTA_DARK, '#d8327a', MAGENTA, '#ff9cc8'], light * 1.12, x, y);
  });
  // Brillo especular y reflejo azul abajo a la derecha.
  sprite(body, ['.ww', 'www', 'ww.'], 15, 15, { w: WHITE });
  fill(body, (x, y, px, py) => {
    const d = Math.hypot(px - cx, py - cy);
    const a = Math.atan2(py - cy, px - cx);
    if (d > r - 1.6 && d <= r && a > 0.2 && a < 1.6 && get(body, x, y)) return '#7a5cff';
    return null;
  });
  l = over(l, outlined(body));
  // Cara: ojos grandes con brillo, cachetes y boca abierta.
  const face = { k: INK, w: WHITE, p: '#ffb3d4', r: '#e0285f' };
  const eye = ['.kk.', 'kwkk', 'kkkk', 'kkkk', '.kk.'];
  sprite(l, eye, 17, 20, face);
  sprite(l, eye, 27, 20, face);
  sprite(l, ['pp'], 15, 26, face);
  sprite(l, ['pp'], 31, 26, face);
  sprite(l, ['kkkkk', 'krrrk', '.kkk.'], 22, 27, face);
  l = over(l, orbit('front'));
  // El electrón.
  const e = layer();
  fill(e, (x, y, px, py) => {
    const light = sphere(39.5, 33.5, 3.2, px, py);
    return light === null ? null : ramp(['#1f8f8a', TURQUOISE, '#c8fff8'], light * 1.2, x, y);
  });
  l = over(l, outlined(e));
  sparkle(l, 10, 11, 3, YELLOW);
  sparkle(l, 37, 9, 2, Q[5]);
  return l;
}

// --- B: el planeta con anillos ---

function drawRingedPlanet(): Layer {
  let l = backdrop([ST[0], ST[1], ST[2]], ST[5], 5);
  const cx = 24;
  const cy = 24.5;
  const r = 12.4;
  const tilt = -0.42;
  const ringColor = (px: number, py: number, front: boolean): Cell => {
    const [u, v] = rotate(px, py, cx, cy, tilt);
    if (front !== v > 0) return null;
    const rho = Math.hypot(u / 22, v / 6.6);
    if (rho > 1 || rho < 0.68) return null;
    if (rho > 0.83 && rho < 0.88) return null;
    if (rho >= 0.88) return front ? YELLOW : '#a8801a';
    return front ? MAGENTA : MAGENTA_DARK;
  };
  const back = layer();
  fill(back, (_x, _y, px, py) => ringColor(px, py, false));
  l = over(l, outlined(back));
  // Un mundo con océanos y continentes: la última era del juego.
  const planet = layer();
  fill(planet, (x, y, px, py) => {
    const light = sphere(cx, cy, r, px, py);
    if (light === null) return null;
    const nx = (px - cx) / r;
    const ny = (py - cy) / r;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const v =
      Math.sin(3.4 * nx + 2.2 * nz + 0.4) * Math.cos(2.9 * ny - 1.3 * nx + 0.3) +
      0.45 * Math.sin(6.5 * nz + 4.8 * ny + 1);
    const t = light * 1.15;
    if (v > 0.32) return ramp([PL[3], PL[4], PL[5], NU[5]], t, x, y);
    return ramp([Q[1], Q[2], Q[3], Q[4]], t, x, y);
  });
  // Borde de atmósfera del lado iluminado.
  fill(planet, (x, y, px, py) => {
    const d = Math.hypot(px - cx, py - cy);
    return d > r - 1 && d <= r && px - cx + (py - cy) < -4 && get(planet, x, y) ? TURQUOISE : null;
  });
  l = over(l, outlined(planet));
  const front = layer();
  fill(front, (_x, _y, px, py) => ringColor(px, py, true));
  l = over(l, outlined(front));
  // Una luna.
  const moon = layer();
  fill(moon, (x, y, px, py) => {
    const light = sphere(38.5, 11.5, 2.8, px, py);
    return light === null ? null : ramp([Q[3], Q[5], WHITE], light * 1.3, x, y);
  });
  l = over(l, outlined(moon));
  sparkle(l, 9, 10, 2, TURQUOISE);
  sparkle(l, 39, 39, 2, ST[5]);
  return l;
}

// --- C: el agujero negro con disco de acreción ---

function drawBlackHole(): Layer {
  let l = backdrop([Q[0], '#120c34', '#1e1550'], Q[4], 7);
  const cx = 24;
  const cy = 24;
  const hole = 7.4;
  const disk = (px: number, py: number, x: number, y: number): Cell => {
    const dx = px - cx;
    const dy = py - cy;
    const rho = Math.hypot(dx / 22, dy / 4.6);
    if (rho > 1) return null;
    const inner = Math.abs(dx) / 22;
    if (Math.abs(dx) < hole + 1.5 && Math.abs(dy) < 2.2 && dy < 0) return null;
    // Doppler: el lado izquierdo se acerca y brilla más.
    const doppler = -dx / 22;
    const t = 1 - inner + doppler * 0.35 - rho * 0.2;
    return ramp([ST[3], MAGENTA, '#ff8a5c', YELLOW, '#fff6c8', WHITE], t, x, y);
  };
  // El disco de atrás, curvado por la lente sobre el agujero.
  const halo = layer();
  fill(halo, (x, y, px, py) => {
    const d = Math.hypot(px - cx, py - cy);
    const ny = (py - cy) / d;
    const outer = 15.5 - 6.5 * Math.max(0, ny);
    if (d < hole || d > outer) return null;
    const t = 1 - (d - hole) / (outer - hole);
    return ramp([MAGENTA_DARK, MAGENTA, '#ff8a5c', YELLOW, '#fff6c8'], t * 1.15 + 0.05, x, y);
  });
  l = over(l, outlined(halo));
  const back = layer();
  fill(back, (x, y, px, py) => (py < cy ? disk(px, py, x, y) : null));
  l = over(l, back);
  const core = layer();
  fill(core, (_x, _y, px, py) => (Math.hypot(px - cx, py - cy) <= hole ? INK : null));
  fill(core, (_x, _y, px, py) => {
    const d = Math.hypot(px - cx, py - cy);
    return d > hole - 1.1 && d <= hole && py < cy ? WHITE : null;
  });
  l = over(l, core);
  const front = layer();
  fill(front, (x, y, px, py) => (py >= cy ? disk(px, py, x, y) : null));
  l = over(l, outlined(front));
  sparkle(l, 40, 9, 2, TURQUOISE);
  sparkle(l, 8, 38, 2, Q[5]);
  return l;
}

// --- D: el Big Bang que revienta la pantalla CRT ---

function drawCrtBang(): Layer {
  let l = backdrop([Q[0], Q[1], Q[2]], Q[4], 11);
  const rounded = (
    px: number,
    py: number,
    [x0, y0, x1, y1]: readonly number[],
    rr: number,
  ): boolean => {
    const qx = Math.max(x0 + rr - px, 0, px - (x1 - rr));
    const qy = Math.max(y0 + rr - py, 0, py - (y1 - rr));
    return px >= x0 && px <= x1 && py >= y0 && py <= y1 && qx * qx + qy * qy <= rr * rr;
  };
  const body = [5, 16, 43, 40];
  const bezel = [8.5, 19.5, 33.5, 37.5];
  const glass = [9.5, 20.5, 32.5, 36.5];
  const tv = layer();
  fill(tv, (x, y, px, py) => {
    if (!rounded(px, py, body, 5)) return null;
    const t = 1.05 - ((px - body[0]) / 38) * 0.45 - ((py - body[1]) / 24) * 0.6;
    return ramp([MUTED, CARD_EDGE, '#a565d0', '#d3a6f0'], t, x, y);
  });
  sprite(tv, ['ddd', 'ddd'], 9, 40, { d: MUTED });
  sprite(tv, ['ddd', 'ddd'], 36, 40, { d: MUTED });
  line(tv, 22, 15, 16, 8, '#d3a6f0');
  line(tv, 26, 15, 32, 8, '#d3a6f0');
  l = over(l, outlined(tv, INK));
  sprite(l, ['.k.', 'kyk', '.k.'], 15, 6, { k: INK, y: YELLOW });
  sprite(l, ['.k.', 'ktk', '.k.'], 31, 6, { k: INK, t: TURQUOISE });
  // Pantalla: marco hundido y vidrio con líneas de barrido.
  fill(l, (_x, _y, px, py) => (rounded(px, py, bezel, 4) ? INK : null));
  fill(l, (x, y, px, py) => {
    if (!rounded(px, py, glass, 3)) return null;
    const d = Math.hypot(px - 21, py - 28.5) / 13;
    return ramp([Q[1], Q[2], ST[3], MAGENTA_DARK], (1 - d) * 1.2 - (y % 2) * 0.25, x, y);
  });
  // Panel: perillas y rejilla del parlante.
  sprite(
    l,
    [
      '.kk.',
      'kyyk',
      'kyyk',
      '.kk.',
      '....',
      '.kk.',
      'kttk',
      'kttk',
      '.kk.',
      '....',
      'kkkk',
      '....',
      'kkkk',
      '....',
      'kkkk',
    ],
    36,
    21,
    { k: INK, y: YELLOW, t: TURQUOISE },
  );
  // La explosión nace en la pantalla y la desborda.
  const burst = layer();
  const bx = 21;
  const by = 28.5;
  fill(burst, (x, y, px, py) => {
    const dx = px - bx;
    const dy = py - by;
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const k = Math.abs(Math.cos(a * 4 + 0.4));
    const long = Math.abs(Math.cos(a * 2 + 0.8)) > 0.92 ? 1.35 : 1;
    const reach = (3.6 + k ** 4 * 11.5) * long;
    if (d > reach) return null;
    return ramp([MAGENTA, '#ff8a5c', YELLOW, WHITE], (1 - d / reach) * 1.7 + 0.05, x, y);
  });
  l = over(l, outlined(burst, INK));
  sprite(l, ['y'], 4, 12, { y: YELLOW });
  sprite(l, ['m'], 43, 13, { m: MAGENTA });
  sprite(l, ['w'], 40, 4, { w: WHITE });
  return l;
}

// --- E: la galaxia espiral ---

function drawGalaxy(): Layer {
  let l = backdrop([Q[0], '#120a30', ST[1]], Q[4], 13);
  const cx = 24;
  const cy = 24;
  const squash = 0.78;
  const g = layer();
  fill(g, (x, y, px, py) => {
    const [u, v] = rotate(px, py, cx, cy, -0.5);
    const vx = u;
    const vy = v / squash;
    const r = Math.hypot(vx, vy);
    if (r > 21.5) return null;
    const theta = Math.atan2(vy, vx);
    const phase = theta - Math.log(Math.max(r, 1) / 3) * 2.1;
    const arm = Math.cos(2 * phase);
    const armWidth = 0.35 + (r / 21.5) * 0.2;
    const onArm = arm > 1 - armWidth * 2 ? (arm - (1 - armWidth * 2)) / (armWidth * 2) : 0;
    const fade = 1 - r / 21.5;
    const core = Math.max(0, 1 - r / 7);
    const v2 = Math.max(core * 1.3, onArm * (0.35 + fade * 0.8));
    if (v2 < 0.12) return null;
    return ramp([ST[3], ST[4], MAGENTA, '#ff9cc8', YELLOW, '#fff6c8', WHITE], v2, x, y);
  });
  l = over(l, g);
  sparkle(l, 24, 24, 3, YELLOW);
  sparkle(l, 9, 9, 2, TURQUOISE);
  sparkle(l, 40, 40, 2, TURQUOISE);
  return l;
}

// --- F: la mano que toca la primera chispa ---

function drawTap(): Layer {
  let l = backdrop([Q[0], Q[1], Q[2]], Q[4], 17);
  const sx = 18;
  const sy = 16;
  // Onda del toque.
  fill(l, (x, y, px, py) => {
    const d = Math.hypot(px - sx - 0.5, py - sy - 0.5);
    return d > 12.2 && d < 13.4 && threshold(x, y) < 0.75 ? TURQUOISE : null;
  });
  const spark = layer();
  fill(spark, (x, y, px, py) => {
    const dx = Math.abs(px - sx - 0.5);
    const dy = Math.abs(py - sy - 0.5);
    // Estrella de cuatro puntas: |x|^0.5 + |y|^0.5 <= R^0.5.
    const s = Math.sqrt(dx) + Math.sqrt(dy);
    if (s > Math.sqrt(10.5)) return null;
    const t = 1 - s / Math.sqrt(10.5);
    return ramp([MAGENTA, '#ff8a5c', YELLOW, WHITE], t * 2.2 + 0.1, x, y);
  });
  l = over(l, outlined(spark));
  // Mano de cursor, con puño magenta.
  const hand = [
    '.....kkk..........',
    '....kwwwk.........',
    '....kwwwk.........',
    '....kwwgk.........',
    '....kwwgk.........',
    '....kwwgkkk.......',
    '....kwwgkwgkkk....',
    '....kwwgkwgkwgkk..',
    '.kk.kwwgkwgkwgkwk.',
    'kwwkkwwwwwgkwgkwgk',
    'kwwgkwwwwwwwwgkwgk',
    '.kwwgwwwwwwwwwwwgk',
    '..kwwwwwwwwwwwwwgk',
    '..kwwwwwwwwwwwwggk',
    '...kwwwwwwwwwwwgk.',
    '....kwwwwwwwwwggk.',
    '.....kwwwwwwwwgk..',
    '.....kmmmmmmmmMk..',
    '.....kmmmmmmmmMk..',
    '.....kkkkkkkkkkk..',
  ];
  sprite(l, hand, 14, 23, { k: INK, w: WHITE, g: Q[4], m: MAGENTA, M: MAGENTA_DARK });
  // Líneas de impacto.
  sprite(l, ['t'], 31, 8, { t: YELLOW });
  sprite(l, ['t'], 32, 7, { t: YELLOW });
  sprite(l, ['t'], 6, 25, { t: YELLOW });
  sprite(l, ['t'], 5, 26, { t: YELLOW });
  return l;
}

// --- G: el huevo cósmico que se rompe ---

function drawEgg(): Layer {
  let l = backdrop([Q[0], ST[1], ST[2]], ST[5], 19);
  const cx = 24;
  const cy = 26;
  const a = 11.5;
  const b = 15.5;
  const eggAt = (px: number, py: number) => {
    const ny = (py - cy) / b;
    const w = 1 + 0.18 * ny;
    const nx = (px - cx) / (a * w);
    return nx * nx + ny * ny <= 1;
  };
  // Rayos que se escapan por la grieta hacia arriba, detrás del huevo.
  const rays = layer();
  fill(rays, (x, y, px, py) => {
    const dx = px - cx;
    const dy = py - 23;
    const d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (ang > 0.25 || ang < -Math.PI - 0.25 || d > 23) return null;
    if (ang > -0.1 && ang < 0.25 && dx < 0) return null;
    if (Math.cos(ang * 9 + 0.5) < 0.7) return null;
    return ramp([ST[3], MAGENTA, YELLOW, '#fff6c8'], (1 - d / 23) * 2.4, x, y);
  });
  l = over(l, rays);
  // Cáscara color crema con pintas de los colores de la interfaz.
  const egg = layer();
  fill(egg, (x, y, px, py) => {
    if (!eggAt(px, py)) return null;
    const light = sphere(cx - 1, cy - 1, b * 0.95, px, py) ?? 0;
    return ramp([NU[2], NU[3], NU[4], NU[5], NU[7]], light * 1.3, x, y);
  });
  sprite(egg, ['tt', 'tt'], 28, 33, { t: TURQUOISE });
  sprite(egg, ['.m', 'mm'], 17, 34, { m: MAGENTA });
  sprite(egg, ['t'], 23, 38, { t: TURQUOISE });
  sprite(egg, ['m'], 31, 28, { m: MAGENTA });
  l = over(l, outlined(egg));
  // La grieta encendida, irregular, de lado a lado.
  const crack = [
    [12, 24],
    [15, 21],
    [17, 25],
    [21, 20],
    [24, 24],
    [27, 19],
    [30, 24],
    [33, 21],
    [36, 24],
  ];
  const core = layer();
  for (let i = 0; i + 1 < crack.length; i++) {
    const [x0, y0] = crack[i];
    const [x1, y1] = crack[i + 1];
    line(core, x0, y0, x1, y1, WHITE);
  }
  const glow = over(outlined(core, YELLOW), core);
  const shade = outlined(glow, INK);
  fill(l, (x, y) => (get(egg, x, y) ? get(shade, x, y) : null));
  // Una esquirla que salta.
  sprite(l, ['.kk.', 'kwyk', 'kyk.', '.k..'], 36, 11, { k: INK, y: NU[5], w: NU[7] });
  sparkle(l, 41, 34, 2, YELLOW);
  sparkle(l, 7, 36, 2, TURQUOISE);
  return l;
}

// --- H: la "C" hecha de cometa ---

function drawCometC(): Layer {
  let l = backdrop([Q[0], Q[1], ST[1]], Q[4], 23);
  const cx = 24.5;
  const cy = 24;
  const mid = 14;
  const start = 0.85; // ángulo de la cabeza (arriba a la derecha), en sentido antihorario
  const sweep = 4.4;
  const c = layer();
  fill(c, (x, y, px, py) => {
    const dx = px - cx;
    const dy = cy - py;
    const d = Math.hypot(dx, dy);
    let a = Math.atan2(dy, dx) - start;
    while (a < 0) a += Math.PI * 2;
    if (a > sweep) return null;
    const s = a / sweep; // 0 en la cabeza, 1 en la punta de la cola
    const half = 4.6 * (1 - s) + 1.1;
    if (Math.abs(d - mid) > half) return null;
    const edge = 1 - Math.abs(d - mid) / half;
    const t = (1 - s) * 0.85 + edge * 0.25;
    if (s > 0.7 && threshold(x, y) > (1 - s) * 3.3) return null;
    return ramp([Q[2], ST[3], MAGENTA, '#ff9cc8', TURQUOISE, '#c8fff8'], t, x, y);
  });
  l = over(l, outlined(c));
  const hx = cx + Math.cos(start) * mid;
  const hy = cy - Math.sin(start) * mid;
  const head = layer();
  fill(head, (x, y, px, py) => {
    const light = sphere(hx, hy, 5.4, px, py);
    return light === null ? null : ramp([TURQUOISE, '#c8fff8', WHITE], light * 1.6, x, y);
  });
  l = over(l, outlined(head));
  sparkle(l, Math.floor(hx) + 6, Math.floor(hy) - 6, 2, YELLOW);
  sparkle(l, 36, 38, 2, Q[5]);
  return l;
}

const OPTIONS: [string, () => Layer][] = [
  ['A', drawMascot],
  ['B', drawRingedPlanet],
  ['C', drawBlackHole],
  ['D', drawCrtBang],
  ['E', drawGalaxy],
  ['F', drawTap],
  ['G', drawEgg],
  ['H', drawCometC],
];

// --- Hoja de comparación ---

function toImage(l: Layer): Image {
  const image = createImage(N, N);
  l.forEach((c, i) => image.data.set(rgba(c ?? Q[0]), i * 4));
  return image;
}

/** Dibuja `source` escalado sin suavizar a `size`, recortado por `inside` (borde suavizado). */
function place(
  sheet: Image,
  source: Image,
  x: number,
  y: number,
  size: number,
  inside: (u: number, v: number) => boolean = () => true,
): void {
  const samples = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let hits = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = ((px + (sx + 0.5) / samples) / size) * 2 - 1;
          const v = ((py + (sy + 0.5) / samples) / size) * 2 - 1;
          if (inside(u, v)) hits++;
        }
      }
      if (!hits) continue;
      const cover = hits / (samples * samples);
      const i =
        (Math.floor((py / size) * source.height) * source.width +
          Math.floor((px / size) * source.width)) *
        4;
      const at = ((y + py) * sheet.width + (x + px)) * 4;
      for (let c = 0; c < 3; c++) {
        sheet.data[at + c] = source.data[i + c] * cover + sheet.data[at + c] * (1 - cover);
      }
    }
  }
}

function rect(sheet: Image, x: number, y: number, w: number, h: number, hex: string): void {
  const color = rgba(hex);
  for (let py = y; py < y + h; py++)
    for (let px = x; px < x + w; px++) sheet.data.set(color, (py * sheet.width + px) * 4);
}

const LETTERS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
};

function letter(sheet: Image, ch: string, x: number, y: number, scale: number): void {
  LETTERS[ch].forEach((row, ry) =>
    [...row].forEach((c, rx) => {
      if (c !== '#') return;
      rect(sheet, x + rx * scale + 3, y + ry * scale + 3, scale, scale, INK);
      rect(sheet, x + rx * scale, y + ry * scale, scale, scale, YELLOW);
    }),
  );
}

const circle = (u: number, v: number) => u * u + v * v <= 1;
const squircle = (u: number, v: number) => u ** 4 + v ** 4 <= 1;

const BIG = 288;
const MEDIUM = 168;
const COLUMN = 700;
const ROW = 340;
const sheet = createImage(COLUMN * 2 + 20, ROW * 4 + 20, rgba('#2b2635'));

OPTIONS.forEach(([name, draw], index) => {
  const art = toImage(draw());
  const x0 = 20 + (index % 2) * COLUMN;
  const y0 = 20 + Math.floor(index / 2) * ROW;
  rect(sheet, x0, y0, COLUMN - 20, ROW - 20, '#3a3446');
  letter(sheet, name, x0 + 16, y0 + 16, 8);
  place(sheet, art, x0 + 76, y0 + 16, BIG, circle);
  place(sheet, art, x0 + 384, y0 + 16, MEDIUM, squircle);
  // 48 px reales sobre un fondo claro y uno oscuro, como en distintos fondos de pantalla.
  rect(sheet, x0 + 384, y0 + 204, 80, 80, '#c9c4d6');
  place(sheet, art, x0 + 400, y0 + 220, 48, circle);
  rect(sheet, x0 + 472, y0 + 204, 80, 80, '#121018');
  place(sheet, art, x0 + 488, y0 + 220, 48, circle);
  rect(sheet, x0 + 560, y0 + 204, 80, 80, '#5d6b8a');
  place(sheet, art, x0 + 576, y0 + 220, 48, squircle);
});

fs.writeFileSync(OUT, encodePng(sheet, { opaque: true }));
console.log(`Hoja de opciones en ${OUT}`);
