import {
  CONSTANTS,
  CONSTANT_IDS,
  ERA_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  UPGRADE_IDS,
  type ConstantId,
  type EraId,
} from '../content';
import { buyEra, buyGenerator, buyProject, buyUpgrade, igniteBigBang, tap } from '../actions';
import { AUTOBUY_ORDER, autobuyStep } from '../autobuy';
import { D, type Decimal } from '../decimal';
import { resourceRatePerSecond, tapGains } from '../formulas';
import { catchPhenomenon, frontierEra } from '../phenomena';
import {
  buyPermanentUpgrade,
  canBuyPermanentUpgrade,
  canUnlockConstant,
  setPendingConstant,
  unlockConstant,
} from '../prestige';
import type { ActivePhenomenon, GameState } from '../state';
import { mergeGenerators, moveOrbit, pressureStatus, releasePressure } from '../mechanics';
import { tick } from '../tick';

/**
 * Jugador simulado codicioso (lo usan playthrough.test.ts, el simulador y la guardia de balance).
 * Funciones puras: estado → estado.
 */

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const BUY_ORDER = AUTOBUY_ORDER;
/** Toques por segundo del jugador simulado. */
export const TAPS_PER_SECOND = 5;
/**
 * Toca mientras los toques de un segundo en la era de frente valgan al menos esta fracción de lo
 * que esa era produce por segundo de su recurso de toque.
 */
export const TAP_WORTH_FRACTION = 0.1;
/** Calor con el que toca el jugador simulado: siempre al máximo (toca sin parar). */
export const SIM_TAP_HEAT = 1;

/**
 * Si al jugador simulado le conviene tocar: `TAPS_PER_SECOND` toques en la era de frente valen
 * al menos `TAP_WORTH_FRACTION` de lo que produce su recurso de toque por segundo.
 */
export function tapIsWorthIt(state: GameState): boolean {
  const era = frontierEra(state);
  const gain = tapGains(state, SIM_TAP_HEAT).find((g) => g.era === era);
  if (gain === undefined) return false;
  const rate = resourceRatePerSecond(state, gain.resource);
  return gain.amount.mul(TAPS_PER_SECOND).gte(rate.mul(TAP_WORTH_FRACTION));
}

/**
 * Cuánto pesa el toque ahora en la era de frente: toque / (toque + producción por segundo de su
 * recurso de toque), con `TAPS_PER_SECOND` toques a calor `SIM_TAP_HEAT`. `null` si la era no
 * tiene recurso de toque. Sin nada de los dos, 0.
 */
export function tapShareNow(state: GameState): { era: EraId; share: number } | null {
  const era = frontierEra(state);
  const gain = tapGains(state, SIM_TAP_HEAT).find((g) => g.era === era);
  if (era === null || gain === undefined) return null;
  const tapped = gain.amount.mul(TAPS_PER_SECOND);
  const total = tapped.add(resourceRatePerSecond(state, gain.resource));
  return { era, share: total.gt(0) ? tapped.div(total).toNumber() : 0 };
}

/** Política de caza: si el jugador simulado atrapa este fenómeno visible en este paso. */
export type CatchPolicy = (phenomenon: ActivePhenomenon) => boolean;

/**
 * Caza uno de cada dos fenómenos, deterministamente: los de orden impar en el universo. Los ecos
 * tienen regla propia (uno de cada dos números pares y de cada dos impares): nacen de uno impar
 * cazado, así que con la de los normales podrían cazarse siempre o nunca.
 */
export const catchesPhenomenon: CatchPolicy = ({ n, echo }) =>
  echo ? Math.floor(n / 2) % 2 === 1 : n % 2 === 1;

/** Caza todos los fenómenos apenas aparecen (cota superior informativa; no es la guarda). */
export const catchesEveryPhenomenon: CatchPolicy = () => true;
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

/**
 * Un paso de `dtSeconds`: toques (el jugador activo siempre toca), compras y tick.
 * `dtSeconds` tiene que ser > 0, y `TAPS_PER_SECOND * dtSeconds` tiene que ser entero
 * (tolerancia 1e-9) para que la cantidad de toques sea exacta; si no, tira un Error.
 */
export function playStep(
  state: GameState,
  dtSeconds: number,
  catches: CatchPolicy = catchesPhenomenon,
): GameState {
  if (!(dtSeconds > 0)) throw new Error(`playStep: dt=${dtSeconds} must be > 0`);
  const exactTaps = TAPS_PER_SECOND * dtSeconds;
  const taps = Math.round(exactTaps);
  if (!(Math.abs(exactTaps - taps) <= TAP_COUNT_EPSILON)) {
    throw new Error(`playStep: dt=${dtSeconds} does not give a whole number of taps`);
  }
  let s = state;
  // El jugador simulado detona el Big Bang en cuanto empieza el universo.
  if (!s.bigBangDone) s = igniteBigBang(s);
  if (tapIsWorthIt(s)) for (let i = 0; i < taps; i++) s = tap(s, SIM_TAP_HEAT);
  // Ojo: `buyEverything` ya compra todo lo que alcanza antes de `autobuyStep`, así que en el
  // simulador la autocompra es casi un no-op. El paso 4 de la escalera mide cuándo se paga la
  // mejora, no su efecto (el efecto real es para el jugador de carne y hueso, que no compra a
  // cada segundo).
  s = autobuyStep(buyEverything(s));
  s = playMechanics(s);
  const result = tick(s, dtSeconds);
  if (result.discarded) throw new Error('tick discarded');
  // Cada fenómeno visible se caza o no por su cuenta (cazar uno no cambia a los demás).
  let caught = result.state;
  for (const p of result.state.stats.phenomena) {
    if (catches(p)) caught = catchPhenomenon(caught, p.n);
  }
  return caught;
}

/** Con cuántas unidades de `iceLine` el jugador simulado pasa la órbita afuera. */
const ORBIT_OUTER_FROM = 25;

/**
 * Cómo usa las mecánicas: fusiona apenas puede, pasa la órbita afuera cuando la línea de hielo ya
 * pesa, y libera la presión llena.
 */
function playMechanics(state: GameState): GameState {
  const side = state.generators.iceLine.gte(ORBIT_OUTER_FROM) ? 'outer' : 'inner';
  const s = moveOrbit(mergeGenerators(state), side);
  return pressureStatus(s)?.fraction === 1 ? releasePressure(s) : s;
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

/** Las permanentes que abren una era. */
const ERA_KEYS = PERMANENT_UPGRADE_IDS.filter(
  (id) => PERMANENT_UPGRADES[id].effect.type === 'unlocksEra',
);

interface Purchase {
  cost: Decimal;
  buy: (s: GameState) => GameState;
}

/**
 * Gasta Singularidades: primero lo que abre una era y después siempre lo más barato entre las permanentes y los desbloqueos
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
    // Lo que abre una era va primero: la fila de la era cerrada lo nombra.
    const key = ERA_KEYS.find((id) => canBuyPermanentUpgrade(s, id));
    if (key !== undefined) {
      s = buyPermanentUpgrade(s, key);
      continue;
    }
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
