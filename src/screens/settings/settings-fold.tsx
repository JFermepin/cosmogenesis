import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '@/theme';

interface Props {
  title: string;
  /** `dev`: solo en Expo Go (`__DEV__`). `perf`: solo en la build de medición. */
  tag: 'dev' | 'perf';
  children: ReactNode;
}

// Etiquetas técnicas de desarrollo: a propósito no pasan por i18n.
const TAG_TEXT = { dev: 'DEV', perf: 'PERF' } as const;
const TAG_COLOR = { dev: colors.amount, perf: colors.number } as const;

/** Sección plegable de Herramientas: cerrada al montar. */
export function SettingsFold({ title, tag, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.fold}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.header}
      >
        <View style={styles.titleRow}>
          <Text style={type.body}>{title}</Text>
          <Text style={[type.muted, styles.tag, { backgroundColor: TAG_COLOR[tag] }]}>
            {TAG_TEXT[tag]}
          </Text>
        </View>
        <Text style={type.muted}>{expanded ? '▾' : '▸'}</Text>
      </Pressable>
      {expanded && <View style={styles.body}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  fold: {
    marginTop: spacing.sm,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  header: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  tag: {
    color: colors.background,
    borderRadius: 4,
    paddingHorizontal: 4,
  },
  body: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
});
