import { useEffect, useRef, type RefObject } from 'react';
import { useUiStore } from '@/store/ui-store';
import { measureInWindowOnce, type WindowRect } from '@/visuals/fx/measure';
import { clearAnchor, setAnchor } from '@/visuals/layout-registry';
import { TUTORIAL_DONE } from './progress';
import { useTutorialStore } from './tutorial-store';
import type { TutorialAnchor } from './steps';

/** Lo que tarda el resorte de la hoja en asentarse, con margen: se vuelve a medir después. */
const SHEET_SETTLE_MS = 450;

interface Measurable {
  measureInWindow: (cb: (x: number, y: number, width: number, height: number) => void) => void;
}

/** Clave del `layout-registry` para un ancla del tutorial. */
export const tutorialAnchorKey = (anchor: TutorialAnchor) => `tutorial:${anchor}`;

/**
 * Registra una vista como ancla del tutorial: la mide al montar, en cada `onLayout` y cuando la
 * hoja cambia (con su animación, cuando se asienta). `anchor` null o tutorial terminado: no hace
 * nada. Devuelve el `onLayout` que hay que pasarle a la vista medida.
 */
export function useTutorialAnchor(
  anchor: TutorialAnchor | null,
  ref: RefObject<Measurable | null>,
): { onLayout: () => void } {
  const owner = useRef({}).current;
  const live = useTutorialStore((s) => s.step < TUTORIAL_DONE);
  const sheet = useUiStore((s) => s.sheet);
  const enabled = anchor !== null && live;
  const measureRef = useRef<() => void>(() => {});
  measureRef.current = () => {
    if (!enabled) return;
    measureInWindowOnce(ref.current, (rect: WindowRect | null) => {
      if (rect) setAnchor(tutorialAnchorKey(anchor), rect, owner);
    });
  };

  useEffect(() => {
    if (!enabled) return;
    measureRef.current();
    const settle = setTimeout(() => measureRef.current(), SHEET_SETTLE_MS);
    return () => clearTimeout(settle);
  }, [enabled, sheet]);

  useEffect(() => {
    if (!enabled) return;
    const key = tutorialAnchorKey(anchor);
    return () => clearAnchor(key, owner);
  }, [enabled, anchor, owner]);

  return { onLayout: () => measureRef.current() };
}
