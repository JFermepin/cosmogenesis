import { act, render, screen } from '@testing-library/react-native';
import i18n, { setLanguage } from '@/i18n';
import { cosmicTimeText } from '@/utils/cosmic-time-text';
import { CosmicClock } from './cosmic-clock';

jest.setTimeout(30_000);
jest.mock('../layout-registry', () => ({ cosmosZoneTop: () => 100 }));

const YEAR = 365.25 * 24 * 3600;
// Oculto para el lector de pantalla: hay que pedirlo.
const HIDDEN = { includeHiddenElements: true };
const text = (years: number) => cosmicTimeText(i18n.t, i18n.language, years * YEAR);
const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('CosmicClock', () => {
  it('runs from the first life to today and stays there', async () => {
    await setLanguage('es');
    await render(<CosmicClock />);
    expect(screen.getByText(text(9.8e9), HIDDEN)).toBeTruthy();
    expect(text(9.8e9)).toContain('9,8');
    await advance(5500);
    expect(screen.getByText(text(13.8e9), HIDDEN)).toBeTruthy();
    await advance(10_000);
    expect(screen.getByText(text(13.8e9), HIDDEN)).toBeTruthy();
  });

  it('uses the point in English', async () => {
    await setLanguage('en');
    await render(<CosmicClock />);
    expect(screen.getByText(/9\.8/, HIDDEN)).toBeTruthy();
  });

  it('is hidden from the screen reader', async () => {
    await setLanguage('es');
    await render(<CosmicClock />);
    expect(screen.queryByText(text(9.8e9))).toBeNull();
  });
});
