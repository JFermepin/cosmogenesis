import { makeMutable, useAnimatedScrollHandler, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

/**
 * Desplazamiento vertical de la lista de la sección abierta. Lo escribe el `onScroll` de cada lista
 * (hilo de UI) y lo leen la cabecera de la hoja (recuadro de recursos) y las Singularidades.
 */
export const sheetScrollY = makeMutable(0);

/** Margen vertical del panel de recursos, arriba y abajo (el cuerpo que comparte con la lista lo descuenta). */
export const PANEL_MARGIN = 8;

/** dp de desplazamiento para colapsar del todo. */
export const COLLAPSE_DISTANCE = 60;

/** Progreso 0..1 del colapso, con smoothstep (worklet). */
export function collapseProgress(scrollY: number): number {
  'worklet';
  const t = Math.min(1, Math.max(0, scrollY / COLLAPSE_DISTANCE));
  return t * t * (3 - 2 * t);
}

/** Progreso del plegado; con movimiento reducido, un salto al cruzar la mitad (worklet). */
export function foldProgress(scrollY: number, reduceMotion: boolean): number {
  'worklet';
  const p = collapseProgress(scrollY);
  return reduceMotion ? (p >= 0.5 ? 1 : 0) : p;
}

/** Handler para el `Animated.ScrollView` de cada lista de la hoja. */
export function useSheetScrollHandler() {
  return useAnimatedScrollHandler((event) => {
    'worklet';
    sheetScrollY.set(event.contentOffset.y);
  });
}

/** ms del regreso del recuadro al cambiar de sección o de era. */
const RESET_MS = 220;

/**
 * Rearma el recuadro: vuelve el desplazamiento compartido a 0. La lista nueva ya arranca arriba;
 * lo que se anima es la cabecera, que se despliega en vez de saltar. Con movimiento reducido, de golpe.
 */
export function resetSheetScroll(reduceMotion = false): void {
  sheetScrollY.set(
    reduceMotion || sheetScrollY.get() === 0 ? 0 : withTiming(0, { duration: RESET_MS }),
  );
}

interface FoldMetrics {
  /** Alto de la tira si hay panel de recursos en la cabecera; `null` si no lo hay. */
  stripHeight: number | null;
  /**
   * Cuánto del recuadro sobresale de la tira (su alto menos el de la tira): flota sobre el comienzo de la
   * lista, que lo reserva como relleno arriba. 0 sin panel o sin medir.
   */
  boxOverflow: number;
  /** Alto que comparten el panel y la lista (todo lo que queda bajo los chips de era): no depende del plegado. */
  body: number;
  setStripHeight: (stripHeight: number | null) => void;
  setBoxOverflow: (boxOverflow: number) => void;
  setBody: (body: number) => void;
}

/**
 * Medidas que las listas necesitan para poder plegar la cabecera del todo. Las publican
 * `ResourcePanel` (la tira) y `BottomSheet` (el cuerpo); no se suponen constantes, para que valgan con
 * cualquier escala de fuente.
 */
export const useFoldMetrics = create<FoldMetrics>((set) => ({
  stripHeight: null,
  boxOverflow: 0,
  body: 0,
  setStripHeight: (stripHeight) => set({ stripHeight }),
  setBoxOverflow: (boxOverflow) => set({ boxOverflow }),
  setBody: (body) => set({ body }),
}));

/**
 * Alto mínimo del contenido de una lista de la hoja para que siempre pueda plegar la cabecera del todo.
 * Panel y lista comparten un cuerpo de alto fijo B; el panel ocupa siempre T (la tira) en el layout, y
 * el recuadro flota sobre la lista, así que esta ve siempre B − T y su marco no se mueve al plegar. Llegar a `COLLAPSE_DISTANCE` de
 * desplazamiento exige un contenido de al menos B − T + COLLAPSE_DISTANCE. Con ese mínimo no hay
 * listas que se muevan pero queden a medio plegar (Android recorta el desplazamiento cuando la lista
 * gana alto). No lee el progreso, así que no cambia con el movimiento reducido ni cuadro a cuadro.
 * Sin panel (o sin medir) no hay nada que plegar: sin mínimo.
 */
export function useFoldMinHeight(): number | undefined {
  return useFoldMetrics((s) =>
    s.stripHeight === null || s.body <= 0
      ? undefined
      : Math.ceil(s.body - s.stripHeight + COLLAPSE_DISTANCE),
  );
}

/**
 * Relleno extra arriba del contenido de una lista de la hoja: el recuadro de recursos flota sobre su
 * comienzo (el panel solo ocupa la tira en el layout), y el contenido arranca justo debajo de él.
 */
export function useFoldTopInset(): number {
  return useFoldMetrics((s) => s.boxOverflow);
}
