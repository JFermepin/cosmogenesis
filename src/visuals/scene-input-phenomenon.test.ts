import { makeState } from '@/engine/testing';
import { INITIAL_SCENE_INPUT, type ScenePhenomenon } from './cosmos/types';
import { sameSceneInput, sceneInputFrom, withPreviewPhenomenon } from './scene-input';

const preview: ScenePhenomenon = { era: 'stellar', x: 0.5, y: 0.4, id: 7, seconds: 10 };

describe('SceneInput.phenomenon', () => {
  it('starts without a phenomenon', () => {
    expect(INITIAL_SCENE_INPUT.phenomenon ?? null).toBeNull();
    const flags = { dimmed: false, reduceMotion: false, shake: true };
    expect(sceneInputFrom(makeState(), flags).phenomenon ?? null).toBeNull();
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
