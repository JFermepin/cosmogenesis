import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, type } from '@/theme';

export interface ChipOption<K extends string> {
  key: K;
  label: string;
}

interface ChipGroupProps<K extends string> {
  options: readonly ChipOption<K>[];
  selected: K;
  onSelect: (key: K) => void;
}

export function ChipGroup<K extends string>({ options, selected, onSelect }: ChipGroupProps<K>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
    >
      {options.map((option) => {
        const active = option.key === selected;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onSelect(option.key)}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[type.body, styles.label, active && styles.labelActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: spacing.sm },
  chip: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accentShadow },
  pressed: { opacity: 0.8 },
  label: { color: colors.textMuted },
  labelActive: {
    color: colors.text,
    textShadowColor: colors.accentShadow,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0.1,
  },
});
