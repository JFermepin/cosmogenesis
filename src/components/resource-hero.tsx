import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated from 'react-native-reanimated';
import type { ResourceId } from '@/engine';
import { colors, spacing, type } from '@/theme';
import { useResourceCounter } from './use-resource-counter';

/**
 * El recurso principal de la era, en grande y siempre a la vista. No captura toques: pasan al
 * cosmos.
 */
export function ResourceHero({ id }: { id: ResourceId }) {
  const { t } = useTranslation();
  const { ref, bumpStyle, onLayout, name, amount, rate, a11yLabel } = useResourceCounter(id, {
    tutorial: true,
  });
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      pointerEvents="none"
      style={[styles.hero, bumpStyle]}
      accessible
      accessibilityLabel={a11yLabel}
    >
      <Text style={[type.number, styles.amount]} numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </Text>
      <View style={styles.line}>
        <Text style={type.muted} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[type.number, styles.rate]} numberOfLines={1}>
          {t('resourceBar.rate', { value: rate })}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: { alignSelf: 'flex-start', maxWidth: '100%' },
  // Alto fijo: con `adjustsFontSizeToFit` el alto de la línea sigue al tamaño de letra y el bloque
  // saltaría con cada dígito nuevo (Jersey 10 mide 1,07 em de alto de línea: 44 -> 47).
  amount: { fontSize: 44, height: 47, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  rate: { fontSize: 18, color: colors.number, fontVariant: ['tabular-nums'] },
});
