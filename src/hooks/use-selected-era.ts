import { ERA_IDS, type EraId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';

/** Era que muestran Universo y Mejoras: la elegida (si está desbloqueada), o la más nueva. */
export function useSelectedEra(): EraId {
  const selected = useUiStore((s) => s.selectedEra);
  // La de mayor orden, no la última descubierta (un estado armado a mano puede saltear eras).
  // Siempre hay una: la Era cuántica se desbloquea siempre.
  const newest = useGameStore(
    (s) => ERA_IDS.filter((id) => s.game.unlocked.eras.includes(id)).at(-1) ?? ERA_IDS[0],
  );
  // Una era elegida que ya no está desbloqueada (carga de guardado, prestigio) cae a la más nueva.
  const selectedUnlocked = useGameStore(
    (s) => selected !== null && s.game.unlocked.eras.includes(selected),
  );
  return selected !== null && selectedUnlocked ? selected : newest;
}
