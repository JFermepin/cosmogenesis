/** Estado de la hoja inferior (Fase 6, layout D). Funciones puras: las conecta bottom-sheet.tsx. */
export type SheetHeight = 'low' | 'mid' | 'high';
export type SheetSection = 'generate' | 'upgrades' | 'constants' | 'journal';

export interface SheetState {
  height: SheetHeight;
  section: SheetSection;
}

export const SHEET_SECTIONS: readonly SheetSection[] = [
  'generate',
  'upgrades',
  'constants',
  'journal',
];
export const INITIAL_SHEET: SheetState = { height: 'low', section: 'generate' };

const ORDER: readonly SheetHeight[] = ['low', 'mid', 'high'];

/** Altura mínima con la que se abre cada sección. */
export const SECTION_MIN_HEIGHT: Readonly<Record<SheetSection, SheetHeight>> = {
  generate: 'mid',
  upgrades: 'mid',
  constants: 'high',
  journal: 'high',
};

export function selectSection(state: SheetState, section: SheetSection): SheetState {
  const min = SECTION_MIN_HEIGHT[section];
  const height = ORDER.indexOf(state.height) >= ORDER.indexOf(min) ? state.height : min;
  return { section, height };
}

/** Tocar el asa: de baja a media; desde media o alta, a baja. */
export function toggleHandle(state: SheetState): SheetState {
  return { ...state, height: state.height === 'low' ? 'mid' : 'low' };
}

/** Botón atrás de Android: baja un escalón. null si ya está baja (el atrás sigue al sistema). */
export function back(state: SheetState): SheetState | null {
  if (state.height === 'low') return null;
  return { ...state, height: state.height === 'high' ? 'mid' : 'low' };
}

/** Acción de accesibilidad del asa (arrastrar no es accesible): sube o baja un escalón. */
export function step(state: SheetState, direction: 'up' | 'down'): SheetState {
  const index = ORDER.indexOf(state.height) + (direction === 'up' ? 1 : -1);
  return { ...state, height: ORDER[Math.min(ORDER.length - 1, Math.max(0, index))] };
}

/** Modo contemplar, compras de era, prólogo: la hoja baja sin cambiar de sección. */
export function lower(state: SheetState): SheetState {
  return state.height === 'low' ? state : { ...state, height: 'low' };
}

/**
 * Cuánto del contenido queda fuera de pantalla por debajo (margen inferior que se le reserva). En
 * reposo, con la hoja baja o media, es lo que se esconde bajo el borde de la pantalla; con la alta, nada.
 * Mientras se arrastra `height` todavía es la de reposo (cambia al soltar): sin esta excepción el
 * contenido quedaba recortado al tamaño de la hoja media aunque la hoja ya estuviera arriba del todo.
 */
export function contentBottomInset(height: SheetHeight, dragging: boolean, midOffset: number): number {
  return dragging || height === 'high' ? 0 : midOffset;
}

/** Segundos que se proyecta la velocidad al soltar el arrastre. */
const VELOCITY_PROJECTION_S = 0.2;

/**
 * Altura donde encaja la hoja al soltarla. `offsets` son las posiciones `translateY` de cada
 * altura (menor = más arriba); `position` y `velocity` (px/s) son las del gesto al soltar.
 */
export function snapHeight(
  offsets: Readonly<Record<SheetHeight, number>>,
  position: number,
  velocity: number,
): SheetHeight {
  'worklet';
  const projected = position + velocity * VELOCITY_PROJECTION_S;
  let best: SheetHeight = 'low';
  let bestDistance = Infinity;
  for (const height of ['low', 'mid', 'high'] as const) {
    const distance = Math.abs(offsets[height] - projected);
    if (distance < bestDistance) {
      best = height;
      bestDistance = distance;
    }
  }
  return best;
}
