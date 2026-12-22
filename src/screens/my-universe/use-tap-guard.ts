import { useRef } from 'react';

/** Un segundo toque dentro de este tiempo (ms) no navega otra vez. */
const GUARD_MS = 800;

/** Envuelve una navegación para que un doble toque la haga una sola vez. */
export function useTapGuard(action: () => void): () => void {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current < GUARD_MS) return;
    last.current = now;
    action();
  };
}
