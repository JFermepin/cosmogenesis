import type { GameState } from '@/engine';

/** Constantes se abre con la era Estelar, y queda abierta en los universos siguientes. */
export function constantsUnlocked(game: GameState): boolean {
  return game.unlocked.eras.includes('stellar') || game.prestige.crunches > 0;
}
