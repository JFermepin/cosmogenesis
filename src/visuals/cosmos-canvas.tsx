import { memo, useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { Canvas, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { colors } from '@/theme';
import { reportError } from '@/store/report';
import { applyAutoMeasure } from '@/store/persistence';
import { useSettingsStore } from '@/store/settings-store';
import {
  createAutoMeasure,
  stepAutoMeasure,
  syncAutoMeasure,
  type AutoMeasure,
} from './auto-quality';
import {
  autoMeasurable,
  commitPicture,
  createCosmosRenderer,
  drewDeep,
  disposeRenderer,
  renderCosmos,
  takeFinaleFailure,
  type CosmosRenderer,
} from './cosmos/renderer';
import { displayPeriod } from './perf/frame-stats';
import { createMeter, stepMeter, type Meter } from './perf/scene-meter';
import { setMeterReport, useSceneMeter } from './perf/scene-meter-store';
import { PERF_BUDGET } from './perf-budget';
import { useRenderQuality } from './use-render-quality';
import type { EventQueue } from './visual-events';
import {
  cosmosLayout,
  introGate,
  renderConfig,
  revealState,
  sceneActors,
  sceneInput,
  uiShake,
  visualQueue,
} from './visual-bus';

const DISPLAY_SAMPLES = 30;

interface Loop {
  renderer: CosmosRenderer | null;
  samples: number[];
  displayMs: number;
  last: number;
  failed: boolean;
  shaking: boolean;
  /** Último cuadro dibujado (para medir el intervalo entre dibujos) y la medición del automático. */
  lastDrawn: number;
  auto: AutoMeasure;
  /** El medidor de escenas (build `perf`). */
  meter: Meter;
}

function lastQueuedId(queue: EventQueue): number {
  'worklet';
  const { items } = queue;
  return items.length === 0 ? 0 : items[items.length - 1].id;
}

function reportFailure(message: string): void {
  reportError('cosmos canvas failed', { error: message });
}

function reportFinaleFailure(): void {
  reportError('finale shader failed to compile', {});
}

/**
 * Canvas del cosmos detrás de las pestañas. Dibuja en el hilo de UI; React no se entera de los
 * frames. `active` = pestañas a la vista; además se pausa con la app en segundo plano. Si el
 * renderer falla, deja de dibujar (queda el último frame) y reporta una vez: nunca cierra la app.
 */
export const CosmosCanvas = memo(function CosmosCanvas({ active }: { active: boolean }) {
  useRenderQuality();
  const [empty] = useState<SkPicture>(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording();
    const paint = Skia.Paint();
    paint.setColor(Skia.Color(colors.background));
    canvas.drawPaint(paint);
    paint.dispose();
    return recorder.finishRecordingAsPicture();
  });
  const picture = useSharedValue<SkPicture>(empty);
  const loop = useSharedValue<Loop | null>(null);
  const stopped = useSharedValue(false);
  // Clave del medidor de escenas: 0 = apagado. La escribe el store, la lee el bucle.
  const meterKey = useSharedValue(0);
  useEffect(() => {
    meterKey.set(useSceneMeter.getState().key);
    return useSceneMeter.subscribe((s) => meterKey.set(s.key));
  }, [meterKey]);
  // Clave de reinicio del automático: sube al volver a elegirlo en Ajustes y la medición empieza de nuevo.
  const autoKey = useSharedValue(0);
  useEffect(() => {
    autoKey.set(useSettingsStore.getState().autoRestart);
    return useSettingsStore.subscribe((s) => autoKey.set(s.autoRestart));
  }, [autoKey]);

  const frame = useFrameCallback(({ timestamp }) => {
    'worklet';
    const layout = cosmosLayout.get();
    if (stopped.get() || layout.width === 0 || layout.height === 0) return;
    let state = loop.get();
    if (state === null) {
      state = {
        renderer: null,
        samples: [],
        displayMs: 1000 / 60,
        last: 0,
        failed: false,
        shaking: false,
        lastDrawn: 0,
        auto: createAutoMeasure(),
        meter: createMeter(),
      };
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
      const config = renderConfig.get();
      if (state.renderer === null)
        state.renderer = createCosmosRenderer(config.particles, lastQueuedId(visualQueue.get()));
      const input = sceneInput.get();
      const next = renderCosmos(
        state.renderer,
        timestamp,
        config,
        layout,
        input,
        sceneActors.get(),
        visualQueue.get(),
        state.displayMs,
        introGate.get(),
      );
      if (next === null) return;
      if (takeFinaleFailure(state.renderer)) scheduleOnRN(reportFinaleFailure);
      // El automático mide los intervalos entre cuadros dibujados de la escena de verdad (con el
      // medidor de escenas andando, la escena y el nivel son los del medidor: no cuenta).
      const metering = meterKey.get();
      state.auto = syncAutoMeasure(state.auto, autoKey.get());
      if (state.lastDrawn > 0) {
        const interval = timestamp - state.lastDrawn;
        const p95 = stepAutoMeasure(
          state.auto,
          interval,
          metering === 0 && !input.prologue && !input.dimmed && autoMeasurable(state.renderer),
          drewDeep(state.renderer),
        );
        if (p95 !== null) scheduleOnRN(applyAutoMeasure, p95);
        if (metering !== 0) {
          const report = stepMeter(
            state.meter,
            metering,
            timestamp,
            interval,
            drewDeep(state.renderer),
          );
          if (report !== null) scheduleOnRN(setMeterReport, report);
        }
      }
      state.lastDrawn = timestamp;
      const reveal = revealState.get();
      if (
        reveal.revealing !== state.renderer.revealing ||
        reveal.hintReady !== state.renderer.hintReady
      ) {
        revealState.set({
          revealing: state.renderer.revealing,
          hintReady: state.renderer.hintReady,
        });
      }
      picture.set(next);
      commitPicture(state.renderer, next);
      const s = state.renderer.shake;
      const moving = s.x !== 0 || s.y !== 0 || s.r !== 0;
      if (moving || state.shaking) uiShake.set({ x: s.x, y: s.y, r: s.r });
      state.shaking = moving;
    } catch (error) {
      state.failed = true;
      uiShake.set({ x: 0, y: 0, r: 0 });
      scheduleOnRN(reportFailure, String(error));
    }
  }, false);

  useEffect(() => {
    const update = () => {
      const state = AppState.currentState;
      const on = active && state !== 'background' && state !== 'inactive';
      frame.setActive(on);
      if (!on) uiShake.set({ x: 0, y: 0, r: 0 });
    };
    update();
    const subscription = AppState.addEventListener('change', update);
    return () => subscription.remove();
  }, [active, frame]);

  // Va después de useFrameCallback: al salir primero se frena el bucle y después se libera.
  useEffect(() => {
    stopped.set(false);
    return () => {
      scheduleOnUI(() => {
        'worklet';
        stopped.set(true);
        try {
          const state = loop.get();
          if (state?.renderer) disposeRenderer(state.renderer);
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
      opaque
      android={{ surfaceType: PERF_BUDGET.surface }}
      pointerEvents="none"
    >
      {content}
    </Canvas>
  );
});
