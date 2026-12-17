import { create } from 'zustand';
import { DEFAULT_TOGGLES, type Toggles } from '@/persistence';
import { DEFAULT_AUTO_LEVEL, type QualityLevel, type QualitySetting } from '@/visuals/quality';

/** Lo que se lee reactivamente de los ajustes: encendido/apagado y calidad gráfica. */
export interface SettingsState extends Toggles {
  quality: QualitySetting;
  /** El último nivel bueno que midió el automático en este dispositivo. */
  autoQuality: QualityLevel;
}

export const DEFAULT_SETTINGS_STATE: Readonly<SettingsState> = {
  ...DEFAULT_TOGGLES,
  quality: 'auto',
  autoQuality: DEFAULT_AUTO_LEVEL,
};

/**
 * Los ajustes, para leerlos reactivamente: `useSettingsStore((s) => s.shake)`. Para cambiarlos (y
 * guardarlos): `persistToggle`, `persistQuality` y `persistAutoQuality`.
 */
export const useSettingsStore = create<SettingsState>()(() => ({ ...DEFAULT_SETTINGS_STATE }));
