/**
 * Dibujo de la escena de "Mi universo" en el hilo de UI (worklets). Mismo camino que la capa profunda del
 * cosmos: el programa pinta una superficie chica (un píxel por píxel gordo) que se estira sin suavizar.
 * Cada cuadro dibuja una sola escena; los programas se compilan cuando hacen falta.
 *
 * Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 */
import {
  FilterMode,
  MipmapMode,
  Skia,
  type SkImage,
  type SkPaint,
  type SkPicture,
  type SkPictureRecorder,
  type SkRuntimeEffect,
  type SkSurface,
} from '@shopify/react-native-skia';
import { ERA_IDS } from '@/engine';
import { colors } from '@/theme';
import { isDue } from '../perf/frame-stats';
import type { SceneConfig } from '../perf/perf-renderer';
import { universeSksl, type UniverseSceneId } from './scenes';
import { travelFrame } from './travel';

/** Los programas como texto: se arman en el hilo JS y el worklet los lleva puestos. */
const SKSL = Object.fromEntries(
  (['bigBang', ...ERA_IDS, 'unknown'] as const).map((id) => [id, universeSksl(id)]),
) as Record<UniverseSceneId, string>;

const BACKGROUND = colors.background;
/** Con el viaje quieto este tiempo (ms) se preparan las escenas vecinas. */
const PREPARE_AFTER_MS = 300;
/** Lo máximo que avanza el reloj de la escena en un cuadro: tras una pausa no salta. */
const MAX_STEP_MS = 100;
/** El segundo en que queda la escena con movimiento reducido. */
const STILL_SECONDS = 20;
/** El área (dp) en la que la escena más grande entra a tamaño completo, y lo mínimo que se achica. */
const FULL_WIDTH = 342;
const FULL_HEIGHT = 348;
const MIN_SCALE = 0.5;

/** Lo que hace falta para dibujar un cuadro. Las medidas van en dp. */
export interface SceneView {
  /** Una escena por página. */
  scenes: readonly UniverseSceneId[];
  /** Página con decimales, 0 = Big Bang. */
  pos: number;
  /** Dónde va la escena dentro del canvas. */
  area: { x: number; y: number; width: number; height: number };
  /** El tamaño del canvas. */
  width: number;
  height: number;
  density: number;
  config: SceneConfig;
  /** Duración de un vsync de la pantalla, en ms. */
  displayMs: number;
  /** Movimiento reducido: escena quieta. */
  still: boolean;
}

export interface SceneRenderer {
  effects: Partial<Record<UniverseSceneId, SkRuntimeEffect>>;
  /** Las que no compilaron (no se reintentan) y las que falta avisar. */
  broken: Partial<Record<UniverseSceneId, boolean>>;
  failures: UniverseSceneId[];
  surface: SkSurface | null;
  image: SkImage | null;
  cell: number;
  cols: number;
  rows: number;
  paint: SkPaint | null;
  recorder: SkPictureRecorder | null;
  picture: SkPicture | null;
  /** Segundos de escena, el instante del último cuadro y el del último dibujo. */
  t: number;
  last: number;
  lastDraw: number;
  pos: number;
  movedAt: number;
  /** Lo que se dibujó la última vez, sin contar el paso del tiempo. */
  key: string;
}

export function createSceneRenderer(): SceneRenderer {
  'worklet';
  return {
    effects: {},
    broken: {},
    failures: [],
    surface: null,
    image: null,
    cell: 0,
    cols: 0,
    rows: 0,
    paint: Skia.Paint(),
    recorder: Skia.PictureRecorder(),
    picture: null,
    t: 0,
    last: 0,
    lastDraw: 0,
    pos: NaN,
    movedAt: 0,
    key: '',
  };
}

/** El programa de una escena, compilado la primera vez; `null` si no se puede. */
function ensureScene(r: SceneRenderer, id: UniverseSceneId): SkRuntimeEffect | null {
  'worklet';
  const known = r.effects[id];
  if (known !== undefined) return known;
  if (r.broken[id]) return null;
  let effect: SkRuntimeEffect | null = null;
  try {
    effect = Skia.RuntimeEffect.Make(SKSL[id]);
  } catch {
    effect = null;
  }
  if (effect === null) {
    r.broken[id] = true;
    r.failures.push(id);
    return null;
  }
  r.effects[id] = effect;
  return effect;
}

/**
 * `Make` solo traduce el SkSL: el programa de GPU se arma en el primer dibujo. Se dibuja una vez en una
 * superficie aparte de 1 × 1 para que ese costo no caiga en plena animación. Si falla, se sigue sin esto.
 */
function warmUp(r: SceneRenderer, effect: SkRuntimeEffect): void {
  'worklet';
  try {
    const surface = Skia.Surface.MakeOffscreen(1, 1);
    if (!surface) return;
    const shader = effect.makeShader([0, 0, 1, 0, 0, 0]);
    r.paint!.setShader(shader);
    surface.getCanvas().drawPaint(r.paint!);
    r.paint!.setShader(null);
    surface.flush();
    shader.dispose();
    surface.dispose();
  } catch {
    r.paint!.setShader(null);
  }
}

/** Compila y calienta como mucho una de las vecinas de `index` que falte. */
function prepareNeighbour(
  r: SceneRenderer,
  scenes: readonly UniverseSceneId[],
  index: number,
): void {
  'worklet';
  for (let i = index - 1; i <= index + 1; i += 2) {
    if (i < 0 || i >= scenes.length) continue;
    const id = scenes[i];
    if (r.effects[id] === undefined && !r.broken[id]) {
      const effect = ensureScene(r, id);
      if (effect !== null) warmUp(r, effect);
      return;
    }
  }
}

function ensureSurface(r: SceneRenderer, view: SceneView, cell: number): void {
  'worklet';
  const cols = Math.ceil(view.width / cell);
  const rows = Math.ceil(view.height / cell);
  if (r.surface && r.cols === cols && r.rows === rows && r.cell === cell) return;
  r.surface?.dispose();
  r.surface = Skia.Surface.MakeOffscreen(cols, rows);
  if (!r.surface) throw new Error('Skia.Surface.MakeOffscreen returned null');
  r.cols = cols;
  r.rows = rows;
  r.cell = cell;
}

/** Pinta la superficie con los uniformes y deja la imagen nueva en `r.image`. */
function paintScene(r: SceneRenderer, effect: SkRuntimeEffect, uniforms: number[]): void {
  'worklet';
  const shader = effect.makeShader(uniforms);
  r.paint!.setShader(shader);
  r.surface!.getCanvas().drawPaint(r.paint!);
  r.paint!.setShader(null);
  shader.dispose();
  r.surface!.flush();
  const previous = r.image;
  r.image = r.surface!.makeImageSnapshot();
  previous?.dispose();
}

/**
 * Devuelve la picture nueva, o `null` si no toca dibujar: quieta respeta `bgFps` y con movimiento reducido
 * solo se redibuja si algo cambió. Quien llama debe pasarla por `commitScene` después de mostrarla.
 */
export function renderScene(r: SceneRenderer, now: number, view: SceneView): SkPicture | null {
  'worklet';
  const { scenes, pos, area, config, still } = view;
  if (r.recorder === null || scenes.length === 0) return null;
  if (view.width <= 0 || view.height <= 0 || area.width <= 0 || area.height <= 0) return null;
  if (r.last > 0) r.t += Math.min(MAX_STEP_MS, Math.max(0, now - r.last)) / 1000;
  r.last = now;
  const moved = pos !== r.pos;
  if (moved) r.movedAt = now;
  r.pos = pos;

  const travel = travelFrame(pos);
  const index = Math.min(scenes.length - 1, travel.index);
  const id = scenes[index];
  const deepDp = config.deepPixelDp ?? config.pixelDp;
  const cell = Math.max(1, Math.round(deepDp * view.density)) / view.density;
  const key = [
    id,
    still,
    cell,
    deepDp,
    config.bgFps,
    view.width,
    view.height,
    area.x,
    area.y,
    area.width,
    area.height,
  ].join();
  const due =
    moved || key !== r.key || (!still && isDue(r.lastDraw, now, config.bgFps, view.displayMs));
  if (now - r.movedAt >= PREPARE_AFTER_MS) prepareNeighbour(r, scenes, index);
  if (!due) return null;
  r.key = key;
  r.lastDraw = now;

  const effect = ensureScene(r, id);
  if (effect !== null) {
    ensureSurface(r, view, cell);
    const scale = Math.max(
      MIN_SCALE,
      Math.min(1, area.width / FULL_WIDTH, area.height / FULL_HEIGHT),
    );
    paintScene(r, effect, [
      (area.x + area.width / 2 + travel.offset * area.width) / cell,
      (area.y + area.height / 2) / cell,
      deepDp / (3 * scale),
      still ? STILL_SECONDS : r.t,
      travel.fade,
      pos,
    ]);
  }
  const canvas = r.recorder.beginRecording();
  if (effect === null) canvas.drawColor(Skia.Color(BACKGROUND));
  else {
    canvas.drawImageRectOptions(
      r.image!,
      { x: 0, y: 0, width: r.cols, height: r.rows },
      { x: 0, y: 0, width: r.cols * r.cell, height: r.rows * r.cell },
      FilterMode.Nearest,
      MipmapMode.None,
    );
  }
  return r.recorder.finishRecordingAsPicture();
}

/** Libera la picture anterior una vez que la nueva ya está asignada. */
export function commitScene(r: SceneRenderer, picture: SkPicture): void {
  'worklet';
  r.picture?.dispose();
  r.picture = picture;
}

/** La próxima escena que no compiló, una sola vez cada una: para que el canvas la avise. */
export function takeSceneFailure(r: SceneRenderer): UniverseSceneId | null {
  'worklet';
  return r.failures.shift() ?? null;
}

/** La última picture no se libera: la pantalla todavía puede estar mostrándola. */
export function disposeSceneRenderer(r: SceneRenderer): void {
  'worklet';
  const ids = Object.keys(r.effects) as UniverseSceneId[];
  for (let i = 0; i < ids.length; i++) r.effects[ids[i]]?.dispose();
  r.effects = {};
  r.image?.dispose();
  r.surface?.dispose();
  r.paint?.dispose();
  r.recorder?.dispose();
  r.image = null;
  r.surface = null;
  r.paint = null;
  r.recorder = null;
  r.picture = null;
}
