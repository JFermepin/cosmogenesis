import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, UPGRADES, canBuyUpgrade, type UpgradeId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function UpgradeRow({ id }: { id: UpgradeId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  const affordable = useGameStore((s) => canBuyUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyUpgrade);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{t(`upgrade.${id}.name`)}</Text>
      <Text style={styles.description}>{t(`upgrade.${id}.description`)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('upgrades.buyA11y', {
          name: t(`upgrade.${id}.name`),
          cost,
          resource,
        })}
        accessibilityState={{ disabled: !affordable }}
        disabled={!affordable}
        onPress={() => buy(id)}
        style={({ pressed }) => [
          styles.buy,
          !affordable && styles.buyDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.buyText, !affordable && styles.buyTextDisabled]}>
          {t('upgrades.buy', { cost, resource })}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  buy: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyTextDisabled: { color: colors.textMuted },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
