/**
 * Dibujo del cosmos en el hilo de UI (worklets). El fondo es un shader SkSL sobre una superficie
 * GPU chica (un píxel de textura por píxel gordo) que se estira sin suavizar; encima van estrellas,
 * pares, núcleo, actores, ondas, supernova, planeta y partículas como puntos ajustados a la misma
 * grilla. Usa las mismas APIs de Skia que `perf/perf-renderer.ts`, que ya se probó en el celular,
 * y la misma regla: lo que se crea por frame (shader, imagen, picture) se libera con `dispose()`.
 *
 * Unidades: todo se calcula en celdas (píxeles gordos) y se pasa a dp al agregar el punto.
 * Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 */
import {
  FilterMode,
  MipmapMode,
  Skia,
  StrokeCap,
  type SkCanvas,
  type SkColor,
  type SkImage,
  type SkPaint,
  type SkPicture,
  type SkPictureRecorder,
  type SkRuntimeEffect,
  type SkSurface,
} from '@shopify/react-native-skia';
import { PHENOMENON_SLOTS, type EraId } from '@/engine';
import type { Actor } from '../actors';
import type { Stage } from '../cosmos-stage';
import { PALETTES } from '../palettes';
import { easeZoneValue } from './layout';
import { PAIR_LOOK } from './era-look';
import { isDue } from '../perf/frame-stats';
import {
  CRUNCH_PULSES,
  DARK_AGES_SWAP_AFTER_MS,
  DISK_SWAP_AFTER_MS,
  SEQUENCES,
  phaseProgress,
  phaseStart,
  REVEAL_HINT_AFTER_S,
  REVEAL_SECONDS,
} from '../sequence/timeline';
import type { SceneConfig } from '../perf/perf-renderer';
import {
  eventsAfter,
  type EventQueue,
  type SequenceKind,
  type VisualEvent,
} from '../visual-events';
import {
  addCross,
  addPoint,
  createBatches,
  discardBatches,
  flushBatches,
  type Batch,
} from './points';
import {
  burst,
  createPool,
  resizePool,
  spiralBurst,
  stepParticles,
  type ParticlePool,
} from './particles';
import {
  COOLING_SEEDS,
  COOLING_SWAP_AFTER_MS,
  coolingActorKeep,
  coolingBackdrop,
  coolingFront,
  coolingPhaseAt,
  coolingPhaseScale,
  coolingShakeX,
  coolingShakeY,
  drawCooling,
  hash01,
  coolingStarAlpha,
} from './sequences/cooling';
import {
  CRUNCH_SILENCE_AT,
  CRUNCH_TWIST,
  crunchBackdrop,
  crunchExitsFromBlack,
  crunchSequenceOver,
  rebirthDim,
  introDotGrow,
  CRUNCH_REBIRTH_SECONDS,
  rebirthDotVisible,
  rebirthProgress,
  REBIRTH_RUSH,
  rebirthPulse,
  rebirthStars,
  crunchFade,
  crunchFall,
  crunchPhaseScale,
  crunchPulsesStarted,
  crunchShakeX,
  crunchShakeY,
  drawCrunch,
} from './sequences/crunch';
import {
  DARK_AGES_NODES,
  darkAgesActorKeep,
  darkAgesBackdrop,
  darkAgesPhaseScale,
  drawDarkAges,
  layoutWeb,
} from './sequences/dark-ages';
import {
  DISK_FUSIONS,
  diskActorKeep,
  diskActorScale,
  diskBackdrop,
  diskEntry,
  diskFusionAt,
  diskPhaseScale,
  drawDisk,
} from './sequences/disk';
import { DAWN_DISSOLVE_SECONDS, DAWN_IGNITE_AT, dawnBackdrop, dawnEntry } from './sequences/dawn';
import { OCEAN_DISSOLVE_SECONDS, OCEAN_SWAP_AT, oceanEntry } from './sequences/ocean';
import {
  APPROACH_DISSOLVE_SECONDS,
  APPROACH_SWAP_AT,
  approachActorKeep,
  approachBackdrop,
  approachCamera,
  approachEntry,
} from './sequences/approach';
import {
  GALAXY_DISSOLVE_SECONDS,
  GALAXY_UNFOLD_AT,
  galaxyBackdrop,
  galaxyEntry,
  galaxyFall,
  galaxyKeep,
} from './sequences/galaxy';
import { FINALE_EDGE_MS, finaleCover, lifeShown } from './sequences/finale';
import {
  DETONATION_BLAST_AT,
  DETONATION_DISSOLVE_SECONDS,
  DETONATION_PEAK_AT,
  detonationBackdrop,
  detonationBuild,
  detonationFall,
  detonationShakeX,
  detonationShakeY,
  detonationTremble,
  detonationWhite,
  drawFlungStars,
} from './sequences/detonation';
import { STAR_COUNT, drawPrologueDot, drawVoidStars, prologueBackdrop } from './sequences/prologue';
import {
  SCRATCH_SIZE,
  createEchoes,
  createIdentityTrack,
  drawSceneLayers,
  fillIdentityUniforms,
  fillLayerUniforms,
  kindFade,
  noteFusionCatch,
  recordEcho,
  startPoreWave,
  type IdentityTrack,
} from './layers';
import { atomAt, sparkAt } from './layers/common';
import {
  createPhenomenonTrack,
  fillPhenomenonUniforms,
  startPhenomenonBurst,
  type PhenomenonTrack,
} from './layers/phenomenon';
import {
  PHENOMENON_KIND,
  PHENOMENON_RADIUS_DP,
  phenomenonDrift,
  phenomenonMoves,
} from '../phenomenon-spot';
import { DEEP_SKSL } from './deep-shader';
import { FINALE_SKSL, FINALE_UNIFORM_COUNT } from './finale-shader';
import { createDeepTrack, fillDeepUniforms, type DeepTrack } from './layers/deep';
import {
  BANG_UNIFORM_AT,
  CLEAR_OLD_SCENE,
  COSMOS_SKSL,
  DEEP_UNIFORM_COUNT,
  EARTH_A_AT,
  isDeepScene,
  CRUNCH_UNIFORM_AT,
  APPROACH_A_AT,
  DEEP_A_AT,
  DEEP_B_AT,
  FEAT_A_AT,
  FEAT_B_AT,
  BOOST_A_AT,
  BOOST_B_AT,
  BOOST_P_AT,
  MECH_A_AT,
  MECH_B_AT,
  FRONT_UNIFORM_AT,
  DISK_UNIFORM_AT,
  FX_UNIFORM_AT,
  IDENTITY_UNIFORM_AT,
  LAYER_UNIFORM_AT,
  PHEN_UNIFORM_AT,
  SCENE_IDS,
  UNIFORM_COUNT,
} from './scene-shader';
/** Qué imagen del fondo se dibuja: ninguna, la del programa clásico o la del de las eras nuevas. */
const BG_NONE = -1;
const BG_CLASSIC = 0;
const BG_DEEP = 1;
/** El final del juego, con el píxel de las eras nuevas. */
export const BG_FINALE = 2;
import {
  FOG_WINDOW_SECONDS,
  HITSTOP_SECONDS,
  createClock,
  startDissolve,
  stepClock,
  type SceneClock,
} from './scene-clock';
import {
  NO_INTRO,
  type CosmosLayout,
  type IntroGate,
  type SceneInput,
  type ScenePhenomenon,
  type UiShake,
} from './types';

const WHITE = 8;
const SCENE_FPS = 60;
const MAX_RINGS = 8;
const MAX_PAIRS = 24;
const HIDE_MS = 1500;
const BORN_SECONDS = 0.5;
/** Tras un evento `dissolve`, cuánto se espera el cambio de era para disolverlo. */
const DISSOLVE_WAIT_MS = 1000;
/** Margen de una escena congelada por la supernova si la disolución no llega. */
const HOLD_SLACK_MS = 500;
const DIM_ALPHA = 0.65;
/** Brillo que suma la intensidad (unidades de la era) al fondo. */
const GLOW = 0.08;
const BURST_COLORS = [5, 6, 7];
const NOVA_COLORS = [5, 6, 7, WHITE];
/** Escena "vacío" del shader (el prólogo). */
const PROLOGUE_SCENE = -1;
const DETONATION_COLLAPSE_MS = phaseStart('detonation', 'collapse');
const DETONATION_SILENCE_MS = phaseStart('detonation', 'silence');
/** `detonation`: hitos de dibujo (bits de `seq.fired`): el silencio es negro y el golpe lo estalla. */
const FIRED_SILENCE = 1;
const FIRED_BLAST = 2;
const FIRED_WARM = 8;
/** `disk`: un bit por cada una de las 4 primeras fusiones (16, 32, 64 y 128); el pico (la quinta) lo dispara `FIRED_WARM`. */
const FIRED_FUSION = 16;
/** `crunch`: un bit por pulso de onda (`1 << p`) y uno más para el silencio, en `seq.fired`. */
const FIRED_CRUNCH_SILENCE = 1 << 12;
/** `crunch` (vista previa): ya empezó la vuelta del negro a la escena real. */
const FIRED_CRUNCH_LEFT = 1 << 13;
/** `crunch`: partículas que cada pulso lanza desde dos actores o estrellas reales, y cuánto tardan en caer. */
const CRUNCH_SPIRAL_COUNT = 4;
const CRUNCH_SPIRAL_LIFE = 0.9;
/** Una vista previa del crunch vuelve del negro a la escena real en este tiempo. */
const CRUNCH_RETURN_SECONDS = 0.6;
/** Disolución corta al saltear `cooling` antes de `hit3`. */
const SKIP_DISSOLVE_SECONDS = 0.25;
/** Las estrellas del corte: tenues y casi quietas. */
const QUIET_STAR_ALPHA = 0.22;
const QUIET_STAR_SPEED = 0.12;
/** `darkAges`: las estrellas viejas quedan tenues hasta el destello, y este suelta el universo viejo. */
const DARK_AGES_FADE_MS = SEQUENCES.darkAges[0].ms;
const DARK_AGES_LIGHT_MS = phaseStart('darkAges', 'light');
const DARK_AGES_WARM_MS = DARK_AGES_LIGHT_MS + DARK_AGES_SWAP_AFTER_MS;
const DARK_AGES_WARM_SECONDS =
  (SEQUENCES.darkAges[SEQUENCES.darkAges.length - 1].ms - DARK_AGES_SWAP_AFTER_MS) / 1000;
/** `disk`: el pico del destello (última fusión) suelta el universo viejo y arranca la disolución. */
const DISK_EMBER_MS = phaseStart('disk', 'ember');
const DISK_WARM_MS = DISK_EMBER_MS + DISK_SWAP_AFTER_MS;
const DISK_WARM_SECONDS =
  (SEQUENCES.disk[SEQUENCES.disk.length - 1].ms - DISK_SWAP_AFTER_MS) / 1000;
const COOLING_CUT_MS = phaseStart('cooling', 'cut');
const COOLING_HIT3_MS = phaseStart('cooling', 'hit3');
/** El pico del destello del último golpe: suelta el universo viejo y arranca la disolución a naranja. */
const COOLING_WARM_MS = COOLING_HIT3_MS + COOLING_SWAP_AFTER_MS;
/** La disolución de `cooling` dura lo que le queda al último golpe tras el pico. */
const COOLING_WARM_SECONDS =
  (SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms - COOLING_SWAP_AFTER_MS) / 1000;
/** Partículas que salen despedidas con el golpe de la detonación (no se crean más que el pool). */
const BLAST_PARTICLES = 240;
const BLAST_SPEED = 130;
const BLAST_COLORS = [5, 6, 7, WHITE];
const PROLOGUE_STAR_ALPHA = 0.4;
/** Cuánto más se ven las estrellas con todos los toques. */
const PROLOGUE_STAR_GAIN = 0.3;
/** Una vista previa de la detonación (el universo ya existe) se disuelve al vacío en este tiempo. */
const VOID_ENTER_SECONDS = 0.5;
/** La onda de un toque del prólogo vive este tiempo: el fondo se redibuja a pleno hasta que se apaga. */
const PROLOGUE_WAVE_SECONDS = 2;
/** Una capa comprada que no llega a nacer (sin `layerBorn`) aparece sola pasado este tiempo. */
const LAYER_HIDE_SECONDS = 1.5;
/** El estallido chico con que nace la capa de una mejora. */
const LAYER_BURST_PARTICLES = 12;
/** `foam` suma esto a las burbujas por segundo de la espuma de la cuántica. */
const FOAM_PAIR_RATE = 14;

interface Ring {
  x: number;
  y: number;
  /** Segundos vividos y duración. */
  l: number;
  m: number;
  /** Radio final, en celdas. */
  R: number;
}

interface Pair {
  x: number;
  y: number;
  a: number;
  l: number;
  m: number;
}

interface Star {
  /** 0..1 del canvas. */
  x: number;
  y: number;
  p: number;
  big: boolean;
}

interface Frozen {
  input: SceneInput;
  actors: Actor[];
  /** Momento (ms) en que se suelta solo; Infinity = lo suelta el fin del crunch. */
  until: number;
}

/** Secuencia a pantalla completa en curso (`t` en segundos desde que arrancó). */
export interface ActiveSequence {
  kind: SequenceKind;
  t: number;
  durationMs: number;
  /** El director terminó o el jugador salteó: se dibuja el final y se suelta. */
  done: boolean;
  /** Hitos de dibujo ya disparados (bits), para que cada uno ocurra una sola vez. */
  fired: number;
}

export interface CosmosRenderer {
  effect: SkRuntimeEffect;
  /** Programa de las eras nuevas: se compila la primera vez que hace falta (ver `ensureDeep`). */
  deepEffect: SkRuntimeEffect | null;
  /** Uniformes del programa deep: los comunes (copiados de `uniforms`) más el bloque deep. */
  deepUniforms: number[];
  deepSurface: SkSurface | null;
  deepCanvas: SkCanvas | null;
  deepWidth: number;
  deepHeight: number;
  /** Píxel (dp) del programa deep, según la calidad gráfica; el clásico usa `cell`. */
  deepCell: number;
  deepImage: SkImage | null;
  /** Programa del final: se compila cuando la célula está desbloqueada, o al correr el final (ver `ensureFinale`). */
  finaleEffect: SkRuntimeEffect | null;
  /** El programa del final no compiló: no se reintenta y la escena real se sigue dibujando. */
  finaleBroken: boolean;
  /** La falla ya se avisó (ver `takeFinaleFailure`). */
  finaleReported: boolean;
  finaleImage: SkImage | null;
  finaleUniforms: number[];
  /** Ms del final que se dibuja, o -1. */
  finaleMs: number;
  /** Ms desde que se cortó el final (se va con una disolución), o -1. */
  finaleCutMs: number;
  /** Cuánto tapa el final en el cuadro actual, 0..1: su imagen va sobre las del fondo. */
  finaleShown: number;
  /** Imagen del fondo de arriba y la de abajo (disolución entre programas): `BG_*`. */
  bgTop: number;
  bgUnder: number;
  /** Tamaño de la vista en dp (para la superficie deep). */
  viewWidth: number;
  viewHeight: number;
  clearColor: SkColor;
  /** Rasgos de los generadores y ×2 de las eras nuevas (ver `layers/deep`). */
  deepTrack: DeepTrack;
  /** `clock.time` de la última lente gravitatoria (evento `lens`). */
  lensAt: number;
  /** Paleta guardada mientras se dibuja la escena vieja de una disolución entre programas. */
  paletteSave: number[];
  /** Lo que `swapDeepEras` saca del bloque deep para devolverlo después. */
  deepKeep: number[];
  /** Oscurecimiento (`fxA.w`) de la escena vieja de una disolución entre programas; -1: el de `u`. */
  underDim: number;
  recorder: SkPictureRecorder;
  shaderPaint: SkPaint;
  pointPaint: SkPaint;
  dimPaint: SkPaint;
  colors: Record<EraId, SkColor[]>;
  paletteUniforms: Record<EraId, number[]>;
  uniforms: number[];
  surface: SkSurface | null;
  surfaceCanvas: SkCanvas | null;
  lowWidth: number;
  lowHeight: number;
  cell: number;
  image: SkImage | null;
  picture: SkPicture | null;
  lastScene: number;
  lastBackground: number;
  clock: SceneClock;
  pool: ParticlePool;
  rings: Ring[];
  pairs: Pair[];
  pairAcc: number;
  stars: Star[];
  nova: { x: number; y: number; t: number } | null;
  lastEventId: number;
  hidden: { id: string; until: number }[];
  born: { id: string; at: number }[];
  drawnEra: EraId | null;
  /** El verde de la Tierra viva que se muestra, 0..1 (sigue a `SceneInput.life`). */
  life: number;
  dissolveUntil: number;
  frozen: Frozen | null;
  lastInput: SceneInput | null;
  lastActors: Actor[];
  batches: Batch[];
  /** Geometría del frame, en celdas. */
  wCells: number;
  hCells: number;
  zx: number;
  zy: number;
  zw: number;
  zh: number;
  cx: number;
  cy: number;
  /** Caída al centro del crunch, 0..1. */
  k: number;
  /** Giro (rad) de la caída del crunch: 0 fuera de él (ver `addPoint`). */
  twist: number;
  /** Se salteó el crunch antes del negro: el prólogo se disuelve desde el universo viejo en vez de salir del silencio. */
  crunchSkipped: boolean;
  /** `clock.time` en que el vacío empezó a emerger del negro tras el crunch; muy atrás = no hay. */
  rebirthAt: number;
  /** Avance 0..1 de esa reaparición (1 = no hay). */
  rebirth: number;
  /** El jugador tocó durante la reaparición: termina más rápido, sin cortarse (ver `REBIRTH_RUSH`). */
  rebirthRush: boolean;
  /** Duración (s) de la reaparición en curso: la de la intro es más larga que la del crunch. */
  rebirthSeconds: number;
  /** La reaparición en curso es la de la intro: el punto de luz nace de una celda. */
  introDot: boolean;
  /** `id` de la última intro anclada (ver `IntroGate`). */
  introId: number;
  /** El vacío del prólogo está reapareciendo (`revealState.revealing`). */
  revealing: boolean;
  /** Terminó el revelado y pasó el momento del "Tocá" (`revealState.hintReady`). */
  hintReady: boolean;
  /** `clock.time` en que terminó el revelado; -1 si no. */
  revealDoneAt: number;
  shake: UiShake;
  seq: ActiveSequence | null;
  /** Prólogo: avance del punto (toques / meta), 0..1. */
  proProgress: number;
  /** Prólogo: `clock.time` y posición (celdas) del último toque, para su onda en el fondo. */
  proTapAt: number;
  proTapX: number;
  proTapY: number;
  /** El golpe de la detonación ya pasó el pico (o terminó): `scene.prologue` puede seguir en true unos cuadros, pero ya no es vacío. */
  bangFired: boolean;
  /** El frame anterior dibujó el prólogo (para disolver al universo cuando termina). */
  wasPrologue: boolean;
  /** La disolución en curso parte del fondo vacío del prólogo y no de una era. */
  fromPrologue: boolean;
  /** `cooling` o `darkAges` en curso: el universo viejo está congelado hasta el último golpe / el destello, o hasta `sequenceEnd`. */
  transition: boolean;
  /** Posiciones (x, y) del universo viejo de las que nacen los puntos de `cooling`. */
  seeds: number[];
  seedCount: number;
  /** Por semilla: índice de su estrella del cielo, o -1 si viene de un actor. */
  seedSky: number[];
  /** La transición ya llegó al pico del destello: su disolución está en curso (o terminó). */
  transitionWarmed: boolean;
  /** Telaraña de `darkAges`: posición (x, y) de cada nudo y orden en que se enciende. */
  web: number[];
  webRank: number[];
  /** Capas por mejora: cuándo nació cada una (id -> `clock.time`; sin entrada = completa), ecos de toques y memoria de trabajo. */
  layerAt: Record<string, number>;
  echo: number[];
  /** Hay capas esperando a que se descongele el universo (ver `layerAt = Infinity`). */
  layerWaiting: boolean;
  scratch: number[];
  /** Cuánto de `greyDrift` y `starColors` ya apareció (0..1): cambian cómo se dibujan los actores. */
  grey: number;
  starHue: number;
  /** Los fenómenos (frente 1): por cuadrante, cuándo apareció el que se ve y su estallido. */
  phens: PhenomenonTrack[];
  /** Los fenómenos del `input` vivo de este frame (la escena dibujada puede estar congelada). */
  livePhens: readonly ScenePhenomenon[];
  /** Mejoras con identidad (frente 2): la oleada de poros, la brasa en viaje y el brote. */
  identity: IdentityTrack;
}

/**
 * `lastEventId`: id del último evento de la cola al crear el renderer. La cola sobrevive al
 * desmontaje del canvas; así un renderer nuevo no repite eventos viejos.
 */
export function createCosmosRenderer(capacity: number, lastEventId: number): CosmosRenderer {
  'worklet';
  const effect = Skia.RuntimeEffect.Make(COSMOS_SKSL);
  if (effect === null) throw new Error('cosmos SkSL failed to compile');
  const colors = {} as Record<EraId, SkColor[]>;
  const paletteUniforms = {} as Record<EraId, number[]>;
  const eras = Object.keys(PALETTES) as EraId[];
  for (let e = 0; e < eras.length; e++) {
    const era = eras[e];
    const list: SkColor[] = [];
    const flat: number[] = [];
    for (let i = 0; i < 8; i++) {
      const color = Skia.Color(PALETTES[era][i]);
      list.push(color);
      if (i < 6) flat.push(color[0], color[1], color[2]);
    }
    list.push(Skia.Color('#ffffff'));
    colors[era] = list;
    paletteUniforms[era] = flat;
  }
  const uniforms: number[] = [];
  for (let i = 0; i < UNIFORM_COUNT; i++) uniforms.push(0);
  const stars: Star[] = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      p: Math.random() * 6,
      big: Math.random() < 0.25,
    });
  }
  const pointPaint = Skia.Paint();
  pointPaint.setAntiAlias(false);
  pointPaint.setStrokeCap(StrokeCap.Square);
  const dimPaint = Skia.Paint();
  dimPaint.setColor(Skia.Color(`rgba(0, 0, 0, ${DIM_ALPHA})`));
  const deepUniforms: number[] = [];
  for (let i = 0; i < DEEP_UNIFORM_COUNT; i++) deepUniforms.push(0);
  return {
    effect,
    deepEffect: null,
    deepUniforms,
    deepSurface: null,
    deepCanvas: null,
    deepWidth: 0,
    deepHeight: 0,
    deepCell: 4,
    deepImage: null,
    finaleEffect: null,
    finaleBroken: false,
    finaleReported: false,
    finaleImage: null,
    finaleUniforms: new Array<number>(FINALE_UNIFORM_COUNT).fill(0),
    finaleMs: -1,
    finaleCutMs: -1,
    finaleShown: 0,
    bgTop: BG_CLASSIC,
    bgUnder: BG_NONE,
    viewWidth: 0,
    viewHeight: 0,
    clearColor: Skia.Color('transparent'),
    paletteSave: new Array<number>(18).fill(0),
    deepKeep: new Array<number>(6).fill(0),
    underDim: -1,
    deepTrack: createDeepTrack(),
    lensAt: -1e9,
    recorder: Skia.PictureRecorder(),
    shaderPaint: Skia.Paint(),
    pointPaint,
    dimPaint,
    colors,
    paletteUniforms,
    uniforms,
    surface: null,
    surfaceCanvas: null,
    lowWidth: 0,
    lowHeight: 0,
    cell: 4,
    image: null,
    picture: null,
    lastScene: 0,
    lastBackground: 0,
    clock: createClock('quantum', 1),
    pool: createPool(capacity),
    rings: [],
    pairs: [],
    pairAcc: 0,
    stars,
    nova: null,
    lastEventId,
    hidden: [],
    born: [],
    drawnEra: null,
    life: 0,
    dissolveUntil: 0,
    frozen: null,
    lastInput: null,
    lastActors: [],
    batches: createBatches(),
    wCells: 0,
    hCells: 0,
    zx: 0,
    zy: 0,
    zw: 0,
    zh: 0,
    cx: 0,
    cy: 0,
    k: 0,
    twist: 0,
    crunchSkipped: false,
    rebirthAt: -1e9,
    rebirth: 1,
    rebirthRush: false,
    rebirthSeconds: CRUNCH_REBIRTH_SECONDS,
    introDot: false,
    introId: 0,
    revealing: false,
    hintReady: false,
    revealDoneAt: -1,
    shake: { x: 0, y: 0, r: 0 },
    seq: null,
    proProgress: 0,
    proTapAt: -1e9,
    proTapX: 0,
    proTapY: 0,
    bangFired: false,
    wasPrologue: false,
    fromPrologue: false,
    transition: false,
    seeds: new Array<number>(COOLING_SEEDS * 2).fill(0),
    seedCount: 0,
    seedSky: new Array<number>(COOLING_SEEDS).fill(-1),
    transitionWarmed: false,
    web: new Array<number>(DARK_AGES_NODES * 2).fill(0),
    webRank: new Array<number>(DARK_AGES_NODES).fill(0),
    layerAt: {},
    echo: createEchoes(),
    layerWaiting: false,
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    grey: 0,
    starHue: 0,
    phens: Array.from({ length: PHENOMENON_SLOTS }, createPhenomenonTrack),
    livePhens: [],
    identity: createIdentityTrack(),
  };
}

function ensureSurface(r: CosmosRenderer, config: SceneConfig, layout: CosmosLayout): void {
  'worklet';
  const cell = Math.max(1, Math.round(config.pixelDp * layout.density)) / layout.density;
  const deepDp = config.deepPixelDp ?? config.pixelDp;
  r.deepCell = Math.max(1, Math.round(deepDp * layout.density)) / layout.density;
  r.viewWidth = layout.width;
  r.viewHeight = layout.height;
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
  r.lastBackground = 0;
}

function measure(r: CosmosRenderer, layout: CosmosLayout, dt: number): void {
  'worklet';
  const c = r.cell;
  // Si la pantalla o la celda cambian (rotación) o es el primer frame, se encaja de una; si solo se
  // mueve la zona (el HUD aparece tras el Big Bang), se desliza: el núcleo no salta.
  const snap = r.wCells !== layout.width / c || r.hCells !== layout.height / c || r.zw === 0;
  r.wCells = layout.width / c;
  r.hCells = layout.height / c;
  r.zx = snap ? layout.zoneX / c : easeZoneValue(r.zx, layout.zoneX / c, dt);
  r.zy = snap ? layout.zoneY / c : easeZoneValue(r.zy, layout.zoneY / c, dt);
  r.zw = snap ? layout.zoneWidth / c : easeZoneValue(r.zw, layout.zoneWidth / c, dt);
  r.zh = snap ? layout.zoneHeight / c : easeZoneValue(r.zh, layout.zoneHeight / c, dt);
  r.cx = r.zx + r.zw / 2;
  r.cy = r.zy + r.zh / 2;
}

function addRing(r: CosmosRenderer, x: number, y: number, duration: number, radius: number): void {
  'worklet';
  if (r.rings.length >= MAX_RINGS) r.rings.shift();
  r.rings.push({ x, y, l: 0, m: duration, R: radius });
}

function kick(r: CosmosRenderer, input: SceneInput, amount: number): void {
  'worklet';
  if (input.shake) r.clock.shake = Math.max(r.clock.shake, amount);
}

function randomInZone(r: CosmosRenderer): { x: number; y: number } {
  'worklet';
  return {
    x: r.zx + r.zw * (0.1 + Math.random() * 0.8),
    y: r.zy + r.zh * (0.1 + Math.random() * 0.8),
  };
}

function bigBang(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  r.frozen = null;
  r.transition = false;
  r.transitionWarmed = false;
  r.clock.crunch = -1;
  r.clock.dissolve = 1;
  r.drawnEra = input.era;
  r.hidden = [];
  r.born = [];
  r.nova = null;
  if (input.reduceMotion) return;
  burst(r.pool, r.cx, r.cy, 220, 60, BURST_COLORS, 1.6);
  addRing(r, r.cx, r.cy, 1, 60);
  r.clock.punch = 1;
  kick(r, input, 1);
}

function clearParticles(r: CosmosRenderer): void {
  'worklet';
  for (let i = 0; i < r.pool.items.length; i++) r.pool.items[i].life = 0;
}

/**
 * Tras el crunch no hay universo: se vuelve al vacío del prólogo. Si la secuencia llegó al silencio,
 * sale del negro sin disolver; si se salteó antes, se disuelve rápido desde la era vieja.
 */
function enterPrologue(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const from = r.frozen !== null ? r.frozen.input.era : input.era;
  const fromBlack = crunchExitsFromBlack(r.crunchSkipped);
  r.crunchSkipped = false;
  r.frozen = null;
  r.transition = false;
  r.transitionWarmed = false;
  r.clock.crunch = -1;
  r.drawnEra = input.era;
  r.hidden = [];
  r.born = [];
  r.nova = null;
  r.rings = [];
  r.pairs = [];
  clearParticles(r);
  r.proProgress = 0;
  r.proTapAt = -1e9;
  r.bangFired = false;
  r.wasPrologue = true;
  r.fromPrologue = false;
  if (fromBlack) {
    r.clock.dissolve = 1;
    // El vacío no aparece de golpe: emerge del negro (fondo, latido y luz), ver `rebirth`.
    // Es la misma reaparición larga de la intro: fondo, estrellas una a una y el punto naciendo de una celda.
    r.rebirthAt = r.clock.time;
    r.rebirthSeconds = REVEAL_SECONDS;
    r.introDot = true;
    r.rebirthRush = false;
  } else {
    startDissolve(r.clock, from, r.clock.fog);
    r.clock.dissolveSeconds = SKIP_DISSOLVE_SECONDS;
  }
}

/** La vista previa del crunch (sin crunch en la partida) terminó: del negro vuelve la escena real, sin tocar nada más. */
function leaveCrunchPreview(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  if (r.seq !== null) r.seq.fired |= FIRED_CRUNCH_LEFT;
  startDissolve(r.clock, input.era, r.clock.fog);
  r.clock.dissolveSeconds = CRUNCH_RETURN_SECONDS;
  r.fromPrologue = true;
}

/** ¿Terminó la secuencia `crunch` que dibuja el renderer (fin natural, salteo, reemplazo o nunca llegó)? */
function crunchOver(r: CosmosRenderer): boolean {
  'worklet';
  return crunchSequenceOver(r.seq);
}

/**
 * Milisegundos de la detonación en curso, o -1. Con el director terminado (o salteado) ya no hay
 * nada que dibujar: la escena real quedó debajo.
 */
function detonationMs(r: CosmosRenderer): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'detonation' || seq.done) return -1;
  return seq.t * 1000;
}

/** Los hitos de dibujo de la detonación (una sola vez cada uno); con movimiento reducido, ninguno. */
function stepDetonation(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const seq = r.seq;
  const ms = detonationMs(r);
  if (seq === null || ms < 0 || input.reduceMotion) return;
  if ((seq.fired & FIRED_SILENCE) === 0 && ms >= DETONATION_SILENCE_MS) {
    seq.fired |= FIRED_SILENCE;
    // El silencio es negro con un solo punto: no queda ninguna partícula del prólogo.
    clearParticles(r);
  }
  if ((seq.fired & FIRED_BLAST) === 0 && ms >= DETONATION_BLAST_AT) {
    seq.fired |= FIRED_BLAST;
    // El temblor del golpe sale todo del fondo (`bangB`) y del desplazamiento de los puntos: sin `kick`.
    r.clock.punch = 1;
    burst(r.pool, r.cx, r.cy, BLAST_PARTICLES, BLAST_SPEED, BLAST_COLORS, 1.8);
  }
}

/** Milisegundos del crunch en curso con dibujo completo, o -1 (con movimiento reducido solo hay fundido). */
function crunchElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'crunch' || seq.done || rm || crunchOver(r)) return -1;
  return seq.t * 1000;
}

/** Avance 0..1 del fundido a negro del crunch con movimiento reducido, o -1. */
function crunchFadeU(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'crunch' || seq.done || !rm || crunchOver(r)) return -1;
  return (seq.t * 1000) / seq.durationMs;
}

/**
 * Los hitos de dibujo del crunch: cada pulso de onda que llega lanza partículas que caen en espiral
 * desde dos actores o estrellas reales y late el núcleo; el silencio lo apaga todo (partículas
 * incluidas). Una sola vez cada hito; con movimiento reducido, ninguno.
 */
function stepCrunch(r: CosmosRenderer, input: SceneInput, ms: number): void {
  'worklet';
  const seq = r.seq;
  if (seq === null || ms < 0 || input.reduceMotion) return;
  if (ms >= CRUNCH_SILENCE_AT) {
    if ((seq.fired & FIRED_CRUNCH_SILENCE) === 0) {
      seq.fired |= FIRED_CRUNCH_SILENCE;
      clearParticles(r);
      r.clock.punch = 0;
    }
    return;
  }
  const started = crunchPulsesStarted(ms);
  for (let p = 0; p < CRUNCH_PULSES; p++) {
    const bit = 1 << p;
    if ((seq.fired & bit) !== 0 || started < p) continue;
    seq.fired |= bit;
    r.clock.punch = Math.max(r.clock.punch, 0.8);
    if (r.seedCount === 0) continue;
    // Siempre los mismos actores para el mismo pulso: nada de azar.
    let n = p * 7 + 1;
    const random = () => {
      'worklet';
      n++;
      return hash01(n, 51);
    };
    for (let j = 0; j < 2; j++) {
      const seed = (p * 5 + j * 7) % r.seedCount;
      spiralBurst(
        r.pool,
        r.seeds[seed * 2],
        r.seeds[seed * 2 + 1],
        r.cx,
        r.cy,
        CRUNCH_SPIRAL_COUNT,
        BURST_COLORS,
        CRUNCH_SPIRAL_LIFE,
        random,
      );
    }
  }
}

/** Guarda dónde estaban los actores y las estrellas del universo viejo: de ahí nacen los núcleos. */
function captureSeeds(r: CosmosRenderer, actors: Actor[]): void {
  'worklet';
  let n = 0;
  const step = Math.max(1, Math.floor(actors.length / (COOLING_SEEDS - 4)));
  for (let i = 0; i < actors.length && n < COOLING_SEEDS - 4; i += step) {
    r.seeds[n * 2] = r.zx + actors[i].x * r.zw;
    r.seeds[n * 2 + 1] = r.zy + actors[i].y * r.zh;
    r.seedSky[n] = -1;
    n++;
  }
  for (let i = 0; i < r.stars.length && n < COOLING_SEEDS; i += 3) {
    r.seeds[n * 2] = r.stars[i].x * r.wCells;
    r.seeds[n * 2 + 1] = r.stars[i].y * r.hCells;
    r.seedSky[n] = i;
    n++;
  }
  r.seedCount = n;
}

/** Arma la telaraña de `darkAges` sobre las estrellas reales del cielo (los nudos se pegan a las cercanas). */
function buildWeb(r: CosmosRenderer): void {
  'worklet';
  const stars: number[] = [];
  for (let i = 0; i < r.stars.length; i++) {
    stars.push(r.stars[i].x * r.wCells, r.stars[i].y * r.hCells);
  }
  layoutWeb(r.web, r.webRank, r.zx, r.zy, r.zw, r.zh, r.cx, r.cy, stars, r.stars.length);
}

/**
 * Empieza `cooling`, `darkAges`, `galaxy` o `disk`. El evento llega antes que el estado nuevo: lo dibujado en el frame
 * anterior es el universo viejo, que se congela hasta el último golpe / el destello (o hasta el fin
 * de la secuencia si se saltea). Con movimiento reducido no hay secuencia que dibujar: la disolución
 * corta de siempre.
 */
function beginTransition(
  r: CosmosRenderer,
  input: SceneInput,
  now: number,
  kind: SequenceKind,
): void {
  'worklet';
  if (input.reduceMotion) {
    r.dissolveUntil = now + DISSOLVE_WAIT_MS;
    return;
  }
  r.transition = true;
  if (r.frozen !== null) {
    // Ya hay un congelado (la supernova de antes): es el universo viejo, que ahora espera a `hit3`.
    r.frozen.until = Infinity;
  } else if (r.lastInput !== null) {
    r.frozen = { input: r.lastInput, actors: r.lastActors, until: Infinity };
  }
  if (kind === 'darkAges') {
    buildWeb(r);
  } else if (kind !== 'galaxy' && kind !== 'dawn' && kind !== 'ocean' && kind !== 'approach') {
    captureSeeds(r, r.frozen !== null ? r.frozen.actors : r.lastActors);
  }
}

/**
 * Fin de la transición (natural, salteo o reemplazo): suelta el universo viejo. Si el pico del
 * destello ya había pasado, su disolución sigue sola (sin salto). Si se saltea antes, arranca una
 * disolución corta desde el universo viejo hacia la era nueva en vez de cortar en seco.
 */
function endTransition(r: CosmosRenderer): void {
  'worklet';
  if (!r.transition) return;
  r.transition = false;
  const warmed = r.transitionWarmed;
  r.transitionWarmed = false;
  // Un crunch en curso es dueño de su propio congelado.
  if (r.frozen !== null && r.clock.crunch < 0) {
    if (!warmed) {
      startDissolve(r.clock, r.frozen.input.era, r.clock.fog);
      r.clock.dissolveSeconds = SKIP_DISSOLVE_SECONDS;
    }
    r.frozen = null;
  }
  r.fromPrologue = false;
}

/** Los choques de grumos de `disk` sacuden la pantalla un poco más cada vez (una sola vez cada uno). */
function stepDisk(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.done || seq.kind !== 'disk' || input.reduceMotion) return;
  for (let i = 0; i < DISK_FUSIONS - 1; i++) {
    const bit = FIRED_FUSION << i;
    if ((seq.fired & bit) !== 0 || seq.t * 1000 < diskFusionAt(i)) continue;
    seq.fired |= bit;
    r.clock.punch = Math.max(r.clock.punch, 0.6);
    kick(r, input, 0.15 + 0.1 * i);
  }
}

/** El pico del destello: el universo viejo se suelta y la disolución lleva la paleta vieja a la nueva. */
function stepTransition(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.done || !r.transition) return;
  const disk = seq.kind === 'disk';
  const cooling = seq.kind === 'cooling';
  const galaxy = seq.kind === 'galaxy';
  const dawn = seq.kind === 'dawn';
  const ocean = seq.kind === 'ocean';
  const approach = seq.kind === 'approach';
  if (!cooling && !disk && !galaxy && !dawn && !ocean && !approach && seq.kind !== 'darkAges')
    return;
  if ((seq.fired & FIRED_WARM) !== 0) return;
  const warmMs = cooling
    ? COOLING_WARM_MS
    : disk
      ? DISK_WARM_MS
      : galaxy
        ? GALAXY_UNFOLD_AT
        : dawn
          ? DAWN_IGNITE_AT
          : ocean
            ? OCEAN_SWAP_AT
            : approach
              ? APPROACH_SWAP_AT
              : DARK_AGES_WARM_MS;
  if (seq.t * 1000 < warmMs) return;
  seq.fired |= FIRED_WARM;
  r.transitionWarmed = true;
  const from = r.frozen !== null ? r.frozen.input.era : r.clock.fromEra;
  if (r.frozen !== null && r.clock.crunch < 0) r.frozen = null;
  startDissolve(r.clock, from, r.clock.fog);
  r.clock.dissolveSeconds = cooling
    ? COOLING_WARM_SECONDS
    : disk
      ? DISK_WARM_SECONDS
      : galaxy
        ? GALAXY_DISSOLVE_SECONDS
        : dawn
          ? DAWN_DISSOLVE_SECONDS
          : ocean
            ? OCEAN_DISSOLVE_SECONDS
            : approach
              ? APPROACH_DISSOLVE_SECONDS
              : DARK_AGES_WARM_SECONDS;
  r.fromPrologue = false;
  r.drawnEra = input.era;
  // La última fusión es el golpe más fuerte.
  if (disk) {
    r.clock.punch = 1;
    kick(r, input, 0.6);
  }
}

function applyEvent(r: CosmosRenderer, event: VisualEvent, input: SceneInput, now: number): void {
  'worklet';
  const rm = input.reduceMotion;
  switch (event.type) {
    case 'tap': {
      r.clock.heat = event.heat;
      r.clock.msSinceTap = 0;
      if (rm) return;
      const x = event.x / r.cell;
      const y = event.y / r.cell;
      const h = event.heat;
      // Resonancia del vacío: el toque deja un eco en el propio plasma (lo dibuja el shader).
      if (input.layers.indexOf('vacuumResonance') >= 0) recordEcho(r, x, y);
      burst(r.pool, x, y, Math.round(12 + h * 30), 18 + h * 20, BURST_COLORS, 0.7 + h * 0.4);
      addRing(r, x, y, 0.45, 8 + h * 10);
      r.clock.punch = 1;
      kick(r, input, 0.08 + h * 0.17);
      return;
    }
    case 'launch':
      for (let i = 0; i < event.hide.length; i++) {
        const id = event.hide[i];
        if (id.startsWith('layer:')) {
          // La capa de una mejora recién comprada: nace en el futuro, y `layerBorn` lo adelanta.
          r.layerAt[id.slice(6)] = r.clock.time + LAYER_HIDE_SECONDS;
        } else {
          r.hidden.push({ id, until: now + HIDE_MS });
        }
      }
      // La capa de una mejora nace sin sacudir la escena: solo los generadores (que lanzan partículas) la sienten.
      if (!event.hide.some((id) => id.startsWith('layer:'))) kick(r, input, 0.2);
      return;
    case 'land': {
      if (r.hidden.length > 0) r.hidden = r.hidden.filter((h) => !event.reveal.includes(h.id));
      for (let i = 0; i < event.reveal.length; i++) {
        r.born.push({ id: event.reveal[i], at: r.clock.time });
      }
      if (rm) return;
      const x = event.x / r.cell;
      const y = event.y / r.cell;
      const t = event.threshold ?? 0;
      burst(r.pool, x, y, 26 + t, 24 + t * 0.2, BURST_COLORS, 0.9 + t / 200);
      addRing(r, x, y, 0.5 + t / 200, 10 + t * 0.3);
      r.clock.punch = Math.max(r.clock.punch, 0.6);
      r.clock.hitstop = HITSTOP_SECONDS;
      if (t > 0) kick(r, input, 0.3 + t / 200);
      return;
    }
    case 'shake':
      kick(r, input, event.amount);
      return;
    case 'redHot':
      if (rm) return;
      burst(r.pool, r.cx, r.cy, 60, 40, BURST_COLORS, 1.2);
      kick(r, input, 0.5);
      return;
    case 'bursts':
      if (!rm) {
        for (let i = 0; i < event.count; i++) {
          const p = randomInZone(r);
          burst(r.pool, p.x, p.y, 22, 28, BURST_COLORS, 1.2);
        }
      }
      kick(r, input, event.shake);
      return;
    case 'dissolve':
      // Durante una transición el congelado y la disolución son de la secuencia.
      if (r.transition) return;
      r.dissolveUntil = now + DISSOLVE_WAIT_MS;
      if (r.frozen !== null && r.clock.crunch < 0) r.frozen = null;
      return;
    case 'fog':
      r.clock.fogWindow = FOG_WINDOW_SECONDS;
      return;
    case 'planet':
      r.clock.planetBorn = r.clock.time;
      return;
    case 'lens':
      r.lensAt = r.clock.time;
      return;
    case 'supernova': {
      const cast = r.frozen ? r.frozen.actors : r.lastActors;
      let x = r.cx;
      let y = r.cy;
      const stars = cast.filter((a) => a.kind === 'star');
      if (stars.length > 0) {
        const star = stars[Math.floor(Math.random() * stars.length)];
        x = r.zx + star.x * r.zw;
        y = r.zy + star.y * r.zh;
      }
      if (event.holdMs > 0 && r.lastInput !== null) {
        r.frozen = {
          input: r.lastInput,
          actors: r.lastActors,
          until: now + event.holdMs + HOLD_SLACK_MS,
        };
      }
      kick(r, input, 0.6);
      if (rm) return;
      r.nova = { x, y, t: 0 };
      burst(r.pool, x, y, 90, 45, NOVA_COLORS, 1.5);
      return;
    }
    case 'crunch':
      r.clock.crunch = 0;
      r.layerAt = {};
      // El evento llega antes que el estado nuevo: lo dibujado en el frame anterior es el universo viejo.
      if (r.lastInput !== null) {
        r.frozen = { input: r.lastInput, actors: r.lastActors, until: Infinity };
      }
      r.crunchSkipped = false;
      r.rebirthAt = -1e9;
      r.rebirthRush = false;
      return;
    case 'sequence':
      r.seq = { kind: event.kind, t: 0, durationMs: event.durationMs, done: false, fired: 0 };
      if (event.kind === 'crunch') {
        // De los actores y estrellas que ya están en pantalla salen las estelas y las partículas del remolino.
        captureSeeds(r, r.lastActors);
        r.crunchSkipped = false;
        return;
      }
      if (
        event.kind === 'cooling' ||
        event.kind === 'darkAges' ||
        event.kind === 'disk' ||
        event.kind === 'galaxy' ||
        event.kind === 'dawn' ||
        event.kind === 'ocean' ||
        event.kind === 'approach'
      ) {
        beginTransition(r, input, now, event.kind);
      }
      return;
    case 'sequenceEnd':
      if (r.seq !== null) {
        // Un salteo antes del pico: el estado ya está encendido aunque React todavía no lo propagó.
        if (r.seq.kind === 'detonation') r.bangFired = true;
        // Un salteo o reemplazo (lo dice el director, no el reloj del renderer): el prólogo se disuelve
        // desde el universo viejo y no sale del silencio.
        if (r.seq.kind === 'crunch' && event.skipped === true) r.crunchSkipped = true;
        r.seq.done = true;
        r.seq.t = r.seq.durationMs / 1000;
      }
      endTransition(r);
      return;
    case 'introSkip':
      // Si todavía espera en negro (el logo está encima), arranca ya; después corre rápido.
      if (r.rebirthAt > -1e8) {
        r.rebirthAt = Math.min(r.rebirthAt, r.clock.time);
        r.rebirthRush = true;
      }
      return;
    case 'prologueTap': {
      // Un toque suelto fuera del prólogo (p. ej. justo al detonar) no hace nada.
      if (!input.prologue) return;
      r.proProgress = event.progress;
      r.clock.punch = 1;
      // Tocar durante el fundido del vacío lo acelera: el jugador quiere seguir, y no se corta de golpe.
      if (r.rebirthAt > -1e8) r.rebirthRush = true;
      if (rm) return;
      r.proTapAt = r.clock.time;
      r.proTapX = event.x / r.cell;
      r.proTapY = event.y / r.cell;
      spiralBurst(
        r.pool,
        event.x / r.cell,
        event.y / r.cell,
        r.cx,
        r.cy,
        10 + Math.round(6 * event.progress),
        BURST_COLORS,
        1.1,
      );
      return;
    }
    case 'phenomenonCaught': {
      if (rm) return;
      let x = event.x / r.cell;
      let y = event.y / r.cell;
      const kind = PHENOMENON_KIND[event.era];
      // Al cuadrante del fenómeno cazado, aunque ya no esté en la escena.
      const track = r.phens[event.slot];
      // El cometa y el meteorito estallan donde están ahora, no donde nacieron.
      if (track !== undefined && phenomenonMoves(kind)) {
        const drift =
          (phenomenonDrift(kind, r.clock.time - track.bornAt) * PHENOMENON_RADIUS_DP) / r.cell;
        const dx = r.cx - x;
        const dy = r.cy - y;
        const len = Math.max(Math.hypot(dx, dy), 0.001);
        x += (dx / len) * drift;
        y += (dy / len) * drift;
      }
      if (track !== undefined) startPhenomenonBurst(track, r.clock.time, x, y, kind);
      // Las mejoras con identidad reaccionan: los poros se abren hacia el eco y la brasa nace acá.
      if (event.echo !== undefined) {
        startPoreWave(r.identity, r.clock.time, x, y, event.echo.x / r.cell, event.echo.y / r.cell);
      }
      if (event.era === 'nucleosynthesis' || event.era === 'planet') {
        noteFusionCatch(r.identity, r.clock.time, x, y);
      }
      burst(r.pool, x, y, 30, 22, BURST_COLORS, 0.8);
      r.clock.punch = Math.max(r.clock.punch, 0.5);
      kick(r, input, 0.25);
      return;
    }
    case 'layerBorn': {
      // Sin movimiento la capa está completa de entrada (sin fundido ni estallido).
      if (rm) {
        delete r.layerAt[event.upgrade];
        return;
      }
      // Solo si la capa todavía espera (escondida al comprar): un `layerBorn` tardío (pasó el
      // respaldo de 1,5 s) o de antes de un crunch no la hace parpadear ni dispara el estallido.
      const waiting = r.layerAt[event.upgrade];
      if (waiting === undefined || waiting <= r.clock.time) return;
      r.layerAt[event.upgrade] = r.clock.time;
      burst(
        r.pool,
        event.x / r.cell,
        event.y / r.cell,
        LAYER_BURST_PARTICLES,
        22,
        BURST_COLORS,
        0.7,
      );
      return;
    }
  }
}

/**
 * Cuánto de lo que sale de los actores (y de las capas) se ve en una transición: 1 si no hay.
 * `cover`: cuánto tapa el final.
 */
function actorKeep(
  coolingMs: number,
  darkMs: number,
  diskMs: number,
  galaxyMs: number,
  approachMs: number,
  cover: number,
): number {
  'worklet';
  if (cover > 0) return 1 - cover;
  if (approachMs >= 0) return approachActorKeep(approachMs);
  return coolingMs >= 0
    ? coolingActorKeep(coolingMs)
    : darkMs >= 0
      ? darkAgesActorKeep(darkMs)
      : diskMs >= 0
        ? diskActorKeep(diskMs)
        : galaxyMs >= 0
          ? galaxyKeep(galaxyMs)
          : 1;
}

/** Los tramos en que no hay actores ni capas: el universo contiene el aliento. */
function isQuiet(coolingMs: number, darkMs: number): boolean {
  'worklet';
  return (
    (coolingMs >= COOLING_CUT_MS && coolingMs < COOLING_HIT3_MS) ||
    (darkMs >= DARK_AGES_FADE_MS / 2 && darkMs < DARK_AGES_WARM_MS)
  );
}

/** Compila el programa de las eras nuevas si todavía no está. */
function ensureDeep(r: CosmosRenderer): SkRuntimeEffect {
  'worklet';
  if (r.deepEffect === null) {
    const effect = Skia.RuntimeEffect.Make(DEEP_SKSL);
    if (effect === null) throw new Error('deep SkSL failed to compile');
    r.deepEffect = effect;
  }
  return r.deepEffect;
}

function ensureDeepSurface(r: CosmosRenderer): void {
  'worklet';
  const w = Math.ceil(r.viewWidth / r.deepCell);
  const h = Math.ceil(r.viewHeight / r.deepCell);
  if (r.deepSurface && r.deepWidth === w && r.deepHeight === h) return;
  r.deepSurface?.dispose();
  r.deepSurface = Skia.Surface.MakeOffscreen(w, h);
  if (!r.deepSurface) throw new Error('Skia.Surface.MakeOffscreen returned null');
  r.deepCanvas = r.deepSurface.getCanvas();
  r.deepWidth = w;
  r.deepHeight = h;
}

/** Compila el programa del final si todavía no está; `false` si no se puede. */
function ensureFinale(r: CosmosRenderer): boolean {
  'worklet';
  if (r.finaleEffect !== null) return true;
  if (r.finaleBroken) return false;
  try {
    r.finaleEffect = Skia.RuntimeEffect.Make(FINALE_SKSL);
  } catch {
    r.finaleEffect = null;
  }
  r.finaleBroken = r.finaleEffect === null;
  return !r.finaleBroken;
}

/** `true` una sola vez si el programa del final no compiló: para que el canvas lo avise. */
export function takeFinaleFailure(r: CosmosRenderer): boolean {
  'worklet';
  if (!r.finaleBroken || r.finaleReported) return false;
  r.finaleReported = true;
  return true;
}

/** Los cuadros que sirven para medir la calidad automática: sin secuencia ni final a la vista. */
export function autoMeasurable(r: CosmosRenderer): boolean {
  'worklet';
  return r.seq === null && r.finaleMs < 0;
}

/** Sigue al final de la secuencia `finale`; si se va antes de tiempo, lleva la cuenta del corte. */
function stepFinale(r: CosmosRenderer, rm: boolean, dt: number): void {
  'worklet';
  const seq = r.seq;
  const crunching = r.clock.crunch >= 0;
  if (seq !== null && seq.kind === 'finale' && !seq.done && !rm && !crunching) {
    r.finaleMs = seq.t * 1000;
    r.finaleCutMs = -1;
    return;
  }
  if (r.finaleMs < 0) return;
  r.finaleCutMs = r.finaleCutMs < 0 ? 0 : r.finaleCutMs + dt * 1000;
  // Otra secuencia o un crunch lo cortan en el acto.
  if (r.finaleCutMs >= FINALE_EDGE_MS || (seq !== null && seq.kind !== 'finale') || crunching) {
    r.finaleMs = -1;
    r.finaleCutMs = -1;
  }
}

/**
 * El final, en la superficie de las eras nuevas (con celdas transparentes). Es una capa aparte: no
 * toca `bgTop` ni `bgUnder`.
 */
function paintFinale(r: CosmosRenderer, cover: number): void {
  'worklet';
  ensureDeepSurface(r);
  const u = r.finaleUniforms;
  u[0] = r.wCells;
  u[1] = r.cx;
  u[2] = r.cy;
  u[3] = r.deepCell / r.cell;
  u[4] = r.finaleMs / 1000;
  u[5] = cover;
  u[6] = 0;
  const shader = r.finaleEffect!.makeShader(u);
  r.shaderPaint.setShader(shader);
  r.deepCanvas!.clear(r.clearColor);
  r.deepCanvas!.drawPaint(r.shaderPaint);
  r.shaderPaint.setShader(null);
  shader.dispose();
  r.deepSurface!.flush();
  const previous = r.finaleImage;
  r.finaleImage = r.deepSurface!.makeImageSnapshot();
  previous?.dispose();
}

/** Dibuja `u` con el programa clásico; con `clear`, sobre la superficie vacía (celdas transparentes). */
function paintClassic(r: CosmosRenderer, u: number[], clear: boolean): void {
  'worklet';
  const shader = r.effect.makeShader(u);
  r.shaderPaint.setShader(shader);
  if (clear) r.surfaceCanvas!.clear(r.clearColor);
  r.surfaceCanvas!.drawPaint(r.shaderPaint);
  r.shaderPaint.setShader(null);
  shader.dispose();
  r.surface!.flush();
  const previous = r.image;
  r.image = r.surface!.makeImageSnapshot();
  // La picture anterior guarda su propia referencia: soltar la nuestra es seguro.
  previous?.dispose();
}

/** Dibuja `u` (más el bloque deep, ya escrito en `deepUniforms`) con el programa de las eras nuevas. */
function paintDeep(r: CosmosRenderer, u: number[], clear: boolean): void {
  'worklet';
  const effect = ensureDeep(r);
  ensureDeepSurface(r);
  const d = r.deepUniforms;
  for (let i = 0; i < UNIFORM_COUNT; i++) d[i] = u[i];
  const shader = effect.makeShader(d);
  r.shaderPaint.setShader(shader);
  if (clear) r.deepCanvas!.clear(r.clearColor);
  r.deepCanvas!.drawPaint(r.shaderPaint);
  r.shaderPaint.setShader(null);
  shader.dispose();
  r.deepSurface!.flush();
  const previous = r.deepImage;
  r.deepImage = r.deepSurface!.makeImageSnapshot();
  previous?.dispose();
}

function paintScene(r: CosmosRenderer, u: number[], clear: boolean): number {
  'worklet';
  if (isDeepScene(u[6])) {
    paintDeep(r, u, clear);
    return BG_DEEP;
  }
  paintClassic(r, u, clear);
  return BG_CLASSIC;
}

/** Los bloques del bloque deep que se intercambian entre la era actual (A) y la anterior (B). */
const DEEP_SWAP_PAIRS: readonly (readonly [number, number])[] = [
  [FEAT_A_AT, FEAT_B_AT],
  [BOOST_A_AT, BOOST_B_AT],
  [MECH_A_AT, MECH_B_AT],
];

/**
 * El bloque deep habla de la era actual (A) y de la anterior (B). Abajo de una disolución hacia una
 * era vieja se dibuja la que se va con el programa deep, como si fuera la actual: este cambio le da
 * sus propios datos. Aplicarlo dos veces lo deshace; `keep` guarda lo que no tiene par.
 */
function swapDeepEras(d: number[], keep: number[], back: boolean): void {
  'worklet';
  for (let i = 0; i < 4; i++) {
    for (const [a, b] of DEEP_SWAP_PAIRS) {
      const v = d[a + i];
      d[a + i] = d[b + i];
      d[b + i] = v;
    }
  }
  if (back) {
    for (let i = 0; i < 4; i++) d[BOOST_P_AT + i] = keep[i];
    d[DEEP_A_AT + 3] = keep[4];
    d[DEEP_B_AT + 2] = keep[5];
    return;
  }
  // La que se va ya está completa: sin pulso de ×2, sin entrada y sin liberación en curso.
  for (let i = 0; i < 4; i++) {
    keep[i] = d[BOOST_P_AT + i];
    d[BOOST_P_AT + i] = 0;
  }
  keep[4] = d[DEEP_A_AT + 3];
  d[DEEP_A_AT + 3] = 1;
  keep[5] = d[DEEP_B_AT + 2];
  d[DEEP_B_AT + 2] = 0;
}

/**
 * Dibuja el fondo. Una disolución entre escenas del mismo programa la resuelve el shader; entre
 * programas, la escena vieja se dibuja entera con el suyo (abajo) y la nueva con el suyo encima, con
 * las celdas viejas transparentes (`CLEAR_OLD_SCENE`).
 */
function paintBackground(r: CosmosRenderer, u: number[]): void {
  'worklet';
  const to = u[6];
  const from = u[8];
  const crossing = u[10] < 1 && u[FRONT_UNIFORM_AT] <= 0 && isDeepScene(to) !== isDeepScene(from);
  if (!crossing) {
    r.bgTop = paintScene(r, u, false);
    r.bgUnder = BG_NONE;
    return;
  }
  const fog = u[7];
  const dissolve = u[10];
  const s = r.paletteSave;
  for (let i = 0; i < 18; i++) {
    s[i] = u[12 + i];
    u[12 + i] = u[30 + i];
  }
  u[6] = from;
  u[7] = u[9];
  u[10] = 1;
  const dim = u[FX_UNIFORM_AT + 3];
  if (r.underDim >= 0) u[FX_UNIFORM_AT + 3] = r.underDim;
  const leaving = isDeepScene(from);
  if (leaving) swapDeepEras(r.deepUniforms, r.deepKeep, false);
  r.bgUnder = paintScene(r, u, false);
  if (leaving) swapDeepEras(r.deepUniforms, r.deepKeep, true);
  u[FX_UNIFORM_AT + 3] = dim;
  for (let i = 0; i < 18; i++) u[12 + i] = s[i];
  u[6] = to;
  u[7] = fog;
  u[10] = dissolve;
  u[8] = CLEAR_OLD_SCENE;
  r.bgTop = paintScene(r, u, true);
  u[8] = from;
}

/** Estira una imagen del fondo (la de `which`) a la vista, sin suavizar. */
function drawBackdrop(r: CosmosRenderer, canvas: SkCanvas, which: number): void {
  'worklet';
  const deep = which !== BG_CLASSIC;
  const image = which === BG_FINALE ? r.finaleImage : deep ? r.deepImage : r.image;
  if (image === null) return;
  const w = deep ? r.deepWidth : r.lowWidth;
  const h = deep ? r.deepHeight : r.lowHeight;
  const cell = deep ? r.deepCell : r.cell;
  canvas.drawImageRectOptions(
    image,
    { x: 0, y: 0, width: w, height: h },
    { x: 0, y: 0, width: w * cell, height: h * cell },
    FilterMode.Nearest,
    MipmapMode.None,
  );
}

/** El último fondo dibujado usó el programa de las eras nuevas (para la medición automática). */
export function drewDeep(r: CosmosRenderer): boolean {
  'worklet';
  // El final se dibuja con el píxel de las eras nuevas: cuenta como ellas.
  return r.bgTop === BG_DEEP || r.bgUnder === BG_DEEP || r.finaleShown > 0;
}

function renderBackground(
  r: CosmosRenderer,
  scene: SceneInput,
  cast: readonly Actor[],
  coolingMs: number,
  darkMs: number,
  diskMs: number,
  proMode: boolean,
  detMs: number,
  proProgress: number,
  crunchMs: number,
  crunchFadeAt: number,
  galaxyMs: number,
  dawnMs: number,
  oceanMs: number,
  approachMs: number,
  cover: number,
): void {
  'worklet';
  const c = r.clock;
  const u = r.uniforms;
  // Las capas del fondo se apagan y vuelven con los actores (y se van del todo en el apagón).
  const layerKeep = isQuiet(coolingMs, darkMs)
    ? 0
    : actorKeep(coolingMs, darkMs, diskMs, galaxyMs, approachMs, cover);
  // El fondo vive la secuencia: calor, oscuridad y pulsos de `cooling`; apagón, telaraña y luz de
  // `darkAges`; zoom, anillo de polvo, fusiones y brasa de `disk`.
  let shakeX = 0;
  let shakeY = 0;
  // Todo en 0 es la escena de siempre: se limpia el bloque de transiciones y se escribe el que corre.
  for (let i = FX_UNIFORM_AT; i < UNIFORM_COUNT; i++) u[i] = 0;
  if (crunchMs >= 0) {
    crunchBackdrop(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, crunchMs, r.cx, r.cy);
    // El temblor de cámara es del fondo (bangB) y de los puntos a la vez; sin el ajuste de sacudidas, quieto.
    if (scene.shake) {
      u[BANG_UNIFORM_AT + 4] = crunchShakeX(crunchMs);
      u[BANG_UNIFORM_AT + 5] = crunchShakeY(crunchMs);
    }
  } else if (crunchFadeAt >= 0) {
    crunchFade(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, crunchFadeAt, r.cx, r.cy);
  } else if (detMs >= 0) {
    detonationBackdrop(u, FX_UNIFORM_AT, BANG_UNIFORM_AT, detMs, r.cx, r.cy, proProgress);
  } else if (proMode) {
    // Sin movimiento reducido cada toque lanza una onda por las grietas; con él, las grietas crecen quietas.
    const tapAge = scene.reduceMotion ? -1 : c.time - r.proTapAt;
    prologueBackdrop(u, FX_UNIFORM_AT, BANG_UNIFORM_AT, proProgress, tapAge, r.proTapX, r.proTapY);
    // Tras el crunch el vacío emerge del negro: el apagón del propio fondo baja y late una vez.
    if (r.rebirth < 1) {
      u[BANG_UNIFORM_AT + 3] = rebirthDim(r.rebirth);
      if (!scene.reduceMotion) u[FX_UNIFORM_AT] += rebirthPulse(r.rebirth);
    }
  } else if (galaxyMs >= 0) {
    galaxyBackdrop(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, galaxyMs, r.cx, r.cy);
  } else if (dawnMs >= 0) {
    dawnBackdrop(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, dawnMs, r.cx, r.cy);
  } else if (approachMs >= 0) {
    approachBackdrop(u, FX_UNIFORM_AT, approachMs, r.cx, r.cy);
  } else if (diskMs >= 0) {
    diskBackdrop(u, FX_UNIFORM_AT, DISK_UNIFORM_AT, diskMs, r.cx, r.cy, r.wCells);
  } else if (darkMs >= 0) {
    darkAgesBackdrop(u, FX_UNIFORM_AT, darkMs, r.web, r.webRank, r.cx, r.cy);
  } else if (coolingMs >= 0) {
    coolingBackdrop(u, FX_UNIFORM_AT, coolingMs, r.cx, r.cy);
    const phase = coolingPhaseAt(coolingMs);
    const pu = phaseProgress('cooling', phase, coolingMs);
    shakeX = coolingShakeX(phase, pu, c.time);
    shakeY = coolingShakeY(phase, pu, c.time);
    // El impacto sigue al temblor: la onda nace donde chocan los núcleos.
    u[FX_UNIFORM_AT + 5] += shakeX;
    u[FX_UNIFORM_AT + 6] += shakeY;
  }
  u[0] = r.wCells;
  u[1] = r.cx + shakeX;
  u[2] = r.cy + shakeY;
  u[3] = c.phase;
  u[4] = c.heat;
  u[5] = r.k;
  u[6] = proMode ? PROLOGUE_SCENE : SCENE_IDS[scene.era];
  u[7] = c.fog;
  u[8] = r.fromPrologue ? PROLOGUE_SCENE : SCENE_IDS[c.fromEra];
  u[9] = c.fromFog;
  u[10] = c.dissolve;
  u[11] = scene.intensity * GLOW;
  // El vacío es de la paleta cuántica aunque la escena (una vista previa) sea de otra era.
  const palette = r.paletteUniforms[proMode ? 'quantum' : scene.era];
  // `ocean`: el globo de lava conserva la paleta de la planetaria mientras se apaga (ver `DEEP_SKSL`).
  const from =
    oceanMs >= 0
      ? r.paletteUniforms.planet
      : r.paletteUniforms[r.fromPrologue ? 'quantum' : c.fromEra];
  for (let i = 0; i < 18; i++) {
    u[12 + i] = palette[i];
    u[30 + i] = from[i];
  }
  // cooling, el frente de onda: el shader pinta la nucleosíntesis (paleta en `fromPalette`) dentro del
  // radio y la cuántica (`palette`) por delante; sin disolución (escena 0, `dissolve` en 1).
  const front = coolingMs >= 0 ? coolingFront(coolingMs) : 0;
  if (front > 0) {
    const quantum = r.paletteUniforms.quantum;
    const nucleo = r.paletteUniforms.nucleosynthesis;
    for (let i = 0; i < 18; i++) {
      u[12 + i] = quantum[i];
      u[30 + i] = nucleo[i];
    }
    u[6] = SCENE_IDS.quantum;
    u[10] = 1;
    u[FRONT_UNIFORM_AT] = front;
  }
  fillLayerUniforms(u, LAYER_UNIFORM_AT, r, scene, scene.reduceMotion, layerKeep);
  fillPhenomenonUniforms(
    u,
    PHEN_UNIFORM_AT,
    r.phens,
    r,
    scene,
    r.clock.time,
    scene.reduceMotion,
    layerKeep,
    r.livePhens,
  );
  fillIdentityUniforms(u, IDENTITY_UNIFORM_AT, r, scene, cast, scene.reduceMotion, layerKeep);
  fillDeepUniforms(r.deepUniforms, r, scene, r.deepCell / r.cell, scene.reduceMotion, layerKeep);
  r.deepUniforms[EARTH_A_AT] = r.life;
  // `galaxy`: la cámara se aleja del núcleo mientras el disco se despliega; el cielo viejo queda negro.
  if (galaxyMs >= 0) r.deepUniforms[DEEP_A_AT + 3] = galaxyEntry(galaxyMs);
  // `dawn`: la cámara entra en la galaxia y después sube desde adentro del disco solar.
  if (dawnMs >= 0) r.deepUniforms[DEEP_A_AT + 3] = dawnEntry(dawnMs);
  // `ocean`: la lava se apaga, salen las nubes, suben los mares y la cámara se acerca.
  if (oceanMs >= 0 && scene.era === 'livingEarth') {
    r.deepUniforms[DEEP_A_AT + 3] = oceanEntry(oceanMs);
  }
  // `approach`: la cámara de la escena solar sigue a la futura Tierra y se zambulle (la planetaria, que la
  // reemplaza, nace del tamaño del embrión y se asienta). El reloj es el mismo que mueve a los embriones.
  if (approachMs >= 0) {
    approachCamera(r.deepUniforms, APPROACH_A_AT, approachMs, r.deepUniforms[DEEP_A_AT + 1]);
    if (scene.era === 'planet') r.deepUniforms[DEEP_A_AT + 3] = approachEntry(approachMs);
  }
  // `disk`: el globo de lava nace del tamaño de la brasa y crece (solo en su escena, no en la solar).
  if (diskMs >= 0 && scene.era === 'planet') r.deepUniforms[DEEP_A_AT + 3] = diskEntry(diskMs);
  r.underDim = galaxyMs >= GALAXY_UNFOLD_AT ? 1 : -1;
  // El final tapa la escena real: con todo tapado, la de abajo ni se dibuja.
  if (cover < 1) paintBackground(r, u);
  if (cover > 0) paintFinale(r, cover);
}

function starAlpha(stage: Stage, fog: number): number {
  'worklet';
  if (stage === 'plasma' || stage === 'transparent') return 1 - fog;
  return stage === 'nebula' ? 0.4 : 1;
}

function drawStars(r: CosmosRenderer, alpha: number, t: number): void {
  'worklet';
  if (alpha <= 0.05) return;
  const tick = Math.floor(t * 12) * 0.618;
  for (let i = 0; i < r.stars.length; i++) {
    const s = r.stars[i];
    // Cada estrella se ve con probabilidad `alpha`, cambiando ~12 veces por segundo.
    if ((s.p * 7.31 + tick) % 1 > alpha) continue;
    const x = s.x * r.wCells;
    const y = s.y * r.hCells;
    const twinkle = Math.sin(t * 1.5 + s.p);
    addPoint(r, twinkle > 0.2 ? 7 : 5, x, y, false);
    if (s.big && twinkle > 0.8) addCross(r, 5, x, y, 1);
  }
}

function drawPairs(
  r: CosmosRenderer,
  era: EraId,
  dt: number,
  fog: number,
  enabled: boolean,
  foam: number,
): void {
  'worklet';
  // `foam` (Fluctuaciones amplificadas): más pares virtuales, a tono con las burbujas del fondo.
  const look = PAIR_LOOK[era];
  const rate =
    era === 'quantum'
      ? PAIR_LOOK.quantum!.rate + FOAM_PAIR_RATE * foam
      : look
        ? look.rate * fog
        : 0;
  const life = look ? look.life : 0.5;
  const lifeSpan = look ? look.lifeSpan : 0.5;
  const reach = look ? look.reach : 3;
  if (enabled) r.pairAcc += dt * rate;
  while (r.pairAcc > 1) {
    r.pairAcc--;
    if (r.pairs.length < MAX_PAIRS) {
      const p = randomInZone(r);
      r.pairs.push({
        x: p.x,
        y: p.y,
        a: Math.random() * Math.PI * 2,
        l: 0,
        m: life + Math.random() * lifeSpan,
      });
    }
  }
  for (let i = r.pairs.length - 1; i >= 0; i--) {
    const p = r.pairs[i];
    p.l += dt;
    if (p.l >= p.m) {
      r.pairs.splice(i, 1);
      continue;
    }
    const d = Math.sin(Math.min(1, p.l / p.m) * Math.PI) * reach;
    const dx = Math.cos(p.a) * d;
    const dy = Math.sin(p.a) * d;
    addPoint(r, 7, p.x + dx, p.y + dy, false);
    addPoint(r, 6, p.x - dx, p.y - dy, false);
  }
}

function drawCore(r: CosmosRenderer, era: EraId, t: number, rm: boolean): void {
  'worklet';
  const punch = r.clock.punch;
  if (era === 'quantum') {
    addCross(r, 7, r.cx, r.cy, Math.round(3 + (rm ? 0 : Math.sin(t * 6)) + punch * 4));
    addPoint(r, WHITE, r.cx, r.cy, false);
    return;
  }
  if (era === 'nucleosynthesis') {
    const s = 1 + Math.round(punch * 2);
    for (let dx = -s; dx < s; dx++)
      for (let dy = -s; dy < s; dy++) addPoint(r, 7, r.cx + dx, r.cy + dy, false);
    for (let j = 0; j < 3; j++) {
      const a = t * 2.5 + j * 2.09;
      addPoint(
        r,
        6,
        r.cx + Math.cos(a) * (6 + punch * 3),
        r.cy + Math.sin(a) * (3.5 + punch * 2),
        false,
      );
    }
    return;
  }
  addCross(r, 7, r.cx, r.cy, 2 + Math.round(punch * 3));
  addPoint(r, WHITE, r.cx, r.cy, false);
  if (era !== 'stellar') {
    for (let j = 0; j < 40; j++) {
      const a = (j / 40) * Math.PI * 2 + t * 0.1;
      addPoint(r, 3, r.cx + Math.cos(a) * 22, r.cy + Math.sin(a) * 6, false);
    }
  }
}

function isHidden(r: CosmosRenderer, id: string): boolean {
  'worklet';
  for (let i = 0; i < r.hidden.length; i++) if (r.hidden[i].id === id) return true;
  return false;
}

function bornAt(r: CosmosRenderer, id: string): number {
  'worklet';
  for (let i = 0; i < r.born.length; i++) if (r.born[i].id === id) return r.born[i].at;
  return -Infinity;
}

function drawActors(
  r: CosmosRenderer,
  actors: Actor[],
  t: number,
  keep: number,
  zoom: number,
): void {
  'worklet';
  // `keep` < 1 muestra solo los primeros: así se apagan y vuelven los actores en `cooling`.
  const shown = keep >= 1 ? actors.length : Math.ceil(actors.length * keep);
  for (let i = 0; i < shown; i++) {
    const actor = actors[i];
    if (r.hidden.length > 0 && isHidden(r, actor.id)) continue;
    // `zoom` > 1 (la cámara de `disk` se acerca) los aleja del centro; los que orbitan no lo notan.
    const ax = r.cx + (r.zx + actor.x * r.zw - r.cx) * zoom;
    const ay = r.cy + (r.zy + actor.y * r.zh - r.cy) * zoom;
    const phase = actor.phase * Math.PI * 2;
    switch (actor.kind) {
      case 'spark': {
        // Orbita el núcleo en una elipse aplastada, más rápido con el calor.
        sparkAt(r, actor, r.scratch);
        addPoint(r, 7, r.scratch[0], r.scratch[1], false);
        break;
      }
      case 'atom': {
        // Congelamiento de neutrones: 1 de cada 4 se apaga a un tono oscuro y deriva a un tercio.
        const grey = r.grey > 0 && actor.phase < 0.25 * r.grey;
        atomAt(r, actor, t, grey ? 1 / 3 : 1, r.scratch);
        const x = r.scratch[0];
        const y = r.scratch[1];
        addPoint(r, grey ? 2 : 7, x, y, false);
        const o = Math.floor(t * 4 + actor.phase * 4) % 4;
        addPoint(
          r,
          grey ? 1 : 6,
          x + (o === 0 ? 2 : o === 2 ? -2 : 0),
          y + (o === 1 ? 2 : o === 3 ? -2 : 0),
          false,
        );
        break;
      }
      case 'star': {
        const age = t - bornAt(r, actor.id);
        if (age < BORN_SECONDS) {
          addCross(r, WHITE, ax, ay, Math.round(4 * (1 - age * 2)) + 1);
        } else {
          const s = Math.sin(t * 3 + phase);
          // Resonancia de Hoyle: las estrellas se reparten entre rosa, cian y amarillo.
          const hued = r.starHue > 0 && actor.speed * 0.5 + 0.5 < r.starHue;
          const hue = hued ? (actor.phase < 0.34 ? 5 : actor.phase < 0.67 ? 6 : 7) : 7;
          addPoint(r, s > -0.3 ? hue : hued ? 4 : 6, ax, ay, false);
          if (s > 0.6) addCross(r, 5, ax, ay, 1);
        }
        break;
      }
      case 'dust': {
        const rr = 0.45 + actor.x * 0.6;
        const w = 0.3 + Math.abs(actor.speed) * 0.4;
        const a = phase + w * t;
        addPoint(
          r,
          rr > 0.8 ? 5 : 7,
          r.cx + Math.cos(a) * 24 * rr,
          r.cy + Math.sin(a) * 6.5 * rr,
          false,
        );
        break;
      }
      case 'special': {
        const arm = actor.threshold >= 100 ? 3 : actor.threshold >= 25 ? 2 : 1;
        addCross(r, Math.sin(t * 4 + phase) > 0 ? 7 : 5, ax, ay, arm);
        addPoint(r, WHITE, ax, ay, false);
        if (actor.threshold >= 50) {
          for (let j = 0; j < 8; j++) {
            const a = (j / 8) * Math.PI * 2 + t;
            addPoint(r, 6, ax + Math.cos(a) * (arm + 2), ay + Math.sin(a) * (arm + 2), false);
          }
        }
        break;
      }
    }
  }
}

/** `keep`: qué parte de los puntos se dibuja (lo demás queda bajo el final). */
function drawRings(r: CosmosRenderer, dt: number, keep: number): void {
  'worklet';
  for (let i = r.rings.length - 1; i >= 0; i--) {
    const ring = r.rings[i];
    ring.l += dt;
    if (ring.l >= ring.m) {
      r.rings.splice(i, 1);
      continue;
    }
    const u = ring.l / ring.m;
    const radius = u * ring.R;
    const count = Math.min(240, Math.max(10, Math.round(radius * 6)));
    const shift = Math.floor(ring.l * 30);
    for (let j = 0; j < count; j++) {
      if ((j + shift) % 2 === 0 || (j * 0.618) % 1 >= keep) continue;
      const a = (j / count) * Math.PI * 2;
      addPoint(
        r,
        u < 0.4 ? 7 : 5,
        ring.x + Math.cos(a) * radius,
        ring.y + Math.sin(a) * radius,
        false,
      );
    }
  }
}

function drawNova(r: CosmosRenderer, dt: number, keep: number): void {
  'worklet';
  const nova = r.nova;
  if (nova === null) return;
  nova.t += dt;
  const u = nova.t / 1.4;
  if (u >= 1) {
    r.nova = null;
    return;
  }
  const radius = u * 34;
  const count = Math.min(240, Math.max(16, Math.round(radius * 7)));
  for (let j = 0; j < count; j++) {
    if ((j * 0.618) % 1 >= keep || Math.random() >= 1 - u * 0.7) continue;
    const a = (j / count) * Math.PI * 2;
    addPoint(
      r,
      u < 0.3 ? WHITE : 7,
      nova.x + Math.cos(a) * radius,
      nova.y + Math.sin(a) * radius,
      false,
    );
  }
  if (keep > 0.5) addCross(r, WHITE, nova.x, nova.y, Math.round(5 * (1 - u)) + 1);
}

function drawParticles(r: CosmosRenderer, t: number): void {
  'worklet';
  const blink = Math.floor(t * 20) % 2 === 1;
  const items = r.pool.items;
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    if (p.life <= 0) continue;
    if (p.life > 0.15 || blink) addPoint(r, p.color, p.x, p.y, p.big);
  }
}

/** Despacha el dibujo de la secuencia activa. Las tareas 3.2 a 3.4 llenan sus casos. */
function drawSequence(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const seq = r.seq;
  if (seq === null) return;
  switch (seq.kind) {
    case 'detonation': {
      // El destello, la onda y el temblor son del fondo (shader): acá solo salen las estrellas despedidas.
      const ms = detonationMs(r);
      if (ms >= DETONATION_BLAST_AT && !input.reduceMotion) {
        drawFlungStars(r, ms, 0, 0);
      }
      break;
    }
    case 'crunch': {
      // Las estelas y la chispa; el remolino, el rojo, las ondas y el negro son del fondo (shader).
      const ms = crunchElapsed(r, input.reduceMotion);
      if (ms >= 0) drawCrunch(r, ms);
      break;
    }
    case 'cooling': {
      if (seq.done || input.reduceMotion) break;
      const ms = seq.t * 1000;
      const phase = coolingPhaseAt(ms);
      drawCooling(r, phaseProgress('cooling', phase, ms), phase, r.clock.time);
      break;
    }
    case 'darkAges':
      if (seq.done || input.reduceMotion) break;
      drawDarkAges(r, seq.t * 1000);
      break;
    case 'disk':
      if (seq.done || input.reduceMotion) break;
      drawDisk(r, seq.t * 1000);
      break;
  }
}

/** Milisegundos de `cooling` en curso (con dibujo), o -1. */
function coolingElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'cooling' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `darkAges` en curso (con dibujo), o -1. */
function darkAgesElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'darkAges' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `ocean` en curso (con dibujo), o -1. */
function oceanElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'ocean' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `approach` en curso (con dibujo), o -1. */
function approachElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'approach' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `dawn` en curso (con dibujo), o -1. */
function dawnElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'dawn' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `galaxy` en curso (con dibujo), o -1. */
function galaxyElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'galaxy' || seq.done || rm) return -1;
  return seq.t * 1000;
}

/** Milisegundos de `disk` en curso (con dibujo), o -1. */
function diskElapsed(r: CosmosRenderer, rm: boolean): number {
  'worklet';
  const seq = r.seq;
  if (seq === null || seq.kind !== 'disk' || seq.done || rm) return -1;
  return seq.t * 1000;
}

function updateShake(r: CosmosRenderer, input: SceneInput): void {
  'worklet';
  const s = input.shake ? r.clock.shake : 0;
  if (s <= 0) {
    r.shake.x = 0;
    r.shake.y = 0;
    r.shake.r = 0;
    return;
  }
  r.shake.x = (Math.random() - 0.5) * 12 * s;
  r.shake.y = (Math.random() - 0.5) * 12 * s;
  r.shake.r = (Math.random() - 0.5) * 1.5 * s;
}

/**
 * Devuelve la picture nueva, o `null` si todavía no toca dibujar (tope de 60 fps para la escena y
 * `config.bgFps` para el fondo). Quien llama debe pasarla por `commitPicture` después de mostrarla.
 */
export function renderCosmos(
  r: CosmosRenderer,
  now: number,
  config: SceneConfig,
  layout: CosmosLayout,
  input: SceneInput,
  actors: Actor[],
  queue: EventQueue,
  displayMs: number,
  intro: IntroGate = NO_INTRO,
): SkPicture | null {
  'worklet';
  if (!isDue(r.lastScene, now, SCENE_FPS, displayMs)) return null;
  const firstFrame = r.lastScene === 0;
  const dt = r.lastScene ? Math.min(0.05, (now - r.lastScene) / 1000) : 0;
  r.lastScene = now;
  ensureSurface(r, config, layout);
  resizePool(r.pool, config.particles);
  measure(r, layout, dt);
  const rm = input.reduceMotion;

  const events = eventsAfter(queue, r.lastEventId);
  for (let i = 0; i < events.length; i++) {
    r.lastEventId = events[i].id;
    applyEvent(r, events[i].event, input, now);
  }
  // Intro del arranque: el vacío espera en negro `holdMs` y reaparece en `seconds`. Un `id` nuevo la reinicia
  // (saltear el logo la vuelve a anclar sin espera). Fuera del prólogo no hace nada: lo demás es el logo.
  if (intro.id !== r.introId) {
    r.introId = intro.id;
    if (intro.id > 0 && input.prologue) {
      r.rebirthAt = r.clock.time + intro.holdMs / 1000;
      r.rebirthSeconds = intro.seconds;
      r.rebirthRush = false;
      r.introDot = true;
    }
  }
  if (r.clock.crunch >= 0) {
    // El crunch termina con su secuencia (fin natural, salteo o reemplazo).
    if (crunchOver(r)) {
      // Con prólogo, el universo nuevo espera su Big Bang: lo dispara el jugador, no el crunch.
      if (input.prologue) enterPrologue(r, input);
      else bigBang(r, input);
    }
  } else if (
    r.seq !== null &&
    r.seq.kind === 'crunch' &&
    (r.seq.fired & FIRED_CRUNCH_LEFT) === 0 &&
    crunchOver(r)
  ) {
    // La vista previa (sin crunch en la partida) terminó: la escena real vuelve del negro.
    leaveCrunchPreview(r, input);
  } else if (r.frozen !== null && now > r.frozen.until) r.frozen = null;
  stepTransition(r, input);
  if (r.hidden.length > 0) r.hidden = r.hidden.filter((h) => h.until > now);
  if (r.born.length > 0) r.born = r.born.filter((b) => r.clock.time - b.at < BORN_SECONDS + 0.5);

  const scene = r.frozen ? r.frozen.input : input;
  r.livePhens = input.phenomena ?? [];
  // Una mejora comprada con el universo congelado (supernova) no se ve todavía: su fundido
  // arranca al descongelar, no antes.
  if (r.frozen !== null) {
    for (let i = 0; i < input.layers.length; i++) {
      const id = input.layers[i];
      if (r.frozen.input.layers.indexOf(id) < 0 && r.layerAt[id] !== undefined) {
        r.layerAt[id] = Infinity;
        r.layerWaiting = true;
      }
    }
  } else if (r.layerWaiting) {
    r.layerWaiting = false;
    for (const id in r.layerAt) if (r.layerAt[id] === Infinity) r.layerAt[id] = r.clock.time;
  }
  const cast = r.frozen ? r.frozen.actors : actors;
  // El programa de las eras nuevas se compila de antemano en la estelar, en un cuadro tranquilo (sin
  // secuencia ni disolución): así la primera escena galáctica no espera la compilación.
  if (
    r.deepEffect === null &&
    SCENE_IDS[scene.era] >= SCENE_IDS.stellar &&
    r.seq === null &&
    r.clock.dissolve >= 1
  ) {
    ensureDeep(r);
  }
  // El del final, igual: en un cuadro tranquilo de la Tierra viva, cuando ya falta poco.
  if (
    scene.finaleReady &&
    scene.era === 'livingEarth' &&
    !rm &&
    r.seq === null &&
    r.clock.dissolve >= 1
  ) {
    ensureFinale(r);
  }
  if (r.drawnEra !== scene.era) {
    if (r.drawnEra !== null && now < r.dissolveUntil) {
      startDissolve(r.clock, r.drawnEra, r.clock.fog);
      r.fromPrologue = false;
    }
    r.drawnEra = scene.era;
  }
  // La detonación dibuja el vacío hasta el pico del destello aunque el estado ya esté encendido (o, en una
  // vista previa, aunque el universo ya exista): desde ahí la escena real aparece por disolución.
  const lastDet = rm ? -1 : detonationMs(r);
  const voidWindow = lastDet >= 0 && lastDet < DETONATION_PEAK_AT;
  if (!scene.prologue) r.bangFired = false;
  else if (lastDet >= DETONATION_PEAK_AT) r.bangFired = true;
  const proMode = (scene.prologue && !r.bangFired) || voidWindow;
  if (voidWindow && !r.wasPrologue && !scene.prologue) {
    startDissolve(r.clock, scene.era, r.clock.fog);
    r.clock.dissolveSeconds = VOID_ENTER_SECONDS;
    r.fromPrologue = false;
  } else if (r.wasPrologue && !proMode) {
    // El Big Bang se encendió: el vacío se disuelve en el plasma de la era cuántica.
    startDissolve(r.clock, scene.era, r.clock.fog);
    r.fromPrologue = true;
    r.proProgress = 0;
    // La luz blanca se enfría mientras tanto: la disolución es parte del golpe.
    if (lastDet >= 0) r.clock.dissolveSeconds = DETONATION_DISSOLVE_SECONDS;
  }
  r.wasPrologue = proMode;
  if (r.clock.dissolve >= 1) r.fromPrologue = false;
  const coolingMs = coolingElapsed(r, rm);
  const darkMs = darkAgesElapsed(r, rm);
  const diskMs = diskElapsed(r, rm);
  const galaxyMs = galaxyElapsed(r, rm);
  const dawnMs = dawnElapsed(r, rm);
  const oceanMs = oceanElapsed(r, rm);
  const approachMs = approachElapsed(r, rm);
  const crunchMs = crunchElapsed(r, rm);
  const crunchFadeAt = crunchFadeU(r, rm);
  stepClock(r.clock, dt, {
    era: scene.era,
    dimmed: input.dimmed,
    reduceMotion: rm,
    fogTarget: scene.stage === 'plasma' ? 1 : 0,
    phaseScale:
      crunchMs >= 0
        ? crunchPhaseScale(crunchMs)
        : coolingMs >= 0
          ? coolingPhaseScale(coolingMs)
          : darkMs >= 0
            ? darkAgesPhaseScale(darkMs)
            : diskMs >= 0
              ? diskPhaseScale(diskMs)
              : 1,
  });
  // La caída del crunch (con su giro) la marca la secuencia; fuera de ella no cae nada.
  r.k = crunchMs >= 0 ? crunchFall(crunchMs) : galaxyMs >= 0 ? galaxyFall(galaxyMs) : 0;
  r.twist = crunchMs >= 0 ? CRUNCH_TWIST * r.k : 0;
  // Un toque acelera la reaparición (el tiempo corre REBIRTH_RUSH veces más rápido): nunca un corte seco.
  if (r.rebirthRush && r.rebirthAt > -1e8) r.rebirthAt -= dt * (REBIRTH_RUSH - 1);
  r.rebirth =
    proMode && r.rebirthAt > -1e8
      ? rebirthProgress(r.clock.time - r.rebirthAt, rm, r.rebirthSeconds)
      : 1;
  if (r.rebirth >= 1) {
    r.rebirthAt = -1e9;
    r.rebirthRush = false;
    r.rebirthSeconds = CRUNCH_REBIRTH_SECONDS;
    r.introDot = false;
  }
  // Lo que necesita el prólogo: si el vacío todavía reaparece y si ya es hora del "Tocá".
  r.revealing = proMode && r.rebirth < 1;
  if (proMode && !r.revealing) {
    if (r.revealDoneAt < 0) r.revealDoneAt = r.clock.time;
  } else r.revealDoneAt = -1;
  r.hintReady = r.revealDoneAt >= 0 && r.clock.time - r.revealDoneAt >= REVEAL_HINT_AFTER_S;
  if (r.seq !== null && !r.seq.done) r.seq.t += dt;
  stepFinale(r, rm, dt);
  // Sin programa (no compiló) el final no tapa nada.
  const cover = r.finaleMs >= 0 && ensureFinale(r) ? finaleCover(r.finaleMs, r.finaleCutMs) : 0;
  // Con el final a pleno el cuadro anterior no pintó la escena de abajo: hay que pintarla ya.
  const sceneStale = r.finaleShown >= 1;
  r.finaleShown = cover;
  if (firstFrame) r.life = scene.life;
  else if (scene.era === 'livingEarth') r.life = lifeShown(r.life, scene.life, dt, r.finaleMs);
  const det = rm ? -1 : detonationMs(r);
  // Todo el universo cae hacia el punto (estrellas y partículas incluidas) y vuelve con el golpe.
  if (det >= 0) r.k = detonationFall(det);
  // Una vista previa sin toques arma el punto grande y las grietas durante la pausa.
  const proProgress = det >= 0 ? Math.max(r.proProgress, detonationBuild(det)) : r.proProgress;
  const vdt = r.clock.hitstop > 0 ? 0 : dt;

  // Durante una transición el fondo se redibuja en cada frame (a pleno, sin `bgFps`): los pulsos, el
  // temblor, el zoom y la luz de las estrellas van con los puntos.
  if (
    coolingMs >= 0 ||
    darkMs >= 0 ||
    diskMs >= 0 ||
    galaxyMs >= 0 ||
    dawnMs >= 0 ||
    oceanMs >= 0 ||
    approachMs >= 0 ||
    // El final, y el cuadro en que se va de golpe: la escena de abajo quedó vieja.
    r.finaleMs >= 0 ||
    sceneStale ||
    crunchMs >= 0 ||
    crunchFadeAt >= 0 ||
    r.rebirth < 1 ||
    det >= 0 ||
    (proMode && !rm && (proProgress > 0 || r.clock.time - r.proTapAt < PROLOGUE_WAVE_SECONDS)) ||
    isDue(r.lastBackground, now, config.bgFps, displayMs)
  ) {
    r.lastBackground = now;
    renderBackground(
      r,
      scene,
      cast,
      coolingMs,
      darkMs,
      diskMs,
      proMode,
      det,
      proProgress,
      crunchMs,
      crunchFadeAt,
      galaxyMs,
      dawnMs,
      oceanMs,
      approachMs,
      cover,
    );
  }
  stepDetonation(r, input);
  stepCrunch(r, input, crunchMs);
  stepDisk(r, input);
  // La pausa antes de colapsar: las partículas del prólogo dejan de caer.
  const holding = det >= 0 && det < DETONATION_COLLAPSE_MS && !rm;
  stepParticles(r.pool, holding ? 0 : vdt);

  const t = r.clock.time;
  const canvas = r.recorder.beginRecording();
  // Con el final a pleno las capas de abajo no se ven (ni se pintaron).
  if (cover < 1) {
    if (r.bgUnder !== BG_NONE) drawBackdrop(r, canvas, r.bgUnder);
    drawBackdrop(r, canvas, r.bgTop);
  }
  if (cover > 0) drawBackdrop(r, canvas, BG_FINALE);
  if (input.dimmed) {
    canvas.drawRect({ x: 0, y: 0, width: layout.width, height: layout.height }, r.dimPaint);
  }
  // Pares, ondas y supernova avanzan siempre; con la escena atenuada solo se descarta su dibujo.
  drawPairs(
    r,
    scene.era,
    vdt,
    r.clock.fog,
    !rm && !input.dimmed && !proMode && coolingMs < 0 && darkMs < 0 && diskMs < 0 && cover < 1,
    kindFade(r, scene.layers, 'foam', rm),
  );
  drawRings(r, vdt, 1 - cover);
  drawNova(r, vdt, 1 - cover);
  if (input.dimmed) discardBatches(r);
  if (proMode) {
    // Silencio y golpe: solo el punto (las estrellas ya cayeron en él y salen despedidas más tarde).
    if (det < DETONATION_SILENCE_MS) {
      const alpha =
        (PROLOGUE_STAR_ALPHA + PROLOGUE_STAR_GAIN * proProgress) * rebirthStars(r.rebirth);
      drawVoidStars(r, t, alpha, proProgress, det >= 0 ? detonationTremble(det) : 0);
    }
    drawParticles(r, t);
    const detCollapse = det < 0 ? 0 : phaseProgress('detonation', 'collapse', det);
    // En la intro el punto nace de una celda: crece desde el colapso hasta su tamaño.
    const collapse = r.introDot ? Math.max(detCollapse, 1 - introDotGrow(r.rebirth)) : detCollapse;
    if (rebirthDotVisible(r.rebirth)) {
      drawPrologueDot(r, t, rm, proProgress, r.clock.punch, holding, collapse);
    }
  } else {
    // Del corte al último golpe el universo contiene el aliento: el fondo se apaga (shader) y quedan
    // solo las estrellas más tenues, titilando muy lento.
    const quiet = isQuiet(coolingMs, darkMs);
    // Las eras nuevas dibujan su cielo y su núcleo en el propio fondo (programa deep).
    const deepScene = isDeepScene(SCENE_IDS[scene.era]);
    // En `disk` el cielo lo dibuja la propia secuencia (se acerca con la cámara).
    if (quiet && coolingMs >= 0) {
      // El titilar se frena desde el corte (sin saltar de fase) y el brillo baja con el corte.
      const cutAt = t - (coolingMs - COOLING_CUT_MS) / 1000;
      drawStars(
        r,
        coolingStarAlpha(coolingMs, starAlpha(scene.stage, r.clock.fog), QUIET_STAR_ALPHA),
        cutAt + (t - cutAt) * QUIET_STAR_SPEED,
      );
    } else if (quiet) drawStars(r, QUIET_STAR_ALPHA, t * QUIET_STAR_SPEED);
    // En la detonación las estrellas del cielo son las despedidas (`drawFlungStars`): no se dibujan dos veces.
    else if (diskMs < 0 && det < 0 && !deepScene) {
      // En `galaxy` las estrellas caen al punto y se apagan con los actores.
      const fade = galaxyMs >= 0 ? galaxyKeep(galaxyMs) : 1;
      drawStars(r, starAlpha(scene.stage, r.clock.fog) * fade * (1 - cover), t);
    }
    if (!input.dimmed && !quiet) {
      const keep = actorKeep(coolingMs, darkMs, diskMs, galaxyMs, approachMs, cover);
      const zoom = diskMs >= 0 ? diskActorScale(diskMs) : 1;
      r.grey = kindFade(r, scene.layers, 'greyDrift', rm);
      r.starHue = kindFade(r, scene.layers, 'starColors', rm);
      drawActors(r, cast, t, keep, zoom);
      // Las capas de las mejoras: nacen de los actores reales y se apagan con ellos en una transición.
      drawSceneLayers(r, scene.era, scene.layers, cast, t, keep, zoom, rm);
      drawParticles(r, t);
    }
    // Entre el corte y el último golpe no hay núcleo viejo: los núcleos que chocan son el centro.
    const coreOut =
      (coolingMs >= COOLING_CUT_MS && coolingMs < COOLING_WARM_MS) ||
      (darkMs >= DARK_AGES_FADE_MS / 2 && darkMs < DARK_AGES_WARM_MS);
    if (!coreOut && diskMs < 0 && !deepScene && cover <= 0) drawCore(r, scene.era, t, rm);
  }
  drawSequence(r, input);
  if (r.seq !== null && (r.seq.done || r.seq.t * 1000 >= r.seq.durationMs)) {
    // La vista previa del crunch que llegó al final antes que el director: igual vuelve del negro.
    if (r.seq.kind === 'crunch' && r.clock.crunch < 0 && (r.seq.fired & FIRED_CRUNCH_LEFT) === 0) {
      leaveCrunchPreview(r, input);
    }
    r.seq = null;
  }
  // Con el final a pleno no queda nada del universo encima: ni actores, ni partículas, ni anillos.
  if (cover >= 1) discardBatches(r);
  // El silencio del crunch es negro total: ni un punto.
  if (crunchMs >= CRUNCH_SILENCE_AT) discardBatches(r);
  // Con el blanco pleno no se ve nada de la escena: los puntos (reales o del vacío) no se dibujan encima.
  if (det >= DETONATION_BLAST_AT && detonationWhite(det - DETONATION_BLAST_AT) >= 1) {
    discardBatches(r);
  }
  // El temblor de la detonación es uno solo (el de `bangB`): los puntos se desplazan igual que el fondo.
  const crunchShaking = crunchMs >= 0 && scene.shake;
  const shakeX = det >= 0 ? detonationShakeX(det) : crunchShaking ? crunchShakeX(crunchMs) : 0;
  const shakeY = det >= 0 ? detonationShakeY(det) : crunchShaking ? crunchShakeY(crunchMs) : 0;
  canvas.save();
  canvas.translate(shakeX * r.cell, shakeY * r.cell);
  flushBatches(r, canvas, r.colors[proMode ? 'quantum' : scene.era]);
  canvas.restore();
  updateShake(r, input);
  r.lastInput = input;
  r.lastActors = actors;
  return r.recorder.finishRecordingAsPicture();
}

/** Libera la picture anterior una vez que la nueva ya está asignada. */
export function commitPicture(r: CosmosRenderer, picture: SkPicture): void {
  'worklet';
  r.picture?.dispose();
  r.picture = picture;
}

/** La última picture no se libera: la pantalla todavía puede estar mostrándola. */
export function disposeRenderer(r: CosmosRenderer): void {
  'worklet';
  r.image?.dispose();
  r.surface?.dispose();
  r.deepImage?.dispose();
  r.deepSurface?.dispose();
  r.deepEffect?.dispose();
  r.finaleImage?.dispose();
  r.finaleEffect?.dispose();
  r.finaleImage = null;
  r.finaleEffect = null;
  r.deepImage = null;
  r.deepSurface = null;
  r.deepCanvas = null;
  r.deepEffect = null;
  r.shaderPaint?.dispose();
  r.pointPaint?.dispose();
  r.dimPaint?.dispose();
  r.recorder?.dispose();
  r.effect?.dispose();
  r.picture = null;
  r.image = null;
  r.surface = null;
  r.surfaceCanvas = null;
}
