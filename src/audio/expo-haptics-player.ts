import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import type { HapticsPlayer } from '@/audio/audio-player';
import type { HapticKind } from '@/audio/sound-policy';

/**
 * En Android se usa `performAndroidHapticsAsync` (el motor háptico del sistema, que respeta
 * el ajuste del teléfono); `impactAsync` ahí solo simula con el vibrador.
 */
function android(kind: HapticKind): Promise<void> {
  const { AndroidHaptics } = Haptics;
  const types = {
    light: AndroidHaptics.Keyboard_Tap,
    medium: AndroidHaptics.Context_Click,
    heavy: AndroidHaptics.Long_Press,
    // `Reject` existe recién desde Android 11 (API 30).
    reject: Number(Platform.Version) >= 30 ? AndroidHaptics.Reject : AndroidHaptics.Long_Press,
  };
  return Haptics.performAndroidHapticsAsync(types[kind]);
}

function ios(kind: HapticKind): Promise<void> {
  if (kind === 'reject') {
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }
  const styles = {
    light: Haptics.ImpactFeedbackStyle.Light,
    medium: Haptics.ImpactFeedbackStyle.Medium,
    heavy: Haptics.ImpactFeedbackStyle.Heavy,
  };
  return Haptics.impactAsync(styles[kind]);
}

export const expoHapticsPlayer: HapticsPlayer = {
  play(kind) {
    // Una vibración que falla no le importa a nadie.
    (Platform.OS === 'android' ? android(kind) : ios(kind)).catch(() => {});
  },
};
