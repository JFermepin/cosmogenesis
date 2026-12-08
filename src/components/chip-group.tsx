import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, type } from '@/theme';

export interface ChipOption<K extends string> {
  key: K;
  label: string;
}

interface ChipGroupProps<K extends string> {
  options: readonly ChipOption<K>[];
  selected: K;
  onSelect: (key: K) => void;
  accessibilityLabel: string;
}

export function ChipGroup<K extends string>({
  options,
  selected,
  onSelect,
  accessibilityLabel,
}: ChipGroupProps<K>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef(new Map<K, number>());
  const initialScrollDone = useRef(false);
  useEffect(() => {
    const x = offsets.current.get(selected);
    if (x !== undefined)
      scroll.current?.scrollTo({ x: Math.max(0, x - spacing.md), animated: true });
  }, [selected]);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const active = option.key === selected;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onLayout={({ nativeEvent }) => {
              const { x } = nativeEvent.layout;
              offsets.current.set(option.key, x);
              // Al montar, el efecto corre antes de que haya medidas: el primer layout del
              // chip elegido hace el scroll inicial, sin animar.
              if (option.key === selected && !initialScrollDone.current) {
                initialScrollDone.current = true;
                scroll.current?.scrollTo({ x: Math.max(0, x - spacing.md), animated: false });
              }
            }}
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
