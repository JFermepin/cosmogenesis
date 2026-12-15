import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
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
    // Toda la fila es el interruptor: un solo elemento para TalkBack y toda la fila como zona de toque.
    <Pressable
      style={styles.row}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t('universe.autobuyA11y', { era: t(`era.${era}.name`) })}
      accessibilityHint={t('universe.autobuyHint')}
      // Se mira el estado actual al tocar, no el del render.
      onPress={() => {
        const off = useGameStore.getState().game.prestige.autobuyOff.includes(era);
        useGameStore.getState().setAutobuy(era, off);
      }}
    >
      <View style={styles.text}>
        <Text style={type.body}>{t('universe.autobuy')}</Text>
        <Text style={type.muted}>{t('universe.autobuyNote')}</Text>
      </View>
      {/* Decorativo: la fila recibe los toques y habla por él (sin doble alternancia). */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Switch
          value={on}
          trackColor={{ false: colors.accentDisabled, true: colors.accent }}
          thumbColor={colors.text}
        />
      </View>
    </Pressable>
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
