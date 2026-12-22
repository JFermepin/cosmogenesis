import { create } from 'zustand';
import type { ResourceId } from '@/engine';
import { allowFlash, type FlashKind } from '../flash-limiter';
import type { Point } from '../visual-events';
import { TITLE_MS } from './title-timing';

export type TitleTone = 'era' | 'milestone' | 'hot' | 'bigBang' | 'threshold';

/** Coordenadas en dp del canvas (la capa de efectos tiene el mismo origen). */
export type FxItem =
  | { id: number; kind: 'float'; at: Point; text: string; size: number; tone: 'gain' | 'spend' }
  | { id: number; kind: 'projectile'; from: Point; to: Point; land: () => void }
  | {
      id: number;
      kind: 'title';
      text: string;
      subtitle?: string;
      tone: TitleTone;
      size: number;
      /** Título del final: se va con él si se lo saltea. */
      finale?: boolean;
    }
  | { id: number; kind: 'trail'; from: Point; to: Point; resource: ResourceId };

export type FxKind = FxItem['kind'];
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewFx = DistributiveOmit<FxItem, 'id'>;

/** Topes de vistas simultáneas: comprar o tocar muy rápido no acumula vistas. */
export const FX_CAPS: Readonly<Record<FxKind, number>> = {
  float: 8,
  projectile: 6,
  title: 2,
  trail: 3,
};

export function addFx(
  items: readonly FxItem[],
  item: FxItem,
): { items: FxItem[]; dropped: FxItem | null } {
  const same = items.filter((existing) => existing.kind === item.kind);
  const dropped = same.length >= FX_CAPS[item.kind] ? same[0] : null;
  return { items: [...items.filter((existing) => existing !== dropped), item], dropped };
}

export interface Flash {
  id: number;
  opacity: number;
  durationMs: number;
}

interface WaitingTitle {
  item: NewFx;
  /** `performance.now()` al ponerse a esperar. */
  at: number;
}

/** Rótulos de tiempo que ruedan durante una secuencia; `index` es el que se ve. */
export interface TimeLabels {
  labels: readonly string[];
  index: number;
}

interface FxStore {
  items: FxItem[];
  timeLabels: TimeLabels | null;
  /** El reloj de años del final está a la vista. */
  cosmicClock: boolean;
  /** Cuántas veces saltó cada contador de recurso (la vista anima al cambiar). */
  bumps: Partial<Record<ResourceId, number>>;
  /** Títulos que esperan su turno: con el tope lleno no se expulsa uno que se está mostrando. */
  waitingTitles: WaitingTitle[];
  flash: Flash | null;
  showTimeLabels: (labels: readonly string[]) => void;
  /** Pasa al rótulo siguiente (se queda en el último). */
  rollTimeLabel: () => void;
  /** Saca los rótulos de tiempo y el reloj (al cerrar una secuencia). */
  hideTimeLabels: () => void;
  setCosmicClock: (on: boolean) => void;
  add: (item: NewFx) => void;
  /** Un Big Crunch descarta los títulos que esperaban: eran del universo anterior. */
  clearWaitingTitles: () => void;
  /** Saca los títulos del final, a la vista o esperando turno. */
  dropFinaleTitles: () => void;
  remove: (id: number) => void;
  /** El proyectil llegó: lo saca y corre su `land`. */
  land: (id: number) => void;
  bump: (resource: ResourceId) => void;
  /** Destello blanco, sujeto al límite de 3 por segundo. `opacity` no supera el máximo del tipo. */
  flashScreen: (kind: FlashKind, opacity?: number) => void;
}

/** Más títulos esperando que esto solo pasa si algo se acumula: los más viejos se descartan. */
const MAX_WAITING_TITLES = 4;
/** Un título que esperó más que esto ya llegó tarde: se descarta. */
const MAX_TITLE_WAIT_MS = TITLE_MS.milestone;
const showingTitles = (items: readonly FxItem[]) =>
  items.filter((item) => item.kind === 'title').length;

let nextId = 1;
let flashHistory: readonly number[] = [];

export const useFxStore = create<FxStore>()((set, get) => ({
  items: [],
  bumps: {},
  waitingTitles: [],
  flash: null,
  timeLabels: null,
  cosmicClock: false,
  showTimeLabels: (labels) => {
    if (labels.length > 0) set({ timeLabels: { labels, index: 0 } });
  },
  rollTimeLabel: () => {
    const current = get().timeLabels;
    if (current === null || current.index >= current.labels.length - 1) return;
    set({ timeLabels: { ...current, index: current.index + 1 } });
  },
  hideTimeLabels: () => {
    const { timeLabels, cosmicClock } = get();
    if (timeLabels !== null || cosmicClock) set({ timeLabels: null, cosmicClock: false });
  },
  setCosmicClock: (on) => set({ cosmicClock: on }),
  add: (item) => {
    if (item.kind === 'title' && showingTitles(get().items) >= FX_CAPS.title) {
      const waiting = [...get().waitingTitles, { item, at: performance.now() }];
      set({ waitingTitles: waiting.slice(-MAX_WAITING_TITLES) });
      return;
    }
    const result = addFx(get().items, { ...item, id: nextId++ } as FxItem);
    set({ items: result.items });
    if (result.dropped?.kind === 'projectile') result.dropped.land();
    // Una estela expulsada por el cupo no llega: el contador salta igual, una vez por compra.
    if (result.dropped?.kind === 'trail') get().bump(result.dropped.resource);
  },
  remove: (id) => {
    set({ items: get().items.filter((item) => item.id !== id) });
    const now = performance.now();
    const fresh = get().waitingTitles.filter((w) => now - w.at <= MAX_TITLE_WAIT_MS);
    const [next, ...rest] = fresh;
    if (next && showingTitles(get().items) < FX_CAPS.title) {
      set({ waitingTitles: rest });
      get().add(next.item);
    } else if (fresh.length !== get().waitingTitles.length) {
      set({ waitingTitles: fresh });
    }
  },
  clearWaitingTitles: () => {
    if (get().waitingTitles.length > 0) set({ waitingTitles: [] });
  },
  dropFinaleTitles: () => {
    const isFinale = (item: NewFx) => item.kind === 'title' && item.finale === true;
    set({
      items: get().items.filter((item) => !isFinale(item)),
      waitingTitles: get().waitingTitles.filter((w) => !isFinale(w.item)),
    });
  },
  land: (id) => {
    const item = get().items.find((existing) => existing.id === id);
    get().remove(id);
    if (item?.kind === 'projectile') item.land();
  },
  bump: (resource) =>
    set({ bumps: { ...get().bumps, [resource]: (get().bumps[resource] ?? 0) + 1 } }),
  flashScreen: (kind, opacity) => {
    const decision = allowFlash(flashHistory, performance.now(), kind);
    flashHistory = decision.history;
    if (!decision.allowed) return;
    set({
      flash: {
        id: nextId++,
        opacity: Math.min(decision.opacity, opacity ?? decision.opacity),
        durationMs: decision.durationMs,
      },
    });
  },
}));
