import type { GameState } from '@/engine';
import { TUTORIAL_STEPS, type TutorialContext } from './steps';

export const TUTORIAL_DONE = TUTORIAL_STEPS.length;

/**
 * Avanza como mucho un paso por llamada: el hook reinicia `startedAt` e `interacted` en cada
 * avance, y una cascada podría saltarse el paso "producing" con el toque del paso anterior.
 */
export function advance(step: number, ctx: TutorialContext): number {
  if (step >= TUTORIAL_DONE) return TUTORIAL_DONE;
  return TUTORIAL_STEPS[step].isComplete(ctx) ? step + 1 : step;
}

/**
 * Al cargar: una mejora comprada o algún Big Crunch dan el tutorial por hecho. `redHot` sola no
 * cuenta: la migración v2 → v3 se la regala a toda partida con el Big Bang hecho, aunque no haya
 * comprado nada (en la escalera normal es la tercera, así que nunca está sola si se compró).
 */
export function shouldAutoComplete(game: GameState): boolean {
  return game.upgrades.some((id) => id !== 'redHot') || game.prestige.crunches > 0;
}

/** Un paso temprano con generadores ya comprados: partida anterior al tutorial. */
export function isLegacyProgress(step: number, game: GameState): boolean {
  return step < 2 && Object.values(game.generators).some((count) => count.gt(0));
}

/** El tutorial corre solo con el universo ya detonado y sin secuencia a pantalla completa. */
export function tutorialActive(step: number, bigBangDone: boolean, sequence: unknown): boolean {
  return step < TUTORIAL_DONE && bigBangDone && sequence === null;
}
