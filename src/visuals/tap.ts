import { feedback } from '@/audio';
import { RED_HOT_BURST, TAP_RESOURCE, canRedHotBurst } from '@/engine';
import i18n, { currentLanguage } from '@/i18n';
import { useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { gainedResources, shouldPayBurst } from './burst';
import { launchTrail } from './fx/purchase-fx';
import { useFxStore } from './fx/fx-store';
import { createHeatMeter } from './heat-meter';
import { windowToCanvas } from './layout-registry';
import { tapGain } from './tap-gain';
import type { Point } from './visual-events';
import { emitVisual } from './visual-bus';

const meter = createHeatMeter();
let lastBumpAt = 0;
/** El contador salta como mucho cada 70 ms (como el prototipo). */
const BUMP_EVERY_MS = 70;

/**
 * Paga la ráfaga y manda partículas desde `from` a cada contador que subió. Devuelve si pagó
 * (el engine puede negarse; entonces no hay nada que mostrar).
 */
function payBurst(from: Point): boolean {
  const store = useGameStore.getState();
  const before = store.game;
  store.redHotBurst();
  const after = useGameStore.getState().game;
  const gained = gainedResources(before, after);
  if (gained.length === 0) return false;
  for (const resource of gained) launchTrail(from, resource);
  return true;
}

/**
 * Toque en el cosmos, en coordenadas de ventana. `producing`: la era elegida produce con el toque
 * (Era cuántica); si no, tocar es solo visual. El calor sube la ganancia del toque y, al llegar al
 * rojo vivo, paga una ráfaga de producción (si no está en enfriamiento).
 */
export function tapCosmos(windowX: number, windowY: number, producing: boolean): void {
  const now = performance.now();
  const at = windowToCanvas(windowX, windowY);
  const { heat, redHot } = meter.tap(now);
  emitVisual({ type: 'tap', x: at.x, y: at.y, heat });
  feedback.tap(heat);
  const fx = useFxStore.getState();
  if (producing) {
    const store = useGameStore.getState();
    // Lo que paga este toque se calcula antes de tocar: es lo que sube la energía.
    const gain = tapGain(store.game, heat);
    store.tap(heat);
    fx.add({
      kind: 'float',
      at,
      text: i18n.t('fx.gain', {
        value: formatNumber(gain, currentLanguage() === 'es' ? ',' : '.'),
      }),
      size: 26 + heat * 14,
      tone: 'gain',
    });
    if (now - lastBumpAt > BUMP_EVERY_MS) {
      lastBumpAt = now;
      fx.bump(TAP_RESOURCE);
    }
  }
  if (redHot) {
    const pay = shouldPayBurst({
      redHot,
      producing,
      canBurst: canRedHotBurst(useGameStore.getState().game),
    });
    const paid = pay && payBurst(at);
    fx.add({
      kind: 'title',
      text: paid
        ? i18n.t('fx.redHotBurst', { seconds: RED_HOT_BURST.seconds })
        : i18n.t('fx.redHot'),
      tone: 'hot',
      size: 30,
    });
    emitVisual({ type: 'redHot' });
    fx.flashScreen('normal', 0.35);
    feedback.redHot();
  }
}
