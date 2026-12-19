import { makeMutable, useAnimatedScrollHandler } from 'react-native-reanimated';

/**
 * Desplazamiento vertical de la lista de la sección abierta. Lo escribe el `onScroll` de cada lista
 * (hilo de UI) y lo leen la cabecera de la hoja (recuadro de recursos) y las Singularidades.
 */
export const sheetScrollY = makeMutable(0);

/** dp de desplazamiento para colapsar del todo. */
export const COLLAPSE_DISTANCE = 60;

/** Progreso 0..1 del colapso, con smoothstep (worklet). */
export function collapseProgress(scrollY: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, scrollY / COLLAPSE_DISTANCE));
  return t * t * (3 - 2 * t);
}

/** Handler para el `Animated.ScrollView` de cada lista de la hoja. */
export function useSheetScrollHandler() {
  return useAnimatedScrollHandler((event) => {
    'worklet';
    sheetScrollY.set(event.contentOffset.y);
  });
}

/** Rearma el recuadro: vuelve el desplazamiento compartido a 0. */
export function resetSheetScroll(): void {
  sheetScrollY.set(0);
}
