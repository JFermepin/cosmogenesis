import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { UniverseRecord } from '@/engine';
import { useDuration } from '@/hooks/use-duration';
import { useFormat } from '@/hooks/use-format';
import { colors, spacing, type } from '@/theme';
import type { UniverseList } from './model';

/** Un universo de la historia: cerrado (`item`) o el que está en curso (`current`). */
export function UniverseRow(
  props: { item: UniverseRecord } | { current: UniverseList['current'] },
) {
  const { t } = useTranslation();
  const format = useFormat();
  const duration = useDuration();
  const universe = 'item' in props ? props.item : props.current;
  const singularities = 'item' in props ? format(props.item.singularities) : null;
  const archetype =
    universe.archetype === null
      ? t('myUniverse.noArchetype')
      : t(`archetype.${universe.archetype}.name`);
  const time = duration(universe.seconds);
  const reached = t('myUniverse.reached', { era: t(`era.${universe.era}.name`) });
  const last =
    singularities === null
      ? t('myUniverse.ongoing')
      : t('myUniverse.singularitiesA11y', { amount: singularities });
  const label = [
    t('myUniverse.universeNumber', { number: universe.number }),
    archetype,
    time,
    reached,
    last,
  ].join(', ');
  return (
    <View testID="universe-row" accessible accessibilityLabel={label} style={styles.row}>
      <Text style={[type.muted, styles.number]}>{universe.number}</Text>
      <View style={styles.body}>
        <View style={styles.line}>
          <Text style={[type.muted, styles.name]}>{archetype}</Text>
          <Text style={type.muted}>{time}</Text>
        </View>
        <View style={styles.line}>
          <Text style={[type.muted, styles.reached]}>{reached}</Text>
          <Text style={type.muted}>
            {singularities === null ? t('myUniverse.ongoing') : `${singularities} ✦`}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceAlt,
  },
  number: { minWidth: 22, color: colors.amount },
  body: { flex: 1 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.text },
  reached: { flexShrink: 1 },
});
