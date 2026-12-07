import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { expoHapticsPlayer } from '@/audio/expo-haptics-player';

jest.mock('expo-haptics', () => ({
  AndroidHaptics: {
    Keyboard_Tap: 'keyboard-tap',
    Context_Click: 'context-click',
    Long_Press: 'long-press',
    Reject: 'reject',
  },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Error: 'error' },
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.reject(new Error('unavailable'))),
}));

const os = Platform.OS;
const version = Object.getOwnPropertyDescriptor(Platform, 'Version');

function platform(name: 'android' | 'ios', apiLevel: number) {
  Platform.OS = name;
  Object.defineProperty(Platform, 'Version', { configurable: true, get: () => apiLevel });
}

afterEach(() => {
  Platform.OS = os;
  if (version) Object.defineProperty(Platform, 'Version', version);
  jest.clearAllMocks();
});

describe('expo haptics', () => {
  it('uses the Android haptic engine on Android', () => {
    platform('android', 34);
    for (const kind of ['light', 'medium', 'heavy', 'reject'] as const) {
      expoHapticsPlayer.play(kind);
    }
    expect((Haptics.performAndroidHapticsAsync as jest.Mock).mock.calls.flat()).toEqual([
      'keyboard-tap',
      'context-click',
      'long-press',
      'reject',
    ]);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it('falls back before Android 11, which has no reject haptic', () => {
    platform('android', 29);
    expoHapticsPlayer.play('reject');
    expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledWith('long-press');
  });

  it('uses impacts and notifications on iOS, swallowing failures', async () => {
    platform('ios', 18);
    expoHapticsPlayer.play('heavy');
    expoHapticsPlayer.play('reject');
    expect(Haptics.impactAsync).toHaveBeenCalledWith('heavy');
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('error');
    await new Promise((resolve) => setImmediate(resolve));
  });
});
