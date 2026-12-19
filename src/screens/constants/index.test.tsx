import { render, screen } from '@testing-library/react-native';
import { createInitialState, type GameState } from '@/engine';
import { setLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ConstantsScreen } from './index';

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
