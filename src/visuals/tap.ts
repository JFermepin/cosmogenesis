import { feedback } from '@/audio';
import { RED_HOT_BURST, canRedHotBurst, hasUpgradeEffect, tapGains } from '@/engine';
import i18n, { currentLanguage } from '@/i18n';
import { useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { gainedResources, shouldPayBurst } from './burst';
import { launchTrail } from './fx/purchase-fx';
import { useFxStore } from './fx/fx-store';
import { createHeatMeter } from './heat-meter';
import { useIdentityPreview } from './identity-preview-store';
import { windowToCanvas, zoneToCanvas } from './layout-registry';
import { createPhenomenonCatch } from './phenomenon-catch';
import { currentTapGain } from './tap-gain';
import type { Point } from './visual-events';
import { emitVisual } from './visual-bus';

const meter = createHeatMeter();
let lastBumpAt = 0;
/** El contador salta como mucho cada 70 ms (como el prototipo). */
const BUMP_EVERY_MS = 70;

/** Cazar fenómenos: estallido en el fondo, "+N s" y estelas a los contadores que subieron. */
const phenomenonCatch = createPhenomenonCatch({
  emit: emitVisual,
  zoneToCanvas,
  float: (at, seconds) =>
    useFxStore.getState().add({
      kind: 'float',
      at,
      text: i18n.t('fx.phenomenon', { seconds }),
      size: 30,
      tone: 'gain',
    }),
  // Con reducir movimiento `launchTrail` no lanza estela: el contador solo salta.
  trail: (from, resource) => launchTrail(from, resource),
  sound: () => feedback.land(),
});

/** Caza el fenómeno visible concreto `id` (botón accesible: el lector de pantalla no da coordenadas). */
export const catchPhenomenonById = phenomenonCatch.byId;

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
 * Toque en el cosmos, en coordenadas de ventana. Produce el recurso de toque de cada era
 * desbloqueada (sin importar la era elegida) y muestra la ganancia de la era actual. El calor sube
 * la ganancia y, al llegar al rojo vivo, paga una ráfaga de producción (si no está en enfriamiento).
 */
export function tapCosmos(windowX: number, windowY: number): void {
  // La vista previa de una mejora (solo desarrollo) no modifica la partida: el toque no hace nada.
  if (useIdentityPreview.getState().scene !== null) return;
  const now = performance.now();
  const at = windowToCanvas(windowX, windowY);
  // Un toque sobre un fenómeno (el más cercano) lo caza y no cuenta como toque (no suma calor ni paga el toque).
  if (phenomenonCatch.atPoint(at)) return;
  const { heat, redHot } = meter.tap(now);
  emitVisual({ type: 'tap', x: at.x, y: at.y, heat });
  feedback.tap(heat);
  const fx = useFxStore.getState();
  const store = useGameStore.getState();
  // Lo que paga este toque se calcula antes de tocar: es lo que suben los contadores.
  const gains = tapGains(store.game, heat);
  const shown = currentTapGain(store.game, heat);
  store.tap(heat);
  if (shown !== null) {
    fx.add({
      kind: 'float',
      at,
      text: i18n.t('fx.gain', {
        value: formatNumber(shown.amount, currentLanguage() === 'es' ? ',' : '.'),
      }),
      size: 26 + heat * 14,
      tone: 'gain',
    });
  }
  if (now - lastBumpAt > BUMP_EVERY_MS) {
    lastBumpAt = now;
    for (const { resource } of gains) fx.bump(resource);
  }
  // Sin la mejora "Al rojo vivo" no hay celebración: queda solo el calor visual de siempre.
  if (redHot && hasUpgradeEffect(useGameStore.getState().game, (e) => e.type === 'redHotBurst')) {
    const pay = shouldPayBurst({
      redHot,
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
