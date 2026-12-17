import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, cosmicMemory } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

/** "Memoria cósmica ×5": la era que se mira ya se superó en otro universo y produce más. */
export function MemoryTag() {
  const { t } = useTranslation();
  const format = useFormat();
  const era = useSelectedEra();
  const factor = useGameStore((s) => cosmicMemory(s.game, era));
  if (factor === 1) return null;
  const text = t('universe.memory', { value: format(D(factor)) });
  return (
    <Text
      style={[type.body, styles.tag]}
      accessibilityLabel={`${text}. ${t('universe.memoryHint')}`}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  tag: { color: colors.amount, marginBottom: spacing.sm },
});
