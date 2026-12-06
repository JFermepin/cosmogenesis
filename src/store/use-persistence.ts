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

/** Solo para tests: el estado de módulo no debe filtrarse entre casos. */
export function resetLeftAtForTests(): void {
  leftAt = null;
}

/** Acredita el tiempo afuera (si lo hubo) y guarda. Limpia `leftAt`: nunca se acredita dos veces. */
function resume(): void {
  if (leftAt === null) return;
  const away = (Date.now() - leftAt) / 1000;
  leftAt = null;
  useGameStore.getState().applyOffline(away);
  saveNow();
}

/**
 * Autoguardado cada 15 s (solo con la app activa) y al salir a segundo plano. Android puede
 * matar la app en background sin avisar: por eso el arranque calcula el offline desde el
 * último guardado. Si la app vuelve viva, acredita acá el tiempo afuera (reloj de pared).
 */
export function usePersistence(): void {
  useEffect(() => {
    // Si la Activity se recreó, el evento 'active' pudo llegar antes de montar este efecto.
    if (AppState.currentState === 'active') resume();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') saveNow();
    }, AUTOSAVE_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        resume();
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
