import { heatTapMultiplier, tapValue, type Decimal, type GameState } from '@/engine';

/**
 * Lo que paga un toque con `heat` (0..1): el mismo cálculo que `tap` del engine. Se evalúa sobre
 * el estado de ANTES del toque, así el "+N" flotante coincide con la energía que sube.
 */
export function tapGain(state: GameState, heat: number): Decimal {
  return tapValue(state).mul(heatTapMultiplier(state, heat));
}
