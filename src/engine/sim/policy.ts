import {
  CONSTANTS,
  CONSTANT_IDS,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  UPGRADE_IDS,
  type ConstantId,
} from '../content';
import { buyGenerator, buyProject, buyUpgrade, tap } from '../actions';
import { D, type Decimal } from '../decimal';
import { productionPerSecond } from '../formulas';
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
/** Deja de tocar cuando las fluctuaciones dan al menos esto por segundo. */
export const TAP_UNTIL_ENERGY_RATE = 10;
/** Tope de pasadas de compra por paso: tiene que fallar, no colgarse, si el contenido se rompe. */
const MAX_BUY_PASSES = 10_000;

/** Niveles de constantes que el jugador simulado elige (las que faltan van en 0). */
export type ConstantProfile = Readonly<Partial<Record<ConstantId, number>>>;

/** Compra todo lo que alcance, repitiendo hasta que no se pueda comprar nada más. */
export function buyEverything(state: GameState): GameState {
  let s = state;
  for (let pass = 0; pass < MAX_BUY_PASSES; pass++) {
    const before = s;
    for (const id of UPGRADE_IDS) s = buyUpgrade(s, id);
    for (const id of PROJECT_IDS) s = buyProject(s, id);
    for (const id of BUY_ORDER) s = buyGenerator(s, id);
    if (s === before) return s;
  }
  throw new Error('buyEverything did not settle');
}

/** Un paso de `dtSeconds`: toques (si hace falta), compras y tick. */
export function playStep(state: GameState, dtSeconds: number): GameState {
  let s = state;
  if (productionPerSecond(s, 'fluctuation').lt(TAP_UNTIL_ENERGY_RATE)) {
    for (let i = 0; i < TAPS_PER_SECOND * dtSeconds; i++) s = tap(s);
  }
  s = buyEverything(s);
  const result = tick(s, dtSeconds);
  if (result.discarded) throw new Error('tick discarded');
  return result.state;
}

/** Constantes a desbloquear: hasta la última con nivel distinto de 0 (se desbloquean en orden). */
function constantsNeeded(profile: ConstantProfile): readonly ConstantId[] {
  const last = CONSTANT_IDS.reduce((acc, id, i) => ((profile[id] ?? 0) !== 0 ? i : acc), -1);
  return CONSTANT_IDS.slice(0, last + 1);
}

interface Purchase {
  cost: Decimal;
  buy: (s: GameState) => GameState;
}

/**
 * Gasta Singularidades: compra siempre lo más barato entre las permanentes y los desbloqueos
 * de constantes que el perfil necesita; después fija los niveles pendientes del perfil.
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
  return `stuck after ${steps} steps; eras=${s.unlocked.eras.join(',')}; resources: ${resources.join(' ')}`;
}
