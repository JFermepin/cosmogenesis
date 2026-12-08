import { create } from 'zustand';
import type { ResourceId } from '@/engine';
import { allowFlash, type FlashKind } from '../flash-limiter';
import type { Point } from '../visual-events';

export type TitleTone = 'era' | 'milestone' | 'hot' | 'bigBang' | 'threshold';

/** Coordenadas en dp del canvas (la capa de efectos tiene el mismo origen). */
export type FxItem =
  | { id: number; kind: 'float'; at: Point; text: string; size: number; tone: 'gain' | 'spend' }
  | { id: number; kind: 'projectile'; from: Point; to: Point; land: () => void }
  | { id: number; kind: 'title'; text: string; tone: TitleTone; size: number }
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

interface FxStore {
  items: FxItem[];
  /** Cuántas veces saltó cada contador de recurso (la vista anima al cambiar). */
  bumps: Partial<Record<ResourceId, number>>;
  /** Títulos que esperan su turno: con el tope lleno no se expulsa uno que se está mostrando. */
  waitingTitles: NewFx[];
  flash: Flash | null;
  add: (item: NewFx) => void;
  remove: (id: number) => void;
  /** El proyectil llegó: lo saca y corre su `land`. */
  land: (id: number) => void;
  bump: (resource: ResourceId) => void;
  /** Destello blanco, sujeto al límite de 3 por segundo. `opacity` no supera el máximo del tipo. */
  flashScreen: (kind: FlashKind, opacity?: number) => void;
}

/** Más títulos esperando que esto solo pasa si algo se acumula: los más viejos se descartan. */
const MAX_WAITING_TITLES = 4;
const showingTitles = (items: readonly FxItem[]) =>
  items.filter((item) => item.kind === 'title').length;

let nextId = 1;
let flashHistory: readonly number[] = [];

export const useFxStore = create<FxStore>()((set, get) => ({
  items: [],
  bumps: {},
  waitingTitles: [],
  flash: null,
  add: (item) => {
    if (item.kind === 'title' && showingTitles(get().items) >= FX_CAPS.title) {
      set({ waitingTitles: [...get().waitingTitles, item].slice(-MAX_WAITING_TITLES) });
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
    const [next, ...rest] = get().waitingTitles;
    if (next && showingTitles(get().items) < FX_CAPS.title) {
      set({ waitingTitles: rest });
      get().add(next);
    }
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
