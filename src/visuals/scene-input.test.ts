import { D, GENERATORS_BY_ERA, UPGRADE_IDS, createInitialState, igniteBigBang } from '@/engine';
import { makeState } from '@/engine/testing';
import { actorsKey, sameSceneInput, sceneActorsFor, sceneInputFrom } from './scene-input';

const flags = { dimmed: false, reduceMotion: false, shake: true };
const first = GENERATORS_BY_ERA.quantum[0];

describe('sceneInputFrom', () => {
  it('derives the stage and copies the flags', () => {
    expect(sceneInputFrom(createInitialState(), flags)).toEqual({
      era: 'quantum',
      stage: 'plasma',
      intensity: 0,
      planetFormed: false,
      layers: [],
      phenomenon: null,
      prologue: true,
      dimmed: false,
      reduceMotion: false,
      shake: true,
    });
  });

  it('is in the prologue until the Big Bang goes off', () => {
    const state = createInitialState();
    expect(sceneInputFrom(state, flags).prologue).toBe(true);
    expect(sceneInputFrom(igniteBigBang(state), flags).prologue).toBe(false);
  });

  it('carries the layers of the bought upgrades of the scene era', () => {
    const state = makeState({
      upgrades: ['strongerFluctuations', 'vacuumResonance', 'deuteriumBottleneck'],
    });
    expect(sceneInputFrom(state, flags).layers).toEqual([
      'vacuumResonance',
      'strongerFluctuations',
    ]);
    // En otra era, las capas de la era vieja ya no están.
    const later = makeState({
      era: 'nucleosynthesis',
      upgrades: ['strongerFluctuations', 'deuteriumBottleneck'],
    });
    expect(sceneInputFrom(later, flags).layers).toEqual(['deuteriumBottleneck']);
  });

  it('turns shaking off with reduce motion', () => {
    const input = sceneInputFrom(createInitialState(), { ...flags, reduceMotion: true });
    expect(input.shake).toBe(false);
  });
});

describe('sameSceneInput', () => {
  it('compares field by field', () => {
    const a = sceneInputFrom(createInitialState(), flags);
    expect(sameSceneInput(a, { ...a })).toBe(true);
    expect(sameSceneInput(a, { ...a, dimmed: true })).toBe(false);
    expect(sameSceneInput(a, { ...a, prologue: !a.prologue })).toBe(false);
  });

  it('compares the layers by content, not by reference', () => {
    const a = { ...sceneInputFrom(createInitialState(), flags), layers: [UPGRADE_IDS[0]] };
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[0]] })).toBe(true);
    expect(sameSceneInput(a, { ...a, layers: [] })).toBe(false);
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[1]] })).toBe(false);
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[0], UPGRADE_IDS[1]] })).toBe(false);
  });
});

describe('actorsKey', () => {
  it('changes with a purchase, not with resources', () => {
    const state = createInitialState();
    const richer = { ...state, resources: { ...state.resources, energy: D(1e6) } };
    const bought = { ...state, generators: { ...state.generators, [first]: D(1) } };
    expect(actorsKey(richer, 'quantum')).toBe(actorsKey(state, 'quantum'));
    expect(actorsKey(bought, 'quantum')).not.toBe(actorsKey(state, 'quantum'));
  });
});

describe('sceneActorsFor', () => {
  it('has one actor per unit of the era', () => {
    const state = createInitialState();
    const bought = { ...state, generators: { ...state.generators, [first]: D(3) } };
    expect(sceneActorsFor(bought, 'quantum')).toHaveLength(3);
  });
});
