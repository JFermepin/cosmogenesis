import { PHENOMENON_ECHO, UPGRADES } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetUiStore } from '@/store/ui-store';
import {
  IDENTITY_UPGRADE_IDS,
  PREVIEW_BORN_MS,
  PREVIEW_CAUGHT_MS,
  PREVIEW_PHENOMENON_MS,
  PREVIEW_REACTION_END_MS,
  PREVIEW_STILL_END_MS,
  PREVIEW_LENS_AT_MS,
  PREVIEW_LENS_END_MS,
  previewActors,
  startIdentityPreview,
  startLensPreview,
  stopIdentityPreview,
} from './identity-preview';
import { useIdentityPreview } from './identity-preview-store';
import { catchablePhenomena } from './phenomenon-catch';
import { SCENE_LAYERS } from './scene-layers';
import type { VisualEvent } from './visual-events';

const makeDeps = () => ({
  emit: jest.fn<void, [VisualEvent]>(),
  zoneToCanvas: jest.fn((p: { x: number; y: number }) => ({ x: p.x * 100, y: p.y * 100 })),
});
const scene = () => useIdentityPreview.getState().scene;
const types = (deps: ReturnType<typeof makeDeps>) => deps.emit.mock.calls.map(([e]) => e.type);
const caught = (deps: ReturnType<typeof makeDeps>) =>
  deps.emit.mock.calls.map(([e]) => e).filter((e) => e.type === 'phenomenonCaught');

describe('identity preview', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUiStore();
  });
  afterEach(() => {
    stopIdentityPreview();
    jest.useRealTimers();
  });

  it('there is one per upgrade with identity, and all of them have a layer', () => {
    // Las nueve de las eras viejas, las tres de cada era nueva y la Zona habitable y el Campo magnético
    // (sinergias con capa propia; las Mareas son un x2 y no tienen vista previa de identidad).
    expect(IDENTITY_UPGRADE_IDS).toHaveLength(23);
    for (const id of IDENTITY_UPGRADE_IDS) expect(SCENE_LAYERS[id]?.era).toBe(UPGRADES[id].era);
  });

  it.each(IDENTITY_UPGRADE_IDS)(
    '%s shows its era with its layer being born and goes back',
    (id) => {
      const deps = makeDeps();
      startIdentityPreview(id, deps);
      expect(scene()).toMatchObject({ era: UPGRADES[id].era, layers: [id], prologue: false });
      expect(deps.emit).toHaveBeenCalledWith({ type: 'launch', hide: [`layer:${id}`] });
      jest.advanceTimersByTime(PREVIEW_BORN_MS);
      expect(deps.emit).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'layerBorn', upgrade: id }),
      );
      jest.advanceTimersByTime(PREVIEW_REACTION_END_MS);
      expect(scene()).toBeNull();
      expect(types(deps).at(-1)).toBe('dissolve');
    },
  );

  it('shows the sample generators of the era as features, not the real ones', () => {
    startIdentityPreview('spiralArms', makeDeps());
    const features = scene()!.features;
    expect(features).toHaveLength(4);
    expect(features.every((n) => n > 0)).toBe(true);
  });

  it('galactic cannibalism merges a satellite into the core while it runs', () => {
    const deps = makeDeps();
    startIdentityPreview('galacticCannibalism', deps);
    expect(scene()?.mechanics.merges).toBe(0);
    jest.advanceTimersByTime(PREVIEW_PHENOMENON_MS);
    expect(scene()?.mechanics.merges).toBe(1);
    expect(caught(deps)).toEqual([]);
    jest.advanceTimersByTime(PREVIEW_REACTION_END_MS);
    expect(scene()).toBeNull();
  });

  it('self-copy grows to its ceiling and starts again', () => {
    startIdentityPreview('selfCopy', makeDeps());
    expect(scene()?.mechanics.copy).toBe(0);
    jest.advanceTimersByTime(PREVIEW_PHENOMENON_MS);
    expect(scene()?.mechanics.copy).toBe(1);
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS + 1000);
    expect(scene()?.mechanics.copy).toBe(0);
    jest.advanceTimersByTime(PREVIEW_REACTION_END_MS);
    expect(scene()).toBeNull();
  });

  it('plate tectonics fills the pressure and then releases it', () => {
    startIdentityPreview('plateTectonics', makeDeps());
    expect(scene()?.planetFormed).toBe(false);
    expect(scene()?.mechanics.pressure).toBe(0);
    jest.advanceTimersByTime(PREVIEW_PHENOMENON_MS);
    expect(scene()?.mechanics.pressure).toBe(1);
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS);
    expect(scene()?.mechanics.pressure).toBe(0);
    jest.advanceTimersByTime(PREVIEW_REACTION_END_MS);
    expect(scene()).toBeNull();
  });

  it('Jupiter migration moves the orbit out and back in while it runs', () => {
    startIdentityPreview('jupiterMigration', makeDeps());
    expect(scene()?.mechanics.orbitOuter).toBe(false);
    jest.advanceTimersByTime(PREVIEW_PHENOMENON_MS);
    expect(scene()?.mechanics.orbitOuter).toBe(true);
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS);
    expect(scene()?.mechanics.orbitOuter).toBe(false);
    jest.advanceTimersByTime(PREVIEW_REACTION_END_MS);
    expect(scene()).toBeNull();
  });

  it('the lens preview shows the galaxy, bends its light once and goes back', () => {
    const deps = makeDeps();
    startLensPreview(deps);
    expect(scene()).toMatchObject({ era: 'galactic', layers: [], prologue: false });
    jest.advanceTimersByTime(PREVIEW_LENS_AT_MS);
    expect(deps.emit).toHaveBeenLastCalledWith({ type: 'lens' });
    expect(types(deps).filter((t) => t === 'lens')).toHaveLength(1);
    jest.advanceTimersByTime(PREVIEW_LENS_END_MS - PREVIEW_LENS_AT_MS);
    expect(scene()).toBeNull();
    expect(types(deps).at(-1)).toBe('dissolve');
  });

  it('an upgrade without reaction ends earlier and shows no phenomenon', () => {
    const deps = makeDeps();
    startIdentityPreview('materialization', deps);
    jest.advanceTimersByTime(PREVIEW_STILL_END_MS - 1);
    expect(scene()?.phenomena).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(scene()).toBeNull();
    expect(caught(deps)).toEqual([]);
  });

  it('the foam cascade catches a bubble, opens the pores towards the echo and catches it too', () => {
    const deps = makeDeps();
    startIdentityPreview('foamCascade', deps);
    jest.advanceTimersByTime(PREVIEW_PHENOMENON_MS);
    const first = scene()!.phenomena[0];
    expect(first.preview).toBe(true);
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS - PREVIEW_PHENOMENON_MS);
    expect(scene()!.phenomena).toEqual([]);
    jest.advanceTimersByTime(PHENOMENON_ECHO.delaySeconds * 1000);
    const echo = scene()!.phenomena[0];
    expect(echo.slot).not.toBe(first.slot);
    expect(caught(deps)[0]).toMatchObject({
      slot: first.slot,
      echo: { x: echo.x * 100, y: echo.y * 100 },
    });
    jest.advanceTimersByTime(3000);
    expect(caught(deps)).toHaveLength(2);
    expect(caught(deps)[1]).not.toHaveProperty('echo');
  });

  it('the lithium gains an ember and the starburst a surge when the phenomenon is caught', () => {
    startIdentityPreview('primordialLithium', makeDeps());
    const before = scene()!.traces;
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS);
    expect(scene()!.traces).toBe(before + 1);
    startIdentityPreview('starburst', makeDeps());
    expect(scene()!.surge).toBeNull();
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS);
    expect(scene()!.surge!.left).toBeGreaterThan(0);
  });

  it('a new preview replaces the one in progress', () => {
    const old = makeDeps();
    startIdentityPreview('foamCascade', old);
    startIdentityPreview('shockWaves', makeDeps());
    const calls = old.emit.mock.calls.length;
    jest.advanceTimersByTime(PREVIEW_CAUGHT_MS);
    expect(old.emit).toHaveBeenCalledTimes(calls);
    expect(scene()!.layers).toEqual(['shockWaves']);
  });

  it('nothing can be caught while it runs: the real phenomena are not on screen', () => {
    const base = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    const game = {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 1,
        phenomena: [{ era: 'quantum' as const, appearedAt: 36, n: 1, slot: 0, echo: false }],
      },
    };
    expect(catchablePhenomena(game)).toHaveLength(1);
    startIdentityPreview('starburst', makeDeps());
    expect(catchablePhenomena(game)).toEqual([]);
    stopIdentityPreview();
    expect(catchablePhenomena(game)).toHaveLength(1);
  });

  it('has sample actors in every era it shows', () => {
    for (const era of ['quantum', 'nucleosynthesis', 'stellar'] as const) {
      expect(previewActors(era).length).toBeGreaterThan(20);
    }
  });
});
