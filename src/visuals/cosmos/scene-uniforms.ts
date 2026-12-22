import { PHENOMENON_SLOTS, type EraId } from '@/engine';

/**
 * Escena de cada era en el shader. Las clásicas (0 a 2, y -1 el vacío del prólogo) las dibuja
 * `COSMOS_SKSL` con píxel de 4 dp; las de las eras nuevas (desde `DEEP_SCENE_MIN`), `DEEP_SKSL`, con el
 * píxel de la calidad gráfica.
 */
export const SCENE_IDS: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  galactic: 3,
  solar: 4,
  planet: 5,
  livingEarth: 6,
};

/** Primera escena del programa de las eras nuevas (`DEEP_SKSL`). */
export const DEEP_SCENE_MIN = 3;

/** La escena `id` es del programa de las eras nuevas. */
export function isDeepScene(id: number): boolean {
  'worklet';
  return id > DEEP_SCENE_MIN - 0.5;
}

/**
 * `fromScene` con este valor: las celdas que todavía muestran la escena vieja salen transparentes. Es
 * la disolución entre programas: la escena vieja ya se dibujó entera con el suyo, debajo.
 */
export const CLEAR_OLD_SCENE = -9;

/** Aristas, luces de estrellas y floats de la telaraña de `darkAges` (ver `webEdges`, `webLit`, `webA`). */
export const WEB_EDGES = 12;
export const WEB_LIGHTS = 9;
/** Floats de `diskA`, el último bloque de uniformes (la transición `disk`). */
export const DISK_UNIFORM_FLOATS = 4;
/** Floats de `bangA` y `bangB`, el último bloque (el vacío agrietado, el destello y el temblor del Big Bang). */
export const BANG_UNIFORM_FLOATS = 6;
/** Floats de `crunchA`, el último bloque (el remolino, el rojo y la luz del Big Crunch). */
export const CRUNCH_UNIFORM_FLOATS = 4;
/** Floats del bloque de capas por mejora (`layerA`, `layerB`, `pulseA`, `pulseB`: 4 float4). */
export const LAYER_UNIFORM_FLOATS = 16;
/**
 * Carriles del fenómeno en el shader: uno vivo por cuadrante y, aparte, uno de estallido por
 * cuadrante (los primeros `PHENOMENON_SLOTS` son los vivos; los siguientes, los estallidos). Separar
 * los estallidos deja que uno que dura 0,9 s y un fenómeno nuevo del mismo cuadrante se vean a la vez.
 */
export const PHEN_LANES = PHENOMENON_SLOTS * 2;
/** Floats del bloque del fenómeno (`phenA[]`, `phenB[]`): va entre las capas y las transiciones. */
export const PHEN_UNIFORM_FLOATS = PHEN_LANES * 8;
/** Puntos de luz del bloque de identidad: brasas (nucleosíntesis) o estrellas que encienden el gas (estelar). */
export const IDENTITY_LIGHTS = 25;
/** Floats del bloque de las mejoras con identidad (`idA`, `idB`, `idC`, `idLights[]`): va después del fenómeno. */
export const IDENTITY_UNIFORM_FLOATS = 12 + IDENTITY_LIGHTS * 3;
/** Float de `front`, el último uniforme (el frente de onda cuántica a nucleosíntesis de `cooling`). */
export const FRONT_UNIFORM_FLOATS = 1;
export const UNIFORM_COUNT =
  12 +
  18 +
  18 +
  LAYER_UNIFORM_FLOATS +
  PHEN_UNIFORM_FLOATS +
  IDENTITY_UNIFORM_FLOATS +
  8 +
  WEB_EDGES * 4 +
  WEB_LIGHTS * 3 +
  2 +
  DISK_UNIFORM_FLOATS +
  BANG_UNIFORM_FLOATS +
  CRUNCH_UNIFORM_FLOATS +
  FRONT_UNIFORM_FLOATS;

/**
 * Las capas usan un reloj que da la vuelta cada `LAYER_TIME_PERIOD` segundos (el tiempo sin límite
 * hace perder precisión a `sin(dot())` en las GPU móviles). Las frecuencias de los senos son
 * múltiplos exactos de 2π / período, así que la vuelta no se nota; las de `fract`/`floor` (espuma y
 * rayos) dividen al período.
 */
export const LAYER_TIME_PERIOD = 1200;
/** Frecuencia (rad/s) de `m` ciclos por período, como texto para el SkSL. */
export const cycles = (m: number): string => ((2 * Math.PI * m) / LAYER_TIME_PERIOD).toFixed(5);

/** Dirección de la banda de galaxias (estelar): la comparten el shader y los puntos de la capa. */
export const BAND_ANGLE = -0.6;
export const BAND_DX = Math.cos(BAND_ANGLE);
export const BAND_DY = Math.sin(BAND_ANGLE);

/** Los uniformes en orden, para el test que lo verifica contra el SkSL. */
export const UNIFORM_ORDER = [
  'width',
  'center',
  'phase',
  'heat',
  'crunch',
  'scene',
  'fog',
  'fromScene',
  'fromFog',
  'dissolve',
  'glow',
  'palette',
  'fromPalette',
  'layerA',
  'layerB',
  'pulseA',
  'pulseB',
  'phenA',
  'phenB',
  'idA',
  'idB',
  'idC',
  'idLights',
  'fxA',
  'fxB',
  'webEdges',
  'webLit',
  'webA',
  'diskA',
  'bangA',
  'bangB',
  'crunchA',
  'front',
] as const;

/** Índice del primer float de `layerA`: las capas van antes de las transiciones, que se limpian en cada frame. */
export const LAYER_UNIFORM_AT = 12 + 18 + 18;
/** Índice del primer float de `phenA`: lo escribe el renderer en cada frame (todo en 0, nada). */
export const PHEN_UNIFORM_AT = LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS;
/** Índice del primer float de `idA`: lo escribe el renderer en cada frame (todo en 0, nada). */
export const IDENTITY_UNIFORM_AT = PHEN_UNIFORM_AT + PHEN_UNIFORM_FLOATS;
/** Índice del primer float de `fxA` en el arreglo de uniformes. */
export const FX_UNIFORM_AT = IDENTITY_UNIFORM_AT + IDENTITY_UNIFORM_FLOATS;
/** Índice del primer float de `diskA`. */
export const DISK_UNIFORM_AT =
  UNIFORM_COUNT -
  DISK_UNIFORM_FLOATS -
  BANG_UNIFORM_FLOATS -
  CRUNCH_UNIFORM_FLOATS -
  FRONT_UNIFORM_FLOATS;
/** Índice del primer float de `bangA`. */
export const BANG_UNIFORM_AT =
  UNIFORM_COUNT - BANG_UNIFORM_FLOATS - CRUNCH_UNIFORM_FLOATS - FRONT_UNIFORM_FLOATS;
/** Índice del primer float de `crunchA`. */
export const CRUNCH_UNIFORM_AT = UNIFORM_COUNT - CRUNCH_UNIFORM_FLOATS - FRONT_UNIFORM_FLOATS;
/** Índice de `front`, el último float. */
export const FRONT_UNIFORM_AT = UNIFORM_COUNT - FRONT_UNIFORM_FLOATS;

/**
 * El bloque del programa de las eras nuevas, después de todos los uniformes comunes (el arreglo del
 * programa deep es el clásico más este bloque):
 * - deepA = (escala del píxel: celdas de mundo por píxel, reloj que da la vuelta cada
 *   `LAYER_TIME_PERIOD`, vaivén de cámara 0..1, entrada de la escena 0..1).
 * - deepB = (edades en segundos de cuatro eventos: lente, fusión, liberación de presión, planeta
 *   rocoso; 0 = no hay).
 * - featA, boostA, boostP, mechA: generadores, mejoras ×2, sus pulsos de compra y mecánica de la
 *   escena actual; featB, boostB, mechB: los mismos de la escena de la que viene una disolución.
 * - apprA = (zoom de la cámara solar, x y z del punto que sigue, embriones forzados 0..1): la transición
 *   `approach`. En 0 (o con zoom 0) la cámara es la de siempre.
 * - earthA = (verde de la Tierra viva tras la primera célula 0..1, 0, 0, 0).
 */
export const DEEP_UNIFORM_ORDER = [
  'deepA',
  'deepB',
  'featA',
  'boostA',
  'boostP',
  'mechA',
  'featB',
  'boostB',
  'mechB',
  'apprA',
  'earthA',
] as const;
export const DEEP_UNIFORM_FLOATS = DEEP_UNIFORM_ORDER.length * 4;
/** El bloque deep empieza donde terminan los uniformes comunes. */
export const DEEP_UNIFORM_AT = UNIFORM_COUNT;
export const DEEP_UNIFORM_COUNT = UNIFORM_COUNT + DEEP_UNIFORM_FLOATS;
const deepAt = (name: (typeof DEEP_UNIFORM_ORDER)[number]): number =>
  DEEP_UNIFORM_AT + 4 * DEEP_UNIFORM_ORDER.indexOf(name);
export const DEEP_A_AT = deepAt('deepA');
export const DEEP_B_AT = deepAt('deepB');
export const FEAT_A_AT = deepAt('featA');
export const BOOST_A_AT = deepAt('boostA');
export const BOOST_P_AT = deepAt('boostP');
export const MECH_A_AT = deepAt('mechA');
export const FEAT_B_AT = deepAt('featB');
export const BOOST_B_AT = deepAt('boostB');
export const MECH_B_AT = deepAt('mechB');
export const APPROACH_A_AT = deepAt('apprA');
export const EARTH_A_AT = deepAt('earthA');
