import { D, GENERATOR_THRESHOLDS, createInitialState } from '@/engine';
import { actorsFor, specialsFor } from './actors';
import { planPurchase } from './purchase-plan';

describe('planPurchase', () => {
  it('is null when nothing was bought', () => {
    expect(planPurchase('fluctuation', D(3), D(3), 'quantum')).toBeNull();
  });

  it('hides the new unit of the scene era and aims at it', () => {
    const plan = planPurchase('fluctuation', D(3), D(4), 'quantum')!;
    expect(plan.hide).toEqual(['fluctuation:3']);
    const owned = { ...createInitialState().generators, fluctuation: D(4) };
    const actor = actorsFor('quantum', owned, []).find((a) => a.id === 'fluctuation:3')!;
    expect(plan.target).toEqual({ x: actor.x, y: actor.y });
    expect(plan.threshold).toBeNull();
  });

  it('celebrates the first threshold unit once and hides its special', () => {
    const t = GENERATOR_THRESHOLDS[0];
    const plan = planPurchase('fluctuation', D(t - 1), D(t), 'quantum')!;
    expect(plan.threshold).toBe(t);
    expect(plan.hide).toEqual([`fluctuation:${t - 1}`, `fluctuation:t${t}`]);
    const owned = { ...createInitialState().generators, fluctuation: D(t) };
    const ids = actorsFor('quantum', owned, specialsFor('quantum', owned)).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(plan.hide));
    expect(planPurchase('fluctuation', D(t), D(t + 1), 'quantum')!.threshold).toBeNull();
  });

  it('celebrates the highest threshold crossed', () => {
    const [, , , t4] = GENERATOR_THRESHOLDS;
    expect(planPurchase('fluctuation', D(t4 - 1), D(t4), 'quantum')!.threshold).toBe(t4);
  });

  it('adds no actor for a purchase in an older era', () => {
    const plan = planPurchase('fluctuation', D(3), D(4), 'nucleosynthesis')!;
    expect(plan.hide).toEqual([]);
    expect(plan.target.x).toBeGreaterThanOrEqual(0);
    expect(plan.target.x).toBeLessThanOrEqual(1);
  });
});
