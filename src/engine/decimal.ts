import Decimal from 'break_eternity.js';
import type { DecimalSource } from 'break_eternity.js';

export { Decimal };

/** Cualquier valor aceptado para construir un Decimal (tipo de break_eternity). */
export type { DecimalSource } from 'break_eternity.js';


export const D = (value: DecimalSource): Decimal => new Decimal(value);

/** false si el Decimal es NaN o infinito. */
export function isValidDecimal(value: Decimal): boolean {
  return (
    Number.isFinite(value.sign) &&
    Number.isFinite(value.layer) &&
    Number.isFinite(value.mag)
  );
}

/** Redondea a 15 cifras significativas los valores que entran en un double, para borrar el ruido de pow (2^10 = 1024.0000000000002). Valores fuera de rango de double se devuelven igual. */
export function snapDecimal(value: Decimal): Decimal {
  if (value.layer !== 0 || !isValidDecimal(value)) return value;
  return D(Number(value.toNumber().toPrecision(15)));
}
