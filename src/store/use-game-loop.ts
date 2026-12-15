import { useEffect } from 'react';
import { AppState } from 'react-native';
import { TICK_MS, computeDt, devSteps } from './game-loop';
import { useGameStore } from './game-store';
import { useUiStore } from './ui-store';

/** Corre el game loop mientras el componente que lo llama esté montado y la app activa. */
export function useGameLoop(): void {
  useEffect(() => {
    // Reloj monotónico: no se ve afectado por cambios de hora del sistema.
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = computeDt(last, now);
      last = now;
      // Fuera de foreground el tiempo lo acredita usePersistence (offline): no contar dos veces.
      if (AppState.currentState !== 'active') return;
      // Solo en desarrollo: acelera el tiempo de juego para probar las eras rápido. Con un
      // fenómeno a la vista corre a ×1: a ×10 dura un segundo real y no se puede probar.
      const store = useGameStore.getState();
      const speed =
        __DEV__ && store.game.stats.phenomenon === null ? useUiStore.getState().devSpeed : 1;
      if (speed === 1) {
        store.advance(dt);
        return;
      }
      // A ×100 un tick pasa de los 10 s y el engine descartaría el fenómeno: se avanza en pasos
      // cortos y, apenas aparece uno, se corta el resto del tick (desde ahí corre a ×1).
      for (const step of devSteps(dt * speed)) {
        store.advance(step);
        if (useGameStore.getState().game.stats.phenomenon !== null) break;
      }
    }, TICK_MS);
    // Al volver, el primer dt arranca de cero (los timers pudieron quedar congelados).
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') last = performance.now();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, []);
}
