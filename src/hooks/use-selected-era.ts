import type { EraId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';

/** Era que muestran Universo y Mejoras: la elegida (si está desbloqueada), o la más nueva. */
export function useSelectedEra(): EraId {
  const selected = useUiStore((s) => s.selectedEra);
  // unlocked.eras nunca está vacío (la Era cuántica se desbloquea siempre).
  const newest = useGameStore((s) => s.game.unlocked.eras[s.game.unlocked.eras.length - 1]);
  // Una era elegida que ya no está desbloqueada (carga de guardado, prestigio) cae a la más nueva.
  const selectedUnlocked = useGameStore(
    (s) => selected !== null && s.game.unlocked.eras.includes(selected),
  );
  return selected !== null && selectedUnlocked ? selected : newest;
}
