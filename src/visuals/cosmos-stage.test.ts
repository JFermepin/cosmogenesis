import { bigCrunch, D, GENERATORS_BY_ERA, type GameState, updateProgress } from '@/engine';
import { eraResources, makeState } from '@/engine/testing';
import { cosmosStage } from './cosmos-stage';

const recombined = () =>
  makeState({
    era: 'nucleosynthesis',
    resources: { ...eraResources('nucleosynthesis'), atom: 1 },
    generators: { recombination: 1 },
  });

const firstStar = () =>
  makeState({
    era: 'stellar',
    resources: { ...eraResources('stellar'), star: 1 },
    generators: { recombination: 1 },
    starsProduced: 1,
  });

const formedWorld = () =>
  makeState({
    era: 'planet',
    resources: eraResources('planet'),
    projects: ['rockyPlanet'],
    starsProduced: 100,
    generators: { dwarfGalaxy: 1 },
  });

describe('cosmosStage: era and stage', () => {
  it('starts as quantum plasma', () => {
    expect(cosmosStage(makeState())).toEqual({
      era: 'quantum',
      stage: 'plasma',
      intensity: 0,
      planetFormed: false,
    });
  });

  it('stays plasma in nucleosynthesis until recombination', () => {
    const state = makeState({ era: 'nucleosynthesis', resources: eraResources('nucleosynthesis') });
    expect(cosmosStage(state)).toMatchObject({ era: 'nucleosynthesis', stage: 'plasma' });
  });

  it('turns transparent with lastScattering', () => {
    expect(cosmosStage(recombined())).toMatchObject({
      era: 'nucleosynthesis',
      stage: 'transparent',
    });
  });

  it('is a nebula in the stellar era before the first star', () => {
    const state = makeState({ era: 'stellar', resources: eraResources('stellar') });
    expect(cosmosStage(state)).toMatchObject({ era: 'stellar', stage: 'nebula' });
  });

  it('turns stellar with firstLight', () => {
    expect(cosmosStage(firstStar())).toMatchObject({ era: 'stellar', stage: 'stellar' });
  });

  it('stays stellar after spending every star', () => {
    const state = firstStar();
    const spent = { ...state, resources: { ...state.resources, star: D(0) } };
    expect(cosmosStage(spent).stage).toBe('stellar');
  });

  it('shows the planet stage without a planet yet', () => {
    const state = makeState({ era: 'planet', resources: eraResources('planet') });
    expect(cosmosStage(state)).toMatchObject({
      era: 'planet',
      stage: 'planet',
      planetFormed: false,
    });
  });

  it('shares the provisional scene across the four new eras, each with its own era', () => {
    for (const era of ['galactic', 'solar', 'planet', 'livingEarth'] as const) {
      expect(cosmosStage(makeState({ era }))).toMatchObject({ era, stage: 'planet' });
    }
  });

  it('marks the planet as formed with its project', () => {
    expect(cosmosStage(formedWorld())).toMatchObject({ stage: 'planet', planetFormed: true });
  });

  it('takes the newest era by content order, not discovery order', () => {
    const state = makeState({ era: 'stellar', resources: eraResources('stellar') });
    const shuffled: GameState = {
      ...state,
      unlocked: { ...state.unlocked, eras: ['stellar', 'quantum', 'nucleosynthesis'] },
    };
    expect(cosmosStage(shuffled).era).toBe('stellar');
  });
});

describe('cosmosStage: after a Big Crunch', () => {
  const fresh = () => {
    const before = formedWorld();
    const full = updateProgress({
      ...before,
      milestones: ['lastScattering', 'firstLight', 'firstWorld'],
    });
    const after = bigCrunch(full);
    expect(after.milestones).toEqual(
      expect.arrayContaining(['lastScattering', 'firstLight', 'firstWorld']),
    );
    return after;
  };

  const advance = (state: GameState, patch: Parameters<typeof makeState>[0]): GameState => {
    const next = makeState(patch);
    return { ...next, milestones: state.milestones, prestige: state.prestige };
  };

  it('is quantum plasma again', () => {
    expect(cosmosStage(fresh())).toMatchObject({
      era: 'quantum',
      stage: 'plasma',
      planetFormed: false,
    });
  });

  it('keeps the fog until this universe recombines', () => {
    const era = 'nucleosynthesis' as const;
    const resources = eraResources(era);
    expect(cosmosStage(advance(fresh(), { era, resources })).stage).toBe('plasma');
    const generators = { recombination: 1 };
    expect(cosmosStage(advance(fresh(), { era, resources, generators })).stage).toBe('transparent');
  });

  it('stays a nebula until this universe lights a star', () => {
    const era = 'stellar' as const;
    const resources = eraResources(era);
    expect(cosmosStage(advance(fresh(), { era, resources })).stage).toBe('nebula');
    expect(cosmosStage(advance(fresh(), { era, resources, starsProduced: 1 })).stage).toBe(
      'stellar',
    );
  });

  it('has no planet until it is built again', () => {
    const state = advance(fresh(), { era: 'planet', resources: eraResources('planet') });
    expect(cosmosStage(state).planetFormed).toBe(false);
  });
});

describe('cosmosStage: intensity', () => {
  const withFluctuations = (n: number) =>
    cosmosStage(makeState({ generators: { fluctuation: n } })).intensity;

  it('is quantized to steps of 0.05', () => {
    expect(withFluctuations(4)).toBe(0);
    expect(withFluctuations(5)).toBe(0.05);
    expect(withFluctuations(37)).toBe(0.35);
  });

  it('grows monotonically and caps at 1', () => {
    const values = Array.from({ length: 131 }, (_, n) => withFluctuations(n));
    values.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(values[i]));
    expect(values[100]).toBe(1);
    expect(values[130]).toBe(1);
    expect(withFluctuations(1e300)).toBe(1);
  });

  it('adds the units of every generator of the current era only', () => {
    expect(GENERATORS_BY_ERA.quantum).toContain('quarkField');
    const quantum = makeState({ generators: { fluctuation: 10, quarkField: 10 } });
    expect(cosmosStage(quantum).intensity).toBe(0.2);
    const nucleo = makeState({
      era: 'nucleosynthesis',
      resources: eraResources('nucleosynthesis'),
      generators: { fluctuation: 80, protonCapture: 5 },
    });
    expect(cosmosStage(nucleo).intensity).toBe(0.05);
  });

  it('counts the units of the new eras too', () => {
    const at = (bombardment: number) =>
      cosmosStage(makeState({ era: 'planet', generators: { bombardment } })).intensity;
    expect(at(0)).toBe(0);
    expect(at(50)).toBe(0.5);
  });
});
