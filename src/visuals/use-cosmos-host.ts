import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import type { GameState } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useSettingsStore } from '@/store/settings-store';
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
 */
export function useCosmosHost(dimmed: boolean): void {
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
    sync(useGameStore.getState().game);
    const offGame = useGameStore.subscribe((state, previous) => {
      if (state.game !== previous.game) sync(state.game);
    });
    // La vista previa de un fenómeno (Ajustes) cambia la escena sin tocar la partida.
    const offPreview = usePreviewPhenomenon.subscribe(() => sync(useGameStore.getState().game));
    return () => {
      offGame();
      offPreview();
    };
  }, [dimmed, reduceMotion, shake]);
}
