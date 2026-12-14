import { tapGains, type GameState, type TapGain } from '@/engine';

/**
 * Lo que muestra el "+N" de un toque con `heat` (0..1): la ganancia de la era actual, la más
 * avanzada con recurso de toque desbloqueada. Es la misma cuenta que paga el engine, evaluada sobre
 * el estado de ANTES del toque, así el número coincide con lo que sube el contador.
 */
export function currentTapGain(state: GameState, heat: number): TapGain | null {
  return tapGains(state, heat).at(-1) ?? null;
}
