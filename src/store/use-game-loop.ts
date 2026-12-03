import { useEffect } from 'react';
import { TICK_MS, computeDt } from './game-loop';
import { useGameStore } from './game-store';

/** Corre el game loop mientras el componente que lo llama esté montado. */
export function useGameLoop(): void {
  const advance = useGameStore((s) => s.advance);
  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = computeDt(last, now);
      last = now;
      advance(dt);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [advance]);
}
