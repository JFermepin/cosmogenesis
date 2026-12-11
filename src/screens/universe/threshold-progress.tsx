import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, THRESHOLD_FACTOR, nextThreshold, type GeneratorId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

/** Cuánto falta para el próximo umbral, de 0 a 1 (acotado; un umbral inválido da 0). */
export function thresholdFraction(owned: number, at: number): number {
  if (!Number.isFinite(owned) || !Number.isFinite(at) || at <= 0) return 0;
  return Math.min(1, Math.max(0, owned / at));
}

/**
 * Próximo bono de un generador y barra de avance (`unidades / umbral`). No muestra nada si ya
 * se alcanzaron todos los umbrales. La barra cambia de a saltos (una compra): sin animación.
 */
export function ThresholdProgress({ id }: { id: GeneratorId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const at = useGameStore((s) => nextThreshold(s.game, id));
  const owned = useGameStore((s) => s.game.generators[id].toNumber());
  if (at === null) return null;
  const factor = format(D(THRESHOLD_FACTOR));
  const atText = format(D(at));
  const fraction = thresholdFraction(owned, at);
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('generators.nextThresholdA11y', {
        at: atText,
        factor,
        owned: Math.min(owned, at),
      })}
      accessibilityValue={{ min: 0, max: at, now: Math.min(owned, at) }}
    >
      <Text style={type.muted} numberOfLines={1}>
        {t('generators.nextThreshold', { at: atText, factor })}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: spacing.xs },
  track: {
    height: 6,
    marginTop: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: 6, backgroundColor: colors.amount },
});
