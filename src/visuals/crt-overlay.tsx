import {
  Canvas,
  Group,
  LinearGradient,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { PixelRatio, StyleSheet, View } from 'react-native';

const CLEAR = 'rgba(0,0,0,0)';
const LINE = 'rgba(0,0,0,0.22)';
const EDGE = 'rgba(0,0,0,0.6)';

/**
 * Filtro CRT estático: líneas de barrido (1 de cada 3 dp) y viñeta. Se dibuja una sola vez; a
 * partir de ahí Android solo vuelve a componer su textura sobre la pantalla.
 */
export function CrtOverlay({ width, height }: { width: number; height: number }) {
  const density = PixelRatio.get();
  const periodPx = Math.round(3 * density);
  const period = periodPx / density;
  const line = Math.round(density) / periodPx;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, period)}
            colors={[LINE, LINE, CLEAR, CLEAR]}
            positions={[0, line, line, 1]}
            mode="repeat"
          />
        </Rect>
        {/* Elipse que llega justo a las esquinas. */}
        <Group
          transform={[
            { translateX: width / 2 },
            { translateY: height / 2 },
            { scaleX: (width / 2) * Math.SQRT2 },
            { scaleY: (height / 2) * Math.SQRT2 },
          ]}
        >
          <Rect x={-1} y={-1} width={2} height={2}>
            <RadialGradient c={vec(0, 0)} r={1} colors={[CLEAR, EDGE]} positions={[0.55, 1]} />
          </Rect>
        </Group>
      </Canvas>
    </View>
  );
}
