import { DEFAULT_TOGGLES } from '@/persistence';
import { connectAudioSettings } from './connect-audio-settings';
import { useSettingsStore } from './settings-store';

beforeEach(() => useSettingsStore.setState(DEFAULT_TOGGLES));

describe('connectAudioSettings', () => {
  it('sends the current audio settings right away', () => {
    useSettingsStore.setState({ music: true });
    const setSettings = jest.fn();
    const disconnect = connectAudioSettings({ setSettings });
    expect(setSettings.mock.calls).toEqual([[{ sfx: true, music: true, haptics: true }]]);
    disconnect();
  });

  it('sends them again on each audio change', () => {
    const setSettings = jest.fn();
    const disconnect = connectAudioSettings({ setSettings });
    useSettingsStore.setState({ sfx: false });
    useSettingsStore.setState({ haptics: false });
    expect(setSettings).toHaveBeenLastCalledWith({ sfx: false, music: false, haptics: false });
    expect(setSettings).toHaveBeenCalledTimes(3);
    disconnect();
  });

  it('ignores changes that do not affect audio', () => {
    const setSettings = jest.fn();
    const disconnect = connectAudioSettings({ setSettings });
    useSettingsStore.setState({ shake: false });
    expect(setSettings).toHaveBeenCalledTimes(1);
    disconnect();
  });

  it('stops after disconnecting', () => {
    const setSettings = jest.fn();
    connectAudioSettings({ setSettings })();
    useSettingsStore.setState({ sfx: false });
    expect(setSettings).toHaveBeenCalledTimes(1);
  });
});
