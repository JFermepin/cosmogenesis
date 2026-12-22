import { ERA_IDS, type EraId } from '@/engine';
import type { Point } from './visual-events';

/** Todas las eras tienen sus fenómenos: los botones de la vista previa salen de acá. */
export const PHENOMENON_ERAS: readonly EraId[] = ERA_IDS;

/**
 * Tipo visual de cada fenómeno en el shader (`phenB.y`). Objeto plano: se lee en un worklet.
 */
export const PHENOMENON_KIND: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  galactic: 3,
  solar: 4,
  planet: 5,
  livingEarth: 6,
};

/**
 * Orden de las eras en la escena. Objeto plano: se lee en un worklet. Un test lo compara contra
 * el engine (`phenomenaEra`) para todas las eras.
 */
const SCENE_RANK: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  galactic: 3,
  solar: 4,
  planet: 5,
  livingEarth: 6,
};

/**
 * Si un fenómeno de `era` se dibuja (y se caza) en la escena de `sceneEra`: cuando su era es
 * igual o anterior a la de la escena. El engine solo genera los de la era actual y borra los de la
 * anterior al abrir una nueva; aceptar los anteriores cubre el cuadro en que todavía no los borró.
 * Es LA regla de "lo que se ve es lo que se caza": la usan el renderer (dibujo) y `scenePhenomena`
 * (toque y botones accesibles).
 */
export function phenomenonOnScene(era: EraId, sceneEra: EraId): boolean {
  'worklet';
  return SCENE_RANK[era] <= SCENE_RANK[sceneEra];
}

/** Los tipos que se mueven: el cometa (4) y el meteorito (5) caen hacia el centro de la escena. */
export function phenomenonMoves(kind: number): boolean {
  'worklet';
  return kind > 3.5 && kind < 5.5;
}
/**
 * Lo que recorre uno que se mueve, en radios base (`PHENOMENON_RADIUS_DP`): 88 dp, centrados en su
 * lugar, así todo el recorrido queda dentro del radio de toque. Lo hace en `PHENOMENON_DRIFT_SECONDS`.
 */
export const PHENOMENON_DRIFT_RADII = 88 / 36;
export const PHENOMENON_DRIFT_SECONDS = 10;

/**
 * Cuánto se corrió hacia el centro (en radios base, negativo: todavía del lado de afuera) uno de tipo
 * `kind` que lleva `age` segundos. El mismo cálculo que `phenAt` del shader.
 */
export function phenomenonDrift(kind: number, age: number): number {
  'worklet';
  if (!phenomenonMoves(kind)) return 0;
  const u = Math.min(1, Math.max(0, age / PHENOMENON_DRIFT_SECONDS)) - 0.5;
  return u * PHENOMENON_DRIFT_RADII;
}

/** Radio base del brillo en dp: lo que se ve (el shader lo escala por tipo, hasta ×1,6 la nube). */
export const PHENOMENON_RADIUS_DP = 36;
/**
 * Radio de toque en dp (≥ 48, generoso): lo que caza. Cubre la nube entera (su cuerpo llega a
 * 1,1 × 1,6 × 36 ≈ 63 dp) y los núcleos de la fusión (~38 dp más su ancho). Las puntas de la
 * estrella de la fusión (~70 dp) sobresalen un instante: no hace falta cubrirlas.
 */
export const PHENOMENON_HIT_DP = 64;
/**
 * Radio del cuerpo más grande (la nube) en dp: `PHEN_SCALE_CLOUD` (1,6) veces el radio base, con el
 * cuerpo llegando a 1,1 de ese radio (`smoothstep(r * 0.45, r * 1.1, dist)` del shader; un test lo
 * compara con el SkSL).
 */
export const PHENOMENON_BODY_SCALE = 1.6 * 1.1;
export const PHENOMENON_BODY_RADIUS_DP = PHENOMENON_RADIUS_DP * PHENOMENON_BODY_SCALE;
/** Cuánto dura la vista previa de Ajustes (no depende del engine). */
export const PHENOMENON_PREVIEW_SECONDS = 10;

/** Márgenes de la zona del cosmos (0..1): lejos de los bordes y del HUD de arriba. */
const MARGIN_X = 0.18;
const MARGIN_Y = 0.25;
/**
 * Separación (0..1 de la zona) entre cuadrantes vecinos, horizontal y vertical, para que dos
 * fenómenos no se vean como uno: entre centros de cuadrantes vecinos quedan al menos 0,32 de ancho
 * (~115 dp en 360) y 0,2 de alto (~112 dp en 560), más que el radio del cuerpo de la nube.
 */
const SLOT_GAP_X = 0.32;
const SLOT_GAP_Y = 0.2;

/** 0..1 pseudoaleatorio y determinista a partir de un entero (hash de 32 bits). */
function unit(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

/**
 * Id visual del fenómeno número `n` del universo `crunches`: el mismo par da siempre el mismo id,
 * en la app y en los tests, y dos fenómenos de un universo nunca lo comparten. Entero de 32 bits
 * sin signo (las vistas previas usan negativos, así que nunca chocan). Entre universos solo
 * podría repetirse pasados 100003 fenómenos en uno solo.
 */
export function phenomenonSeed(crunches: number, n: number): number {
  return (Math.imul(crunches + 1, 100003) + n) >>> 0;
}

/**
 * Radio del globo de la Era planetaria en anchos de la zona (40 de las 108 unidades de la maqueta) y la
 * proporción de una zona típica (360 × 560 dp), para pasar del ancho al alto.
 */
export const PLANET_SPOT_RADIUS = 40 / 108;
export const PLANET_SPOT_ASPECT = 360 / 560;
/** Cuánto se aparta (radianes) cada lugar de la diagonal de su cuadrante, a cada lado. */
const PLANET_SPOT_JITTER = 0.25;
/**
 * Tierra viva: los cuadrantes caen sobre el planeta, que llena la parte de abajo (su horizonte queda
 * cerca de 0,35 del alto): filas más bajas, siempre debajo del horizonte con la nube entera (unos
 * 50 dp sobre el centro), también en pantallas altas.
 */
const EARTH_ROWS: readonly (readonly [number, number])[] = [
  [0.54, 0.6],
  [0.68, 0.8],
];

/**
 * Lugar del fenómeno `seed` dentro del cuadrante `slot` de la zona del cosmos (0..1). Los
 * cuadrantes se numeran de izquierda a derecha y de arriba a abajo; entre ellos queda un margen
 * (`SLOT_GAP`), además de los márgenes exteriores. En la escena de la Era planetaria (`sceneEra`)
 * los cuatro lugares rodean al globo, sobre su borde y cerca de la diagonal de su cuadrante: el
 * meteorito que cae hacia el centro termina su recorrido sobre el planeta. En la de Tierra viva caen
 * todos sobre el planeta, nunca en el cielo.
 */
export function phenomenonSpot(seed: number, slot: number, sceneEra?: EraId): Point {
  if (sceneEra === 'planet') {
    const right = slot % 2 === 1;
    const below = Math.floor(slot / 2) % 2 === 1;
    const diagonal = (right ? 0 : Math.PI) + (below ? 1 : -1) * (right ? 1 : -1) * (Math.PI / 4);
    const a = diagonal + (unit(seed) * 2 - 1) * PLANET_SPOT_JITTER;
    return {
      x: 0.5 + Math.cos(a) * PLANET_SPOT_RADIUS,
      y: 0.5 + Math.sin(a) * PLANET_SPOT_RADIUS * PLANET_SPOT_ASPECT,
    };
  }
  const col = slot % 2;
  const row = Math.floor(slot / 2) % 2;
  const x0 = col === 0 ? MARGIN_X : 0.5 + SLOT_GAP_X / 2;
  const x1 = col === 0 ? 0.5 - SLOT_GAP_X / 2 : 1 - MARGIN_X;
  const earth = sceneEra === 'livingEarth';
  const y0 = earth ? EARTH_ROWS[row][0] : row === 0 ? MARGIN_Y : 0.5 + SLOT_GAP_Y / 2;
  const y1 = earth ? EARTH_ROWS[row][1] : row === 0 ? 0.5 - SLOT_GAP_Y / 2 : 1 - MARGIN_Y;
  return {
    x: x0 + unit(seed) * (x1 - x0),
    y: y0 + unit(seed ^ 0x9e3779b9) * (y1 - y0),
  };
}
