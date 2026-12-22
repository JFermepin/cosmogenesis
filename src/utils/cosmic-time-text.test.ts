import i18n, { setLanguage } from '@/i18n';
import { cosmicTimeText } from './cosmic-time-text';

const YEAR = 365.25 * 24 * 3600;

describe('cosmicTimeText', () => {
  it('uses the comma in Spanish', async () => {
    await setLanguage('es');
    expect(cosmicTimeText(i18n.t, 'es', 9.2e9 * YEAR)).toBe('9,2 mil millones de años');
  });

  it('uses the point in English', async () => {
    await setLanguage('en');
    expect(cosmicTimeText(i18n.t, 'en', 9.2e9 * YEAR)).toContain('9.2');
  });
});
