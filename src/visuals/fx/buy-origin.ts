import { cosmosCore, windowToCanvas } from '../layout-registry';
import { measureInWindowOnce } from './measure';
import type { Point } from '../visual-events';

/**
 * Punto de donde sale el proyectil de una compra, en dp del canvas: el centro del botón o, si no se
 * pudo medir, el centro del cosmos. Llama a `onOrigin` una sola vez; la compra no se pierde nunca.
 */
export function measureBuyOrigin(
  view: Parameters<typeof measureInWindowOnce>[0],
  onOrigin: (from: Point) => void,
): void {
  measureInWindowOnce(view, (rect) =>
    onOrigin(
      rect === null
        ? cosmosCore()
        : windowToCanvas(rect.x + rect.width / 2, rect.y + rect.height / 2),
    ),
  );
}
