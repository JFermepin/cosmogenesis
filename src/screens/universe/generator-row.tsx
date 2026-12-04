import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  GENERATORS,
  canBuyGenerator,
  generatorCost,
  productionPerSecond,
  type GeneratorId,
} from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function GeneratorRow({ id }: { id: GeneratorId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = GENERATORS[id];
  const owned = useGameStore((s) => format(s.game.generators[id]));
  const rate = useGameStore((s) => format(productionPerSecond(s.game, id)));
  const cost = useGameStore((s) => format(generatorCost(s.game, id), 'ceil'));
  const affordable = useGameStore((s) => canBuyGenerator(s.game, id));
  const buy = useGameStore((s) => s.buyGenerator);

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.name}>{t(`generator.${id}.name`)}</Text>
        <Text style={styles.owned}>{t('generators.owned', { value: owned })}</Text>
      </View>
      <Text style={styles.description}>{t(`generator.${id}.description`)}</Text>
      <Text style={styles.rate}>
        {t('generators.rate', {
          value: rate,
          resource: t(`resource.${def.produces.resource}`),
        })}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('generators.buyA11y', {
          name: t(`generator.${id}.name`),
          cost,
          resource: t(`resource.${def.cost.resource}`),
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
          {t('generators.buy', {
            cost,
            resource: t(`resource.${def.cost.resource}`),
          })}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  owned: {
    marginLeft: spacing.sm,
    color: colors.accent,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  rate: {
    color: colors.text,
    fontSize: 13,
    marginTop: spacing.sm,
    fontVariant: ['tabular-nums'],
  },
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
  buyText: {
    color: colors.background,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
