import { D, type Decimal, type DecimalSource } from './decimal';

/**
 * Tolerancia relativa al comparar saldo y costo. Restar costos no enteros deja ruido de coma
 * flotante (99.99999999 en lugar de 100) que la UI muestra como "100": ese saldo tiene que alcanzar.
 */
export const AFFORD_TOLERANCE = 1e-9;

export function canAfford(balance: Decimal, cost: DecimalSource): boolean {
  return balance.gte(D(cost).mul(1 - AFFORD_TOLERANCE));
}

/** Resta el costo; si la tolerancia dejó el saldo apenas negativo, queda en 0. */
export function spend(balance: Decimal, cost: DecimalSource): Decimal {
  const rest = balance.sub(cost);
  return rest.lt(0) ? D(0) : rest;
}
