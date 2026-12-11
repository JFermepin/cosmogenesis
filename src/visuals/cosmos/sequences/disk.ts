/**
 * Dibujo de la transición `disk` (estelar a planeta), "El disco": el propio cielo se acerca a una
 * estrella joven (`zoom`: las estrellas se desplazan radialmente y el fondo se viñetea hacia el
 * centro), los actores y estrellas del universo viejo son atraídos y entran en órbita como restos
 * de supernova (`debris`, el fondo dibuja el anillo elíptico de polvo), el polvo se junta en seis
 * grumos que se funden de a pares hasta quedar uno (`clump`: cada fusión pulsa el fondo con un
 * destello y una onda) y la última fusión es el pico del destello: el fondo pasa de rojo vivo a la
 * paleta fría de la era planeta mientras la brasa se enfría hasta un cuerpo oscuro en órbita
 * (`ember`). El fondo (shader) hace casi todo (`diskBackdrop`); acá solo van los puntos que se
 * repintan. Todo en celdas, con colores de la paleta (3..7) o blanco (8), sin alfa. Nada es
 * aleatorio dentro del frame: todo sale de un hash por índice. Las funciones son worklets y solo
 * llaman a lo importado con `'worklet'` o definido más arriba (sin recursión).
 */
import {
  DISK_MERGE_MS,
  DISK_SWAP_AFTER_MS,
  SEQUENCES,
  ease,
  phaseProgress,
  phaseStart,
} from '../../sequence/timeline';
import { addCross, addPoint } from '../points';
import { hash01 } from './cooling';
import type { FlatTarget } from './prologue';

/** Granos de polvo (los restos de la supernova) y cuerpos del árbol de fusiones. */
export const DISK_GRAINS = 80;
/** Seis grumos y cinco cuerpos fusionados (3 pares, 1 de pares y el final). */
export const DISK_BODIES = 11;
export const DISK_FUSIONS = 5;
/** Tope de puntos de un frame de la secuencia (el test lo verifica). */
export const DISK_MAX_POINTS = 420;
/** Uniformes que escribe `diskBackdrop`: fxA y fxB (8) y diskA (4). */
export const DISK_BACKDROP_FLOATS = 8 + 4;
/** Semiejes (celdas) de la órbita del polvo: la misma elipse que el disco de la era planeta. */
export const DISK_A = 24;
export const DISK_B = 6.5;

export type DiskPhase = 'zoom' | 'debris' | 'clump' | 'ember';

/** Lo que el dibujo necesita además de los lotes: la zona del cosmos, el cielo y los restos. */
export interface DiskTarget extends FlatTarget {
  zw: number;
  zh: number;
  /** Posiciones (x, y, en celdas) de lo que había en el universo viejo; `seedCount` son válidas. */
  seeds: number[];
  seedCount: number;
  /** Cielo: (x, y, fase, grande) de cada estrella, en celdas; `skyCount` son válidas. */
  sky: number[];
  skyCount: number;
  /** Por semilla: índice de su estrella en `sky`, o -1 si viene de un actor. */
  seedSky: number[];
}

const WHITE = 8;
const TWO_PI = Math.PI * 2;
const ZOOM_MS = SEQUENCES.disk[0].ms;
const DEBRIS_MS = SEQUENCES.disk[1].ms;
const CLUMP_MS = SEQUENCES.disk[2].ms;
const EMBER_MS = SEQUENCES.disk[3].ms;
const DEBRIS_AT = phaseStart('disk', 'debris');
const CLUMP_AT = phaseStart('disk', 'clump');
const EMBER_AT = phaseStart('disk', 'ember');
/** Cuánto oscurece el fondo antes de las fusiones: así cada destello se luce. */
const DISK_DIM = 0.55;
/** Cuánto se acercan los actores al zoom (el cielo, según su profundidad, hasta 2,6) y las semillas. */
const ACTOR_ZOOM = 1;
const SKY_ZOOM = 2.6;
/** Cuánto antes de la fusión empieza un cuerpo a zambullirse hacia el punto de choque. */
const DIVE_MS = 260;
const FLASH_MS = 260;
const FLASH_WHITE_MS = 90;

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Nombre de la fase para `ms` desde el inicio de la secuencia (la última pasado el final). */
export function diskPhaseAt(ms: number): DiskPhase {
  'worklet';
  if (ms < DEBRIS_AT) return 'zoom';
  if (ms < CLUMP_AT) return 'debris';
  if (ms < EMBER_AT) return 'clump';
  return 'ember';
}

/** La cámara: se acerca en `zoom` (0 a 1), se queda cerca y retrocede con la brasa. */
export function diskZoom(ms: number): number {
  'worklet';
  if (ms < DEBRIS_AT) return ease.inOut(ms / ZOOM_MS);
  if (ms < EMBER_AT) return 1;
  return 1 - ease.inOut((ms - EMBER_AT) / EMBER_MS);
}

/** Cuánto se alejan del centro los actores y las semillas con el zoom (1 = en su lugar). */
export function diskActorScale(ms: number): number {
  'worklet';
  return 1 + ACTOR_ZOOM * diskZoom(ms);
}

/** Velocidad del fondo: se lanza en el zoom, frena para las fusiones y vuelve con la brasa. */
export function diskPhaseScale(ms: number): number {
  'worklet';
  if (ms < DEBRIS_AT) return 1 + 1.5 * ease.in2(ms / ZOOM_MS);
  if (ms < CLUMP_AT) return 0.6 + 1.9 * (1 - ease.out3((ms - DEBRIS_AT) / DEBRIS_MS));
  if (ms < EMBER_AT) return 0.6;
  return 0.6 + 0.4 * ease.inOut((ms - EMBER_AT) / EMBER_MS);
}

/** Qué fracción (0..1) de los actores viejos se dibuja: los traga el polvo; vuelven tras el pico. */
export function diskActorKeep(ms: number): number {
  'worklet';
  if (ms < DEBRIS_AT) return 1;
  if (ms < CLUMP_AT) return 1 - ease.inOut((ms - DEBRIS_AT) / DEBRIS_MS);
  const back = EMBER_AT + DISK_SWAP_AFTER_MS;
  if (ms < back) return 0;
  return clamp01((ms - back) / (EMBER_MS - DISK_SWAP_AFTER_MS));
}

/** Instante (ms desde el inicio) de la fusión `i`: la última (4) es el pico, al entrar a `ember`. */
export function diskFusionAt(i: number): number {
  'worklet';
  return i < DISK_FUSIONS - 1 ? CLUMP_AT + DISK_MERGE_MS[i] : EMBER_AT;
}

/** Padre del cuerpo `n` en el árbol de fusiones: 0..5 son grumos, 6..10 los que nacen al fusionarse. */
function bodyParent(n: number): number {
  'worklet';
  if (n < 6) return 6 + Math.floor(n / 2);
  if (n < 8) return 9;
  if (n < 10) return 10;
  return -1;
}

/** Cuándo nace el cuerpo `n` (los grumos aparecen escalonados; los demás, al fusionarse sus hijos). */
function bodyBirth(n: number): number {
  'worklet';
  return n < 6 ? CLUMP_AT + 20 * n : diskFusionAt(n - 6);
}

function bodyDeath(n: number): number {
  'worklet';
  return n === 10 ? Infinity : diskFusionAt(bodyParent(n) - 6);
}

/** Si el cuerpo `n` existe en `ms`. */
export function bodyAlive(n: number, ms: number): boolean {
  'worklet';
  return ms >= bodyBirth(n) && ms < bodyDeath(n);
}

function leafRho(n: number): number {
  'worklet';
  return 0.5 + 0.5 * hash01(n, 42);
}

/** Radio de la órbita (fracción de los semiejes). El cuerpo final orbita como el planeta de la era. */
function bodyRho(n: number): number {
  'worklet';
  if (n < 6) return leafRho(n);
  if (n < 9) return (leafRho(2 * (n - 6)) + leafRho(2 * (n - 6) + 1)) / 2;
  if (n === 9) return (leafRho(0) + leafRho(1) + leafRho(2) + leafRho(3)) / 4;
  return 0.71;
}

function bodyPhi(n: number): number {
  'worklet';
  return hash01(n, 41) * TWO_PI;
}

function bodyW(n: number): number {
  'worklet';
  return n === 10 ? 0.35 : 0.7 + 0.5 * hash01(n, 43);
}

function orbitX(n: number, sec: number, cx: number): number {
  'worklet';
  return cx + Math.cos(bodyPhi(n) + bodyW(n) * sec) * DISK_A * bodyRho(n);
}

function orbitY(n: number, sec: number, cy: number): number {
  'worklet';
  return cy + Math.sin(bodyPhi(n) + bodyW(n) * sec) * DISK_B * bodyRho(n);
}

/** Posición x del cuerpo `n`: orbita y, poco antes de fusionarse, se zambulle al punto de choque. */
export function bodyX(n: number, ms: number, cx: number): number {
  'worklet';
  const x = orbitX(n, ms / 1000, cx);
  if (n === 10) return x;
  const p = bodyParent(n);
  const meet = diskFusionAt(p - 6);
  const dive = ease.in3((ms - (meet - DIVE_MS)) / DIVE_MS);
  return dive <= 0 ? x : x + (orbitX(p, meet / 1000, cx) - x) * dive;
}

export function bodyY(n: number, ms: number, cy: number): number {
  'worklet';
  const y = orbitY(n, ms / 1000, cy);
  if (n === 10) return y;
  const p = bodyParent(n);
  const meet = diskFusionAt(p - 6);
  const dive = ease.in3((ms - (meet - DIVE_MS)) / DIVE_MS);
  return dive <= 0 ? y : y + (orbitY(p, meet / 1000, cy) - y) * dive;
}

/** Dónde chocan los cuerpos de la fusión `i`: la órbita del cuerpo que nace, a la hora del choque. */
export function diskFusionX(i: number, cx: number): number {
  'worklet';
  return orbitX(6 + i, diskFusionAt(i) / 1000, cx);
}

export function diskFusionY(i: number, cy: number): number {
  'worklet';
  return orbitY(6 + i, diskFusionAt(i) / 1000, cy);
}

/** Cuánto se mueve la cámara (0..1): las estrellas dejan estela mientras se acercan o se alejan. */
function skyMotion(ms: number): number {
  'worklet';
  if (ms < DEBRIS_AT) return Math.sin((Math.PI * ms) / ZOOM_MS);
  if (ms >= EMBER_AT) return Math.sin((Math.PI * (ms - EMBER_AT)) / EMBER_MS);
  return 0;
}

/**
 * El cielo viene hacia nosotros: cada estrella (con su propia profundidad) se aleja del centro
 * según el zoom y deja una estela corta; al retroceder la cámara vuelve a su lugar de siempre.
 */
function drawSky(r: DiskTarget, ms: number, t: number, alpha: number): void {
  'worklet';
  const zoom = diskZoom(ms);
  const motion = skyMotion(ms);
  const outward = ms >= EMBER_AT ? 1 : -1;
  const tick = Math.floor(t * 12) * 0.618;
  for (let j = 0; j < r.skyCount; j++) {
    const x0 = r.sky[j * 4];
    const y0 = r.sky[j * 4 + 1];
    const p = r.sky[j * 4 + 2];
    const depth = 0.3 + 0.7 * hash01(j, 50);
    const scale = 1 + SKY_ZOOM * depth * zoom;
    const x = r.cx + (x0 - r.cx) * scale;
    const y = r.cy + (y0 - r.cy) * scale;
    if (x < 0 || x >= r.wCells || y < 0 || y >= r.hCells) continue;
    // El mismo titileo y tramado que el cielo de siempre (reloj visual), para no saltar al empezar ni al terminar.
    if ((p * 7.31 + tick) % 1 > alpha) continue;
    const twinkle = Math.sin(t * 1.5 + p);
    addPoint(r, twinkle > 0.2 ? 7 : 5, x, y, false);
    if (r.sky[j * 4 + 3] > 0 && twinkle > 0.8) addCross(r, 5, x, y, 1);
    const trail = Math.round(3 * depth * motion);
    for (let s = 1; s <= trail; s++) {
      const k = scale + outward * 0.12 * depth * s;
      addPoint(r, 5, r.cx + (x0 - r.cx) * k, r.cy + (y0 - r.cy) * k, false);
    }
  }
}

/** Semilla `i` (del universo viejo, ya acercada por el zoom) o, si no hay, un punto del borde. */
function seedScale(r: DiskTarget, s: number): number {
  'worklet';
  const star = r.seedSky[s];
  // Una semilla que es una estrella del cielo nace donde se ve esa estrella (su propia profundidad).
  return star >= 0 ? 1 + SKY_ZOOM * (0.3 + 0.7 * hash01(star, 50)) : 1 + ACTOR_ZOOM;
}

function seedX(r: DiskTarget, i: number): number {
  'worklet';
  if (r.seedCount > 0) {
    const s = i % r.seedCount;
    return r.cx + (r.seeds[s * 2] - r.cx) * seedScale(r, s);
  }
  return r.cx + Math.cos(hash01(i, 58) * TWO_PI) * r.zw * 0.55;
}

function seedY(r: DiskTarget, i: number): number {
  'worklet';
  if (r.seedCount > 0) {
    const s = i % r.seedCount;
    return r.cy + (r.seeds[s * 2 + 1] - r.cy) * seedScale(r, s);
  }
  return r.cy + Math.sin(hash01(i, 58) * TWO_PI) * r.zh * 0.5;
}

/**
 * Los restos de la supernova: cada grano sale de un actor o estrella del universo viejo, es atraído
 * (acelera) y entra en una órbita elíptica aplastada. En `clump` se van juntando (menos granos, más
 * cerca) y en `ember` se disuelven en el polvo de la era.
 */
function drawGrains(r: DiskTarget, ms: number): void {
  'worklet';
  if (ms < DEBRIS_AT) return;
  const sec = ms / 1000;
  const debris = ms < CLUMP_AT ? (ms - DEBRIS_AT) / DEBRIS_MS : 1;
  const clump = clamp01((ms - CLUMP_AT) / CLUMP_MS);
  let keep = 1;
  let shrink = 1;
  if (ms >= EMBER_AT) {
    keep = 0.4 * (1 - clamp01(((ms - EMBER_AT) / EMBER_MS) * 3));
    shrink = 0.6;
  } else if (ms >= CLUMP_AT) {
    keep = 1 - 0.6 * clump;
    shrink = 1 - 0.4 * clump;
  }
  for (let i = 0; i < DISK_GRAINS; i++) {
    if (hash01(i, 53) >= keep) continue;
    const rho = (0.45 + 0.6 * hash01(i, 55)) * shrink;
    const theta = hash01(i, 54) * TWO_PI + (0.5 + 0.9 * hash01(i, 56)) * sec;
    const ox = r.cx + Math.cos(theta) * DISK_A * rho;
    const oy = r.cy + Math.sin(theta) * DISK_B * rho;
    const delay = 0.35 * hash01(i, 57);
    const k = ease.in2((debris - delay) / (1 - delay));
    const sx = seedX(r, i);
    const sy = seedY(r, i);
    addPoint(r, 5 + (i % 3), sx + (ox - sx) * k, sy + (oy - sy) * k, false);
  }
}

/** Un disco relleno de radio `radius` (celdas) centrado en (x, y); el borde en `edge`. */
function addDisc(
  r: DiskTarget,
  color: number,
  edge: number,
  x: number,
  y: number,
  radius: number,
): void {
  'worklet';
  const reach = Math.ceil(radius);
  const inner = Math.max(0, radius - 1.2);
  for (let yy = -reach; yy <= reach; yy++) {
    for (let xx = -reach; xx <= reach; xx++) {
      const d2 = xx * xx + yy * yy;
      if (d2 > radius * radius) continue;
      addPoint(r, d2 > inner * inner ? edge : color, x + xx, y + yy, false);
    }
  }
}

/** Los grumos (2 × 2 celdas) y los cuerpos que nacen al fusionarse, cada vez más grandes. */
function drawBodies(r: DiskTarget, ms: number): void {
  'worklet';
  if (ms < CLUMP_AT || ms >= EMBER_AT) return;
  for (let n = 0; n < 10; n++) {
    if (!bodyAlive(n, ms)) continue;
    const x = bodyX(n, ms, r.cx);
    const y = bodyY(n, ms, r.cy);
    if (n < 6) addPoint(r, 6 + (n % 2), x, y, true);
    else if (n < 9) addDisc(r, 7, 6, x, y, 1.5);
    else addDisc(r, 7, 6, x, y, 2);
  }
}

/** El destello de cada fusión: cruz blanca y después dorada, en el punto de choque. */
function drawFlashes(r: DiskTarget, ms: number): void {
  'worklet';
  for (let i = 0; i < DISK_FUSIONS; i++) {
    const s = ms - diskFusionAt(i);
    if (s < 0 || s >= FLASH_MS) continue;
    const arm = i === DISK_FUSIONS - 1 ? 6 : 3;
    const x = diskFusionX(i, r.cx);
    const y = diskFusionY(i, r.cy);
    if (s < FLASH_WHITE_MS) addCross(r, WHITE, x, y, arm);
    else addCross(r, 7, x, y, arm - 2);
  }
}

/**
 * La brasa: del pico del destello al cuerpo oscuro en órbita. Blanca, roja viva (colores 5 y 4 de
 * la paleta planeta), más oscura (3) y, hacia el final, se deshace (tramado) en el disco de polvo.
 */
function drawEmber(r: DiskTarget, ms: number): void {
  'worklet';
  if (ms < EMBER_AT) return;
  const u = phaseProgress('disk', 'ember', ms);
  const radius = 3 - 1.5 * ease.out3(u);
  const inner = u < 0.12 ? WHITE : u < 0.35 ? 5 : u < 0.65 ? 4 : 3;
  const edge = u < 0.35 ? 4 : 3;
  const fade = clamp01((u - 0.7) / 0.3);
  const x = bodyX(10, ms, r.cx);
  const y = bodyY(10, ms, r.cy);
  const reach = Math.ceil(radius);
  const core = Math.max(0, radius - 1.2);
  for (let yy = -reach; yy <= reach; yy++) {
    for (let xx = -reach; xx <= reach; xx++) {
      const d2 = xx * xx + yy * yy;
      if (d2 > radius * radius) continue;
      if (fade > 0 && hash01((yy + 3) * 7 + xx + 3, 52) < fade) continue;
      addPoint(r, d2 > core * core ? edge : inner, x + xx, y + yy, false);
    }
  }
}

/** La estrella joven del centro: crece de cruz de 1 a disco de 3 celdas con el zoom y late. */
function drawCentralStar(r: DiskTarget, ms: number, t: number): void {
  'worklet';
  const growth = ms < DEBRIS_AT ? ease.out3(ms / ZOOM_MS) : 1;
  const radius = 1.5 * growth;
  const beat = ms >= DEBRIS_AT && ms < EMBER_AT && Math.sin((ms / 1000) * 6) > 0.6 ? 1 : 0;
  // Con la brasa el disco se deshace y queda la cruz de siempre del centro de la era planeta.
  const fade = ms >= EMBER_AT ? ease.inOut((ms - EMBER_AT) / EMBER_MS) : 0;
  for (let yy = -1; yy <= 1; yy++) {
    for (let xx = -1; xx <= 1; xx++) {
      if (xx * xx + yy * yy > radius * radius) continue;
      if (fade > 0 && hash01((yy + 1) * 3 + xx + 1, 51) < fade) continue;
      addPoint(r, 7, r.cx + xx, r.cy + yy, false);
    }
  }
  // La cruz arranca ya en su tamaño de siempre (brazo 2): es la del núcleo estelar que había.
  addCross(r, 7, r.cx, r.cy, 2 + beat);
  addPoint(r, WHITE, r.cx, r.cy, false);
  // El anillo de polvo del núcleo de la era planeta aparece con la brasa (tramado), igual al de siempre.
  if (ms >= EMBER_AT) {
    const born = ease.inOut((ms - EMBER_AT) / EMBER_MS);
    for (let j = 0; j < 40; j++) {
      if (hash01(j, 59) >= born) continue;
      const a = (j / 40) * TWO_PI + t * 0.1;
      addPoint(r, 3, r.cx + Math.cos(a) * 22, r.cy + Math.sin(a) * 6, false);
    }
  }
}

/** Lo que se dibuja encima de la escena en `ms` desde el inicio. */
export function drawDisk(r: DiskTarget, ms: number, t: number, starsAlpha: number): void {
  'worklet';
  drawSky(r, ms, t, starsAlpha);
  drawGrains(r, ms);
  drawBodies(r, ms);
  drawEmber(r, ms);
  drawFlashes(r, ms);
  drawCentralStar(r, ms, t);
}

/**
 * El fondo (shader) de la secuencia. En `out[at..at+7]`: `fxA` = (pulso de brillo, radio de la onda,
 * fuerza de la onda, oscurecimiento) y `fxB` = (0, x, y del choque, 0); en `out[diskAt..diskAt+3]`:
 * `diskA` = (zoom, brillo del anillo de polvo, tamaño del anillo en unidades de ancho, brasa). Todo
 * en 0 es la escena de siempre. `ms` desde el inicio; `width` es el ancho de la escena en celdas.
 */
export function diskBackdrop(
  out: number[],
  at: number,
  diskAt: number,
  ms: number,
  cx: number,
  cy: number,
  width: number,
): void {
  'worklet';
  let dim = 0;
  let ring = 0;
  let ember = 0;
  let pulse = 0;
  let radius = 0;
  let strength = 0;
  let ix = cx;
  let iy = cy;
  if (ms < DEBRIS_AT) {
    dim = DISK_DIM * ease.inOut(ms / ZOOM_MS);
  } else if (ms < CLUMP_AT) {
    dim = DISK_DIM;
    ring = 0.55 * ease.inOut((ms - DEBRIS_AT) / DEBRIS_MS);
  } else if (ms < EMBER_AT) {
    dim = DISK_DIM;
    ring = 0.55 - 0.3 * ((ms - CLUMP_AT) / CLUMP_MS);
  } else {
    const t = ms - EMBER_AT;
    // Los primeros DISK_SWAP_AFTER_MS ms siguen con la paleta estelar; en el pico arranca la disolución
    // a la paleta planeta y el destello decae: el destello es el cambio.
    dim = t < DISK_SWAP_AFTER_MS ? DISK_DIM * (1 - ease.inOut(t / DISK_SWAP_AFTER_MS)) : 0;
    ring = 0.25 * (1 - ease.inOut(t / EMBER_MS));
    ember =
      t < DISK_SWAP_AFTER_MS
        ? t / DISK_SWAP_AFTER_MS
        : Math.exp(-((t - DISK_SWAP_AFTER_MS) / 1000) * 2);
    // Se apaga del todo antes del final: el fondo normal no debe dar un salto al soltar la secuencia.
    ember *= 1 - ease.inOut((t - (EMBER_MS - 400)) / 400);
    pulse =
      t < DISK_SWAP_AFTER_MS
        ? (1.25 * t) / DISK_SWAP_AFTER_MS
        : 1.25 * Math.exp(-((t - DISK_SWAP_AFTER_MS) / 1000) * 4.5);
    radius = (t / 1000) * 1.5;
    strength = 0.9 * Math.exp(-(t / 1000) * 2.2);
    ix = diskFusionX(DISK_FUSIONS - 1, cx);
    iy = diskFusionY(DISK_FUSIONS - 1, cy);
  }
  if (ms < EMBER_AT) {
    // La onda de la última fusión ya terminada; antes de la primera no hay nada.
    for (let i = DISK_FUSIONS - 2; i >= 0; i--) {
      if (ms < diskFusionAt(i)) continue;
      const s = (ms - diskFusionAt(i)) / 1000;
      pulse = (0.3 + 0.08 * i) * Math.exp(-s * 9);
      radius = s * 0.9;
      strength = (0.35 + 0.08 * i) * Math.exp(-s * 3.5);
      ix = diskFusionX(i, cx);
      iy = diskFusionY(i, cy);
      break;
    }
  }
  out[at] = pulse;
  out[at + 1] = radius;
  out[at + 2] = strength;
  out[at + 3] = dim;
  out[at + 4] = 0;
  out[at + 5] = ix;
  out[at + 6] = iy;
  out[at + 7] = 0;
  out[diskAt] = diskZoom(ms);
  out[diskAt + 1] = ring;
  out[diskAt + 2] = (0.75 * DISK_A) / width;
  out[diskAt + 3] = ember;
}
