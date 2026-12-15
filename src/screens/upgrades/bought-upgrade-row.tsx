import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { UPGRADES, type UpgradeId } from '@/engine';
import { CHECK_ICON } from '@/components/check-icon';
import { PixelIcon } from '@/components/pixel-icon';
import { useFormat } from '@/hooks/use-format';
import { effectText } from '@/screens/effect-text';
import { colors, radius, spacing, type } from '@/theme';

/** Mejora ya comprada: tarjeta compacta, sin botón ni costo, con tilde y lo que hace. */
export function BoughtUpgradeRow({ id }: { id: UpgradeId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const name = t(`upgrade.${id}.name`);
  const description = t(`upgrade.${id}.description`, effectText(UPGRADES[id].effect, format));
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={t('upgrades.boughtA11y', { name, description })}
    >
      <PixelIcon grid={CHECK_ICON} color={colors.good} size={18} testID={`check-${id}`} />
      <View style={styles.text}>
        <Text style={type.heading}>{name}</Text>
        <Text style={type.muted}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Más chica y plana que las disponibles (sin sombra ni bamboleo): se distingue de un vistazo.
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.good,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  text: { flex: 1 },
});
