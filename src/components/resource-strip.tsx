import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { ERA_RESOURCES, visibleResources, type EraId, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';
import { stripResources } from './hud-model';
import { useResourceCounter } from './use-resource-counter';

/** Los recursos de la era que no son el héroe: una tira compacta dentro de la hoja. */
export function ResourceStrip({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) =>
      stripResources(
        era,
        visibleResources(s.game).filter((id) => ERA_RESOURCES[era].includes(id)),
      ),
    ),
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
  const { ref, bumpStyle, onLayout, name, amount, a11yLabel } = useResourceCounter(id, {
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
  amount: { fontSize: 20, height: 22, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
});
