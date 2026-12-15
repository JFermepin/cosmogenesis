import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { GameState } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useSettingsStore } from '@/store/settings-store';
import { useUiStore } from '@/store/ui-store';
import type { SceneInput } from './cosmos/types';
import { usePreviewPhenomenon } from './phenomenon-preview';
import {
  actorsKey,
  sameSceneInput,
  sceneActorsFor,
  sceneInputFrom,
  withPreviewPhenomenon,
} from './scene-input';
import { sceneActors, sceneInput } from './visual-bus';

/**
 * Mantiene al día lo que el canvas lee de la partida, sin re-renderizar React: se suscribe al store
 * fuera de React y escribe solo cuando algo cambia (los actores, solo si cambian las unidades).
 *
 * `active`: el canvas está a la vista. Mientras está pausado el juego sigue y `elapsed` del fenómeno
 * (que `sameSceneInput` ignora a propósito, para no emitir una escena por tick) queda viejo: al
 * reanudar el canvas, al volver la app del segundo plano y al terminar una secuencia se fuerza una
 * escena nueva para que el renderer corrija su reloj.
 */
export function useCosmosHost(dimmed: boolean, active = true): void {
  const reduceMotion = useReducedMotion();
  const shake = useSettingsStore((s) => s.shake);
  useEffect(() => {
    const flags = { dimmed, reduceMotion, shake };
    let last: SceneInput | null = null;
    let lastKey = '';
    const sync = (game: GameState) => {
      const next = withPreviewPhenomenon(
        sceneInputFrom(game, flags),
        usePreviewPhenomenon.getState().phenomenon,
      );
      if (last === null || !sameSceneInput(last, next)) {
        last = next;
        sceneInput.set(next);
      }
      const key = actorsKey(game, next.era);
      if (key !== lastKey) {
        lastKey = key;
        sceneActors.set(sceneActorsFor(game, next.era));
      }
    };
    // Reanudar: `last = null` fuerza la escritura aunque la escena sea "la misma".
    const refresh = () => {
      last = null;
      sync(useGameStore.getState().game);
    };
    sync(useGameStore.getState().game);
    const offGame = useGameStore.subscribe((state, previous) => {
      if (state.game !== previous.game) sync(state.game);
    });
    // La vista previa de un fenómeno (Ajustes) cambia la escena sin tocar la partida.
    const offPreview = usePreviewPhenomenon.subscribe(() => sync(useGameStore.getState().game));
    // Termina una secuencia: durante ella el canvas no mostraba el fenómeno.
    const offSequence = useUiStore.subscribe((state, previous) => {
      if (state.sequence === null && previous.sequence !== null) refresh();
    });
    const offApp = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      offGame();
      offPreview();
      offSequence();
      offApp.remove();
    };
    // `active` en las dependencias: cada vez que el canvas vuelve a la vista el efecto arranca de
    // cero (`last = null`) y escribe una escena con el `elapsed` al día.
  }, [dimmed, reduceMotion, shake, active]);
}
