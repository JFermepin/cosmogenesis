import { D } from './decimal';
import { PROJECTS } from './content';
import { buyGenerator, buyProject } from './actions';
import { progressEvents, updateProgress } from './progress';
import { createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { tick } from './tick';

describe('milestones', () => {
  it('starts with none', () => {
    expect(createInitialState().milestones).toEqual([]);
  });

  it('records a milestone when its condition holds', () => {
    expect(makeState({ generators: { fluctuation: 1 } }).milestones).toEqual(['quantumVacuum']);
  });

  it('records several milestones of one pass in content order', () => {
    expect(makeState({ resources: { hadron: 400, quark: 1 } }).milestones).toEqual([
      'firstQuark',
      'firstHadron',
      'firstThreeMinutes',
    ]);
  });

  it('records each milestone only once', () => {
    const s = makeState({ generators: { fluctuation: 1 } });
    expect(updateProgress(s)).toBe(s);
    const more = buyGenerator(
      { ...s, resources: { ...s.resources, energy: D(1000) } },
      'fluctuation',
    );
    expect(more.milestones).toEqual(['quantumVacuum']);
  });

  it('keeps milestones when the condition stops holding', () => {
    const s = makeState({ resources: { quark: 1 } });
    const poorer = { ...s, resources: { ...s.resources, quark: D(0) } };
    expect(updateProgress(poorer).milestones).toEqual(['firstQuark']);
  });

  it('era milestones see the era unlocked in the same pass', () => {
    const base = createInitialState();
    const s = updateProgress({ ...base, resources: { ...base.resources, hadron: D(400) } });
    expect(s.unlocked.eras).toContain('nucleosynthesis');
    expect(s.milestones).toContain('firstThreeMinutes');
  });

  it('is reached through actions', () => {
    const s = buyGenerator(makeState({ resources: { energy: 40 } }), 'fluctuation');
    expect(s.milestones).toEqual(['quantumVacuum']);
  });

  it('is reached through ticks', () => {
    const { state } = tick(makeState({ generators: { quarkField: 2 } }), 1);
    expect(state.milestones).toContain('firstQuark');
  });

  it('buying the planet reaches the final milestone', () => {
    const s = makeState({
      resources: { ...eraResources('planet'), heavyElement: PROJECTS.rockyPlanet.cost.amount },
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });
    expect(s.milestones).toContain('stardust');
    expect(s.milestones).not.toContain('firstWorld');
    expect(buyProject(s, 'rockyPlanet').milestones).toContain('firstWorld');
  });
});

describe('progressEvents', () => {
  it('is empty between equal states', () => {
    const s = createInitialState();
    expect(progressEvents(s, s)).toEqual({ eras: [], milestones: [] });
  });

  it('lists the eras and milestones added between two states', () => {
    const prev = createInitialState();
    const next = updateProgress({ ...prev, resources: { ...prev.resources, hadron: D(400) } });
    expect(progressEvents(prev, next)).toEqual({
      eras: ['nucleosynthesis'],
      milestones: ['firstHadron', 'firstThreeMinutes'],
    });
  });

  it('works between states that do not descend from each other (e.g. a loaded save)', () => {
    const prev = makeState({ resources: { quark: 1 } });
    const next = makeState({ generators: { fluctuation: 1 } });
    expect(prev.milestones).toEqual(['firstQuark']);
    expect(progressEvents(prev, next)).toEqual({ eras: [], milestones: ['quantumVacuum'] });
  });

  it('reports the event milestones', () => {
    const prev = makeState({ resources: { hadron: 100 } });
    const next = updateProgress({ ...prev, resources: { ...prev.resources, atom: D(1) } });
    expect(progressEvents(prev, next).milestones).toEqual(['lastScattering']);
  });
});
