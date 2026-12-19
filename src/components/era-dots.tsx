import { StyleSheet, View } from 'react-native';
import type { TimelinePage } from '@/screens/timeline/timeline-model';
import { colors } from '@/theme';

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
export function EraDots({ pages, size }: { pages: TimelinePage[]; size: 'small' | 'large' }) {
  const dims = DOT[size];
  return (
    <View
      style={styles.row}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {pages.map((page) => {
        const diameter = page.state === 'current' ? dims.current : dims.normal;
        return (
          <View
            key={page.key}
            testID={`era-dot-${page.key}`}
            style={{
              width: diameter,
              height: diameter,
              borderRadius: diameter / 2,
              backgroundColor: DOT_COLOR[page.state],
              borderWidth: RING,
              borderColor: colors.shadow,
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
