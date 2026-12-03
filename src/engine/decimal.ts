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
