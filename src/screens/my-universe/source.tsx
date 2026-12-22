import { createContext, useContext } from 'react';
import type { GameState } from '@/engine';
import { useGameStore } from '@/store/game-store';

/** La partida de la que lee "Mi universo"; null es la real. */
export const UniverseSource = createContext<GameState | null>(null);

/**
 * Como `useGameStore`, pero sobre la partida de `UniverseSource`. `select` tiene que devolver una
 * referencia estable para el mismo estado: un objeto nuevo en cada llamada hace renderizar sin fin.
 */
export function useUniverse<T>(select: (game: GameState) => T): T {
  const sample = useContext(UniverseSource);
  return useGameStore((s) => select(sample ?? s.game));
}
