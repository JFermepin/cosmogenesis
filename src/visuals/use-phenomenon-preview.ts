import { useEffect } from 'react';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { scenePhenomena } from './scene-input';
import { startPhenomenonPreview, stopPhenomenonPreview } from './phenomenon-preview';
import { zoneToCanvas } from './layout-registry';
import { emitVisual } from './visual-bus';

/**
 * Solo desarrollo: Ajustes pide la vista previa de un fenómeno (o de varios a la vez); aparece sobre la escena actual y
 * estalla a los pocos segundos, sin tocar la partida. El ciclo de vida (timer) es de
 * `phenomenon-preview`: el efecto solo la arranca, así que consumir el pedido no la cancela.
 */
export function usePhenomenonPreview(pathname: string): void {
  const requested = useUiStore((s) => s.phenomenonPreview);
  useEffect(() => {
    if (!__DEV__ || requested === null || pathname !== '/') return;
    const request = useUiStore.getState().takePhenomenonPreview();
    if (request === null) return;
    startPhenomenonPreview(request, {
      emit: emitVisual,
      zoneToCanvas,
      occupiedSlots: () => scenePhenomena(useGameStore.getState().game).map((p) => p.slot),
    });
  }, [requested, pathname]);
  // Al salir de la pantalla principal no queda nada colgado.
  useEffect(() => stopPhenomenonPreview, []);
}
