export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Measurable {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

/** Cuánto se espera la medida antes de rendirse. */
export const MEASURE_TIMEOUT_MS = 150;

/**
 * Mide una vista en coordenadas de ventana y llama a `onResult` UNA sola vez: con el rectángulo si
 * es finito y no vacío, o con `null` si la vista no existe, la medida es inválida (undefined, NaN,
 * todo en cero) o no llegó a tiempo. En Android `measureInWindow` puede no responder si la vista
 * se colapsó o salió de pantalla: una compra nunca puede depender de eso.
 */
export function measureInWindowOnce(
  view: Measurable | null | undefined,
  onResult: (rect: WindowRect | null) => void,
  timeoutMs: number = MEASURE_TIMEOUT_MS,
): void {
  let done = false;
  const finish = (rect: WindowRect | null) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    onResult(rect);
  };
  const timer = setTimeout(() => finish(null), timeoutMs);
  if (!view) return finish(null);
  try {
    view.measureInWindow((x, y, width, height) => {
      const valid = [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0;
      finish(valid ? { x, y, width, height } : null);
    });
  } catch {
    finish(null);
  }
}
