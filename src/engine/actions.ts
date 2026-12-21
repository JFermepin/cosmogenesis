import {
  ERAS,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATORS,
  PROJECTS,
  PROLOGUE_TAPS,
  RED_HOT_BURST,
  RESOURCE_IDS,
  UPGRADES,
  type EraId,
  type GeneratorId,
  type ProjectId,
  type UpgradeId,
} from './content';
import { canAfford, spend } from './afford';
import { isConditionMet } from './conditions';
import { missingGateUpgrades } from './era-gate';
import { updateProgress } from './progress';
import { bulkCost, hasUpgradeEffect, maxAffordable, projectCost, tapGains } from './formulas';
import type { Decimal } from './decimal';
import type { GameState } from './state';
import { addProduction } from './production';
import { isStateValid } from './validate';

function withEntry<K extends string>(
  record: Record<K, Decimal>,
  key: K,
  value: Decimal,
): Record<K, Decimal> {
  const next = { ...record };
  next[key] = value;
  return next;
}

/**
 * Un toque paga el recurso de toque de cada era desbloqueada (ver `tapGains`).
 * `heat`: calor del momento (0..1), lo calcula la UI. Default 0: sin calor.
 */
export function tap(state: GameState, heat = 0): GameState {
  if (!state.bigBangDone) return state;
  let resources = state.resources;
  for (const gain of tapGains(state, heat)) {
    resources = withEntry(resources, gain.resource, resources[gain.resource].add(gain.amount));
  }
  return updateProgress({ ...state, resources });
}

export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  return canBuyGeneratorMany(state, id, 1);
}

/** Si se pueden comprar ya `count` unidades juntas (×10 solo si alcanza para las 10). */
export function canBuyGeneratorMany(state: GameState, id: GeneratorId, count: number): boolean {
  if (!state.unlocked.generators.includes(id) || !Number.isInteger(count) || count < 1) {
    return false;
  }
  return canAfford(state.resources[GENERATORS[id].cost.resource], bulkCost(state, id, count));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  return buyGeneratorMany(state, id, 1);
}

/**
 * Compra `count` unidades juntas, o todas las que alcancen con `'max'`. Misma referencia si no
 * alcanza (un ×10 no compra 9).
 */
export function buyGeneratorMany(
  state: GameState,
  id: GeneratorId,
  count: number | 'max',
): GameState {
  if (!state.unlocked.generators.includes(id)) return state;
  const n = count === 'max' ? maxAffordable(state, id) : count;
  if (!canBuyGeneratorMany(state, id, n)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      costResource,
      spend(state.resources[costResource], bulkCost(state, id, n)),
    ),
    generators: withEntry(state.generators, id, state.generators[id].add(n)),
  });
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (!state.unlocked.upgrades.includes(id)) return false;
  if (state.upgrades.includes(id)) return false;
  const { resource, amount } = UPGRADES[id].cost;
  return canAfford(state.resources[resource], amount);
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  if (!canBuyUpgrade(state, id)) return state;
  const { resource, amount } = UPGRADES[id].cost;
  const { effect } = UPGRADES[id];
  // Comprar la autocompra de una era la deja prendida: la preferencia de apagado sobrevive al
  // Big Crunch, y sin esto la mejora recomprada quedaría muda. Misma referencia si no estaba apagada.
  const reEnable =
    effect.type === 'autobuy' && state.prestige.autobuyOff.includes(effect.era)
      ? {
          prestige: {
            ...state.prestige,
            autobuyOff: state.prestige.autobuyOff.filter((era) => era !== effect.era),
          },
        }
      : {};
  return updateProgress({
    ...state,
    ...reEnable,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    upgrades: [...state.upgrades, id],
  });
}

export function canBuyProject(state: GameState, id: ProjectId): boolean {
  if (!state.unlocked.projects.includes(id)) return false;
  if (state.projects.includes(id)) return false;
  // El proyecto final pide las mejoras con efecto visual de su era, como una era pide las de la anterior.
  if (id === FINAL_PROJECT && missingGateUpgrades(state, PROJECTS[id].era).length > 0) return false;
  const { resource } = PROJECTS[id].cost;
  return canAfford(state.resources[resource], projectCost(state, id));
}

export function buyProject(state: GameState, id: ProjectId): GameState {
  if (!canBuyProject(state, id)) return state;
  const { resource } = PROJECTS[id].cost;
  const amount = projectCost(state, id);
  return updateProgress({
    ...state,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    projects: [...state.projects, id],
  });
}

/** Detona el Big Bang: abre la primera era. Misma referencia si ya estaba hecho. */
export function igniteBigBang(state: GameState): GameState {
  if (state.bigBangDone) return state;
  return updateProgress({ ...state, bigBangDone: true });
}

/** Toques del prólogo que pide este universo. */
export function prologueTaps(state: GameState): number {
  return state.prestige.crunches === 0 ? PROLOGUE_TAPS.first : PROLOGUE_TAPS.afterCrunch;
}

/** La era que se puede comprar ahora (la que sigue a la última abierta), o null. */
export function nextEra(state: GameState): EraId | null {
  if (!state.bigBangDone) return null;
  for (let i = 1; i < ERA_IDS.length; i++) {
    const id = ERA_IDS[i];
    if (!state.unlocked.eras.includes(id)) {
      return state.unlocked.eras.includes(ERA_IDS[i - 1]) ? id : null;
    }
  }
  return null;
}

/** Si la era pide algo además de su costo (`EraDef.unlock`) y todavía no se cumple. */
export function isEraLocked(state: GameState, id: EraId): boolean {
  const { unlock } = ERAS[id];
  return unlock !== undefined && !isConditionMet(state, unlock);
}

export function canBuyEra(state: GameState, id: EraId): boolean {
  const cost = ERAS[id].cost;
  if (cost === null || nextEra(state) !== id || isEraLocked(state, id)) return false;
  // La primera era no tiene anterior (y `nextEra` nunca la devuelve), pero se cubre el borde.
  const previous = ERA_IDS[ERA_IDS.indexOf(id) - 1];
  if (previous !== undefined && missingGateUpgrades(state, previous).length > 0) return false;
  return canAfford(state.resources[cost.resource], cost.amount);
}

export function buyEra(state: GameState, id: EraId): GameState {
  if (!canBuyEra(state, id)) return state;
  const cost = ERAS[id].cost!;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      cost.resource,
      spend(state.resources[cost.resource], cost.amount),
    ),
    unlocked: { ...state.unlocked, eras: [...state.unlocked.eras, id] },
  });
}

export function canRedHotBurst(state: GameState): boolean {
  if (!state.bigBangDone) return false;
  if (!hasUpgradeEffect(state, (e) => e.type === 'redHotBurst')) return false;
  const last = state.stats.lastBurstAt;
  return last === null || state.stats.playTimeSeconds - last >= RED_HOT_BURST.cooldownSeconds;
}

/** Paga RED_HOT_BURST.seconds de la producción actual, si pasó el enfriamiento. */
export function redHotBurst(state: GameState): GameState {
  if (!canRedHotBurst(state)) return state;
  const produced = addProduction(state, RED_HOT_BURST.seconds);
  // Sin producción no hay ráfaga: no gastar el enfriamiento.
  if (RESOURCE_IDS.every((id) => !produced.resources[id].gt(state.resources[id]))) return state;
  const next = updateProgress({
    ...produced,
    stats: { ...produced.stats, lastBurstAt: state.stats.playTimeSeconds },
  });
  return isStateValid(next) ? next : state;
}
