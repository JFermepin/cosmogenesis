import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCK_ICON } from '@/components/lock-icon';
import { PixelIcon } from '@/components/pixel-icon';
import { colors, radius, spacing, type } from '@/theme';

/** Constantes antes de la era Estelar: una tarjeta con el candado y qué falta, sin spoilers. */
export function ConstantsLocked() {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <PixelIcon grid={LOCK_ICON} color={colors.textMuted} size={36} />
        <Text style={[type.body, styles.text]}>
          {t('constants.locked', { era: t('era.stellar.name') })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.md },
  card: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.tabInactive,
  },
  text: { textAlign: 'center' },
});
