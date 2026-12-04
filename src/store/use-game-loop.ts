import { useEffect } from 'react';
import { TICK_MS, computeDt } from './game-loop';
import { useGameStore } from './game-store';
import { useUiStore } from './ui-store';

/** Corre el game loop mientras el componente que lo llama esté montado. */
export function useGameLoop(): void {
  useEffect(() => {
    // Reloj monotónico: no se ve afectado por cambios de hora del sistema.
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = computeDt(last, now);
      last = now;
      // Solo en desarrollo: acelera el tiempo de juego para probar las eras rápido.
      const speed = __DEV__ ? useUiStore.getState().devSpeed : 1;
      useGameStore.getState().advance(dt * speed);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);
}
