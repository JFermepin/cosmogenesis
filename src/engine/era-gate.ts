import { ERA_GATE_UPGRADES, UPGRADES, type EraId, type UpgradeId } from './content';
import { isConditionMet } from './conditions';
import type { GameState } from './state';

/**
 * Las mejoras obligatorias de `era` que todavía no se compraron. Una cuyo `unlock` es un
 * `furthestEraAtLeast` no cumplido no se exige: el universo todavía no la puede ofrecer.
 * El resto sí se exige aunque su propio desbloqueo aún no se cumpla (se consigue sin pasar de era).
 */
export function missingGateUpgrades(state: GameState, era: EraId): UpgradeId[] {
  return ERA_GATE_UPGRADES.filter((id) => {
    const def = UPGRADES[id];
    if (def.era !== era || state.upgrades.includes(id)) return false;
    return !(def.unlock.type === 'furthestEraAtLeast' && !isConditionMet(state, def.unlock));
  });
}
