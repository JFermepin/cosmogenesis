import type { EraId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';

/** Era que muestran Universo y Mejoras: la elegida, o la más nueva desbloqueada. */
export function useSelectedEra(): EraId {
  const selected = useUiStore((s) => s.selectedEra);
  // unlocked.eras nunca está vacío (la Era cuántica se desbloquea siempre).
  const newest = useGameStore((s) => s.game.unlocked.eras[s.game.unlocked.eras.length - 1]);
  return selected ?? newest;
}
