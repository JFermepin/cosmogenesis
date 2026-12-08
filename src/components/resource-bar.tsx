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
import { colors, radius, spacing, type } from '@/theme';

/** Recursos visibles de la era, en orden de contenido, siempre en una sola fila. */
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
      <Text style={type.muted} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[type.number, styles.amount]} numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </Text>
      <Text style={[type.muted, styles.rate]}>{t('resourceBar.rate', { value: rate })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  item: {
    flexGrow: 1,
    flexBasis: 0,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  amount: { fontVariant: ['tabular-nums'] },
  rate: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
