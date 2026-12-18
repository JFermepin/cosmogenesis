import { create } from 'zustand';
import { useIdentityPreview } from '../identity-preview-store';
import type { QualityLevel } from '../quality';
import { EMPTY_METER_REPORT, meterScene, type MeterEra, type MeterReport } from './scene-meter';

interface SceneMeterState {
  active: boolean;
  era: MeterEra;
  /** El nivel que usa el canvas mientras mide (reemplaza al de Ajustes). */
  quality: QualityLevel;
  report: MeterReport;
  /** Cambia con cada escena o calidad elegida (el canvas reinicia la medición); 0 = apagado. */
  key: number;
}

/** El medidor de escenas (build `perf`): qué se mide y el último resultado. */
export const useSceneMeter = create<SceneMeterState>(() => ({
  active: false,
  era: 'galactic',
  quality: 'medium',
  report: EMPTY_METER_REPORT,
  key: 0,
}));

let lastKey = 0;

/** Muestra la escena elegida y reinicia la medición (otra clave para el canvas). */
function apply(): void {
  const { active, era } = useSceneMeter.getState();
  useIdentityPreview.setState({ scene: active ? meterScene(era) : null });
  useSceneMeter.setState({ key: active ? ++lastKey : 0 });
}

// Una secuencia o una compra corta la vista previa (stopIdentityPreview): con el medidor activo se
// repone la escena elegida, si no los p95 siguientes serían de otra escena.
useIdentityPreview.subscribe((state) => {
  if (state.scene === null && useSceneMeter.getState().active) apply();
});

export function startSceneMeter(): void {
  useSceneMeter.setState({ active: true, report: EMPTY_METER_REPORT });
  apply();
}

export function stopSceneMeter(): void {
  if (!useSceneMeter.getState().active) return;
  useSceneMeter.setState({ active: false, report: EMPTY_METER_REPORT });
  apply();
}

export function chooseMeterEra(era: MeterEra): void {
  useSceneMeter.setState({ era, report: EMPTY_METER_REPORT });
  apply();
}

export function chooseMeterQuality(quality: QualityLevel): void {
  useSceneMeter.setState({ quality, report: EMPTY_METER_REPORT });
  apply();
}

/** Lo publica el canvas (una vez por segundo) desde el hilo de UI. */
export function setMeterReport(report: MeterReport): void {
  if (useSceneMeter.getState().active) useSceneMeter.setState({ report });
}
