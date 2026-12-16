import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { IDENTITY_UPGRADE_IDS } from '@/visuals/identity-preview';
import { SettingsScreen } from '.';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  jest.mocked(router.back).mockClear();
});

describe('Settings dev previews of phenomena', () => {
  it('"several at once" asks for the several preview and goes back', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenonSeveral));
    expect(useUiStore.getState().phenomenonPreview).toBe('several');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('each kind asks for its own preview', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenon.stellar));
    expect(useUiStore.getState().phenomenonPreview).toBe('stellar');
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

describe('Settings dev previews of the upgrades with identity', () => {
  it('has a button for each one, which asks for it and goes back', async () => {
    await render(<SettingsScreen />);
    for (const id of IDENTITY_UPGRADE_IDS) {
      const label = es.settings.devPreview.upgrade.replace('{{name}}', es.upgrade[id].name);
      await fireEvent.press(screen.getByText(label));
      expect(useUiStore.getState().identityPreview).toBe(id);
    }
    expect(router.back).toHaveBeenCalledTimes(IDENTITY_UPGRADE_IDS.length);
  });
});
