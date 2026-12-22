/**
 * El viaje entre las páginas de "Mi universo". Puro y en worklets: corre en el hilo de UI. `pos` es la
 * página con decimales (0 = Big Bang).
 */

/** Cuánto se funde la escena por página de distancia: a mitad de camino ya no se ve. */
const FADE_PER_PAGE = 2.05;
/** Pasado un extremo se arrastra un tercio, y nunca más de esto (en páginas). */
const OVERDRAG_MAX = 0.3;
/** Desde esta velocidad (páginas por segundo) se pasa a la página siguiente. */
const FLING = 1;

/** La escena que toca en `pos`: cuál, a cuántas páginas está de la pantalla y cuánto se ve. */
export function travelFrame(pos: number): { index: number; offset: number; fade: number } {
  'worklet';
  const index = Math.max(0, Math.round(pos)) + 0;
  const offset = index - pos;
  return { index, offset, fade: Math.max(0, 1 - Math.abs(offset) * FADE_PER_PAGE) };
}

/**
 * La página en la que se asienta al soltar. `velocity` es en páginas por segundo, positiva hacia
 * adelante. Nunca queda a más de una página de `start` ni fuera de las `count` páginas.
 */
export function settlePage(start: number, pos: number, velocity: number, count: number): number {
  'worklet';
  let page = Math.round(pos);
  if (velocity >= FLING) page = Math.floor(pos) + 1;
  else if (velocity <= -FLING) page = Math.ceil(pos) - 1;
  // Agarrada en pleno rebote, `start` está fuera de las páginas: se cuenta desde el extremo.
  const from = Math.min(count - 1, Math.max(0, start));
  const low = Math.max(0, Math.ceil(from - 1));
  const high = Math.min(count - 1, Math.floor(from + 1));
  return Math.min(high, Math.max(low, page)) + 0;
}

/** La posición mientras el dedo se corrió `dx` desde que tocó en `start`; `width` es el de una página. */
export function dragTo(start: number, dx: number, width: number, count: number): number {
  'worklet';
  if (width <= 0) return start;
  const end = count - 1;
  // `start` puede venir ya con la resistencia aplicada (se tomó la escena pasada de un extremo): se deshace.
  const from = start < 0 ? start * 3 : start > end ? end + (start - end) * 3 : start;
  const pos = from - dx / width;
  if (pos < 0) return -Math.min(OVERDRAG_MAX, -pos / 3);
  if (pos > end) return end + Math.min(OVERDRAG_MAX, (pos - end) / 3);
  return pos;
}

/** Cuánto se sale de una página antes de saltar: con esto la escena ya no se ve (`fade` 0). */
const HALF_PAGE = 0.49;

/**
 * El camino a una página lejana: salir hasta `leave`, saltar a `arrive` y terminar en `target`, con la
 * escena invisible en los dos puntos. null si el destino es vecino: ahí se anima directo.
 */
export function jumpPlan(pos: number, target: number): { leave: number; arrive: number } | null {
  'worklet';
  const from = travelFrame(pos).index;
  if (Math.abs(target - from) <= 1) return null;
  const step = Math.sign(target - from) * HALF_PAGE;
  return { leave: from + step, arrive: target - step };
}

/** La opacidad del texto de `page`: la de la escena, y nada mientras la escena sea de otra página. */
export function textOpacity(pos: number, page: number): number {
  'worklet';
  const { index, fade } = travelFrame(pos);
  return index === page ? fade : 0;
}

/** Cuánto está corrida la escena respecto del centro (dp), con páginas de `width`. */
export function sceneShift(pos: number, width: number): number {
  'worklet';
  return travelFrame(pos).offset * width;
}
