import { memo, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useTranslation } from 'react-i18next';
import Animated, { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipGroup } from '@/components/chip-group';
import { CrtOverlay } from './crt-overlay';
import { PerfHud } from './perf-hud';
import type { SceneConfig, SceneLayout, SceneTap, SurfaceType } from './perf-renderer';
import { usePerfLoop } from './use-perf-loop';

const COSMOS_HEIGHT = 196;
const SURFACES: SurfaceType[] = ['TextureView', 'SurfaceView'];
const PIXEL_SIZES = [4, 6];
const BACKGROUND_FPS = [60, 30];
const PARTICLE_CAPS = [300, 200, 120];
const CARDS = ['fluctuation', 'quarkField', 'confinement'] as const;

const WOBBLE = {
  from: { transform: [{ rotate: '-0.7deg' }] },
  '50%': { transform: [{ rotate: '0.7deg' }] },
  to: { transform: [{ rotate: '-0.7deg' }] },
};

/**
 * Canvas de fondo, detrás de la interfaz, como lo usará el juego. En Android puede estar respaldado
 * por un SurfaceView (el camino más barato) o un TextureView (se anima junto con la pantalla).
 * El contenido va memoizado: cambiar de superficie no debe volver a grabar la escena, porque el
 * hilo de UI reemplaza y libera pictures todo el tiempo.
 */
const Background = memo(function Background({
  picture,
  surface,
}: {
  picture: SharedValue<SkPicture>;
  surface: SurfaceType;
}) {
  const content = useMemo(() => <Picture picture={picture} />, [picture]);
  return (
    <Canvas
      style={StyleSheet.absoluteFill}
      opaque
      android={{ surfaceType: surface }}
      pointerEvents="none"
    >
      {content}
    </Canvas>
  );
});

function Card({ id, index }: { id: (typeof CARDS)[number]; index: number }) {
  const { t } = useTranslation();
  return (
    <Animated.View
      style={[
        styles.card,
        {
          animationName: WOBBLE,
          animationDuration: '3s',
          animationDelay: `${-index}s`,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        },
      ]}
    >
      <View style={styles.cardInfo}>
        <Text style={styles.cardName} numberOfLines={1}>
          {t(`generator.${id}.name`)}
        </Text>
        <Text style={styles.cardAmount}>{t('perf.cardAmount', { value: 19 - index * 6 })}</Text>
        <Text style={styles.cardText} numberOfLines={1}>
          {t(`generator.${id}.description`)}
        </Text>
      </View>
      <View style={styles.buy}>
        <Text style={styles.buyText}>{t('perf.buy')}</Text>
      </View>
    </Animated.View>
  );
}

export function PerfScene() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Los 10 minutos de la prueba no deben cortarse por el apagado de pantalla.
  useKeepAwake();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [selected, setSelected] = useState<SceneConfig>({
    surface: 'TextureView',
    pixelDp: 4,
    bgFps: 60,
    particles: 300,
  });
  const config = useSharedValue(selected);
  const layout = useSharedValue<SceneLayout>({
    width: 0,
    height: 0,
    coreX: 0,
    coreY: 0,
    density: PixelRatio.get(),
  });
  const tap = useSharedValue<SceneTap>({ x: 0, y: 0, id: 0 });
  const resetId = useSharedValue(0);
  const { picture, report } = usePerfLoop({ config, layout, tap, resetId });

  // Desde React solo se ESCRIBE en los shared values: leerlos acá puede devolver un valor viejo,
  // porque la escritura llega al hilo de UI de forma asíncrona. Lo acumulado vive en refs.
  const box = useRef({ width: 0, height: 0, x: 0, y: 0, coreX: 0, coreY: 0 });
  const taps = useRef(0);
  const resets = useRef(0);

  const updateBox = (change: Partial<typeof box.current>) => {
    box.current = { ...box.current, ...change };
    const { width, height, coreX, coreY } = box.current;
    layout.set({ width, height, coreX, coreY, density: PixelRatio.get() });
  };

  const choose = (change: Partial<SceneConfig>) => {
    const next = { ...selected, ...change };
    setSelected(next);
    config.set(next);
  };

  return (
    <View
      style={styles.root}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setSize({ width, height });
        updateBox({ width, height });
      }}
    >
      <Background picture={picture} surface={selected.surface} />
      <View style={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View
          style={styles.cosmos}
          onLayout={({ nativeEvent }) => {
            const { x, y, width, height } = nativeEvent.layout;
            updateBox({ x, y, coreX: x + width / 2, coreY: y + height / 2 });
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('perf.tapArea')}
            style={StyleSheet.absoluteFill}
            onPressIn={({ nativeEvent }) =>
              tap.set({
                x: box.current.x + nativeEvent.locationX,
                y: box.current.y + nativeEvent.locationY,
                id: ++taps.current,
              })
            }
          />
          <View style={styles.hud} pointerEvents="none">
            <PerfHud report={report} config={selected} />
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          {CARDS.map((id, index) => (
            <Card key={id} id={id} index={index} />
          ))}
          <ChipGroup
            options={SURFACES.map((value) => ({
              key: value,
              label: t(`perf.surface.${value}`),
            }))}
            selected={selected.surface}
            accessibilityLabel={t('perf.surfaceA11y')}
            onSelect={(surface) => choose({ surface })}
          />
          <ChipGroup
            options={PIXEL_SIZES.map((value) => ({
              key: String(value),
              label: t('perf.pixelValue', { value }),
            }))}
            selected={String(selected.pixelDp)}
            accessibilityLabel={t('perf.pixelA11y')}
            onSelect={(key) => choose({ pixelDp: Number(key) })}
          />
          <ChipGroup
            options={BACKGROUND_FPS.map((value) => ({
              key: String(value),
              label: t('perf.fpsValue', { value }),
            }))}
            selected={String(selected.bgFps)}
            accessibilityLabel={t('perf.fpsA11y')}
            onSelect={(key) => choose({ bgFps: Number(key) })}
          />
          <ChipGroup
            options={PARTICLE_CAPS.map((value) => ({
              key: String(value),
              label: t('perf.particlesValue', { value }),
            }))}
            selected={String(selected.particles)}
            accessibilityLabel={t('perf.particlesA11y')}
            onSelect={(key) => choose({ particles: Number(key) })}
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={styles.action}
              onPress={() => resetId.set(++resets.current)}
            >
              <Text style={styles.buyText}>{t('perf.reset')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={styles.action}
              onPress={() => router.back()}
            >
              <Text style={styles.buyText}>{t('perf.close')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
      {size.width > 0 && <CrtOverlay width={size.width} height={size.height} />}
    </View>
  );
}

const hardShadow = {
  textShadowColor: '#07020f',
  textShadowOffset: { width: 2, height: 2 },
  textShadowRadius: 0.1,
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
  cosmos: { height: COSMOS_HEIGHT },
  hud: { position: 'absolute', top: 4, left: 8, right: 8 },
  list: { padding: 12, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: '#1c0b33e6',
    borderWidth: 2,
    borderColor: '#7a3ea0',
    borderRadius: 7,
    boxShadow: '0px 4px 0px #07020f',
  },
  cardInfo: { flex: 1 },
  cardName: { color: '#ffffff', fontSize: 16, fontWeight: '700', ...hardShadow },
  cardAmount: { color: '#3fe0d0', fontSize: 14, ...hardShadow },
  cardText: { color: '#b79ad6', fontSize: 12 },
  buy: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: '#ff4f9a',
    boxShadow: '0px 3px 0px #9c1f5a',
  },
  buyText: { color: '#ffffff', fontWeight: '700', ...hardShadow },
  actions: { flexDirection: 'row', gap: 12 },
  action: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: '#4f2a6e',
  },
});
