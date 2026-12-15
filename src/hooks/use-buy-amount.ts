import { useGameStore } from '@/store/game-store';
import { useUiStore, type BuyAmount } from '@/store/ui-store';
import { tutorialActive } from '@/tutorial/progress';
import { useTutorialStore } from '@/tutorial/tutorial-store';

/**
 * La cantidad que compra cada botón de generador. Durante el tutorial es siempre ×1 (el paso
 * "comprá una fluctuación" no avanzaría con ×10) y el selector se oculta (`locked`); lo que el
 * jugador había elegido queda guardado y vuelve al terminar. Es la única regla: el selector y
 * la fila la leen de acá.
 */
export function useBuyAmount(): { amount: BuyAmount; locked: boolean } {
  const chosen = useUiStore((s) => s.buyAmount);
  const step = useTutorialStore((s) => s.step);
  const bigBangDone = useGameStore((s) => s.game.bigBangDone);
  const sequence = useUiStore((s) => s.sequence);
  const locked = tutorialActive(step, bigBangDone, sequence);
  return { amount: locked ? 1 : chosen, locked };
}
