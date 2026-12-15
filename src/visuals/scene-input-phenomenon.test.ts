import { PHENOMENON } from '@/engine';
import { makeState } from '@/engine/testing';
import type { GameState } from '@/engine';
import { INITIAL_SCENE_INPUT, type ScenePhenomenon } from './cosmos/types';
import {
  sameSceneInput,
  sceneInputFrom,
  scenePhenomenon,
  withPreviewPhenomenon,
} from './scene-input';

const preview: ScenePhenomenon = { era: 'stellar', x: 0.5, y: 0.4, id: 7, seconds: 10 };
const flags = { dimmed: false, reduceMotion: false, shake: true };

describe('SceneInput.phenomenon', () => {
  it('starts without a phenomenon', () => {
    expect(INITIAL_SCENE_INPUT.phenomenon).toBeNull();
    expect(sceneInputFrom(makeState(), flags).phenomenon).toBeNull();
  });

  it('a preview phenomenon shows on top of the scene without changing the rest', () => {
    const shown = withPreviewPhenomenon(INITIAL_SCENE_INPUT, preview);
    expect(shown.phenomenon).toEqual(preview);
    expect({ ...shown, phenomenon: undefined }).toEqual({
      ...INITIAL_SCENE_INPUT,
      phenomenon: undefined,
    });
    expect(withPreviewPhenomenon(INITIAL_SCENE_INPUT, null)).toBe(INITIAL_SCENE_INPUT);
  });

  it('two scenes differ when the phenomenon appears or changes', () => {
    const a = withPreviewPhenomenon(INITIAL_SCENE_INPUT, preview);
    const b = withPreviewPhenomenon(INITIAL_SCENE_INPUT, { ...preview, id: 8 });
    expect(sameSceneInput(a, INITIAL_SCENE_INPUT)).toBe(false);
    expect(sameSceneInput(a, b)).toBe(false);
    expect(sameSceneInput(a, withPreviewPhenomenon(INITIAL_SCENE_INPUT, { ...preview }))).toBe(
      true,
    );
  });
});

describe('withPreviewPhenomenon and a real phenomenon', () => {
  it('never covers a real phenomenon with the preview', () => {
    const real = { ...preview, id: 99 };
    const input = { ...INITIAL_SCENE_INPUT, phenomenon: real };
    expect(withPreviewPhenomenon(input, { ...preview, id: -1 })).toBe(input);
    const none = { ...INITIAL_SCENE_INPUT, phenomenon: null };
    expect(withPreviewPhenomenon(none, preview).phenomenon).toEqual(preview);
  });
});

/** Cuántica con un fenómeno visible desde el segundo `appearedAt`, mirado en `now`. */
function busy(appearedAt: number, now: number, era: 'quantum' | 'nucleosynthesis' = 'quantum') {
  const s = makeState();
  return {
    ...s,
    stats: {
      ...s.stats,
      playTimeSeconds: now,
      phenomena: [{ era, appearedAt, n: 1, slot: 0 }],
      phenomenaSeen: 1,
    },
  } as GameState;
}

describe('scenePhenomenon', () => {
  it('places the visible phenomenon deterministically and has none otherwise', () => {
    const s = makeState();
    expect(sceneInputFrom(s, flags).phenomenon).toBeNull();
    const state = busy(33, 40);
    const a = sceneInputFrom(state, flags).phenomenon!;
    expect(a.era).toBe('quantum');
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(1);
    expect(a.seconds).toBe(PHENOMENON.visibleSeconds);
    expect(sceneInputFrom(state, flags).phenomenon).toEqual(a);
    expect(sameSceneInput(sceneInputFrom(state, flags), sceneInputFrom(s, flags))).toBe(false);
  });

  it('carries how long it has been visible, finite and within its life', () => {
    expect(scenePhenomenon(busy(33, 40))!.elapsed).toBe(7);
    expect(scenePhenomenon(busy(33, 33))!.elapsed).toBe(0);
    // Un reloj raro (guardado editado): nunca negativo ni más que su vida.
    expect(scenePhenomenon(busy(50, 40))!.elapsed).toBe(0);
    expect(scenePhenomenon(busy(0, 500))!.elapsed).toBe(PHENOMENON.visibleSeconds);
    expect(Number.isFinite(scenePhenomenon(busy(0, Number.NaN))!.elapsed)).toBe(true);
  });

  it('does not make the scene change on every tick', () => {
    const a = sceneInputFrom(busy(33, 34), flags);
    const b = sceneInputFrom(busy(33, 36), flags);
    expect(a.phenomenon!.elapsed).not.toBe(b.phenomenon!.elapsed);
    expect(sameSceneInput(a, b)).toBe(true);
  });

  it('stays drawn and catchable when a newer era opens (it keeps going until its upgrade)', () => {
    const moved = {
      ...busy(33, 40),
      unlocked: { ...makeState({ era: 'nucleosynthesis' }).unlocked },
    };
    expect(scenePhenomenon(moved)).toEqual(expect.objectContaining({ era: 'quantum' }));
  });

  it('is not drawn (nor catchable) in the prologue or when it is of a later era than the scene', () => {
    expect(scenePhenomenon({ ...busy(33, 40), bigBangDone: false })).toBeNull();
    const early = {
      ...busy(33, 40),
      stats: {
        ...busy(33, 40).stats,
        phenomena: [{ era: 'stellar' as const, appearedAt: 33, n: 1, slot: 0 }],
      },
    };
    expect(scenePhenomenon(early)).toBeNull();
  });
});

describe('scenePhenomenon in the planet era', () => {
  it('keeps the stellar phenomenon visible when the planet era is on stage', () => {
    const s = makeState({ era: 'planet' });
    const state = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 40,
        phenomena: [{ era: 'stellar' as const, appearedAt: 35, n: 1, slot: 0 }],
        phenomenaSeen: 1,
      },
    } as GameState;
    expect(sceneInputFrom(state, flags).era).toBe('planet');
    expect(scenePhenomenon(state)).toEqual(expect.objectContaining({ era: 'stellar', elapsed: 5 }));
    // Uno de una era anterior también sigue (hasta comprar los de la nueva).
    const old = {
      ...state,
      stats: {
        ...state.stats,
        phenomena: [{ era: 'quantum' as const, appearedAt: 35, n: 1, slot: 0 }],
      },
    };
    expect(scenePhenomenon(old)).toEqual(expect.objectContaining({ era: 'quantum' }));
  });
});
