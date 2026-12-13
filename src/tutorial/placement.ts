import type { Rect } from '@/visuals/cosmos/types';

interface Size {
  width: number;
  height: number;
}

export interface PlacementInput {
  /** Rect del objetivo en coordenadas de la pantalla; null si todavía no existe. */
  anchor: Rect | null;
  screen: Size;
  /** Tamaño natural de la burbuja (el ancho es el máximo). */
  bubble: Size;
  /** Altura donde va la burbuja cuando no hay ancla. */
  fallbackTop: number;
  margin: number;
  /** Alto de la flecha. */
  arrow: number;
}

export interface Placement {
  left: number;
  top: number;
  width: number;
  arrow: 'up' | 'down' | null;
  /** Centro horizontal de la flecha. */
  arrowX: number;
  /** Borde superior de la flecha. */
  arrowY: number;
}

/**
 * Ubica la burbuja sobre el ancla (o debajo si arriba no entra) y acota a los márgenes de la
 * pantalla. La flecha apunta al ancla; sin ancla no hay flecha y la burbuja va centrada.
 */
export function placeBubble({
  anchor,
  screen,
  bubble,
  fallbackTop,
  margin,
  arrow,
}: PlacementInput): Placement {
  const width = Math.min(bubble.width, screen.width - 2 * margin);
  const clampLeft = (centerX: number) =>
    Math.max(margin, Math.min(screen.width - width - margin, centerX - width / 2));
  if (anchor === null) {
    return {
      left: clampLeft(screen.width / 2),
      top: fallbackTop,
      width,
      arrow: null,
      arrowX: 0,
      arrowY: 0,
    };
  }
  const centerX = anchor.x + anchor.width / 2;
  const fitsAbove = anchor.y - arrow - bubble.height >= margin;
  if (fitsAbove) {
    return {
      left: clampLeft(centerX),
      top: anchor.y - arrow - bubble.height,
      width,
      arrow: 'down',
      arrowX: centerX,
      arrowY: anchor.y - arrow,
    };
  }
  const bottom = anchor.y + anchor.height;
  return {
    left: clampLeft(centerX),
    top: bottom + arrow,
    width,
    arrow: 'up',
    arrowX: centerX,
    arrowY: bottom,
  };
}
