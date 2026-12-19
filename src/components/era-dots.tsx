import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { TimelinePage } from '@/screens/timeline/timeline-model';
import { colors, spacing } from '@/theme';

/** Diámetro (dp) del puntito normal y del de la era actual, según el tamaño de la fila. */
const DOT = { small: { normal: 7, current: 10 }, large: { normal: 9, current: 13 } } as const;
const RING = 2;

const DOT_COLOR = {
  past: colors.textMuted,
  current: colors.accent,
  future: colors.border,
} as const;

/**
 * Fila de puntitos, uno por página: pasadas en `textMuted`, la actual en `accent` y más grande, las
 * futuras en `border`. Todos con un aro oscuro de 2 dp. Es decorativa: el botón que la contiene
 * ya lleva la etiqueta de accesibilidad.
 */
export function EraDots({
  pages,
  size,
  selected,
  onSelect,
  labelFor,
}: {
  pages: TimelinePage[];
  size: 'small' | 'large';
  /** Solo con `onSelect`: índice de la página visible, marcada con un aro blanco. */
  selected?: number;
  /** Con esto los puntitos dejan de ser decorativos: cada uno es un botón que salta a su página. */
  onSelect?: (index: number) => void;
  /** Etiqueta de accesibilidad de cada puntito (solo con `onSelect`). */
  labelFor?: (page: TimelinePage) => string;
}) {
  const dims = DOT[size];
  const { width: windowWidth } = useWindowDimensions();
  // Lo más ancho que entra en la pantalla (con el margen a los lados), hasta los 48 dp.
  const hitWidth = Math.min(
    HIT_MAX_WIDTH,
    Math.floor((windowWidth - 2 * spacing.md) / Math.max(1, pages.length)),
  );
  const interactive = onSelect !== undefined;
  const dotStyle = (page: TimelinePage, marked: boolean) => {
    const diameter = page.state === 'current' ? dims.current : dims.normal;
    return {
      width: diameter,
      height: diameter,
      borderRadius: diameter / 2,
      backgroundColor: DOT_COLOR[page.state],
      borderWidth: RING,
      borderColor: colors.shadow,
      ...(marked ? { outlineWidth: RING, outlineColor: colors.text, outlineOffset: 2 } : null),
    };
  };
  if (!interactive) {
    return (
      <View
        style={styles.row}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {pages.map((page) => (
          <View key={page.key} testID={`era-dot-${page.key}`} style={dotStyle(page, false)} />
        ))}
      </View>
    );
  }
  return (
    <View style={[styles.row, styles.interactiveRow]}>
      {pages.map((page, index) => {
        const marked = index === selected;
        return (
          <Pressable
            key={page.key}
            testID={`era-dot-hit-${page.key}`}
            accessibilityRole="button"
            accessibilityLabel={labelFor?.(page)}
            accessibilityState={{ selected: marked }}
            onPress={() => onSelect(index)}
            style={[styles.hit, { width: hitWidth }]}
          >
            <View testID={`era-dot-${page.key}`} style={dotStyle(page, marked)} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Área táctil real de cada puntito (no `hitSlop`: TalkBack enfoca la caja de la vista). Ancho: hasta 48 dp, lo que entre. */
const HIT_HEIGHT = 48;
const HIT_MAX_WIDTH = 48;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  interactiveRow: { gap: 0 },
  hit: {
    height: HIT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
