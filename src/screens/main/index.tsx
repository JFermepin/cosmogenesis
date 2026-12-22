import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { feedback } from '@/audio';
import { Hud } from '@/components/hud';
import { shouldContemplate } from '@/components/sheet/contemplate';
import { BottomSheet } from '@/components/sheet/bottom-sheet';
import { lower } from '@/components/sheet/sheet-model';
import { SettingsButton } from '@/components/settings-button';
import { FINAL_PROJECT } from '@/engine';
import { detonate } from '@/screens/prologue/detonate';
import { StudioLogo } from '@/screens/logo/studio-logo';
import { PrologueScreen } from '@/screens/prologue/prologue-screen';
import { useCrunchFall } from '@/screens/prologue/use-crunch-fall';
import { TimelineOverlay } from '@/screens/timeline/timeline-overlay';
import { CosmosZone } from '@/screens/universe/cosmos-zone';
import { useGameStore } from '@/store/game-store';
import { setLiveHandler } from '@/store/live-handler';
import { reportError } from '@/store/report';
import {
  contemplationBlocked,
  getLastInteractionAt,
  markInteraction,
  useUiStore,
} from '@/store/ui-store';
import { CosmosCanvas } from '@/visuals/cosmos-canvas';
import { CrtOverlay } from '@/visuals/crt-overlay';
import { FxLayer } from '@/visuals/fx/fx-layer';
import { useFxStore } from '@/visuals/fx/fx-store';
import { SkipLayer, skipGraceMs } from '@/visuals/fx/skip-layer';
import { useFirstViewLock } from '@/visuals/fx/use-first-view-lock';
import { TutorialOverlay } from '@/tutorial/tutorial-overlay';
import { useTutorial } from '@/tutorial/use-tutorial';
import { setCanvasFrame, setCosmosZone } from '@/visuals/layout-registry';
import { createAppLiveDeps } from '@/visuals/app-live-deps';
import { previewSpec } from '@/visuals/dev-previews';
import { createLiveHandler, playSequence } from '@/visuals/live-dispatch';
import type { LiveDeps } from '@/visuals/live-dispatch';
import { createScheduler } from '@/visuals/live-schedule';
import { createDirector } from '@/visuals/sequence/director';
import { getDirector, setDirector } from '@/visuals/sequence/instance';
import { PERF_ENABLED } from '@/visuals/perf/enabled';
import { SceneMeterHud } from '@/visuals/perf/scene-meter-hud';
import { stopSceneMeter } from '@/visuals/perf/scene-meter-store';
import {
  isTransitionKind,
  startTransitionPreview,
  stopTransitionPreview,
} from '@/visuals/transition-preview';
import { useCosmosHost } from '@/visuals/use-cosmos-host';
import { useIdentityPreviewRequest } from '@/visuals/use-identity-preview';
import { usePhenomenonPreview } from '@/visuals/use-phenomenon-preview';
import { emitVisual, uiShake } from '@/visuals/visual-bus';

/** Fundido del HUD y la hoja al empezar y terminar una secuencia. */
const CHROME_FADE_MS = 250;

/** Cada cuánto se mira si hace falta bajar la hoja (modo contemplar). */
const CONTEMPLATE_CHECK_MS = 1000;

/** El final dura más que el apagado de pantalla y nadie la toca: mientras está montado, no se apaga. */
function FinaleKeepAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

/**
 * La pantalla única (ruta `/`): el cosmos a pantalla completa, el HUD arriba y la hoja inferior con
 * las secciones. De atrás hacia adelante: canvas, toque del cosmos, HUD, hoja, línea de tiempo, efectos, CRT.
 * Aquí viven también el live handler y el modo contemplar.
 */
export function MainScreen() {
  const { t } = useTranslation();
  const pathname = usePathname();
  // Con Ajustes (u otra ruta) encima, el canvas no se ve: se pausa. La hoja translúcida ya cubre
  // el cosmos, así que el canvas nunca se atenúa.
  const active = pathname === '/';
  useCosmosHost(false, active);
  const { skip: skipTutorial } = useTutorial();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const reduceMotion = useReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const tRef = useRef(t);
  tRef.current = t;
  const liveDepsRef = useRef<LiveDeps | null>(null);
  // El live handler depende de que esta pantalla no se congele al abrir Ajustes (sin freezeOnBlur).
  useEffect(() => {
    const scheduler = createScheduler(reportError);
    const deps = createAppLiveDeps({
      // '/' ahora es toda la pantalla principal: "se está viendo el Universo" = estar en '/'.
      getPathname: () => pathnameRef.current,
      getT: () => tRef.current,
      reduceMotion: () => reduceMotionRef.current,
      isAppActive: () => AppState.currentState === 'active',
      emitVisual,
      feedback,
      schedule: scheduler.schedule,
      skipSequence: () => getDirector()?.skip(),
    });
    liveDepsRef.current = deps;
    setLiveHandler(createLiveHandler(deps));
    return () => {
      liveDepsRef.current = null;
      // Los pasos diferidos del handler viejo no deben correr con el nuevo.
      scheduler.clear();
      setLiveHandler(null);
    };
  }, []);

  // El director de secuencias (prólogo, transiciones de era). Su scheduler es propio: `clear`
  // cancela solo sus pasos y no los del live handler.
  useEffect(() => {
    const scheduler = createScheduler(reportError);
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: emitVisual,
      setSequence: (kind) => useUiStore.getState().setSequence(kind),
      lowerSheet: () => {
        const { sheet, setSheet } = useUiStore.getState();
        setSheet(lower(sheet));
      },
      reduceMotion: () => reduceMotionRef.current,
      report: reportError,
      onFinish: () => useFxStore.getState().hideTimeLabels(),
    });
    setDirector(director);
    return () => {
      // Cierra lo que corra: los cues pendientes (p. ej. encender el Big Bang) y `onEnd` no se pierden.
      director.skip();
      useFxStore.getState().hideTimeLabels();
      scheduler.clear();
      setDirector(null);
      useUiStore.getState().setSequence(null);
    };
  }, []);

  // Ajustes pide la vista previa de una transición; se reproduce al volver acá, con la misma spec (cues,
  // títulos, sonidos) que la compra real y sin tocar la partida. Fuera de desarrollo, solo el final.
  const devPreview = useUiStore((s) => s.devPreview);
  const logoPreview = useUiStore((s) => s.logoPreview);
  useEffect(() => {
    if (!__DEV__ && devPreview !== 'finale') return;
    if (devPreview === null || pathname !== '/') return;
    const kind = useUiStore.getState().takeDevPreview();
    markPreview();
    const director = getDirector();
    const deps = liveDepsRef.current;
    if (kind === 'detonation') {
      // Sin tocar la partida: en el prólogo de verdad no hace falta (y se descarta).
      if (useGameStore.getState().game.bigBangDone) detonate(true);
      return;
    }
    if (kind === 'crunch') {
      // Solo visual: sin crunch en la partida (no pasa al prólogo). En el prólogo no hay universo que contraer.
      if (!useGameStore.getState().game.bigBangDone) return;
      if (!reduceMotionRef.current) feedback.bigCrunch();
    }
    const spec = kind && previewSpec(kind, reduceMotionRef.current);
    if (!spec || !director || !deps) return;
    if (isTransitionKind(kind)) {
      // Si ya corría una secuencia (se volvió de Ajustes a mitad), se corta: su universo congelado no es el origen.
      director.skip();
      // Con las escenas de origen y destino de la transición, no las de la era del jugador.
      startTransitionPreview(kind, {
        play: () => playSequence(director, spec, deps),
        emit: emitVisual,
        originLife: useGameStore.getState().game.projects.includes(FINAL_PROJECT) ? 1 : 0,
      });
      return;
    }
    playSequence(director, spec, deps);
    // `markPreview` cambia en cada render pero solo marca un ref: no hace falta como dependencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devPreview, pathname]);

  // La vista previa de una transición no deja su escena forzada al salir de la pantalla.
  useEffect(() => stopTransitionPreview, []);
  useEffect(() => {
    if (pathname !== '/') stopTransitionPreview();
  }, [pathname]);

  // Solo desarrollo: vista previa de un fenómeno pedida desde Ajustes (no es una secuencia a
  // pantalla completa: no usa `markPreview`).
  usePhenomenonPreview(pathname);
  // Ídem para las mejoras con identidad: reemplaza la escena unos segundos y vuelve sola.
  useIdentityPreviewRequest(pathname);

  // Medidor de escenas: sin su HUD (otra ruta encima) no hay cómo cerrarlo, y dejaría la escena y la
  // calidad pisadas. Sin el medidor activo no hace nada.
  useEffect(() => {
    if (pathname !== '/') stopSceneMeter();
  }, [pathname]);
  // Modo contemplar: sin tocar nada un rato, la hoja baja sola. Cuentan los toques, las acciones
  // de accesibilidad (`markInteraction`) y volver a esta pantalla desde Ajustes.
  useEffect(() => {
    if (pathname === '/') markInteraction();
  }, [pathname]);
  useEffect(() => {
    const timer = setInterval(() => {
      // Con Ajustes u otra ruta encima los toques no llegan acá: no cuenta como estar sin tocar.
      if (pathnameRef.current !== '/') return;
      const state = useUiStore.getState();
      const { sheet, setSheet } = state;
      if (
        shouldContemplate(
          Date.now(),
          getLastInteractionAt(),
          contemplationBlocked(state),
          sheet.height,
        )
      ) {
        setSheet(lower(sheet));
      }
    }, CONTEMPLATE_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const hudBottom = useUiStore((s) => s.headerHeight);
  const [lowHeight, setLowHeight] = useState(0);
  const onLowHeight = useCallback((height: number) => setLowHeight(height), []);

  // Antes del Big Bang no hay HUD ni hoja ni zona de toque: solo el prólogo. Tras un Big Crunch el
  // canvas primero muestra la secuencia (el director baja la hoja y oculta la interfaz, como en las
  // transiciones de era) y recién después aparece el prólogo.
  const bigBangDone = useGameStore((s) => s.game.bigBangDone);
  const sequence = useUiStore((s) => s.sequence);
  const timelineOpen = useUiStore((s) => s.timelineOpen);
  // La primera vez de cada secuencia no se puede saltear; las vistas previas de desarrollo sí.
  const { skippable, markPreview } = useFirstViewLock(sequence, reduceMotion);
  const falling = useCrunchFall(bigBangDone, reduceMotion, sequence);
  const prologue = !bigBangDone && !falling;
  // Un toque al cosmos dibujaría su respuesta encima del crunch o del final. El salteo va aparte.
  const cosmosBlocked = falling || sequence === 'finale';

  // La "zona del cosmos" es lo que queda a la vista con la hoja baja: ahí se centra el cosmos.
  // En el prólogo la primera vez (todavía no se midió el HUD) es toda la pantalla.
  useEffect(() => {
    if (size.width === 0) return;
    if (hudBottom === null) {
      if (!prologue) return;
      rootRef.current?.measureInWindow((x, y, width, height) =>
        setCosmosZone({ x, y, width, height }),
      );
      return;
    }
    rootRef.current?.measureInWindow((x, y, width, height) =>
      setCosmosZone({
        x,
        y: y + hudBottom,
        width,
        height: Math.max(0, height - hudBottom - lowHeight),
      }),
    );
  }, [size, hudBottom, lowHeight, prologue]);

  // Durante una secuencia el HUD y la hoja se desvanecen y no reciben toques.
  const chrome = useSharedValue(1);
  useEffect(() => {
    const target = sequence === null ? 1 : 0;
    chrome.set(reduceMotion ? target : withTiming(target, { duration: CHROME_FADE_MS }));
  }, [sequence, reduceMotion, chrome]);
  const chromeStyle = useAnimatedStyle(() => ({ opacity: chrome.get() }));

  const shakeStyle = useAnimatedStyle(() => {
    const s = uiShake.get();
    return { transform: [{ translateX: s.x }, { translateY: s.y }, { rotate: `${s.r}deg` }] };
  });

  return (
    <View
      ref={rootRef}
      testID="main-root"
      collapsable={false}
      style={styles.root}
      // Captura todos los toques (no los consume) para saber cuándo fue el último.
      onTouchStart={markInteraction}
      onLayout={({ nativeEvent }) => {
        setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height });
        rootRef.current?.measureInWindow((x, y, width, height) =>
          setCanvasFrame({ x, y, width, height }),
        );
      }}
    >
      <CosmosCanvas active={active} />
      {sequence === 'finale' && <FinaleKeepAwake />}
      <Animated.View style={[styles.root, shakeStyle]}>
        {prologue ? (
          <>
            <PrologueScreen />
            {/* Lo único de la interfaz que queda en el prólogo. */}
            <View style={styles.settings} pointerEvents="box-none">
              <SettingsButton />
            </View>
          </>
        ) : (
          <>
            {/* Durante el crunch (`falling`) y el final la zona del cosmos no responde a toques. */}
            <View
              testID="main-cosmos"
              style={StyleSheet.absoluteFill}
              pointerEvents={cosmosBlocked ? 'none' : 'box-none'}
              // Android ignora `accessibilityViewIsModal`: con la línea de tiempo encima se oculta a mano.
              importantForAccessibility={
                cosmosBlocked || timelineOpen ? 'no-hide-descendants' : 'auto'
              }
              accessibilityElementsHidden={cosmosBlocked || timelineOpen}
            >
              <CosmosZone />
            </View>
            <Animated.View
              testID="main-chrome"
              style={[StyleSheet.absoluteFill, chromeStyle]}
              pointerEvents={sequence === null && !falling ? 'box-none' : 'none'}
              // Con la línea de tiempo encima, TalkBack no debe llegar al HUD ni a la hoja.
              importantForAccessibility={
                sequence === null && !falling && !timelineOpen ? 'auto' : 'no-hide-descendants'
              }
              accessibilityElementsHidden={sequence !== null || falling || timelineOpen}
            >
              <Hud />
              {hudBottom !== null && (
                <BottomSheet
                  rootHeight={size.height}
                  hudBottom={hudBottom}
                  onLowHeight={onLowHeight}
                />
              )}
            </Animated.View>
          </>
        )}
      </Animated.View>
      {/* La línea de tiempo cubre la hoja y el HUD (y les quita los toques) pero queda bajo secuencias y efectos. */}
      <TimelineOverlay />
      {sequence !== null && skippable && (
        <SkipLayer graceMs={skipGraceMs(sequence, reduceMotion)} />
      )}
      {size.width > 0 && !prologue && (
        <TutorialOverlay
          width={size.width}
          height={size.height}
          onSkip={skipTutorial}
          hidden={timelineOpen}
        />
      )}
      <FxLayer />
      {size.width > 0 && <CrtOverlay width={size.width} height={size.height} />}
      {/* Solo en el build `perf`: el medidor de escenas, encima de todo. */}
      {PERF_ENABLED && pathname === '/' && <SceneMeterHud />}
      {/* Solo desarrollo: vista previa del logo (no toca la puerta del arranque en frío). */}
      {__DEV__ && logoPreview !== null && pathname === '/' && (
        <StudioLogo
          profile={logoPreview}
          onDone={() => useUiStore.getState().setLogoPreview(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Ajustes chico arriba a la derecha, bajo la barra de estado.
  settings: { position: 'absolute', top: 0, right: 0, paddingTop: 28 },
});
