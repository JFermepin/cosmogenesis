import { create } from 'zustand';
import { DEFAULT_TOGGLES, type Toggles } from '@/persistence';

/**
 * Los ajustes de encendido/apagado, para leerlos reactivamente:
 * `useSettingsStore((s) => s.shake)`. Para cambiarlos (y guardarlos): `persistToggle`.
 */
export const useSettingsStore = create<Toggles>()(() => ({ ...DEFAULT_TOGGLES }));
