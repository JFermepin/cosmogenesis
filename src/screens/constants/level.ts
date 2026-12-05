/** Nivel de constante con signo ("+2", "0", "−3"); el menos es el tipográfico (U+2212). */
export function signedLevel(level: number): string {
  if (level > 0) return `+${level}`;
  if (level < 0) return `\u2212${Math.abs(level)}`;
  return '0';
}
