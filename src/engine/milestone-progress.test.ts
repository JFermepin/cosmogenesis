import type { MilestoneId } from './content';
import { milestoneProgress } from './milestone-progress';
import { bigCrunch } from './prestige';
import type { GameState } from './state';
import { makeState } from './testing';

const at = (s: GameState, id: MilestoneId) => {
  const p = milestoneProgress(s, id);
  return p && [p.current.toNumber(), p.target.toNumber()];
};

describe('milestoneProgress', () => {
  it('counts generators, phenomena, crunches and archetypes', () => {
    expect(at(makeState({ generators: { fluctuation: 60 } }), 'vacuumEnergy')).toEqual([60, 100]);
    expect(
      at(makeState({ prestige: { phenomenaCaught: { solar: 6 } } }), 'cometMessengers'),
    ).toEqual([6, 10]);
    expect(at(makeState(), 'cyclicUniverse')).toEqual([0, 1]);
    expect(at(makeState(), 'tailoredUniverse')).toEqual([0, 1]);
  });

  it('never goes over the target', () => {
    expect(at(makeState({ generators: { fluctuation: '1e400' } }), 'vacuumEnergy')).toEqual([
      100, 100,
    ]);
  });

  it('is an integer below the target', () => {
    expect(at(makeState({ resources: { quark: 0.9 } }), 'firstQuark')).toEqual([0, 1]);
  });

  it('is null for yes or no conditions', () => {
    for (const id of ['darkAges', 'firstWorld', 'movingPlates'] as const) {
      expect(milestoneProgress(makeState(), id)).toBeNull();
    }
  });

  it('starts over after a Big Crunch without losing the entry', () => {
    const s = makeState({
      era: 'galactic',
      generators: { fluctuation: 100, dwarfGalaxy: 50 },
      starsProduced: 1e10,
    });
    const next = bigCrunch(s);
    expect(next).not.toBe(s);
    expect(next.milestones).toContain('vacuumEnergy');
    expect(at(next, 'vacuumEnergy')![0]).toBeLessThan(100);
  });
});
