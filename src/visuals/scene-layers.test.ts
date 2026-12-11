import { ERA_IDS, UPGRADES, UPGRADE_IDS, bigCrunch, type EraId } from '@/engine';
import { makeState } from '@/engine/testing';
import { decodeSave, encodeSave } from '@/persistence/serialize';
import {
  ERA_LAYER_BUDGET,
  LAYER_KINDS,
  MAX_LAYER_ELEMENTS,
  SCENE_LAYERS,
  sceneLayers,
} from './scene-layers';

const eraTotal = (era: EraId) =>
  UPGRADE_IDS.filter((id) => SCENE_LAYERS[id].era === era).reduce(
    (sum, id) => sum + SCENE_LAYERS[id].cap,
    0,
  );

describe('SCENE_LAYERS', () => {
  it('has a layer for every upgrade, in the era of its upgrade', () => {
    expect(Object.keys(SCENE_LAYERS).sort()).toEqual([...UPGRADE_IDS].sort());
    for (const id of UPGRADE_IDS) expect(SCENE_LAYERS[id].era).toBe(UPGRADES[id].era);
  });

  it('gives every upgrade its own kind of layer, all of them known', () => {
    const kinds = UPGRADE_IDS.map((id) => SCENE_LAYERS[id].kind);
    expect(new Set(kinds).size).toBe(UPGRADE_IDS.length);
    expect([...kinds].sort()).toEqual([...LAYER_KINDS].sort());
  });

  it('keeps every cap positive and within the per-layer limit', () => {
    for (const id of UPGRADE_IDS) {
      const { cap } = SCENE_LAYERS[id];
      expect(cap).toBeGreaterThan(0);
      expect(cap).toBeLessThanOrEqual(MAX_LAYER_ELEMENTS);
    }
  });

  it('adds up to the era budget even with every layer bought', () => {
    for (const era of ERA_IDS) expect(eraTotal(era)).toBeLessThanOrEqual(ERA_LAYER_BUDGET);
    expect(ERA_LAYER_BUDGET).toBeLessThanOrEqual(120);
  });
});

describe('sceneLayers', () => {
  const all = makeState({ upgrades: [...UPGRADE_IDS] });

  it('lists only the bought upgrades of that era, in a stable order', () => {
    for (const era of ERA_IDS) {
      expect(sceneLayers(all, era)).toEqual(UPGRADE_IDS.filter((id) => UPGRADES[id].era === era));
    }
    const some = makeState({ upgrades: [UPGRADE_IDS[2], UPGRADE_IDS[0], UPGRADE_IDS[9]] });
    expect(sceneLayers(some, 'quantum')).toEqual([UPGRADE_IDS[0], UPGRADE_IDS[2]]);
    expect(sceneLayers(some, 'stellar')).toEqual([UPGRADE_IDS[9]]);
    expect(sceneLayers(some, 'planet')).toEqual([]);
  });

  it('is empty before buying anything', () => {
    for (const era of ERA_IDS) expect(sceneLayers(makeState(), era)).toEqual([]);
  });

  it('survives saving and loading without storing anything', () => {
    const loaded = decodeSave(
      JSON.parse(
        JSON.stringify(encodeSave({ state: all, pendingEvents: [] }, { sequence: 1, savedAt: 1 })),
      ),
    );
    expect(loaded).not.toBeNull();
    for (const era of ERA_IDS) {
      expect(sceneLayers(loaded!.state, era)).toEqual(sceneLayers(all, era));
    }
  });

  it('is empty again after a Big Crunch', () => {
    const rich = makeState({
      era: 'stellar',
      upgrades: [...UPGRADE_IDS],
      starsProduced: 1e6,
    });
    const next = bigCrunch(rich);
    expect(next).not.toBe(rich);
    for (const era of ERA_IDS) expect(sceneLayers(next, era)).toEqual([]);
  });
});
