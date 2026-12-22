import type { Decimal } from '@/engine';
import {
  canBuyGeneratorMany,
  canBuyProject,
  canBuyUpgrade,
  GENERATORS,
  PROJECTS,
  bulkCost,
  maxAffordable,
  projectCost,
  type GeneratorId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from '@/engine';
import type { Feedback } from '@/audio/feedback';
import { useGameStore } from '@/store/game-store';
import { newestEra } from '../cosmos-stage';
import type { Threshold } from '../celebrations';
import { LENS_GENERATOR } from '../deep-features';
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
  /** Título, sonido y escala de la celebración de un umbral. */
  celebrate: (generator: GeneratorId, threshold: Threshold) => void;
  /** "-costo" saliendo del contador del recurso gastado. */
  spend: (resource: ResourceId, text: string) => void;
  /** Partículas del impacto al contador del recurso producido; el contador salta al llegar. */
  trail: (from: Point, resource: ResourceId) => void;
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
    /**
     * `from`: centro del botón en dp del canvas; `formatCost`: formatea el costo, que se calcula al
     * comprar; `count`: unidades (1, 10) o `'max'`. Devuelve si compró.
     */
    buyGenerator(
      id: GeneratorId,
      from: Point,
      formatCost?: (cost: Decimal) => string,
      count: number | 'max' = 1,
    ): boolean {
      const { game } = store();
      const n = count === 'max' ? maxAffordable(game, id) : count;
      if (n < 1 || !canBuyGeneratorMany(game, id, n)) {
        deps.feedback.buyFailed();
        return false;
      }
      const before = game.generators[id];
      // El costo se lee antes de gastar: la fila puede tener un valor viejo.
      const costText = formatCost?.(bulkCost(game, id, n));
      const plan = planPurchase(id, before, before.add(n), newestEra(game));
      // Sin unidades nuevas (cantidad tan grande que no cambia el total) no hay nada que comprar.
      if (plan === null) {
        deps.feedback.buyFailed();
        return false;
      }
      const animate = !deps.reduceMotion();
      if (animate && plan.hide.length > 0) deps.emit({ type: 'launch', hide: plan.hide });
      // El primer halo oscuro del universo curva la luz de la galaxia unos segundos.
      if (animate && id === LENS_GENERATOR && before.eq(0)) deps.emit({ type: 'lens' });
      store().buyGeneratorMany(id, n);
      // Varias metas del diario coinciden con un umbral: su título ya sale y no se le encima otro.
      const reachedMilestone = store().game.milestones.length > game.milestones.length;
      deps.feedback.buy();
      if (costText) deps.spend(GENERATORS[id].cost.resource, costText);
      const celebrate = () => {
        if (plan.threshold === null) return;
        deps.feedback.threshold(plan.threshold);
        if (!reachedMilestone) deps.celebrate(id, plan.threshold);
      };
      if (!animate) {
        // Sin movimiento `trail` solo hace saltar el contador.
        deps.trail(from, GENERATORS[id].produces.resource);
        celebrate();
        return true;
      }
      const to = deps.zoneToCanvas(plan.target);
      deps.launch(from, to, () => {
        deps.emit({ type: 'land', x: to.x, y: to.y, reveal: plan.hide, threshold: plan.threshold });
        deps.feedback.land();
        deps.trail(to, GENERATORS[id].produces.resource);
        celebrate();
      });
      return true;
    },

    buyUpgrade(id: UpgradeId, from: Point): boolean {
      if (!canBuyUpgrade(store().game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      const animate = !deps.reduceMotion();
      // La capa de la mejora ya existe en el estado nuevo: se esconde antes de comprar y nace al
      // aterrizar (como los actores). Sin movimiento está completa de entrada.
      if (animate) deps.emit({ type: 'launch', hide: [`layer:${id}`] });
      store().buyUpgrade(id);
      deps.feedback.buy();
      if (animate) {
        const core = deps.core();
        fly(from, core, [], () =>
          deps.emit({ type: 'layerBorn', upgrade: id, x: core.x, y: core.y }),
        );
      }
      return true;
    },

    /** `formatCost`: formatea el costo real (con el arquetipo), que se lee antes de gastar. */
    buyProject(id: ProjectId, from: Point, formatCost?: (cost: Decimal) => string): boolean {
      const { game } = store();
      if (!canBuyProject(game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      const costText = formatCost?.(projectCost(game, id));
      store().buyProject(id);
      deps.feedback.buy();
      if (costText) deps.spend(PROJECTS[id].cost.resource, costText);
      if (!deps.reduceMotion()) fly(from, deps.core(), []);
      return true;
    },
  };
}
