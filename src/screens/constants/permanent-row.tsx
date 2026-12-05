import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PERMANENT_UPGRADES, canBuyPermanentUpgrade, type PermanentUpgradeId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function PermanentRow({ id }: { id: PermanentUpgradeId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const owned = useGameStore((s) => s.game.prestige.permanentUpgrades.includes(id));
  const affordable = useGameStore((s) => canBuyPermanentUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyPermanentUpgrade);
  const name = t(`permanent.${id}.name`);
  const cost = format(D(PERMANENT_UPGRADES[id].cost), 'ceil');

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.description}>{t(`permanent.${id}.description`)}</Text>
      {owned ? (
        <Text style={styles.owned}>{t('constants.permanentOwned')}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('constants.permanentBuyA11y', { name, value: cost })}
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
            {t('constants.permanentBuy', { value: cost })}
          </Text>
        </Pressable>
      )}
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
  owned: { color: colors.accent, fontWeight: '700', marginTop: spacing.md, textAlign: 'center' },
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
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  buyTextDisabled: { color: colors.textMuted },
});
