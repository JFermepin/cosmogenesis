import { ERA_IDS, type EraId } from '@/engine';
import { useUiStore } from '@/store/ui-store';
import type { PreviewScene } from './identity-preview-store';
import { finaleSceneFor, previewSceneFor } from './preview-scene';
import type { SequenceKind, VisualEvent } from './visual-events';
import { create } from 'zustand';

/**
 * La escena forzada de una vista previa de transición (Ajustes > Ver animaciones y "Ver el final"). Es un
 * campo aparte del de las mejoras con identidad: `stopIdentityPreview` corre cada vez que empieza una
 * secuencia y borraría la escena justo al arrancar. Tiene prioridad sobre aquel.
 */
export const useTransitionPreview = create<{ scene: PreviewScene | null }>(() => ({ scene: null }));

/** De qué era a qué era va cada transición (la que la compra real de la era siguiente anima). */
export const TRANSITION_ROUTES = {
  cooling: { from: 'quantum', to: 'nucleosynthesis' },
  darkAges: { from: 'nucleosynthesis', to: 'stellar' },
  galaxy: { from: 'stellar', to: 'galactic' },
  dawn: { from: 'galactic', to: 'solar' },
  disk: { from: 'solar', to: 'planet' },
  approach: { from: 'solar', to: 'planet' },
  ocean: { from: 'planet', to: 'livingEarth' },
  // El final no cambia de era: cambia la primera célula (`finaleSceneFor`).
  finale: { from: 'livingEarth', to: 'livingEarth' },
} as const satisfies Record<string, { from: EraId; to: EraId }>;

export type TransitionKind = keyof typeof TRANSITION_ROUTES;

export function isTransitionKind(kind: SequenceKind | null): kind is TransitionKind {
  return kind !== null && kind in TRANSITION_ROUTES;
}

/** Un cuadro tranquilo de una era del programa deep lo deja compilado antes de la disolución. */
export const TRANSITION_WARMUP_MS = 400;
/** La escena de origen se dibuja al menos un cuadro: ese es el "universo viejo" que congela el renderer. */
export const TRANSITION_ORIGIN_MS = 400;
/** Cuánto se ve la escena destino tras terminar la secuencia. */
export const TRANSITION_HOLD_MS = 4000;
/** Por si la secuencia nunca termina: no queda la escena forzada para siempre. */
const TRANSITION_MAX_MS = 120_000;

const isDeep = (era: EraId) => ERA_IDS.indexOf(era) >= ERA_IDS.indexOf('stellar');

export interface TransitionPreviewDeps {
  /** Arranca la secuencia real (spec, cues, títulos). */
  play: () => void;
  emit: (event: VisualEvent) => void;
  /** Solo `finale`: la vida que ya tiene la partida, para que el origen no la haga retroceder. */
  originLife?: 0 | 1;
}

let timers: ReturnType<typeof setTimeout>[] = [];
let unsubscribe: (() => void) | null = null;

/** Corta la vista previa en curso y devuelve la escena real. */
export function stopTransitionPreview(): void {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  unsubscribe?.();
  unsubscribe = null;
  if (useTransitionPreview.getState().scene !== null)
    useTransitionPreview.setState({ scene: null });
}

const show = (scene: PreviewScene) => useTransitionPreview.setState({ scene });

/**
 * La transición `kind` entre sus dos eras, sin importar la del jugador: se muestra la de origen unos
 * cuadros (con un cuadro tranquilo de una era deep antes, si hace falta compilar su programa), se pide la
 * secuencia (el evento sale antes que la escena nueva, como en la compra) y la de destino queda viva
 * hasta unos segundos después del final (la del final del juego se suelta en el acto).
 */
export function startTransitionPreview(kind: TransitionKind, deps: TransitionPreviewDeps): void {
  stopTransitionPreview();
  const { from, to } = TRANSITION_ROUTES[kind];
  const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
  const warm = !isDeep(from) && isDeep(to);
  const ending = kind === 'finale';
  const origin = ending ? finaleSceneFor(deps.originLife ?? 0) : previewSceneFor(from);
  let originAt = 0;
  if (warm) {
    show(previewSceneFor('stellar'));
    originAt = TRANSITION_WARMUP_MS;
    at(originAt, () => show(origin));
  } else {
    show(origin);
  }
  at(originAt + TRANSITION_ORIGIN_MS, () => {
    let started = false;
    const release = () => {
      deps.emit({ type: 'dissolve' });
      stopTransitionPreview();
    };
    unsubscribe = useUiStore.subscribe((state) => {
      if (state.sequence !== null) started = true;
      else if (started) {
        if (ending) return release();
        unsubscribe?.();
        unsubscribe = null;
        at(TRANSITION_HOLD_MS, release);
      }
    });
    at(TRANSITION_MAX_MS, release);
    deps.play();
    // Si ya corría una secuencia, `setSequence` ignora el valor repetido y el suscriptor no ve el cambio.
    started = useUiStore.getState().sequence !== null;
    show(ending ? finaleSceneFor(1) : previewSceneFor(to));
  });
}
