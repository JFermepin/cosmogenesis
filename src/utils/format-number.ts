import { Decimal, isValidDecimal } from '@/engine';

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
/** Tolerancia para errores de coma flotante (p. ej. 0.29 * 100 = 28.999999999999996). */
const EPSILON = 1e-6;
/** Desde acá (1e36, tras el sufijo Dc) se usa notación científica. */
const SCI_THRESHOLD = new Decimal('1e36');

export type RoundingMode = 'floor' | 'ceil';

/** Redondea `n` a `decimals` decimales con tolerancia a error de coma flotante. */
function roundTo(n: number, decimals: number, mode: RoundingMode): number {
  const f = 10 ** decimals;
  return mode === 'floor' ? Math.floor(n * f + EPSILON) / f : Math.ceil(n * f - EPSILON) / f;
}

/** Número plano redondeado, o undefined si el redondeo alcanza `limit` (pasa a la rama siguiente). */
function fixed(n: number, decimals: number, limit: number, mode: RoundingMode): string | undefined {
  if (n >= limit) return undefined;
  const r = roundTo(n, decimals, mode);
  return r < limit ? String(r) : undefined;
}

/** Con sufijo K..Dc, o undefined si el redondeo llega a 1e36 (pasa a científica). */
function suffixed(n: number, mode: RoundingMode): string | undefined {
  if (n >= 1e36) return undefined;
  let tier = Math.max(1, Math.floor(Math.log10(n) / 3));
  if (n / 10 ** (tier * 3) >= 1000) tier += 1;
  if (tier > 1 && n / 10 ** (tier * 3) < 1) tier -= 1;
  let r = roundTo(n / 10 ** (tier * 3), 2, mode);
  if (r >= 1000) {
    tier += 1;
    r = 1;
  }
  return tier < SUFFIXES.length ? String(r) + SUFFIXES[tier] : undefined;
}

function scientific(value: Decimal, mode: RoundingMode): string {
  let exponent = value.log10().floor().toNumber();
  let mantissa = roundTo(value.div(Decimal.pow(10, exponent)).toNumber(), 2, mode);
  if (mantissa >= 10) {
    mantissa = 1;
    exponent += 1;
  }
  // Con exponentes enormes se pierde precisión y la mantisa puede salir < 1.
  if (mantissa < 1) mantissa = 1;
  return `${mantissa}e${exponent}`;
}

/**
 * Formatea un Decimal para mostrar. `floor` (saldos, tasas) nunca muestra más de lo que hay;
 * `ceil` (costos) nunca muestra menos de lo que cuesta. Si el redondeo cruza un umbral
 * (99.999 -> 100, 999.9 -> 1K), se pasa a la rama siguiente.
 * Pensado para valores ≥ 0 (saldos, tasas, costos). Exponentes ≥ 1e21 no se formatean bien.
 */
export function formatNumber(
  value: Decimal,
  decimalSeparator: '.' | ',' = '.',
  rounding: RoundingMode = 'floor',
): string {
  if (!isValidDecimal(value)) return '—';
  if (value.lt(0)) return `-${formatNumber(value.abs(), decimalSeparator, rounding)}`;

  const n = value.toNumber();
  const text =
    fixed(n, 2, 100, rounding) ??
    fixed(n, 0, 1000, rounding) ??
    suffixed(n, rounding) ??
    scientific(value, rounding);
  return decimalSeparator === ',' ? text.replace('.', ',') : text;
}
