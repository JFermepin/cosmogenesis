import { PHENOMENON } from '@/engine';
import { makeState } from '@/engine/testing';
import type { GameState } from '@/engine';
import { INITIAL_SCENE_INPUT, type ScenePhenomenon } from './cosmos/types';
import {
  sameSceneInput,
  sceneInputFrom,
  scenePhenomena,
  withPreviewPhenomena,
} from './scene-input';

const preview: ScenePhenomenon = { era: 'stellar', slot: 0, x: 0.5, y: 0.4, id: 7, seconds: 10 };
/** El primero de la lista que dibuja la escena (o null). */
const scenePhenomenon = (s: GameState) => scenePhenomena(s)[0] ?? null;
const withPreviewPhenomenon = (input: typeof INITIAL_SCENE_INPUT, p: ScenePhenomenon | null) =>
  withPreviewPhenomena(input, p === null ? [] : [p]);
const flags = { dimmed: false, reduceMotion: false, shake: true };

describe('SceneInput.phenomenon', () => {
  it('starts without a phenomenon', () => {
    expect(INITIAL_SCENE_INPUT.phenomena).toEqual([]);
    expect(sceneInputFrom(makeState(), flags).phenomena).toEqual([]);
  });

  it('a preview phenomenon shows on top of the scene without changing the rest', () => {
    const shown = withPreviewPhenomenon(INITIAL_SCENE_INPUT, preview);
    expect(shown.phenomena).toEqual([preview]);
    expect({ ...shown, phenomena: [] }).toEqual(INITIAL_SCENE_INPUT);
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
    const input = { ...INITIAL_SCENE_INPUT, phenomena: [real] };
    expect(withPreviewPhenomenon(input, { ...preview, id: -1 })).toBe(input);
    const none = { ...INITIAL_SCENE_INPUT, phenomena: [] };
    expect(withPreviewPhenomenon(none, preview).phenomena).toEqual([preview]);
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
      phenomena: [{ era, appearedAt, n: 1, slot: 0, echo: false }],
      phenomenaSeen: 1,
    },
  } as GameState;
}

describe('scenePhenomenon', () => {
  it('places the visible phenomenon deterministically and has none otherwise', () => {
    const s = makeState();
    expect(sceneInputFrom(s, flags).phenomena).toEqual([]);
    const state = busy(33, 40);
    const a = sceneInputFrom(state, flags).phenomena[0];
    expect(a.era).toBe('quantum');
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(1);
    expect(a.seconds).toBe(PHENOMENON.visibleSeconds);
    expect(sceneInputFrom(state, flags).phenomena).toEqual([a]);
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
    expect(a.phenomena[0].elapsed).not.toBe(b.phenomena[0].elapsed);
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
        phenomena: [{ era: 'stellar' as const, appearedAt: 33, n: 1, slot: 0, echo: false }],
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
        phenomena: [{ era: 'stellar' as const, appearedAt: 35, n: 1, slot: 0, echo: false }],
        phenomenaSeen: 1,
      },
    } as GameState;
    expect(sceneInputFrom(state, flags).era).toBe('planet');
    expect(scenePhenomenon(state)).toEqual(expect.objectContaining({ era: 'stellar', elapsed: 5 }));
    // Uno de una era anterior también se dibuja, hasta que el engine lo borra.
    const old = {
      ...state,
      stats: {
        ...state.stats,
        phenomena: [{ era: 'quantum' as const, appearedAt: 35, n: 1, slot: 0, echo: false }],
      },
    };
    expect(scenePhenomenon(old)).toEqual(expect.objectContaining({ era: 'quantum' }));
  });
});

describe('scenePhenomena with several at once', () => {
  const several = (): GameState => {
    const s = makeState();
    return {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 3,
        phenomena: [
          { era: 'quantum' as const, appearedAt: 35, n: 4, slot: 2, echo: false },
          { era: 'stellar' as const, appearedAt: 36, n: 5, slot: 0, echo: false },
          { era: 'quantum' as const, appearedAt: 37, n: 6, slot: 3, echo: false },
        ],
      },
    } as GameState;
  };

  it('returns every drawable one in order, each with its own quadrant, id and number', () => {
    const list = scenePhenomena(several());
    // El de la era estelar no se dibuja en la escena cuántica.
    expect(list.map((p) => [p.n, p.slot])).toEqual([
      [4, 2],
      [6, 3],
    ]);
    expect(new Set(list.map((p) => p.id)).size).toBe(2);
    expect(list.map((p) => p.elapsed)).toEqual([5, 3]);
  });

  it('a scene differs when one appears or leaves, not when time passes', () => {
    const a = sceneInputFrom(several(), flags);
    const later = { ...several(), stats: { ...several().stats, playTimeSeconds: 42 } };
    expect(sameSceneInput(a, sceneInputFrom(later, flags))).toBe(true);
    const fewer = {
      ...several(),
      stats: { ...several().stats, phenomena: several().stats.phenomena.slice(0, 1) },
    };
    expect(sameSceneInput(a, sceneInputFrom(fewer, flags))).toBe(false);
  });

  it('the preview never takes the quadrant of a real phenomenon, and never hides one', () => {
    const input = sceneInputFrom(several(), flags);
    const free: ScenePhenomenon = { ...preview, id: -1, slot: 0 };
    const taken: ScenePhenomenon = { ...preview, id: -2, slot: 2 };
    const merged = withPreviewPhenomena(input, [free, taken]);
    expect(merged.phenomena.map((p) => p.id)).toEqual([...input.phenomena.map((p) => p.id), -1]);
    expect(withPreviewPhenomena(input, [taken])).toBe(input);
  });
});
