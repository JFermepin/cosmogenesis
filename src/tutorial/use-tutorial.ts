import { useCallback, useEffect } from 'react';
import { useGameStore } from '@/store/game-store';
import { persistTutorialStep } from '@/store/persistence';
import { getLastInteractionAt, useUiStore } from '@/store/ui-store';
import { TUTORIAL_DONE, advance, shouldAutoComplete, tutorialActive } from './progress';
import { useTutorialStore } from './tutorial-store';

/** Cada cuánto se evalúa el paso (como el modo contemplar, por intervalo). */
const TICK_MS = 250;
/** Cuánto se muestra el "¡Listo!" final. */
const DONE_MS = 2000;

/** Salta el tutorial y lo guarda. */
export function skipTutorial(): void {
  useTutorialStore.getState().setStep(TUTORIAL_DONE, Date.now());
  persistTutorialStep(TUTORIAL_DONE);
}

/** Reinicia el tutorial (desarrollo): paso 0 y guardado. */
export function restartTutorial(): void {
  const store = useTutorialStore.getState();
  store.setCelebrating(false);
  store.setStep(0, Date.now());
  persistTutorialStep(0);
}

/**
 * Hace correr el tutorial: avanza los pasos según el estado del juego y de la hoja, bloquea el
 * modo contemplar mientras dura y muestra el "¡Listo!" al final. Se llama una vez, desde MainScreen.
 */
export function useTutorial(): { skip: () => void } {
  useEffect(() => {
    let doneTimer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const now = Date.now();
      const tutorial = useTutorialStore.getState();
      const { game } = useGameStore.getState();
      const ui = useUiStore.getState();
      let { step } = tutorial;
      // Una partida que ya pasó por acá no repite el tutorial. En el último paso la compra de la
      // mejora es justo lo que lo completa: ahí manda `advance`, que sí muestra el "¡Listo!".
      // Con un Big Crunch encima ya no hay nada que enseñar, también en el último paso.
      const finished = step < TUTORIAL_DONE - 1 || game.prestige.crunches > 0;
      if (finished && shouldAutoComplete(game)) {
        tutorial.setStep(TUTORIAL_DONE, now);
        persistTutorialStep(TUTORIAL_DONE);
        step = TUTORIAL_DONE;
      }
      const active = tutorialActive(step, game.bigBangDone, ui.sequence);
      ui.setContemplateBlocked(active);
      if (!active) return;
      const next = advance(step, {
        game,
        sheet: ui.sheet,
        elapsedMs: now - tutorial.startedAt,
        interacted: getLastInteractionAt() > tutorial.startedAt,
      });
      if (next === step) return;
      tutorial.setStep(next, now);
      persistTutorialStep(next);
      if (next === TUTORIAL_DONE) {
        ui.setContemplateBlocked(false);
        tutorial.setCelebrating(true);
        doneTimer = setTimeout(() => useTutorialStore.getState().setCelebrating(false), DONE_MS);
      }
    };
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearInterval(timer);
      if (doneTimer !== undefined) clearTimeout(doneTimer);
      useUiStore.getState().setContemplateBlocked(false);
    };
  }, []);

  return { skip: useCallback(skipTutorial, []) };
}
