import {
  canBuyGenerator,
  canBuyProject,
  canBuyUpgrade,
  type GeneratorId,
  type ProjectId,
  type UpgradeId,
} from '@/engine';
import type { Feedback } from '@/audio/feedback';
import { useGameStore } from '@/store/game-store';
import { newestEra } from '../cosmos-stage';
import { planPurchase } from '../purchase-plan';
import type { Point, VisualEvent } from '../visual-events';

export interface PurchaseDeps {
  emit: (event: VisualEvent) => void;
  feedback: Pick<Feedback, 'buy' | 'buyFailed' | 'land' | 'threshold'>;
  /** Lanza el proyectil de `from` a `to` (dp del canvas) y llama a `land` al llegar. */
  launch: (from: Point, to: Point, land: () => void) => void;
  reduceMotion: () => boolean;
  /** Convierte 0..1 de la zona a dp del canvas; y el centro del cosmos. */
  zoneToCanvas: (p: Point) => Point;
  core: () => Point;
}

/**
 * Compras con efectos. El evento `launch` sale ANTES de comprar: así el canvas esconde el actor
 * nuevo antes de recibir el estado que lo agrega (si no, se vería un frame y desaparecería).
 */
export function createPurchaseFx(deps: PurchaseDeps) {
  const store = () => useGameStore.getState();

  function fly(from: Point, to: Point, reveal: string[], onLand?: () => void): void {
    deps.launch(from, to, () => {
      deps.emit({ type: 'land', x: to.x, y: to.y, reveal, threshold: null });
      deps.feedback.land();
      onLand?.();
    });
  }

  return {
    /** `from`: centro del botón en dp del canvas. Devuelve si compró. */
    buyGenerator(id: GeneratorId, from: Point): boolean {
      const { game } = store();
      if (!canBuyGenerator(game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      const before = game.generators[id];
      const plan = planPurchase(id, before, before.add(1), newestEra(game))!;
      const animate = !deps.reduceMotion();
      if (animate && plan.hide.length > 0) deps.emit({ type: 'launch', hide: plan.hide });
      store().buyGenerator(id);
      deps.feedback.buy();
      if (!animate) return true;
      const to = deps.zoneToCanvas(plan.target);
      deps.launch(from, to, () => {
        deps.emit({ type: 'land', x: to.x, y: to.y, reveal: plan.hide, threshold: plan.threshold });
        deps.feedback.land();
      });
      return true;
    },

    buyUpgrade(id: UpgradeId, from: Point): boolean {
      if (!canBuyUpgrade(store().game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      store().buyUpgrade(id);
      deps.feedback.buy();
      if (!deps.reduceMotion()) fly(from, deps.core(), []);
      return true;
    },

    buyProject(id: ProjectId, from: Point): boolean {
      if (!canBuyProject(store().game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      store().buyProject(id);
      deps.feedback.buy();
      if (!deps.reduceMotion()) fly(from, deps.core(), []);
      return true;
    },
  };
}
