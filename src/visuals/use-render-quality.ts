import { useEffect } from 'react';
import { useSettingsStore } from '@/store/settings-store';
import { useSceneMeter } from './perf/scene-meter-store';
import { effectiveLevel, sceneConfigFor } from './quality';
import { renderConfig } from './visual-bus';

/**
 * Lleva la calidad gráfica de los ajustes al canvas: cada vez que cambia el nivel elegido o el que
 * midió el automático, escribe la configuración nueva. El canvas la lee en cada cuadro. Mientras
 * corre el medidor de escenas manda el nivel que se mide.
 */
export function useRenderQuality(): void {
  const quality = useSettingsStore((s) => s.quality);
  const autoQuality = useSettingsStore((s) => s.autoQuality);
  const metering = useSceneMeter((s) => s.active);
  const meterQuality = useSceneMeter((s) => s.quality);
  useEffect(() => {
    const level = metering ? meterQuality : effectiveLevel(quality, autoQuality);
    renderConfig.set(sceneConfigFor(level));
  }, [quality, autoQuality, metering, meterQuality]);
}
