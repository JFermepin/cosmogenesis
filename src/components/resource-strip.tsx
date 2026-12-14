import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { ERA_RESOURCES, visibleResources, type EraId, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';
import { heroResource, stripResources } from './hud-model';
import { useResourceCounter } from './use-resource-counter';

/**
 * Los recursos de la era elegida en la hoja, salvo el héroe del HUD: una tira compacta. Con una era
 * anterior elegida (o ya pasada de era) entra también su recurso elemental.
 */
export function ResourceStrip({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) => {
      const visible = visibleResources(s.game);
      return stripResources(
        visible.filter((id) => ERA_RESOURCES[era].includes(id)),
        heroResource(s.game.unlocked.eras, visible),
      );
    }),
  );
  if (ids.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {ids.map((id) => (
        <StripItem key={id} id={id} />
      ))}
    </ScrollView>
  );
}

function StripItem({ id }: { id: ResourceId }) {
  const { t } = useTranslation();
  const { ref, bumpStyle, onLayout, name, amount, rate, a11yLabel } = useResourceCounter(id, {
    inSheet: true,
  });
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={[styles.item, bumpStyle]}
      accessible
      accessibilityLabel={a11yLabel}
    >
      <Text style={type.muted} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.amountBox}>
        <Text style={[type.number, styles.amount]} numberOfLines={1}>
          {amount}
        </Text>
      </View>
      <Text style={[type.muted, styles.rate]} numberOfLines={1}>
        {t('resourceBar.rate', { value: rate })}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  amountBox: { minWidth: 28 },
  rate: { fontSize: 15, fontVariant: ['tabular-nums'] },
  amount: { fontSize: 20, height: 22, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
});
