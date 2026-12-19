import { useRef, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { makeMutable, useAnimatedScrollHandler } from 'react-native-reanimated';
import { create } from 'zustand';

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

/**
 * Cuánto se achica la cabecera al plegarse (alto del recuadro menos alto de la tira), tal como lo mide
 * `ResourcePanel`. 0 si no hay panel. Se mide y no se supone: crece con la escala de fuente.
 */
export const useHeaderShrink = create<{ shrink: number; setShrink: (shrink: number) => void }>(
  (set) => ({ shrink: 0, setShrink: (shrink) => set({ shrink }) }),
);

/**
 * Alto mínimo del contenido de una lista de la hoja para que siempre pueda plegar la cabecera del todo.
 * Con V0 el alto visible de la lista con el recuadro abierto y S lo que se achica la cabecera, al
 * plegarse la lista pasa a ver V0 + S, y llegar a `COLLAPSE_DISTANCE` de desplazamiento exige un
 * contenido de al menos V0 + S + COLLAPSE_DISTANCE. Con ese mínimo no hay listas que se puedan mover
 * pero queden a medio plegar (Android recorta el desplazamiento cuando la lista gana alto).
 * V0 + S no depende del progreso: se saca del alto medido sumándole lo que falta por plegar.
 */
export function useFoldMinHeight() {
  const shrink = useHeaderShrink((s) => s.shrink);
  const [measured, setMeasured] = useState<{ viewport: number; progress: number } | null>(null);
  const last = useRef<{ viewport: number; progress: number } | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const viewport = Math.round(event.nativeEvent.layout.height);
    const progress = collapseProgress(sheetScrollY.get());
    const prev = last.current;
    if (prev && prev.viewport === viewport && prev.progress === progress) return;
    last.current = { viewport, progress };
    setMeasured(last.current);
  };
  const minHeight = measured
    ? Math.ceil(measured.viewport + shrink * (1 - measured.progress) + COLLAPSE_DISTANCE)
    : undefined;
  return { onLayout, minHeight };
}
