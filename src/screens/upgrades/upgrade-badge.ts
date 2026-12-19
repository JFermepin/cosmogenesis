import { UPGRADE_IDS, canBuyUpgrade, type GameState } from '@/engine';

/** Hay alguna mejora desbloqueada, sin comprar y pagable, de cualquier era. */
export function anyUpgradeAffordable(game: GameState): boolean {
  return UPGRADE_IDS.some((id) => canBuyUpgrade(game, id));
}
