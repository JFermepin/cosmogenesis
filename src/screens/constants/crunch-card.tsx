import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { canBigCrunch, singularityGain } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { CrunchConfirm } from './crunch-confirm';

export function CrunchCard() {
  const { t } = useTranslation();
  const format = useFormat();
  const singularities = useGameStore((s) => format(s.game.prestige.singularities));
  const gain = useGameStore((s) => format(singularityGain(s.game)));
  const available = useGameStore((s) => canBigCrunch(s.game));
  const [confirming, setConfirming] = useState(false);

  return (
    <Card borderColor={colors.accent} style={styles.card}>
      <Text style={[type.number, styles.balance]} accessibilityRole="header">
        {t('constants.singularities', { value: singularities })}
      </Text>
      <Text style={[type.muted, styles.explain]}>{t('crunch.explain')}</Text>
      {available ? (
        <PixelButton
          ready
          onPress={() => setConfirming(true)}
          label={t('crunch.button', { value: gain })}
          accessibilityLabel={t('crunch.buttonA11y', { value: gain })}
          style={styles.button}
        />
      ) : (
        <Text style={[type.muted, styles.locked]}>{t('crunch.locked')}</Text>
      )}
      {confirming && <CrunchConfirm onClose={() => setConfirming(false)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, marginBottom: spacing.xl },
  balance: { textAlign: 'center' },
  explain: { marginTop: spacing.sm, textAlign: 'center' },
  button: { marginTop: spacing.lg },
  locked: { marginTop: spacing.lg, textAlign: 'center' },
});
