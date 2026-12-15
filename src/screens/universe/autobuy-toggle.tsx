import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { hasAutobuy } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

/** Interruptor de la autocompra de la era que se mira. Solo aparece si la era ya la compró. */
export function AutobuyToggle() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  const owned = useGameStore((s) => hasAutobuy(s.game, era));
  const on = useGameStore((s) => !s.game.prestige.autobuyOff.includes(era));
  if (!owned) return null;
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={type.body}>{t('universe.autobuy')}</Text>
        <Text style={type.muted}>{t('universe.autobuyNote')}</Text>
      </View>
      <Switch
        accessibilityLabel={t('universe.autobuyA11y', { era: t(`era.${era}.name`) })}
        accessibilityHint={t('universe.autobuyHint')}
        value={on}
        onValueChange={(next) => useGameStore.getState().setAutobuy(era, next)}
        trackColor={{ false: colors.accentDisabled, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Zona de toque mínima de 48 dp para el interruptor.
    minHeight: 48,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  text: { flexShrink: 1 },
});
