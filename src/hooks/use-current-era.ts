import { currentEra } from '@/components/hud-model';
import type { EraId } from '@/engine';
import { useGameStore } from '@/store/game-store';

/** La era actual (la más avanzada desbloqueada): no depende de la que se mira en la hoja. */
export function useCurrentEra(): EraId {
  return useGameStore((s) => currentEra(s.game.unlocked.eras));
}
