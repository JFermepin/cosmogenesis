import { cosmosStage } from '@/visuals/cosmos-stage';
import { useGameStore } from '@/store/game-store';
import { introGate, emitVisual } from '@/visuals/visual-bus';
import { logoTint, revealHoldMs, revealSeconds, type IntroProfile } from './intro-model';

let nextId = 1;

/** Tono del logo según la era en la que quedó la partida. */
export function currentLogoTint(): string {
  return logoTint(cosmosStage(useGameStore.getState().game).era);
}

/**
 * Arranca la intro. En el prólogo le avisa al renderer, que mantiene el vacío en negro `holdMs` y lo hace
 * reaparecer (él le cuenta al prólogo cuándo termina, ver `revealState`); al retomar una partida no hay
 * nada que revelar debajo del logo. `skipHold`: el logo se salteó, el vacío no tiene por qué esperarlo.
 */
export function startIntro(profile: IntroProfile, reduceMotion: boolean, skipHold = false): void {
  if (profile !== 'prologue') return;
  introGate.set({
    id: nextId++,
    holdMs: skipHold ? 0 : revealHoldMs(reduceMotion),
    seconds: revealSeconds(reduceMotion),
  });
}

/** El jugador toca durante un revelado que ya vio: el vacío termina rápido (acelerado, sin cortarse). */
export function skipIntro(): void {
  emitVisual({ type: 'introSkip' });
}
