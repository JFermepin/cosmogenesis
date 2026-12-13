import { cosmosStage } from '@/visuals/cosmos-stage';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { introGate, emitVisual } from '@/visuals/visual-bus';
import { logoTint, revealHoldMs, revealSeconds, type IntroProfile } from './intro-model';

let nextId = 1;

/** Tono del logo según la era en la que quedó la partida. */
export function currentLogoTint(): string {
  return logoTint(cosmosStage(useGameStore.getState().game).era);
}

/**
 * Arranca la intro. En el prólogo le avisa al renderer (que mantiene el vacío en negro `holdMs` y lo hace
 * reaparecer) y la anota para el "Tocá"; al retomar una partida no hay nada que revelar debajo del logo.
 * `skipHold`: el logo se salteó, el vacío no tiene por qué esperarlo.
 */
export function startIntro(profile: IntroProfile, reduceMotion: boolean, skipHold = false): void {
  if (profile !== 'prologue') {
    useUiStore.getState().setIntro(null);
    return;
  }
  const holdMs = skipHold ? 0 : revealHoldMs(reduceMotion);
  const seconds = revealSeconds(reduceMotion);
  useUiStore.getState().setIntro({ startedAt: Date.now(), holdMs, seconds });
  introGate.set({ id: nextId++, holdMs, seconds });
}

/** El jugador tocó durante el revelado: el vacío termina rápido y el "Tocá" aparece ya. */
export function skipIntro(): void {
  emitVisual({ type: 'introSkip' });
  useUiStore.getState().setIntro(null);
}
