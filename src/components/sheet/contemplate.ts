import type { SheetHeight } from './sheet-model';

/** Tiempo sin tocar nada tras el que la hoja baja sola (modo contemplar). */
export const CONTEMPLATE_AFTER_MS = 20_000;

export function shouldContemplate(
  nowMs: number,
  lastInteractionMs: number,
  blocked: boolean,
  height: SheetHeight,
): boolean {
  return !blocked && height !== 'low' && nowMs - lastInteractionMs >= CONTEMPLATE_AFTER_MS;
}
