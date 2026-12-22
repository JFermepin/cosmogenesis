import { createContext, useContext, useMemo } from 'react';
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

/**
 * Datos calculados de la partida (objetos nuevos en cada llamada, que no pueden salir de un selector):
 * se vuelven a leer solo cuando cambia `keyOf`. Las dos funciones tienen que ser estables.
 */
export function useUniverseData<T>(
  keyOf: (game: GameState) => string,
  read: (game: GameState) => T,
): T {
  const sample = useContext(UniverseSource);
  const key = useUniverse(keyOf);
  return useMemo(
    () => read(sample ?? useGameStore.getState().game),
    // La clave no se usa adentro: es la que avisa que hay que leer de nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, sample, read],
  );
}
