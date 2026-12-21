import { D, UPGRADES, type Condition } from '@/engine';
import { makeState } from '@/engine/testing';
import { unlockHint } from './unlock-hint';

const generatorCond = UPGRADES.quarkCondensation.unlock;
const resourceCond = UPGRADES.selfSustainingVacuum.unlock;

describe('unlockHint', () => {
  it('reports generator progress against the target', () => {
    if (generatorCond.type !== 'generatorAtLeast') throw new Error('content changed');
    const state = makeState({ generators: { [generatorCond.generator]: 2 } });
    const hint = unlockHint(state, generatorCond);
    expect(hint.type).toBe('generator');
    if (hint.type !== 'generator') return;
    expect(hint.generator).toBe(generatorCond.generator);
    expect(hint.current.toNumber()).toBe(2);
    expect(hint.target.eq(D(generatorCond.count))).toBe(true);
  });

  it('reports resource progress against the target', () => {
    if (resourceCond.type !== 'resourceAtLeast') throw new Error('content changed');
    const state = makeState({ resources: { [resourceCond.resource]: 3 } });
    const hint = unlockHint(state, resourceCond);
    expect(hint.type).toBe('resource');
    if (hint.type !== 'resource') return;
    expect(hint.resource).toBe(resourceCond.resource);
    expect(hint.current.toNumber()).toBe(3);
    expect(hint.target.eq(D(resourceCond.amount))).toBe(true);
  });

  it('caps the progress at the target', () => {
    if (generatorCond.type !== 'generatorAtLeast') throw new Error('content changed');
    const state = makeState({ generators: { [generatorCond.generator]: 1e6 } });
    const hint = unlockHint(state, generatorCond);
    if (hint.type !== 'generator') throw new Error('wrong type');
    expect(hint.current.eq(hint.target)).toBe(true);
  });

  it('covers the remaining condition types', () => {
    const state = makeState({});
    const cases: Condition[] = [
      { type: 'always' },
      { type: 'projectOwned', project: 'rockyPlanet' },
      { type: 'permanentOwned', upgrade: 'quantumFoam' },
      { type: 'upgradeOwned', upgrade: 'vacuumResonance' },
    ];
    expect(cases.map((c) => unlockHint(state, c))).toEqual([
      { type: 'always' },
      { type: 'project', project: 'rockyPlanet' },
      { type: 'permanent', upgrade: 'quantumFoam' },
      { type: 'upgrade', upgrade: 'vacuumResonance' },
    ]);
  });

  it('reports the era to reach in a past universe', () => {
    const state = makeState({});
    expect(unlockHint(state, { type: 'furthestEraAtLeast', era: 'livingEarth' })).toEqual({
      type: 'furthestEra',
      era: 'livingEarth',
    });
  });
});
