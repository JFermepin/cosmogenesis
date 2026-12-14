export interface CosmicTimeParts {
  /** Sufijo de la clave i18n `hud.cosmic.*`. */
  key:
    | 'tiny'
    | 'seconds'
    | 'minutes'
    | 'hours'
    | 'days'
    | 'years'
    | 'thousandYears'
    | 'millionYears'
    | 'billionYears';
  value: string;
}

const YEAR = 365.25 * 24 * 3600;
const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

function power(seconds: number): string {
  const exp = Math.floor(Math.log10(seconds));
  return `10${String(exp)
    .split('')
    .map((c) => SUPERSCRIPT[c])
    .join('')}`;
}

/** Elige la unidad natural del tiempo cósmico (floor, nunca salta de unidad por redondeo). */
export function cosmicTimeParts(seconds: number): CosmicTimeParts {
  const s = Math.max(0, seconds);
  if (s < 1) return { key: 'tiny', value: power(Math.max(s, 1e-99)) };
  const f = (n: number) => String(Math.floor(n));
  if (s < 60) return { key: 'seconds', value: f(s) };
  if (s < 3600) return { key: 'minutes', value: f(s / 60) };
  if (s < 86400) return { key: 'hours', value: f(s / 3600) };
  if (s < YEAR) return { key: 'days', value: f(s / 86400) };
  const years = s / YEAR;
  if (years < 1000) return { key: 'years', value: f(years) };
  if (years < 1e6) return { key: 'thousandYears', value: f(years / 1e3) };
  if (years < 1e9) return { key: 'millionYears', value: f(years / 1e6) };
  return { key: 'billionYears', value: (Math.floor(years / 1e8) / 10).toFixed(1) };
}
