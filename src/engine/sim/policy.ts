import {
  CONSTANTS,
  CONSTANT_IDS,
  ERA_IDS,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  TAP_RESOURCE,
  UPGRADE_IDS,
  type ConstantId,
} from '../content';
import { buyEra, buyGenerator, buyProject, buyUpgrade, igniteBigBang, tap } from '../actions';
import { D, type Decimal } from '../decimal';
import { resourceRatePerSecond, tapValue } from '../formulas';
import {
  buyPermanentUpgrade,
  canBuyPermanentUpgrade,
  canUnlockConstant,
  setPendingConstant,
  unlockConstant,
} from '../prestige';
import type { GameState } from '../state';
import { tick } from '../tick';

/**
 * Jugador simulado codicioso (lo usan playthrough.test.ts, el simulador y la guardia de balance).
 * Funciones puras: estado → estado.
 */

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const BUY_ORDER = [...GENERATOR_IDS].reverse();
/** Toques por segundo mientras la energía automática es baja. */
export const TAPS_PER_SECOND = 5;
/**
 * Un jugador activo sigue tocando mientras el toque aporte al menos esta fracción (10%) de la
 * energía automática. Así las mejoras de toque (p. ej. primordialEchoes) siguen valiendo.
 */
export const TAP_WORTHWHILE_FRACTION = 0.1;
/** Tolerancia para aceptar `TAPS_PER_SECOND * dtSeconds` como entero. */
const TAP_COUNT_EPSILON = 1e-9;
/** Tope de pasadas de compra por paso: tiene que fallar, no colgarse, si el contenido se rompe. */
const MAX_BUY_PASSES = 10_000;

/** Niveles de constantes que el jugador simulado elige (las que faltan van en 0). */
export type ConstantProfile = Readonly<Partial<Record<ConstantId, number>>>;

/** Compra todo lo que alcance, repitiendo hasta que no se pueda comprar nada más. */
export function buyEverything(state: GameState): GameState {
  let s = state;
  for (let pass = 0; pass < MAX_BUY_PASSES; pass++) {
    const before = s;
    for (const id of ERA_IDS) s = buyEra(s, id);
    for (const id of UPGRADE_IDS) s = buyUpgrade(s, id);
    for (const id of PROJECT_IDS) s = buyProject(s, id);
    for (const id of BUY_ORDER) s = buyGenerator(s, id);
    if (s === before) return s;
  }
  throw new Error('buyEverything did not settle');
}

/** Toca si la energía por toques es al menos `TAP_WORTHWHILE_FRACTION` de la automática. */
export function shouldTap(state: GameState): boolean {
  const tapRate = tapValue(state).mul(TAPS_PER_SECOND);
  return tapRate.gte(resourceRatePerSecond(state, TAP_RESOURCE).mul(TAP_WORTHWHILE_FRACTION));
}

/**
 * Un paso de `dtSeconds`: toques (si `shouldTap`), compras y tick.
 * `dtSeconds` tiene que ser > 0, y `TAPS_PER_SECOND * dtSeconds` tiene que ser entero
 * (tolerancia 1e-9) para que la cantidad de toques sea exacta; si no, tira un Error.
 */
export function playStep(state: GameState, dtSeconds: number): GameState {
  if (!(dtSeconds > 0)) throw new Error(`playStep: dt=${dtSeconds} must be > 0`);
  const exactTaps = TAPS_PER_SECOND * dtSeconds;
  const taps = Math.round(exactTaps);
  if (!(Math.abs(exactTaps - taps) <= TAP_COUNT_EPSILON)) {
    throw new Error(`playStep: dt=${dtSeconds} does not give a whole number of taps`);
  }
  let s = state;
  // El jugador simulado detona el Big Bang en cuanto empieza el universo.
  if (!s.bigBangDone) s = igniteBigBang(s);
  if (shouldTap(s)) {
    for (let i = 0; i < taps; i++) s = tap(s);
  }
  s = buyEverything(s);
  const result = tick(s, dtSeconds);
  if (result.discarded) throw new Error('tick discarded');
  return result.state;
}

/** Constantes a desbloquear: hasta la última con nivel distinto de 0 (se desbloquean en orden). */
export function constantsNeeded(profile: ConstantProfile): readonly ConstantId[] {
  const last = CONSTANT_IDS.reduce((acc, id, i) => ((profile[id] ?? 0) !== 0 ? i : acc), -1);
  return CONSTANT_IDS.slice(0, last + 1);
}

/**
 * Si al perfil le queda algo de prestige por comprar (permanentes o constantes que necesita).
 * Mientras sea así, las Singularidades acumuladas todavía pueden cambiar la partida.
 */
export function prestigeLeftToBuy(state: GameState, profile: ConstantProfile): boolean {
  const { permanentUpgrades, unlockedConstants } = state.prestige;
  return (
    PERMANENT_UPGRADE_IDS.some((id) => !permanentUpgrades.includes(id)) ||
    constantsNeeded(profile).some((id) => !unlockedConstants.includes(id))
  );
}

interface Purchase {
  cost: Decimal;
  buy: (s: GameState) => GameState;
}

/**
 * Gasta Singularidades: compra siempre lo más barato entre las permanentes y los desbloqueos
 * de constantes que el perfil necesita; después fija los niveles pendientes del perfil.
 * Supuesto del balance: el jugador compra la opción más barata primero (no optimiza el orden).
 */
export function spendPrestige(state: GameState, profile: ConstantProfile): GameState {
  let s = state;
  for (;;) {
    const options: Purchase[] = [
      ...PERMANENT_UPGRADE_IDS.filter((id) => canBuyPermanentUpgrade(s, id)).map((id) => ({
        cost: D(PERMANENT_UPGRADES[id].cost),
        buy: (x: GameState) => buyPermanentUpgrade(x, id),
      })),
      ...constantsNeeded(profile)
        .filter((id) => canUnlockConstant(s, id))
        .map((id) => ({
          cost: D(CONSTANTS[id].unlockCost),
          buy: (x: GameState) => unlockConstant(x, id),
        })),
    ];
    if (options.length === 0) break;
    const cheapest = options.reduce((a, b) => (b.cost.lt(a.cost) ? b : a));
    s = cheapest.buy(s);
  }
  for (const id of CONSTANT_IDS) s = setPendingConstant(s, id, profile[id] ?? 0);
  return s;
}

/** Dónde quedó trabado un recorrido, para que el fallo se entienda sin agregar logs. */
export function describeStuck(s: GameState, steps: number): string {
  const resources = Object.entries(s.resources)
    .filter(([, v]) => v.gt(0))
    .map(([id, v]) => `${id}=${v.toExponential(2)}`);
  const generators = Object.entries(s.generators)
    .filter(([, v]) => v.gt(0))
    .map(([id, v]) => `${id}=${v.toString()}`);
  return [
    `stuck after ${steps} steps`,
    `playTime=${s.stats.playTimeSeconds}s`,
    `eras=${s.unlocked.eras.join(',')}`,
    `resources: ${resources.join(' ')}`,
    `generators: ${generators.join(' ')}`,
    `upgrades: ${s.upgrades.join(',')}`,
    `projects: ${s.projects.join(',')}`,
    `crunches=${s.prestige.crunches}`,
    `singularities=${s.prestige.singularities.toString()}`,
  ].join('; ');
}
