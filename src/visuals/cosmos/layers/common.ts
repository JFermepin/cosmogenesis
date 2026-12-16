/**
 * Lo que comparten las capas visuales por mejora. Todo son worklets: solo llaman a lo importado con
 * `'worklet'` o definido más arriba. Todo es determinista: las posiciones salen de un hash por
 * índice y del tiempo de la escena (nada de `Math.random` por frame), así una capa se ve igual al
 * cargar, al volver de una transición o al repetirse. Unidades: celdas (píxeles gordos) y segundos.
 */
import type { Actor } from '../../actors';
import { LAYER_FADE_SECONDS, SCENE_LAYERS, type LayerKind } from '../../scene-layers';
import { hash01 } from '../sequences/cooling';
import type { FlatTarget } from '../sequences/prologue';
import type { IdentityTrack } from './identity';

export const WHITE = 8;
const TWO_PI = Math.PI * 2;
/** Con movimiento reducido todo lo que se mueve va a esta fracción de la velocidad. */
const REDUCED_TIME = 0.25;
/** Cuántas chispas mira `gluonThreads` como mucho (el costo es cuadrático). */
export const MAX_SPARKS = 16;
/** Lo primero de `scratch` es la salida de `sparkAt`/`atomAt`; las posiciones de chispas siguen. */
export const SCRATCH_SPARKS_AT = 2;
export const SCRATCH_SIZE = SCRATCH_SPARKS_AT + MAX_SPARKS * 2;
/** Segundos que dura un eco de `echoRings`, y cuántos hay en vuelo (dos: se cruzan). */
export const ECHO_SECONDS = 1.6;
export const ECHO_SLOTS = 2;

/** Lo que las capas necesitan del renderer además de los lotes de puntos. */
export interface LayerTarget extends FlatTarget {
  zx: number;
  zy: number;
  zw: number;
  zh: number;
  clock: { time: number; spin: number };
  /** Cuándo nació cada capa (id de mejora -> `clock.time`). Sin entrada = completa de entrada. */
  layerAt: Record<string, number>;
  scratch: number[];
  /** Ecos de toque: (x, y, nacimiento) por hueco, y al final el próximo hueco a pisar. */
  echo: number[];
  /** Reacciones de las mejoras con identidad a los fenómenos. */
  identity: IdentityTrack;
}

/**
 * Tiempo de las capas que no siguen a un actor (fondo, banda, destellos): con movimiento reducido
 * corre a una cuarta parte. Las que nacen de actores usan el tiempo de los actores, para seguirlos.
 */
export function layerTime(t: number, rm: boolean): number {
  'worklet';
  return rm ? t * REDUCED_TIME : t;
}

/** 0..1: cuánto de la capa de la mejora `id` ya apareció (sin movimiento reducido, 1,2 s desde que nace). */
export function layerFade(r: LayerTarget, id: string, rm: boolean): number {
  'worklet';
  if (rm) return 1;
  const born = r.layerAt[id];
  if (born === undefined) return 1;
  const age = r.clock.time - born;
  return age <= 0 ? 0 : Math.min(1, age / LAYER_FADE_SECONDS);
}

/** El fade de la capa de tipo `kind` entre `layers` (0 si la escena no la tiene). */
export function kindFade(
  r: LayerTarget,
  layers: readonly string[],
  kind: LayerKind,
  rm: boolean,
): number {
  'worklet';
  for (let i = 0; i < layers.length; i++) {
    const def = SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS];
    if (def !== undefined && def.kind === kind) return layerFade(r, layers[i], rm);
  }
  return 0;
}

/** Cuántos de `cap` elementos se ven con este fade: aparecen de a poco, en orden de índice. */
export function shown(cap: number, fade: number): number {
  'worklet';
  return fade <= 0 ? 0 : Math.min(cap, Math.ceil(cap * fade));
}

/** Índice del `n`-ésimo actor de tipo `kind`, o -1. */
export function nthOfKind(actors: Actor[], kind: string, n: number): number {
  'worklet';
  let seen = 0;
  for (let i = 0; i < actors.length; i++) {
    if (actors[i].kind !== kind) continue;
    if (seen === n) return i;
    seen++;
  }
  return -1;
}

/** Dónde dibuja el renderer a una chispa (orbita el núcleo en una elipse aplastada). Escribe en `out`. */
export function sparkAt(r: LayerTarget, actor: Actor, out: number[]): void {
  'worklet';
  const ax = r.zx + actor.x * r.zw;
  const ay = r.zy + actor.y * r.zh;
  const dx = ax - r.cx;
  const dy = (ay - r.cy) / 0.6;
  const radius = Math.max(5, Math.hypot(dx, dy));
  const w = (actor.speed < 0 ? -1 : 1) * (0.8 + Math.abs(actor.speed));
  const a = Math.atan2(dy, dx) + w * r.clock.spin;
  out[0] = r.cx + Math.cos(a) * radius;
  out[1] = r.cy + Math.sin(a) * radius * 0.6;
}

/** Dónde dibuja el renderer a un átomo; `slow` < 1 lo frena (`greyDrift`). */
export function atomAt(r: LayerTarget, actor: Actor, t: number, slow: number, out: number[]): void {
  'worklet';
  const pace = (0.5 + Math.abs(actor.speed)) * slow;
  const phase = actor.phase * TWO_PI;
  out[0] = r.zx + actor.x * r.zw + Math.sin(t * 0.4 * pace + phase) * 3;
  out[1] = r.zy + actor.y * r.zh + Math.cos(t * 0.33 * pace + phase) * 2;
}

/** Posición de un actor quieto (estrella) con el zoom de `disk`. */
export function staticAt(r: LayerTarget, actor: Actor, zoom: number, out: number[]): void {
  'worklet';
  out[0] = r.cx + (r.zx + actor.x * r.zw - r.cx) * zoom;
  out[1] = r.cy + (r.zy + actor.y * r.zh - r.cy) * zoom;
}

/** Un punto fijo de la zona para el elemento `i` de la capa `salt` (cuando no hay actor del que nacer). */
export function zoneSpot(r: LayerTarget, i: number, salt: number, out: number[]): void {
  'worklet';
  out[0] = r.zx + r.zw * (0.08 + 0.84 * hash01(i, salt));
  out[1] = r.zy + r.zh * (0.08 + 0.84 * hash01(i, salt + 1));
}

/** Guarda el eco de un toque en (x, y) celdas, pisando el más viejo. */
export function recordEcho(r: LayerTarget, x: number, y: number): void {
  'worklet';
  const slot = r.echo[ECHO_SLOTS * 3] % ECHO_SLOTS;
  r.echo[slot * 3] = x;
  r.echo[slot * 3 + 1] = y;
  r.echo[slot * 3 + 2] = r.clock.time;
  r.echo[ECHO_SLOTS * 3] = slot + 1;
}

export function createEchoes(): number[] {
  'worklet';
  const echo: number[] = [];
  for (let i = 0; i < ECHO_SLOTS; i++) echo.push(0, 0, -1e9);
  echo.push(0);
  return echo;
}
