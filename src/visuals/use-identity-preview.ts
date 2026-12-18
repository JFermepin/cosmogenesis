import { useEffect } from 'react';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { startIdentityPreview, startLensPreview, stopIdentityPreview } from './identity-preview';
import { zoneToCanvas } from './layout-registry';
import { emitVisual } from './visual-bus';

/**
 * Solo desarrollo: Ajustes pide la vista previa de una mejora con identidad; se ve al volver a la
 * pantalla principal, sin tocar la partida. En el prólogo se descarta: todavía no hay universo. Una
 * secuencia a pantalla completa (comprar una era) la corta.
 */
export function useIdentityPreviewRequest(pathname: string): void {
  const requested = useUiStore((s) => s.identityPreview);
  const sequence = useUiStore((s) => s.sequence);
  useEffect(() => {
    if (!__DEV__ || requested === null || pathname !== '/') return;
    const request = useUiStore.getState().takeIdentityPreview();
    if (request === null || !useGameStore.getState().game.bigBangDone) return;
    const deps = { emit: emitVisual, zoneToCanvas };
    if (request === 'lens') startLensPreview(deps);
    else startIdentityPreview(request, deps);
  }, [requested, pathname]);
  useEffect(() => {
    if (sequence !== null) stopIdentityPreview();
  }, [sequence]);
  // Solo corre al desmontarse la pantalla principal: ahí no queda nada colgado.
  useEffect(() => stopIdentityPreview, []);
}
