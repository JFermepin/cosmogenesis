import { useEffect, useState } from 'react';
import { Skia, type SkPicture } from '@shopify/react-native-skia';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import {
  addFrame,
  createStats,
  displayPeriod,
  passes,
  percentile,
  slowPercent,
  type FrameStats,
} from './frame-stats';
import {
  commitPicture,
  createRenderer,
  disposeRenderer,
  renderScene,
  type Renderer,
  type SceneConfig,
  type SceneLayout,
  type SceneTap,
} from './perf-renderer';

export interface PerfReport {
  /** p50 a `slow`: intervalos entre frames dibujados de la escena. Es lo que decide. */
  p50: number;
  p95: number;
  p99: number;
  slowPercent: number;
  slow: number;
  frames: number;
  passed: boolean;
  /** Intervalos entre vsyncs del hilo de UI (donde se mueven las tarjetas). Informativo. */
  uiP95: number;
  uiSlowPercent: number;
  displayHz: number;
  pauses: number;
  totalMs: number;
  lowWidth: number;
  lowHeight: number;
  error: string | null;
}

export const EMPTY_REPORT: PerfReport = {
  p50: 0,
  p95: 0,
  p99: 0,
  slowPercent: 0,
  slow: 0,
  frames: 0,
  passed: false,
  uiP95: 0,
  uiSlowPercent: 0,
  displayHz: 0,
  pauses: 0,
  totalMs: 0,
  lowWidth: 0,
  lowHeight: 0,
  error: null,
};

/** Los primeros instantes tras reiniciar (compilar el shader, crear la superficie) no cuentan. */
const WARMUP_MS = 500;
const REPORT_EVERY_MS = 1000;
/** Cada cuántos vsyncs se vuelve a estimar la frecuencia de la pantalla. */
const DISPLAY_SAMPLES = 30;

interface Loop {
  renderer: Renderer | null;
  scene: FrameStats;
  ui: FrameStats;
  samples: number[];
  displayMs: number;
  key: string;
  last: number;
  lastRender: number;
  countFrom: number;
  nextReport: number;
  failed: boolean;
}

export interface PerfLoopInputs {
  config: SharedValue<SceneConfig>;
  layout: SharedValue<SceneLayout>;
  tap: SharedValue<SceneTap>;
  resetId: SharedValue<number>;
}

/** Bucle de dibujo y medición en el hilo de UI. React solo se entera por `report`, 1 vez/s. */
export function usePerfLoop({ config, layout, tap, resetId }: PerfLoopInputs) {
  const [emptyPicture] = useState<SkPicture>(() => {
    const recorder = Skia.PictureRecorder();
    recorder.beginRecording();
    return recorder.finishRecordingAsPicture();
  });
  const picture = useSharedValue<SkPicture>(emptyPicture);
  const report = useSharedValue<PerfReport>(EMPTY_REPORT);
  const loop = useSharedValue<Loop | null>(null);
  const stopped = useSharedValue(false);

  useFrameCallback(({ timestamp }) => {
    'worklet';
    const size = layout.get();
    if (stopped.get() || size.width === 0 || size.coreY === 0) return;
    let state = loop.get();
    if (state === null) {
      state = {
        renderer: null,
        scene: createStats(),
        ui: createStats(),
        samples: [],
        displayMs: 1000 / 60,
        key: '',
        last: 0,
        lastRender: 0,
        countFrom: 0,
        nextReport: 0,
        failed: false,
      };
      loop.set(state);
    }
    if (state.failed) return;

    const current = config.get();
    const key = `${current.surface}/${current.pixelDp}/${current.bgFps}/${current.particles}/${resetId.get()}`;
    if (key !== state.key) {
      state.key = key;
      state.scene = createStats();
      state.ui = createStats();
      state.countFrom = timestamp + WARMUP_MS;
      state.nextReport = 0;
    }
    const counting = timestamp >= state.countFrom;
    if (state.last > 0) {
      const interval = timestamp - state.last;
      if (counting) addFrame(state.ui, interval);
      if (interval < REPORT_EVERY_MS) state.samples.push(interval);
      if (state.samples.length >= DISPLAY_SAMPLES) {
        state.displayMs = displayPeriod(state.samples);
        state.samples.length = 0;
      }
    }
    state.last = timestamp;

    // Un error en el hilo de UI cerraría la app: mejor mostrarlo en el HUD.
    try {
      if (state.renderer === null) state.renderer = createRenderer();
      const next = renderScene(
        state.renderer,
        timestamp,
        current,
        size,
        tap.get(),
        state.displayMs,
      );
      if (next !== null) {
        if (counting && state.lastRender > 0) {
          addFrame(state.scene, timestamp - state.lastRender);
        }
        state.lastRender = timestamp;
        picture.set(next);
        commitPicture(state.renderer, next);
      }
    } catch (error) {
      state.failed = true;
      report.set({ ...EMPTY_REPORT, error: String(error) });
      return;
    }

    if (timestamp >= state.nextReport) {
      state.nextReport = timestamp + REPORT_EVERY_MS;
      const stats = state.scene;
      report.set({
        p50: percentile(stats, 50),
        p95: percentile(stats, 95),
        p99: percentile(stats, 99),
        slowPercent: slowPercent(stats),
        slow: stats.slow,
        frames: stats.frames,
        passed: passes(stats),
        uiP95: percentile(state.ui, 95),
        uiSlowPercent: slowPercent(state.ui),
        displayHz: Math.round(1000 / state.displayMs),
        pauses: state.ui.pauses,
        totalMs: state.ui.totalMs,
        lowWidth: state.renderer.lowWidth,
        lowHeight: state.renderer.lowHeight,
        error: null,
      });
    }
  });

  // Va después de useFrameCallback: al salir primero se frena el bucle y después se libera.
  useEffect(() => {
    stopped.set(false);
    return () => {
      scheduleOnUI(() => {
        'worklet';
        stopped.set(true);
        const state = loop.get();
        if (state?.renderer) disposeRenderer(state.renderer);
        loop.set(null);
      });
    };
  }, [loop, stopped]);

  return { picture, report };
}
