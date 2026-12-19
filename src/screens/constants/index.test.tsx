import { render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { createInitialState, type GameState } from '@/engine';
import { setLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ConstantsScreen } from './index';
import * as bar from './singularity-bar';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn() },
}));

jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));

jest.setTimeout(30_000);

const base = createInitialState();
const withEras = (eras: GameState['unlocked']['eras'], crunches = 0): GameState => ({
  ...base,
  unlocked: { ...base.unlocked, eras },
  prestige: { ...base.prestige, crunches },
});

const lockedText = (lang: typeof es) =>
  lang.constants.locked.replace('{{era}}', lang.era.stellar.name);

describe('ConstantsScreen lock', () => {
  beforeEach(() => setLanguage('es'));

  it('shows only the locked message before the stellar era', async () => {
    resetGameStore(withEras(['quantum']));
    await render(<ConstantsScreen />);
    expect(screen.getByText(lockedText(es))).toBeTruthy();
    expect(screen.queryByText(es.constants.sectionConstants)).toBeNull();
    expect(screen.queryByText(es.constants.singularities.replace('{{value}}', '0'))).toBeNull();
  });

  it('shows the screen once stellar is unlocked', async () => {
    resetGameStore(withEras(['quantum', 'stellar']));
    await render(<ConstantsScreen />);
    expect(screen.queryByText(lockedText(es))).toBeNull();
    expect(screen.getByText(es.constants.sectionConstants)).toBeTruthy();
  });

  it('stays open after a crunch', async () => {
    resetGameStore(withEras(['quantum'], 1));
    await render(<ConstantsScreen />);
    expect(screen.queryByText(lockedText(es))).toBeNull();
    expect(screen.getByText(es.constants.sectionConstants)).toBeTruthy();
  });

  it('does not name Singularities or Big Crunch in the locked text', () => {
    for (const lang of [es, en]) {
      expect(lockedText(lang)).not.toMatch(/singular|crunch/i);
    }
  });
});

describe('ConstantsScreen scroll-to-top registration', () => {
  const calls: string[] = [];
  beforeEach(() => {
    setLanguage('es');
    calls.length = 0;
    // Cada registro de la lista se reemplaza por una marca numerada: se ve cuál queda en pie.
    const real = bar.setConstantsScrollToTop;
    let n = 0;
    jest.spyOn(bar, 'setConstantsScrollToTop').mockImplementation((fn) => {
      const id = n++;
      return real(fn && (() => calls.push(`list${id}`)));
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    bar.setConstantsScrollToTop(null);
  });

  it('registers on mount and unregisters on unmount', async () => {
    resetGameStore(withEras(['quantum', 'stellar']));
    const view = await render(<ConstantsScreen />);
    bar.scrollConstantsToTop();
    expect(calls).toEqual(['list0']);
    await view.unmount();
    bar.scrollConstantsToTop();
    expect(calls).toEqual(['list0']);
  });

  it('does not register while Constants is locked', async () => {
    resetGameStore(withEras(['quantum']));
    await render(<ConstantsScreen />);
    bar.scrollConstantsToTop();
    expect(calls).toEqual([]);
  });

  it('keeps the new registration when the old list unmounts after the new one mounts', async () => {
    resetGameStore(withEras(['quantum', 'stellar']));
    const first = await render(<ConstantsScreen />);
    await render(<ConstantsScreen />);
    await first.unmount();
    bar.scrollConstantsToTop();
    expect(calls).toEqual(['list1']);
  });
});

describe('ConstantsScreen back-to-top motion', () => {
  beforeEach(() => setLanguage('es'));
  afterEach(() => {
    jest.restoreAllMocks();
    bar.setConstantsScrollToTop(null);
  });

  it.each([
    [false, true],
    [true, false],
  ])('with reduced motion %s scrolls with animated %s', async (reduced, animated) => {
    jest.mocked(useReducedMotion).mockReturnValue(reduced);
    const scrollTo = jest.spyOn(ScrollView.prototype as never, 'scrollTo' as never);
    resetGameStore(withEras(['quantum', 'stellar']));
    await render(<ConstantsScreen />);
    bar.scrollConstantsToTop();
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated });
  });
});
