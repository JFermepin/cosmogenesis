import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useGameStore } from './game-store';
import { saveNow } from './persistence';

export const AUTOSAVE_MS = 15_000;

/**
 * Momento en que la app salió de 'active'. A nivel de módulo: si Android recrea la Activity
 * sin matar el proceso el efecto se remonta y no debe perderse el tiempo afuera.
 */
let leftAt: number | null = null;

/**
 * Autoguardado cada 15 s (solo con la app activa) y al salir a segundo plano. Android puede
 * matar la app en background sin avisar: por eso el arranque calcula el offline desde el
 * último guardado. Si la app vuelve viva, acredita acá el tiempo afuera (reloj de pared).
 */
export function usePersistence(): void {
  useEffect(() => {
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') saveNow();
    }, AUTOSAVE_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (leftAt !== null) {
          useGameStore.getState().applyOffline((Date.now() - leftAt) / 1000);
          leftAt = null;
          saveNow();
        }
        return;
      }
      // inactive (iOS) o background: el game loop se pausa, el tiempo lo acredita el offline.
      leftAt ??= Date.now();
      saveNow();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);
}
