jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

import i18n, { detectLanguage, setLanguage } from './index';

describe('i18n setup', () => {
  it('detects English for a non-Spanish device', () => {
    expect(detectLanguage()).toBe('en');
  });

  it('setLanguage changes the active language', async () => {
    await setLanguage('es');
    expect(i18n.language).toBe('es');
    await setLanguage('en');
    expect(i18n.language).toBe('en');
  });
});
