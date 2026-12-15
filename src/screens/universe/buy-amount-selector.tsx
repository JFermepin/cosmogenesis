import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { hasAutobuy } from '@/engine';
import { useBuyAmount } from '@/hooks/use-buy-amount';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { BUY_AMOUNTS, useUiStore, type BuyAmount } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';

const LABEL = { 1: 'one', 10: 'ten', max: 'max' } as const;

/** Selector ×1 / ×10 / ×máx: afecta a todos los botones de generador. */
export function BuyAmountSelector() {
  const { t } = useTranslation();
  const { amount, locked } = useBuyAmount();
  const setAmount = useUiStore((s) => s.setBuyAmount);
  const era = useSelectedEra();
  // Con la autocompra prendida las filas no tienen botón de compra: el selector no sirve.
  const auto = useGameStore(
    (s) => hasAutobuy(s.game, era) && !s.game.prestige.autobuyOff.includes(era),
  );
  // Durante el tutorial se compra de a uno: el selector aparece al terminarlo.
  if (locked || auto) return null;
  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('universe.buyAmount.label')}
    >
      {BUY_AMOUNTS.map((option: BuyAmount) => {
        const selected = option === amount;
        return (
          <Pressable
            key={String(option)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(`universe.buyAmount.${LABEL[option]}A11y`)}
            onPress={() => setAmount(option)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[type.body, selected && styles.selectedText]}>
              {t(`universe.buyAmount.${LABEL[option]}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  option: {
    flex: 1,
    // Zona de toque mínima de 48 dp.
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.accentShadow },
  selectedText: { color: colors.text },
});
