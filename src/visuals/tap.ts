import { useGameStore } from '@/store/game-store';
import { createHeatMeter } from './heat-meter';
import { windowToCanvas } from './layout-registry';
import { emitVisual } from './visual-bus';

const meter = createHeatMeter();

/** Toque en el cosmos, en coordenadas de ventana. `producing`: la Era cuántica está elegida. */
export function tapCosmos(windowX: number, windowY: number, producing: boolean): void {
  const { x, y } = windowToCanvas(windowX, windowY);
  const { heat } = meter.tap(performance.now());
  emitVisual({ type: 'tap', x, y, heat });
  if (producing) useGameStore.getState().tap();
}
