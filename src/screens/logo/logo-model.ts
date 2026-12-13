/** Duración total del logo (ms), con encendido, mantenido y apagado. */
export const LOGO_MS = 2200;
/** Con movimiento reducido: texto fijo y fundido corto. */
export const LOGO_REDUCED_MS = 900;
/** Instante (0..1) en que el logo empieza a apagarse. */
export const LOGO_OUT_AT = 0.8;

let shownThisProcess = false;
/** Una vez por proceso: el arranque en frío lo ve; volver de segundo plano no remonta el layout. */
export function shouldShowLogo(): boolean {
  return !shownThisProcess;
}
export function markLogoShown(): void {
  shownThisProcess = true;
}
/** Solo tests. */
export function resetLogoGate(): void {
  shownThisProcess = false;
}

export interface LogoLook {
  /** Línea de barrido horizontal: ancho 0..1 y alto 0..1 (1 = alto del texto). */
  lineWidth: number;
  lineHeight: number;
  /** Opacidad del texto 0..1 (con parpadeo de fósforo). */
  text: number;
  /** Opacidad de todo el conjunto 0..1 (fundido de salida). */
  out: number;
}

/** Opacidad del conjunto (1 → 0) desde `outAt` hasta el final; `u` en 0..1 del tiempo total. */
export function logoFade(u: number, outAt: number): number {
  'worklet';
  const c = Math.min(1, Math.max(0, u));
  return c < outAt ? 1 : 1 - (c - outAt) / (1 - outAt);
}

/** `u` en 0..1 del tiempo del logo. Curvas: aceleración en la línea, frenada al abrir. */
export function logoLook(u: number): LogoLook {
  'worklet';
  const c = Math.min(1, Math.max(0, u));
  const line = Math.min(1, c / 0.2);
  const open = Math.min(1, Math.max(0, (c - 0.2) / 0.25));
  const lineWidth = line * line;
  const lineHeight = 1 - (1 - open) * (1 - open) * (1 - open);
  // Parpadeo corto al abrirse; después fijo.
  const flicker = c < 0.45 ? 0.75 + 0.25 * Math.sin(c * 140) : 1;
  const text = lineHeight * flicker;
  const out = logoFade(c, LOGO_OUT_AT);
  return { lineWidth, lineHeight, text, out };
}

/**
 * Tiempo (0..1) para las curvas de `logoLook` cuando el logo dura más que lo normal (el fundido largo
 * sobre el juego): el encendido y el texto conservan su ritmo y el apagado lo marca `logoFade`.
 */
export function logoAnimU(u: number, outAt: number): number {
  'worklet';
  return Math.min(1, (u / outAt) * LOGO_OUT_AT);
}
