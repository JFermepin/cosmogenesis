import { makeState } from '@/engine/testing';
import { INITIAL_SHEET } from '@/components/sheet/sheet-model';
import {
  TUTORIAL_DONE,
  advance,
  isLegacyProgress,
  shouldAutoComplete,
  tutorialActive,
} from './progress';
import type { TutorialContext } from './steps';

const ctx = (overrides: Partial<TutorialContext> = {}): TutorialContext => ({
  game: makeState(),
  sheet: INITIAL_SHEET,
  elapsedMs: 0,
  interacted: false,
  ...overrides,
});

describe('advance', () => {
  it('stays when the step is not complete', () => {
    expect(advance(0, ctx())).toBe(0);
  });

  it('moves a single step even if the next ones are also complete', () => {
    // Con 40 de energía y la hoja abierta, los pasos 0 y 1 ya están cumplidos.
    const done = ctx({
      game: makeState({ resources: { energy: 40 } }),
      sheet: { height: 'mid', section: 'generate' },
    });
    expect(advance(0, done)).toBe(1);
    expect(advance(1, done)).toBe(2);
  });

  it('stays at the end', () => {
    expect(advance(TUTORIAL_DONE, ctx())).toBe(TUTORIAL_DONE);
  });

  it('finishes after the last step', () => {
    const game = makeState({ upgrades: ['vacuumResonance'] });
    expect(advance(TUTORIAL_DONE - 1, ctx({ game }))).toBe(TUTORIAL_DONE);
  });
});

describe('shouldAutoComplete', () => {
  it('is true with a bought upgrade or a past Big Crunch, false for a new game', () => {
    expect(shouldAutoComplete(makeState({ upgrades: ['vacuumResonance'] }))).toBe(true);
    expect(shouldAutoComplete(makeState({ prestige: { crunches: 1 } }))).toBe(true);
    expect(shouldAutoComplete(makeState())).toBe(false);
  });

  it('ignores redHot when it is the only upgrade (the migration hands it out for free)', () => {
    expect(shouldAutoComplete(makeState({ upgrades: ['redHot'] }))).toBe(false);
    expect(shouldAutoComplete(makeState({ upgrades: ['redHot', 'vacuumResonance'] }))).toBe(true);
  });
});

describe('tutorialActive', () => {
  it('runs only after the Big Bang, with no sequence and before the last step', () => {
    expect(tutorialActive(0, true, null)).toBe(true);
    expect(tutorialActive(0, false, null)).toBe(false);
    expect(tutorialActive(0, true, 'cooling')).toBe(false);
    expect(tutorialActive(TUTORIAL_DONE, true, null)).toBe(false);
  });
});

describe('isLegacyProgress', () => {
  it('flags an early step with a generator already bought (an old save), only then', () => {
    const owned = makeState({ generators: { fluctuation: 3 } });
    expect(isLegacyProgress(0, owned)).toBe(true);
    expect(isLegacyProgress(1, owned)).toBe(true);
    expect(isLegacyProgress(2, owned)).toBe(false);
    expect(isLegacyProgress(0, makeState())).toBe(false);
  });
});
