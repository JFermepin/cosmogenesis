import { D, RESOURCE_IDS } from '@/engine';
import { makeState } from '@/engine/testing';
import { gainedResources, shouldPayBurst } from './burst';

describe('shouldPayBurst', () => {
  it('pays only when red hot fired, the tap produces and the burst is off cooldown', () => {
    expect(shouldPayBurst({ redHot: true, producing: true, canBurst: true })).toBe(true);
  });

  it('does not pay on cooldown', () => {
    expect(shouldPayBurst({ redHot: true, producing: true, canBurst: false })).toBe(false);
  });

  it('does not pay when the tap does not produce', () => {
    expect(shouldPayBurst({ redHot: true, producing: false, canBurst: true })).toBe(false);
  });

  it('does not pay without red hot', () => {
    expect(shouldPayBurst({ redHot: false, producing: true, canBurst: true })).toBe(false);
  });
});

describe('gainedResources', () => {
  it('lists only the resources that went up, in resource order', () => {
    const before = makeState();
    const after = {
      ...before,
      resources: { ...before.resources, quark: D(5), energy: before.resources.energy.add(1) },
    };
    const gained = gainedResources(before, after);
    expect(gained).toEqual(RESOURCE_IDS.filter((id) => id === 'energy' || id === 'quark'));
  });

  it('is empty when nothing went up', () => {
    const state = makeState();
    expect(gainedResources(state, state)).toEqual([]);
  });
});
