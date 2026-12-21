import { ERA_IDS, GENERATORS_BY_ERA, UPGRADES, bigCrunch, type EraId } from '@/engine';
import { makeState } from '@/engine/testing';
import { decodeSave, encodeSave } from '@/persistence/serialize';
import {
  ERA_LAYER_BUDGET,
  LAYERED_UPGRADE_IDS,
  LAYER_KINDS,
  MAX_LAYER_ELEMENTS,
  SCENE_LAYERS,
  sceneLayers,
} from './scene-layers';

const eraTotal = (era: EraId) =>
  LAYERED_UPGRADE_IDS.filter((id) => SCENE_LAYERS[id]!.era === era).reduce(
    (sum, id) => sum + SCENE_LAYERS[id]!.cap,
    0,
  );

describe('SCENE_LAYERS', () => {
  it('gives a layer to the upgrades that had one, in the era of its upgrade', () => {
    expect(Object.keys(SCENE_LAYERS).sort()).toEqual([...LAYERED_UPGRADE_IDS].sort());
    // 24 del frente 2, los 15 ×2 de las eras nuevas (el de kilonova ya tenía capa) y las 3 de
    // identidad de cada era nueva.
    expect(LAYERED_UPGRADE_IDS).toHaveLength(54);
    for (const id of LAYERED_UPGRADE_IDS) expect(SCENE_LAYERS[id]!.era).toBe(UPGRADES[id].era);
  });

  it('gives every upgrade its own kind of layer (the ×2 share boost), all of them known', () => {
    const kinds = LAYERED_UPGRADE_IDS.map((id) => SCENE_LAYERS[id]!.kind).filter(
      (kind) => kind !== 'boost',
    );
    expect(new Set(kinds).size).toBe(kinds.length);
    expect([...kinds, 'boost'].sort()).toEqual([...LAYER_KINDS].sort());
  });

  it('keeps every cap positive and within the per-layer limit', () => {
    for (const id of LAYERED_UPGRADE_IDS) {
      const { cap } = SCENE_LAYERS[id]!;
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
  const all = makeState({ upgrades: [...LAYERED_UPGRADE_IDS] });

  it('lists only the bought upgrades of that era, in a stable order', () => {
    for (const era of ERA_IDS) {
      expect(sceneLayers(all, era)).toEqual(
        LAYERED_UPGRADE_IDS.filter((id) => UPGRADES[id].era === era),
      );
    }
    const some = makeState({
      upgrades: ['strongerFluctuations', 'vacuumResonance', 'jeansInstability', 'glowingVacuum'],
    });
    // La escalera (glowingVacuum) no tiene capa: no aparece.
    expect(sceneLayers(some, 'quantum')).toEqual(['vacuumResonance', 'strongerFluctuations']);
    expect(sceneLayers(some, 'stellar')).toEqual(['jeansInstability']);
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
      upgrades: [...LAYERED_UPGRADE_IDS],
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
    });
    const next = bigCrunch(rich);
    expect(next).not.toBe(rich);
    for (const era of ERA_IDS) expect(sceneLayers(next, era)).toEqual([]);
  });
});

describe('the ×2 of the new eras', () => {
  const NEW_ERAS = ['galactic', 'solar', 'planet', 'livingEarth'] as const;

  it.each(NEW_ERAS)(
    'each generator of %s has one ×2 layer, in the slot of its generator',
    (era) => {
      const boosts = LAYERED_UPGRADE_IDS.filter(
        (id) => SCENE_LAYERS[id]!.era === era && SCENE_LAYERS[id]!.slot !== undefined,
      );
      expect(boosts).toHaveLength(4);
      for (const id of boosts) {
        const { effect } = UPGRADES[id];
        expect(effect.type).toBe('generatorMultiplier');
        if (effect.type !== 'generatorMultiplier') continue;
        expect(GENERATORS_BY_ERA[era].indexOf(effect.generator)).toBe(SCENE_LAYERS[id]!.slot);
      }
    },
  );

  it('the planet draws plate tectonics as cracks, Theia as the Moon and one crater per meteorite', () => {
    expect(SCENE_LAYERS.plateTectonics).toMatchObject({ kind: 'cracks', era: 'planet' });
    expect(SCENE_LAYERS.theia).toMatchObject({ kind: 'moon', era: 'planet' });
    const { effect } = UPGRADES.lateBombardment;
    expect(effect.type).toBe('phenomenonTrace');
    if (effect.type !== 'phenomenonTrace') return;
    expect(SCENE_LAYERS.lateBombardment).toMatchObject({
      kind: 'craters',
      era: 'planet',
      cap: effect.maxCatches,
    });
  });

  it('rProcess keeps its gold dust and kilonova its flashes, now in the galactic era', () => {
    expect(SCENE_LAYERS.rProcess).toMatchObject({ kind: 'goldDust', era: 'galactic' });
    expect(SCENE_LAYERS.kilonova).toMatchObject({
      kind: 'kilonovaFlashes',
      era: 'galactic',
      slot: 3,
    });
  });
});
