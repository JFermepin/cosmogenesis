import { PixelRatio, View, type ColorValue } from 'react-native';

export interface Run {
  x: number;
  y: number;
  length: number;
}

/** Tramos horizontales de celdas '#': una vista por tramo en vez de una por celda. */
export function runsOf(grid: readonly string[]): Run[] {
  const runs: Run[] = [];
  grid.forEach((row, y) => {
    let start = -1;
    for (let x = 0; x <= row.length; x++) {
      const filled = row[x] === '#';
      if (filled && start < 0) start = x;
      if (!filled && start >= 0) {
        runs.push({ x: start, y, length: x - start });
        start = -1;
      }
    }
  });
  return runs;
}

/**
 * Ícono pixel art. La celda se redondea a píxeles físicos enteros: así no hay celdas de
 * distinto ancho ni bordes borrosos.
 */
export function PixelIcon({
  grid,
  color,
  size,
  testID,
}: {
  grid: readonly string[];
  color: ColorValue;
  size: number;
  testID?: string;
}) {
  const density = PixelRatio.get();
  const cellPx = Math.max(1, Math.floor((size * density) / grid.length));
  const cell = cellPx / density;
  const side = cell * grid.length;
  return (
    <View
      testID={testID}
      style={{ width: side, height: side }}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {runsOf(grid).map((run) => (
        <View
          key={`${run.x},${run.y}`}
          style={{
            position: 'absolute',
            left: run.x * cell,
            top: run.y * cell,
            width: run.length * cell,
            height: cell,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
