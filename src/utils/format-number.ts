import { Decimal, isValidDecimal } from '@/engine';

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
/** Tolerancia para errores de coma flotante (p. ej. 0.29 * 100 = 28.999999999999996). */
const EPSILON = 1e-6;

export type RoundingMode = 'floor' | 'ceil';

/** Redondea `n` a `decimals` decimales con tolerancia a error de coma flotante. */
function roundTo(n: number, decimals: number, mode: RoundingMode): number {
  const f = 10 ** decimals;
  return mode === 'floor' ? Math.floor(n * f + EPSILON) / f : Math.ceil(n * f - EPSILON) / f;
}

/**
 * Formatea un Decimal para mostrar. `floor` (saldos, tasas) nunca muestra más de lo que hay;
 * `ceil` (costos) nunca muestra menos de lo que cuesta. Si el redondeo cruza un umbral
 * (99.999 -> 100, 999.9 -> 1K), se pasa a la rama siguiente.
 */
export function formatNumber(
  value: Decimal,
  decimalSeparator: '.' | ',' = '.',
  rounding: RoundingMode = 'floor',
): string {
  if (!isValidDecimal(value)) return '—';

  let text: string | undefined;

  if (value.lt(100)) {
    const r = roundTo(value.toNumber(), 2, rounding);
    if (r < 100) text = String(r);
  }
  if (text === undefined && value.lt(1000)) {
    const r = roundTo(value.toNumber(), 0, rounding);
    if (r < 1000) text = String(r);
  }
  if (text === undefined && value.lt(Decimal.pow(10, SUFFIXES.length * 3))) {
    const n = value.toNumber();
    let tier = Math.max(1, Math.floor(Math.log10(n) / 3));
    if (n / 10 ** (tier * 3) >= 1000) tier += 1;
    if (tier > 1 && n / 10 ** (tier * 3) < 1) tier -= 1;
    let r = roundTo(n / 10 ** (tier * 3), 2, rounding);
    if (r >= 1000) {
      tier += 1;
      r = 1;
    }
    if (tier < SUFFIXES.length) text = String(r) + SUFFIXES[tier];
  }
  if (text === undefined) {
    let exponent = value.lt(Decimal.pow(10, SUFFIXES.length * 3))
      ? SUFFIXES.length * 3
      : value.log10().floor().toNumber();
    let mantissa = value.lt(Decimal.pow(10, SUFFIXES.length * 3))
      ? 1
      : value.div(Decimal.pow(10, exponent)).toNumber();
    mantissa = roundTo(mantissa, 2, rounding);
    if (mantissa >= 10) {
      mantissa = 1;
      exponent += 1;
    }
    text = `${mantissa}e${exponent}`;
  }

  return decimalSeparator === ',' ? text.replace('.', ',') : text;
}
