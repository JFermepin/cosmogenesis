import { memo, useEffect, useMemo, useState } from 'react';
import { AppState, PixelRatio, StyleSheet } from 'react-native';
import { Canvas, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { colors } from '@/theme';
import { reportError } from '@/store/report';
import { displayPeriod } from '../perf/frame-stats';
import { PERF_BUDGET } from '../perf-budget';
import { renderConfig } from '../visual-bus';
import {
  commitScene,
  createSceneRenderer,
  disposeSceneRenderer,
  renderScene,
  takeSceneFailure,
  type SceneRenderer,
  type SceneView,
} from './scene-renderer';
import type { UniverseSceneId } from './scenes';

const DISPLAY_SAMPLES = 30;

interface Loop {
  renderer: SceneRenderer | null;
  samples: number[];
  displayMs: number;
  last: number;
  failed: boolean;
}

function reportFailure(message: string): void {
  reportError('universe canvas failed', { error: message });
}

function reportSceneFailure(scene: UniverseSceneId): void {
  reportError('universe scene shader failed to compile', { scene });
}

/**
 * El canvas de "Mi universo": el cielo y la escena de la página a la vista. Dibuja en el hilo de UI y se
 * pausa con la app en segundo plano. La calidad la toma de `renderConfig`, que mantiene el canvas principal
 * (sigue montado). Si el renderer falla, deja de dibujar y reporta una vez: nunca cierra la app.
 */
export const UniverseCanvas = memo(function UniverseCanvas({
  scenes,
  pos,
  area,
  still,
  active,
}: {
  /** Una escena por página. */
  scenes: readonly UniverseSceneId[];
  pos: SharedValue<number>;
  /** Dónde va la escena, en dp desde la esquina del canvas. */
  area: SharedValue<SceneView['area']>;
  /** Movimiento reducido. */
  still: boolean;
  /** false con otra pantalla encima: deja de dibujar. */
  active: boolean;
}) {
  const [empty] = useState<SkPicture>(() => {
    const recorder = Skia.PictureRecorder();
    recorder.beginRecording().drawColor(Skia.Color(colors.background));
    return recorder.finishRecordingAsPicture();
  });
  const [density] = useState(() => PixelRatio.get());
  const picture = useSharedValue<SkPicture>(empty);
  const size = useSharedValue({ width: 0, height: 0 });
  const loop = useSharedValue<Loop | null>(null);
  const stopped = useSharedValue(false);
  const pages = useSharedValue(scenes);
  const quiet = useSharedValue(still);
  useEffect(() => {
    pages.set(scenes);
    quiet.set(still);
  }, [scenes, still, pages, quiet]);

  const frame = useFrameCallback(({ timestamp }) => {
    'worklet';
    const { width, height } = size.get();
    if (stopped.get() || width === 0 || height === 0) return;
    let state = loop.get();
    if (state === null) {
      state = { renderer: null, samples: [], displayMs: 1000 / 60, last: 0, failed: false };
      loop.set(state);
    }
    if (state.failed) return;
    if (state.last > 0) {
      const interval = timestamp - state.last;
      if (interval < 1000) state.samples.push(interval);
      if (state.samples.length >= DISPLAY_SAMPLES) {
        state.displayMs = displayPeriod(state.samples);
        state.samples.length = 0;
      }
    }
    state.last = timestamp;
    try {
      if (state.renderer === null) state.renderer = createSceneRenderer();
      const next = renderScene(state.renderer, timestamp, {
        scenes: pages.get(),
        pos: pos.get(),
        area: area.get(),
        width,
        height,
        density,
        config: renderConfig.get(),
        displayMs: state.displayMs,
        still: quiet.get(),
      });
      const broken = takeSceneFailure(state.renderer);
      if (broken !== null) scheduleOnRN(reportSceneFailure, broken);
      if (next === null) return;
      picture.set(next);
      commitScene(state.renderer, next);
    } catch (error) {
      state.failed = true;
      // Fondo liso: un cuadro congelado dejaría la escena vieja detrás del texto de otra era.
      picture.set(empty);
      scheduleOnRN(reportFailure, String(error));
    }
  }, false);

  useEffect(() => {
    const update = () => {
      const state = AppState.currentState;
      frame.setActive(active && state !== 'background' && state !== 'inactive');
    };
    update();
    const subscription = AppState.addEventListener('change', update);
    return () => subscription.remove();
  }, [frame, active]);

  // Va después de useFrameCallback: al salir primero se frena el bucle y después se libera.
  useEffect(() => {
    stopped.set(false);
    return () => {
      scheduleOnUI(() => {
        'worklet';
        stopped.set(true);
        try {
          const state = loop.get();
          if (state?.renderer) disposeSceneRenderer(state.renderer);
          loop.set(null);
        } catch {
          // El desmontaje nunca debe lanzar en el hilo de UI.
        }
      });
    };
  }, [loop, stopped]);

  const content = useMemo(() => <Picture picture={picture} />, [picture]);
  return (
    <Canvas
      style={StyleSheet.absoluteFill}
      onSize={size}
      opaque
      android={{ surfaceType: PERF_BUDGET.surface }}
      pointerEvents="none"
    >
      {content}
    </Canvas>
  );
});
