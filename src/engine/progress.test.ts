import { D } from './decimal';
import { ERAS, PROJECTS } from './content';
import { buyEra, buyGenerator, buyProject } from './actions';
import { progressEvents, updateProgress } from './progress';
import { eraResources, gateUpgrades, makeState } from './testing';
import { tick } from './tick';

/** Lo que cuesta comprar la nucleosíntesis (sale del contenido: se recalibra). */
const NUCLEO_COST = ERAS.nucleosynthesis.cost!.amount;

describe('milestones', () => {
  it('starts with none', () => {
    expect(makeState().milestones).toEqual([]);
  });

  it('records a milestone when its condition holds', () => {
    expect(makeState({ generators: { fluctuation: 1 } }).milestones).toEqual(['quantumVacuum']);
  });

  it('records several milestones of one pass in content order', () => {
    expect(
      makeState({ era: 'nucleosynthesis', resources: { hadron: 400, quark: 1 } }).milestones,
    ).toEqual(['firstQuark', 'firstThreeMinutes']);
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
    const s = buyEra(
      makeState({ resources: { hadron: NUCLEO_COST }, upgrades: gateUpgrades('quantum') }),
      'nucleosynthesis',
    );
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

  it('reads caught phenomena, crunches and archetypes', () => {
    const caught = (phenomenaCaught: { galactic?: number; solar?: number }) =>
      makeState({ prestige: { phenomenaCaught } }).milestones;
    expect(caught({ galactic: 4 })).not.toContain('quasarLight');
    expect(caught({ galactic: 5 })).toContain('quasarLight');
    expect(caught({ solar: 10 })).toContain('cometMessengers');
    expect(makeState({ prestige: { crunches: 1 } }).milestones).toContain('cyclicUniverse');
    expect(makeState({ prestige: { discoveredArchetypes: ['fiery'] } }).milestones).toContain(
      'tailoredUniverse',
    );
  });

  it('records the archetype and its milestone in the same step', () => {
    const s = makeState();
    const next = updateProgress({
      ...s,
      prestige: { ...s.prestige, activeArchetype: 'fiery' },
    });
    expect(next.prestige.discoveredArchetypes).toEqual(['fiery']);
    expect(next.milestones).toContain('tailoredUniverse');
  });

  it('needs the new amounts, and keeps what an old save already had', () => {
    expect(makeState({ generators: { confinement: 24 } }).milestones).not.toContain('firstHadron');
    expect(makeState({ generators: { confinement: 25 } }).milestones).toContain('firstHadron');
    const old = { ...makeState(), milestones: ['firstHadron' as const] };
    expect(updateProgress(old).milestones).toContain('firstHadron');
  });

  it('buying the Earth and the first cell reaches their milestones', () => {
    const s = makeState({
      era: 'livingEarth',
      upgrades: gateUpgrades('livingEarth'),
      resources: {
        rock: PROJECTS.rockyPlanet.cost.amount,
        protocell: PROJECTS.firstCell.cost.amount,
      },
    });
    expect(s.milestones).not.toContain('firstWorld');
    expect(s.milestones).not.toContain('firstLife');
    const earth = buyProject(s, 'rockyPlanet');
    expect(earth.milestones).toContain('firstWorld');
    expect(buyProject(earth, 'firstCell').milestones).toContain('firstLife');
  });

  it('opening each new era registers its milestone', () => {
    const milestoneOf = {
      galactic: 'galaxyEra',
      solar: 'solarEra',
      planet: 'moltenWorld',
    } as const;
    for (const [era, id] of Object.entries(milestoneOf)) {
      expect(makeState({ era: era as keyof typeof milestoneOf }).milestones).toContain(id);
    }
  });
});

describe('progressEvents', () => {
  it('is empty between equal states', () => {
    const s = makeState();
    expect(progressEvents(s, s)).toEqual({ eras: [], milestones: [] });
  });

  it('lists the eras and milestones added between two states', () => {
    const prev = makeState({
      resources: { hadron: NUCLEO_COST },
      upgrades: gateUpgrades('quantum'),
    });
    const next = buyEra(prev, 'nucleosynthesis');
    expect(progressEvents(prev, next)).toEqual({
      eras: ['nucleosynthesis'],
      milestones: ['firstThreeMinutes'],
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
