import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import {
  ERA_RESOURCES,
  resourceRatePerSecond,
  visibleResources,
  type EraId,
  type ResourceId,
} from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

/** Recursos visibles de la era, en orden de contenido (la Era estelar usa dos filas). */
export function ResourceBar({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) => visibleResources(s.game).filter((id) => ERA_RESOURCES[era].includes(id))),
  );
  return (
    <View style={styles.bar}>
      {ids.map((id) => (
        <ResourceItem key={id} id={id} />
      ))}
    </View>
  );
}

function ResourceItem({ id }: { id: ResourceId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const amount = useGameStore((s) => format(s.game.resources[id]));
  const rate = useGameStore((s) => format(resourceRatePerSecond(s.game, id)));
  const name = t(`resource.${id}`);
  return (
    <View
      style={styles.item}
      accessible
      accessibilityLabel={t('resourceBar.a11y', { resource: name, amount, rate })}
    >
      <Text style={styles.label}>{name}</Text>
      <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </Text>
      <Text style={styles.rate}>{t('resourceBar.rate', { value: rate })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    padding: spacing.md,
  },
  item: {
    flexGrow: 1,
    flexBasis: '30%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  label: { color: colors.textMuted, fontSize: 12 },
  amount: { color: colors.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  rate: { color: colors.textMuted, fontSize: 11, fontVariant: ['tabular-nums'] },
});
