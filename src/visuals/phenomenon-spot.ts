import type { EraId } from '@/engine';
import type { Point } from './visual-events';

/** Eras con fenómenos: las que tienen generadores. La era planeta no tiene. */
export const PHENOMENON_ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
export type PhenomenonEra = (typeof PHENOMENON_ERAS)[number];

/** Tipo visual de cada fenómeno en el shader (`phenB.y`). Objeto plano: se lee en un worklet. */
export const PHENOMENON_KIND: Readonly<Record<PhenomenonEra, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
};

export function isPhenomenonEra(era: EraId): era is PhenomenonEra {
  'worklet';
  return era === 'quantum' || era === 'nucleosynthesis' || era === 'stellar';
}

/**
 * Orden de las eras en la escena. Objeto plano: se lee en un worklet. Un test lo compara contra
 * el engine (`phenomenaEra`) para todas las eras.
 */
const SCENE_RANK: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  planet: 3,
};

/**
 * Si un fenómeno de `era` se dibuja (y se caza) en la escena de `sceneEra`: cuando su era es
 * igual o anterior a la de la escena. Al abrir una era nueva siguen los fenómenos de la anterior
 * (el engine los mantiene hasta comprar los de la nueva; la planeta, sin los suyos, conserva los
 * de la estelar). Es LA regla de "lo que se ve es lo que se caza": la usan el renderer (dibujo) y
 * `scenePhenomenon` (toque y botón accesible).
 */
export function phenomenonOnScene(era: EraId, sceneEra: EraId): boolean {
  'worklet';
  return SCENE_RANK[era] <= SCENE_RANK[sceneEra];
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
 * Lugar del fenómeno `seed` dentro del cuadrante `slot` de la zona del cosmos (0..1). Los
 * cuadrantes se numeran de izquierda a derecha y de arriba a abajo; entre ellos queda un margen
 * (`SLOT_GAP`), además de los márgenes exteriores.
 */
export function phenomenonSpot(seed: number, slot: number): Point {
  const col = slot % 2;
  const row = Math.floor(slot / 2) % 2;
  const x0 = col === 0 ? MARGIN_X : 0.5 + SLOT_GAP_X / 2;
  const x1 = col === 0 ? 0.5 - SLOT_GAP_X / 2 : 1 - MARGIN_X;
  const y0 = row === 0 ? MARGIN_Y : 0.5 + SLOT_GAP_Y / 2;
  const y1 = row === 0 ? 0.5 - SLOT_GAP_Y / 2 : 1 - MARGIN_Y;
  return {
    x: x0 + unit(seed) * (x1 - x0),
    y: y0 + unit(seed ^ 0x9e3779b9) * (y1 - y0),
  };
}

/** Si un toque en `at` (dp del canvas) caza el fenómeno centrado en `center`. */
export function isOnPhenomenon(at: Point, center: Point): boolean {
  const dx = at.x - center.x;
  const dy = at.y - center.y;
  return dx * dx + dy * dy <= PHENOMENON_HIT_DP * PHENOMENON_HIT_DP;
}
