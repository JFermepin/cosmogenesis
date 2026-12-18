import { useEffect } from 'react';
import { useSettingsStore } from '@/store/settings-store';
import { effectiveLevel, sceneConfigFor } from './quality';
import { renderConfig } from './visual-bus';

/**
 * Lleva la calidad gráfica de los ajustes al canvas: cada vez que cambia el nivel elegido o el que
 * midió el automático, escribe la configuración nueva. El canvas la lee en cada cuadro.
 */
export function useRenderQuality(): void {
  const quality = useSettingsStore((s) => s.quality);
  const autoQuality = useSettingsStore((s) => s.autoQuality);
  useEffect(() => {
    renderConfig.set(sceneConfigFor(effectiveLevel(quality, autoQuality)));
  }, [quality, autoQuality]);
}
