/**
 * Dibujo de la escena de prueba. Todo corre en el hilo de UI (worklets): ningún frame pasa por
 * React. Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 *
 * Resolución baja de verdad: el shader se dibuja en una superficie GPU chica (un píxel de textura
 * por "píxel gordo") y esa textura se estira sin suavizar al dibujar la pantalla. No hay lectura
 * de píxeles a la CPU.
 *
 * Los objetos de Skia que se crean en cada frame (shader, imagen, picture) se liberan con
 * `dispose()`: la memoria nativa no puede esperar al recolector de basura.
 */
import {
  FilterMode,
  MipmapMode,
  PointMode,
  Skia,
  StrokeCap,
  type SkCanvas,
  type SkImage,
  type SkPaint,
  type SkPicture,
  type SkPictureRecorder,
  type SkRuntimeEffect,
  type SkSurface,
} from '@shopify/react-native-skia';

import { isDue } from './frame-stats';
import { PLASMA_SKSL, QUANTUM_ACCENTS, QUANTUM_LEVELS } from './plasma-shader';

export type SurfaceType = 'TextureView' | 'SurfaceView';

export interface SceneConfig {
  /** Vista de Android que respalda el canvas de fondo. */
  surface: SurfaceType;
  pixelDp: number;
  /** Píxel (dp) del programa de las eras nuevas; sin el campo, el mismo que `pixelDp`. */
  deepPixelDp?: number;
  bgFps: number;
  particles: number;
}

export interface SceneLayout {
  width: number;
  height: number;
  /** Centro del cosmos, en dp desde la esquina del canvas. */
  coreX: number;
  coreY: number;
  /** Píxeles físicos por dp. */
  density: number;
}

export interface SceneTap {
  x: number;
  y: number;
  id: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** color (0..2) + 3 × (tamaño - 1) */
  group: number;
  /** Punto reutilizado para dibujar, así no se crea un objeto por frame. */
  point: { x: number; y: number };
}

export interface Renderer {
  effect: SkRuntimeEffect;
  recorder: SkPictureRecorder;
  shaderPaint: SkPaint;
  pointPaint: SkPaint;
  colors: Float32Array[];
  surface: SkSurface | null;
  surfaceCanvas: SkCanvas | null;
  lowWidth: number;
  lowHeight: number;
  /** Lado de un "píxel gordo" en dp, ajustado a píxeles físicos enteros. */
  cell: number;
  image: SkImage | null;
  picture: SkPicture | null;
  uniforms: number[];
  phase: number;
  lastScene: number;
  lastBackground: number;
  particles: Particle[];
  groups: { x: number; y: number }[][];
  cursor: number;
  tapId: number;
  punch: number;
}

const BURST_SIZE = 40;
/** Velocidad del fondo en la Era cuántica (1,25) por el factor del plasma del prototipo (1,2). */
const PHASE_SPEED = 1.25 * 1.2;

export function createRenderer(): Renderer {
  'worklet';
  const uniforms = [0, 0, 0, 0];
  for (let i = 0; i < QUANTUM_LEVELS.length; i++) {
    const color = Skia.Color(QUANTUM_LEVELS[i]);
    uniforms.push(color[0], color[1], color[2]);
  }
  const pointPaint = Skia.Paint();
  pointPaint.setAntiAlias(false);
  pointPaint.setStrokeCap(StrokeCap.Square);
  return {
    effect: Skia.RuntimeEffect.Make(PLASMA_SKSL)!,
    recorder: Skia.PictureRecorder(),
    shaderPaint: Skia.Paint(),
    pointPaint,
    colors: [
      Skia.Color(QUANTUM_ACCENTS[0]),
      Skia.Color(QUANTUM_ACCENTS[1]),
      Skia.Color(QUANTUM_LEVELS[5]),
    ],
    surface: null,
    surfaceCanvas: null,
    lowWidth: 0,
    lowHeight: 0,
    cell: 4,
    image: null,
    picture: null,
    uniforms,
    phase: 0,
    lastScene: 0,
    lastBackground: 0,
    particles: [],
    groups: [[], [], [], [], [], []],
    cursor: 0,
    tapId: 0,
    punch: 0,
  };
}

function spawn(p: Particle, x: number, y: number, speed: number, life: number): void {
  'worklet';
  const angle = Math.random() * Math.PI * 2;
  const v = speed * (0.35 + Math.random() * 0.8);
  p.x = x;
  p.y = y;
  p.vx = Math.cos(angle) * v;
  p.vy = Math.sin(angle) * v;
  p.life = life * (0.5 + Math.random());
  p.group = Math.floor(Math.random() * 3) + (Math.random() < 0.25 ? 3 : 0);
}

/** Partícula de fondo: la mayoría sale del núcleo, el resto aparece suelta por la pantalla. */
function respawn(p: Particle, layout: SceneLayout): void {
  'worklet';
  if (Math.random() < 0.65) spawn(p, layout.coreX, layout.coreY, 90, 1.4);
  else spawn(p, Math.random() * layout.width, Math.random() * layout.height, 18, 1);
}

function ensureSurface(r: Renderer, config: SceneConfig, layout: SceneLayout): void {
  'worklet';
  const cell = Math.max(1, Math.round(config.pixelDp * layout.density)) / layout.density;
  const lowWidth = Math.ceil(layout.width / cell);
  const lowHeight = Math.ceil(layout.height / cell);
  if (r.surface && r.lowWidth === lowWidth && r.lowHeight === lowHeight && r.cell === cell) return;

  r.surface?.dispose();
  r.surface = Skia.Surface.MakeOffscreen(lowWidth, lowHeight);
  if (!r.surface) throw new Error('Skia.Surface.MakeOffscreen returned null');
  r.surfaceCanvas = r.surface.getCanvas();
  r.lowWidth = lowWidth;
  r.lowHeight = lowHeight;
  r.cell = cell;
  // La superficie nueva está vacía: hay que pintar el fondo ya.
  r.lastBackground = 0;
}

function renderBackground(r: Renderer, layout: SceneLayout, now: number): void {
  'worklet';
  const dt = r.lastBackground ? Math.min(0.1, (now - r.lastBackground) / 1000) : 0;
  r.lastBackground = now;
  r.phase += dt * PHASE_SPEED;
  r.uniforms[0] = layout.width / r.cell;
  r.uniforms[1] = layout.coreX / r.cell;
  r.uniforms[2] = layout.coreY / r.cell;
  r.uniforms[3] = r.phase;

  const shader = r.effect.makeShader(r.uniforms);
  r.shaderPaint.setShader(shader);
  r.surfaceCanvas!.drawPaint(r.shaderPaint);
  r.shaderPaint.setShader(null);
  shader.dispose();
  r.surface!.flush();

  const previous = r.image;
  r.image = r.surface!.makeImageSnapshot();
  // La picture anterior guarda su propia referencia: soltar la nuestra es seguro.
  previous?.dispose();
}

function updateParticles(
  r: Renderer,
  config: SceneConfig,
  layout: SceneLayout,
  tap: SceneTap,
  dt: number,
): void {
  'worklet';
  const particles = r.particles;
  while (particles.length < config.particles) {
    const p = { x: 0, y: 0, vx: 0, vy: 0, life: 0, group: 0, point: { x: 0, y: 0 } };
    respawn(p, layout);
    particles.push(p);
  }
  if (particles.length > config.particles) particles.length = config.particles;

  // El estallido reutiliza partículas: el total vivo se mantiene en el tope elegido.
  if (tap.id !== r.tapId) {
    r.tapId = tap.id;
    r.punch = 1;
    for (let i = 0; i < BURST_SIZE; i++) {
      r.cursor = (r.cursor + 1) % particles.length;
      spawn(particles[r.cursor], tap.x, tap.y, 150, 0.8);
    }
  }
  r.punch = Math.max(0, r.punch - dt * 4);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) respawn(p, layout);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function drawParticles(r: Renderer, canvas: SkCanvas): void {
  'worklet';
  const cell = r.cell;
  for (let g = 0; g < r.groups.length; g++) r.groups[g].length = 0;

  for (let i = 0; i < r.particles.length; i++) {
    const p = r.particles[i];
    // Ajustado a la grilla del fondo: se ve como si estuviera en la superficie chica.
    const offset = p.group < 3 ? 0.5 : 1;
    p.point.x = (Math.floor(p.x / cell) + offset) * cell;
    p.point.y = (Math.floor(p.y / cell) + offset) * cell;
    r.groups[p.group].push(p.point);
  }

  for (let g = 0; g < r.groups.length; g++) {
    if (r.groups[g].length === 0) continue;
    r.pointPaint.setColor(r.colors[g % 3]);
    r.pointPaint.setStrokeWidth(g < 3 ? cell : cell * 2);
    canvas.drawPoints(PointMode.Points, r.groups[g], r.pointPaint);
  }
}

/** Cruz del núcleo; late al tocar. */
function drawCore(r: Renderer, canvas: SkCanvas, layout: SceneLayout, now: number): void {
  'worklet';
  const cell = r.cell;
  const arm = Math.round(3 + Math.sin(now / 160) + r.punch * 4);
  const x = Math.floor(layout.coreX / cell) * cell;
  const y = Math.floor(layout.coreY / cell) * cell;
  r.pointPaint.setColor(r.colors[1]);
  canvas.drawRect(
    { x: x - arm * cell, y, width: (arm * 2 + 1) * cell, height: cell },
    r.pointPaint,
  );
  canvas.drawRect(
    { x, y: y - arm * cell, width: cell, height: (arm * 2 + 1) * cell },
    r.pointPaint,
  );
}

/** Tope de la escena: a 120 Hz dibuja 60 veces por segundo (a 90 Hz, las 90). */
const SCENE_FPS = 60;

/**
 * Devuelve la picture nueva para mostrar, o `null` si todavía no toca dibujar. La escena va con
 * tope `SCENE_FPS` y el fondo con tope `config.bgFps`. `displayMs` es la duración de un vsync.
 * Quien llama debe pasarla por `commitPicture` después de mostrarla.
 */
export function renderScene(
  r: Renderer,
  now: number,
  config: SceneConfig,
  layout: SceneLayout,
  tap: SceneTap,
  displayMs: number,
): SkPicture | null {
  'worklet';
  if (!isDue(r.lastScene, now, SCENE_FPS, displayMs)) return null;
  const dt = r.lastScene ? Math.min(0.05, (now - r.lastScene) / 1000) : 0;
  r.lastScene = now;

  ensureSurface(r, config, layout);
  if (isDue(r.lastBackground, now, config.bgFps, displayMs)) renderBackground(r, layout, now);
  updateParticles(r, config, layout, tap, dt);

  const canvas = r.recorder.beginRecording();
  canvas.drawImageRectOptions(
    r.image!,
    { x: 0, y: 0, width: r.lowWidth, height: r.lowHeight },
    { x: 0, y: 0, width: r.lowWidth * r.cell, height: r.lowHeight * r.cell },
    FilterMode.Nearest,
    MipmapMode.None,
  );
  drawCore(r, canvas, layout, now);
  drawParticles(r, canvas);
  return r.recorder.finishRecordingAsPicture();
}

/** Libera la picture anterior una vez que la nueva ya está asignada. */
export function commitPicture(r: Renderer, picture: SkPicture): void {
  'worklet';
  r.picture?.dispose();
  r.picture = picture;
}

/** La última picture no se libera: la pantalla todavía puede estar mostrándola. */
export function disposeRenderer(r: Renderer): void {
  'worklet';
  r.image?.dispose();
  r.surface?.dispose();
  r.shaderPaint.dispose();
  r.pointPaint.dispose();
  r.recorder.dispose();
  r.effect.dispose();
  r.picture = null;
  r.image = null;
  r.surface = null;
  r.surfaceCanvas = null;
}
