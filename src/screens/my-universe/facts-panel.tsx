import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TimelineKey } from '@/screens/timeline/timeline-model';
import { colors, radius, spacing, type } from '@/theme';

/** La tarjeta de "Mi universo". */
export function Box({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.box}>
      {title !== undefined && <Text style={type.body}>{title}</Text>}
      {children}
    </View>
  );
}

/** "Cómo era": dos datos en tarjetas, un tercero en un renglón (no en el Big Bang) y "¿Sabías que…?". */
export const FactsPanel = memo(function FactsPanel({ page }: { page: TimelineKey }) {
  const { t } = useTranslation();
  const fact = (slot: 'a' | 'b', part: 'value' | 'label') =>
    t(`myUniverse.facts.${page}.${slot}.${part}`);
  return (
    <>
      <View style={styles.tiles}>
        {(['a', 'b'] as const).map((slot) => (
          <View key={slot} accessible style={[styles.box, styles.tile]}>
            <Text style={[type.body, styles.value]}>{fact(slot, 'value')}</Text>
            <Text style={type.muted}>{fact(slot, 'label')}</Text>
          </View>
        ))}
      </View>
      {page !== 'bigBang' && (
        <View testID="my-universe-fact-c" accessible style={[styles.box, styles.line]}>
          <Text style={[type.muted, styles.label]}>{t(`myUniverse.facts.${page}.c.label`)}</Text>
          <Text style={[type.muted, styles.value]}>{t(`myUniverse.facts.${page}.c.value`)}</Text>
        </View>
      )}
      <Box title={t('myUniverse.didYouKnow')}>
        <Text style={type.muted}>{t(`myUniverse.facts.${page}.trivia`)}</Text>
      </Box>
    </>
  );
});

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
  },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1 },
  value: { color: colors.number },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  label: { flexShrink: 1 },
});
