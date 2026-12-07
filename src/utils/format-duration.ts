export interface DurationParts {
  /** Sufijo de la clave i18n `duration.*` a usar. */
  key: 'hoursMinutes' | 'hours' | 'minutes' | 'seconds';
  hours: number;
  minutes: number;
  seconds: number;
}

/** Descompone segundos (floor) y elige el formato: h + min, h (en punto), min, o s. */
export function durationParts(totalSeconds: number): DurationParts {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const key =
    hours > 0 ? (minutes > 0 ? 'hoursMinutes' : 'hours') : minutes > 0 ? 'minutes' : 'seconds';
  return { key, hours, minutes, seconds };
}
