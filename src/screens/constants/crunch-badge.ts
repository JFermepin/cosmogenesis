import {
  CONSTANTS,
  CONSTANT_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  canBigCrunch,
  singularityGain,
  type GameState,
} from '@/engine';

/**
 * El badge de Constantes se enciende si, después del Big Crunch, alcanza para algo que todavía no
 * se compró: la próxima constante (van en orden) o una mejora permanente. Si ya no queda nada por
 * comprar, alcanza con que el crunch esté disponible.
 */
export function crunchUnlocksPurchase(state: GameState): boolean {
  if (!canBigCrunch(state)) return false;
  const { singularities, unlockedConstants, permanentUpgrades } = state.prestige;
  const budget = singularities.add(singularityGain(state));
  const nextConstant = CONSTANT_IDS.find((id) => !unlockedConstants.includes(id));
  const costs = [
    ...(nextConstant ? [CONSTANTS[nextConstant].unlockCost] : []),
    ...PERMANENT_UPGRADE_IDS.filter((id) => !permanentUpgrades.includes(id)).map(
      (id) => PERMANENT_UPGRADES[id].cost,
    ),
  ];
  return costs.length === 0 || costs.some((cost) => budget.gte(cost));
}
