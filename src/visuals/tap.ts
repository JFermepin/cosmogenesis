import { feedback } from '@/audio';
import { TAP_RESOURCE } from '@/engine';
import i18n from '@/i18n';
import { useGameStore } from '@/store/game-store';
import { useFxStore } from './fx/fx-store';
import { createHeatMeter } from './heat-meter';
import { windowToCanvas } from './layout-registry';
import { emitVisual } from './visual-bus';

const meter = createHeatMeter();
let lastBumpAt = 0;
/** El contador salta como mucho cada 70 ms (como el prototipo). */
const BUMP_EVERY_MS = 70;

/**
 * Toque en el cosmos, en coordenadas de ventana. `gain` es el "+N" ya formateado (lo que va a
 * producir este toque), o null si la era elegida no produce con el toque.
 */
export function tapCosmos(windowX: number, windowY: number, gain: string | null): void {
  const now = performance.now();
  const at = windowToCanvas(windowX, windowY);
  const { heat, redHot } = meter.tap(now);
  emitVisual({ type: 'tap', x: at.x, y: at.y, heat });
  feedback.tap(heat);
  const fx = useFxStore.getState();
  if (gain !== null) {
    useGameStore.getState().tap();
    fx.add({
      kind: 'float',
      at,
      text: i18n.t('fx.gain', { value: gain }),
      size: 26 + heat * 14,
      tone: 'gain',
    });
    if (now - lastBumpAt > BUMP_EVERY_MS) {
      lastBumpAt = now;
      fx.bump(TAP_RESOURCE);
    }
  }
  if (redHot) {
    fx.add({ kind: 'title', text: i18n.t('fx.redHot'), tone: 'hot', size: 30 });
    emitVisual({ type: 'redHot' });
    fx.flashScreen('normal', 0.35);
    feedback.redHot();
  }
}
