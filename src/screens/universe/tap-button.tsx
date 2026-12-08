import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tapValue } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

export function TapButton() {
  const { t } = useTranslation();
  const format = useFormat();
  const tap = useGameStore((s) => s.tap);
  const value = useGameStore((s) => format(tapValue(s.game)));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={tap}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={[type.heading, styles.title]}>{t('universe.tap')}</Text>
      <Text style={[type.number, styles.hint]}>{t('universe.tapHint', { value })}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.number,
    borderWidth: 2,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  title: {},
  hint: { fontSize: 19, marginTop: spacing.xs, fontVariant: ['tabular-nums'] },
});
