import { PixelRatio, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { runsOf } from '@/components/pixel-icon';
import { colors } from '@/theme';
import { logoAnimU, logoLook } from './logo-model';

/** Vaso de precipitados con graduaciones: 11 × 12 celdas. */
const BEAKER = [
  '##.......##',
  '#.........#',
  '#.........#',
  '#......##.#',
  '#.........#',
  '#.........#',
  '#......##.#',
  '#.........#',
  '#.........#',
  '#......##.#',
  '#.........#',
  '.#########.',
] as const;
const COLS = BEAKER[0].length;
const ROWS = BEAKER.length;
/** El interior: columnas 1..9; el líquido llega hasta la fila 4 y se apoya en la fila 10. */
const INNER_COLS = COLS - 2;
const LIQUID_ROWS = 7;
const CELL_DP = 6;
const LIQUID = '#3fe0d0';
const SURFACE = '#c9fff7';
const BUBBLE_COUNT = 3;

/** Medidas del vaso: la celda se redondea a píxeles físicos enteros (sin bordes borrosos). */
export function beakerSize(): { cell: number; width: number; height: number } {
  const density = PixelRatio.get();
  const cell = Math.max(1, Math.floor(CELL_DP * density)) / density;
  return { cell, width: cell * COLS, height: cell * ROWS };
}

/**
 * El vaso del logo: el líquido sube hasta las graduaciones y le salen burbujas. `progress` es el
 * avance 0..1 del logo; con movimiento reducido (`still`) queda lleno y sin burbujas.
 */
export function LabBeaker({
  progress,
  outAt,
  still,
}: {
  progress: SharedValue<number>;
  outAt: number;
  still: boolean;
}) {
  const { cell, width, height } = beakerSize();
  const full = LIQUID_ROWS * cell;
  const look = () => {
    'worklet';
    return logoLook(still ? 0.6 + 0.1 : logoAnimU(progress.get(), outAt));
  };
  const liquidStyle = useAnimatedStyle(() => ({ height: full * look().liquid }));
  const bubbles = Array.from({ length: BUBBLE_COUNT }, (_, i) => i);
  return (
    <View
      style={{ width, height }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          styles.liquid,
          { left: cell, bottom: cell, width: INNER_COLS * cell, backgroundColor: LIQUID },
          liquidStyle,
        ]}
      >
        <View style={{ height: cell, backgroundColor: SURFACE }} />
      </Animated.View>
      {!still &&
        bubbles.map((i) => (
          <Bubble key={i} index={i} cell={cell} full={full} progress={progress} outAt={outAt} />
        ))}
      {runsOf(BEAKER).map((run) => (
        <View
          key={`${run.x},${run.y}`}
          style={{
            position: 'absolute',
            left: run.x * cell,
            top: run.y * cell,
            width: run.length * cell,
            height: cell,
            backgroundColor: colors.text,
          }}
        />
      ))}
    </View>
  );
}

/** Una burbuja sube por el líquido y se apaga al llegar arriba; cada una con su columna y su ritmo. */
function Bubble({
  index,
  cell,
  full,
  progress,
  outAt,
}: {
  index: number;
  cell: number;
  full: number;
  progress: SharedValue<number>;
  outAt: number;
}) {
  const column = 2 + index * 2;
  const style = useAnimatedStyle(() => {
    const look = logoLook(logoAnimU(progress.get(), outAt));
    // Cada burbuja vuelve a empezar a su ritmo; solo se ve con el vaso lleno.
    const phase = (look.bubbles * (5 + index) + index / BUBBLE_COUNT) % 1;
    const visible = look.liquid >= 1 ? Math.sin(Math.PI * phase) : 0;
    return { opacity: visible, transform: [{ translateY: -phase * (full - cell) }] };
  });
  return (
    <Animated.View
      style={[
        styles.bubble,
        { left: column * cell, bottom: cell, width: cell, height: cell },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  liquid: { position: 'absolute', overflow: 'hidden' },
  bubble: { position: 'absolute', backgroundColor: SURFACE },
});
