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
  previewActors,
  startIdentityPreview,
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
    // Las nueve de las eras viejas y las tres de la galáctica.
    expect(IDENTITY_UPGRADE_IDS).toHaveLength(12);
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
