import { makeMutable } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import type { Actor } from './actors';
import {
  EMPTY_LAYOUT,
  INITIAL_SCENE_INPUT,
  type CosmosLayout,
  type SceneInput,
  type UiShake,
} from './cosmos/types';
import { EMPTY_QUEUE, pushEvent, type EventQueue, type VisualEvent } from './visual-events';

/**
 * Lo que el hilo JS le pasa al canvas (hilo de UI). Las escrituras desde JS llegan en orden: un
 * evento emitido antes de cambiar `sceneInput` se procesa en el mismo frame o en uno anterior.
 */
export const sceneInput = makeMutable<SceneInput>(INITIAL_SCENE_INPUT);
export const sceneActors = makeMutable<Actor[]>([]);
export const cosmosLayout = makeMutable<CosmosLayout>(EMPTY_LAYOUT);
export const visualQueue = makeMutable<EventQueue>(EMPTY_QUEUE);
/** Lo escribe el canvas; lo lee la vista que sacude la interfaz. */
export const uiShake = makeMutable<UiShake>({ x: 0, y: 0, r: 0 });

export function emitVisual(event: VisualEvent): void {
  scheduleOnUI(() => {
    'worklet';
    visualQueue.set(pushEvent(visualQueue.get(), event));
  });
}
