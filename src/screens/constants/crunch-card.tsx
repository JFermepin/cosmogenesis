import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { canBigCrunch, singularityGain } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';
import { CrunchConfirm } from './crunch-confirm';

export function CrunchCard() {
  const { t } = useTranslation();
  const format = useFormat();
  const singularities = useGameStore((s) => format(s.game.prestige.singularities));
  const gain = useGameStore((s) => format(singularityGain(s.game)));
  const available = useGameStore((s) => canBigCrunch(s.game));
  const [confirming, setConfirming] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.balance} accessibilityRole="header">
        {t('constants.singularities', { value: singularities })}
      </Text>
      <Text style={styles.explain}>{t('crunch.explain')}</Text>
      {available ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('crunch.buttonA11y', { value: gain })}
          onPress={() => setConfirming(true)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{t('crunch.button', { value: gain })}</Text>
        </Pressable>
      ) : (
        <Text style={styles.locked}>{t('crunch.locked')}</Text>
      )}
      {confirming && <CrunchConfirm onClose={() => setConfirming(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  balance: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  explain: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm, textAlign: 'center' },
  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.lg,
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  locked: { color: colors.textMuted, marginTop: spacing.lg, textAlign: 'center' },
});
