import { makeMutable } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import type { Actor } from './actors';
import {
  EMPTY_LAYOUT,
  INITIAL_SCENE_INPUT,
  NO_INTRO,
  type CosmosLayout,
  type IntroGate,
  type SceneInput,
  type UiShake,
} from './cosmos/types';
import type { SceneConfig } from './perf/perf-renderer';
import { sceneConfigFor, DEFAULT_AUTO_LEVEL } from './quality';
import { EMPTY_QUEUE, pushEvent, type EventQueue, type VisualEvent } from './visual-events';

/**
 * Lo que el hilo JS le pasa al canvas (hilo de UI). Las escrituras desde JS llegan en orden: un
 * evento emitido antes de cambiar `sceneInput` se procesa en el mismo frame o en uno anterior.
 */
export const sceneInput = makeMutable<SceneInput>(INITIAL_SCENE_INPUT);
export const sceneActors = makeMutable<Actor[]>([]);
export const cosmosLayout = makeMutable<CosmosLayout>(EMPTY_LAYOUT);
/** La intro del arranque: la escribe el hilo JS, el renderer la lee y ancla el revelado del vacío. */
export const introGate = makeMutable<IntroGate>(NO_INTRO);
/**
 * Lo que el renderer le cuenta al prólogo del revelado del vacío: `revealing` mientras el vacío reaparece
 * (los toques no cuentan) y `hintReady` cuando ya pasó el momento del "Tocá".
 */
export interface RevealState {
  revealing: boolean;
  hintReady: boolean;
}
export const revealState = makeMutable<RevealState>({ revealing: false, hintReady: false });
export const visualQueue = makeMutable<EventQueue>(EMPTY_QUEUE);
/** La configuración del canvas según la calidad gráfica: la escribe `useRenderQuality`. */
export const renderConfig = makeMutable<SceneConfig>(sceneConfigFor(DEFAULT_AUTO_LEVEL));
/** Lo escribe el canvas; lo lee la vista que sacude la interfaz. */
export const uiShake = makeMutable<UiShake>({ x: 0, y: 0, r: 0 });

export function emitVisual(event: VisualEvent): void {
  scheduleOnUI(() => {
    'worklet';
    visualQueue.set(pushEvent(visualQueue.get(), event));
  });
}
