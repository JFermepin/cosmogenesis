import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { EraDots } from '@/components/era-dots';
import type { GameState } from '@/engine';
import { timelinePages, type TimelinePage } from '@/screens/timeline/timeline-model';
import { colors, fonts, hardShadow, spacing, type } from '@/theme';
import type { UniverseSceneId } from '@/visuals/universe/scenes';
import {
  dragTo,
  jumpPlan,
  sceneShift,
  settlePage,
  textOpacity,
  travelFrame,
} from '@/visuals/universe/travel';
import { UniverseCanvas } from '@/visuals/universe/universe-canvas';
import { FactsPanel } from './facts-panel';
import { HistoryPanel } from './history-panel';
import { SampleSource } from './sample-source';
import { useUniverseData } from './source';
import { MAX_FIXED_SCALE, SWITCH_MS, UniverseSwitch, type UniverseTab } from './switch';
import { useTapGuard } from './use-tap-guard';

const TRAVEL_MS = 320;
/** Lo que entra deslizándose el contenido al cambiar el interruptor. */
const SLIDE = 24;
/** El alto útil que se llevan el resto de las cosas: lo que sobra es de la escena. */
const REST_HEIGHT = 462;
/** Con la escala mínima, la escena más grande mide 174 dp. */
const STAGE_MIN = 174;
const STAGE_MAX = 348;

/** El alto de la zona de la escena: en pantallas chicas se achica antes que las tarjetas. */
export function stageHeight(usable: number): number {
  return Math.min(STAGE_MAX, Math.max(STAGE_MIN, Math.round(usable - REST_HEIGHT)));
}

/** Las páginas solo cambian con las eras abiertas y la más lejana alcanzada. */
function pagesKey(game: GameState): string {
  return `${game.unlocked.eras.join(',')}|${game.prestige.furthestEra}`;
}

/** Nombre y fecha de una página; las eras no descubiertas muestran "? ? ?" pero sí su fecha. */
function pageTexts(t: TFunction, page: TimelinePage): { name: string; time: string } {
  const { key } = page;
  if (key === 'bigBang')
    return { name: t('timeline.bigBang.name'), time: t('timeline.bigBang.time') };
  return {
    name: page.discovered ? t(`era.${key}.name`) : t('timeline.unknownName'),
    time: t(`era.${key}.time`),
  };
}

export function MyUniverseScreen() {
  return (
    <SampleSource>
      <MyUniverse />
    </SampleSource>
  );
}

/**
 * "Mi universo": una página por el Big Bang y por cada era, con su escena detrás. `pos` es la página con
 * decimales y manda en el hilo de UI; `page` es la que muestra el texto.
 */
function MyUniverse() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  // Con la lista completa encima, el canvas no tiene nada que dibujar.
  const covered = usePathname() !== '/my-universe';
  const pages = useUniverseData(pagesKey, timelinePages);
  const count = pages.length;
  const scenes = useMemo<UniverseSceneId[]>(
    () => pages.map((p) => (p.discovered ? p.key : 'unknown')),
    [pages],
  );
  const [initial] = useState(() => pages.findIndex((p) => p.state === 'current'));
  const [page, setPage] = useState(initial);
  const [tab, setTab] = useState<UniverseTab>('facts');

  const pos = useSharedValue(initial);
  const rendered = useSharedValue(initial);
  const area = useSharedValue({ x: 0, y: 0, width: 0, height: 0 });
  const start = useSharedValue(initial);
  const dragging = useSharedValue(false);
  const slide = useSharedValue(0);

  useLayoutEffect(() => {
    rendered.set(page);
  }, [page, rendered]);
  useAnimatedReaction(
    () => Math.min(count - 1, travelFrame(pos.get()).index),
    (now, before) => {
      if (now !== before) scheduleOnRN(setPage, now);
    },
  );

  const settle = (velocity: number) => {
    'worklet';
    dragging.set(false);
    const to = settlePage(start.get(), pos.get(), velocity, count);
    pos.set(still ? to : withTiming(to, { duration: TRAVEL_MS }));
  };
  const pan = usePanGesture({
    // Horizontal: un arrastre vertical es de las tarjetas.
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      // Tomada a mitad de una animación, sigue desde donde está.
      cancelAnimation(pos);
      start.set(pos.get());
      dragging.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      pos.set(dragTo(start.get(), event.translationX, width, count));
    },
    onDeactivate: (event) => {
      'worklet';
      settle(-event.velocityX / width);
    },
    // Si el gesto se corta sin soltar bien, igual termina en una página entera.
    onFinalize: () => {
      'worklet';
      if (dragging.get()) settle(0);
    },
  });

  const goTo = useCallback(
    (target: number) => {
      if (still) {
        pos.set(target);
        return;
      }
      const jump = jumpPlan(pos.get(), target);
      if (jump === null) {
        pos.set(withTiming(target, { duration: TRAVEL_MS }));
        return;
      }
      // Lejos: no se recorren las páginas del medio. El salto se hace con la escena invisible.
      const half = TRAVEL_MS / 2;
      pos.set(
        withSequence(
          withTiming(jump.leave, { duration: half, easing: Easing.in(Easing.quad) }),
          withTiming(jump.arrive, { duration: 0 }),
          withTiming(target, { duration: half, easing: Easing.out(Easing.quad) }),
        ),
      );
    },
    [still, pos],
  );

  const changeTab = (next: UniverseTab) => {
    if (next === tab) return;
    setTab(next);
    if (still) return;
    slide.set(next === 'history' ? SLIDE : -SLIDE);
    slide.set(withTiming(0, { duration: SWITCH_MS }));
  };

  const textStyle = useAnimatedStyle(() => ({ opacity: textOpacity(pos.get(), rendered.get()) }));
  // El "?" es parte de la niebla: la acompaña mientras se arrastra.
  const markStyle = useAnimatedStyle(() => ({
    opacity: textOpacity(pos.get(), rendered.get()),
    transform: [{ translateX: sceneShift(pos.get(), area.get().width) }],
  }));
  const goBack = useTapGuard(() => router.back());
  const slideStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.abs(slide.get()) / SLIDE,
    transform: [{ translateX: slide.get() }],
  }));

  const dotLabel = useCallback(
    (item: TimelinePage) => {
      const { name, time } = pageTexts(t, item);
      return item.discovered
        ? t('timeline.dotA11y', { name })
        : t('timeline.dotA11yUnknown', { time });
    },
    [t],
  );
  const onStageLayout = useCallback(
    ({ nativeEvent }: LayoutChangeEvent) => {
      const { x, y, width: w, height: h } = nativeEvent.layout;
      area.set({ x, y, width: w, height: h });
    },
    [area],
  );

  const current = pages[page];
  const { name, time } = pageTexts(t, current);

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false} style={styles.root}>
        <UniverseCanvas scenes={scenes} pos={pos} area={area} still={still} active={!covered} />
        <View style={[styles.head, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('timeline.backA11y')}
            onPress={goBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Text style={[type.button, styles.muted]} maxFontSizeMultiplier={MAX_FIXED_SCALE}>
              {t('timeline.back')}
            </Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            style={[type.heading, styles.title]}
            maxFontSizeMultiplier={MAX_FIXED_SCALE}
          >
            {t('myUniverse.title')}
          </Text>
          <View style={styles.back} />
        </View>
        {/* Hijo directo de la raíz: su `layout` está en las coordenadas del canvas. */}
        <View
          testID="my-universe-stage"
          collapsable={false}
          onLayout={onStageLayout}
          style={[styles.stage, { height: stageHeight(height - insets.top - insets.bottom) }]}
        >
          {!current.discovered && (
            <Animated.View style={markStyle}>
              <Text
                style={styles.unknown}
                allowFontScaling={false}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                ?
              </Text>
            </Animated.View>
          )}
        </View>
        <Animated.View style={[styles.text, textStyle]}>
          <View accessible style={styles.name}>
            <Text
              style={[type.muted, styles.centered, hardShadow]}
              maxFontSizeMultiplier={MAX_FIXED_SCALE}
            >
              {time}
            </Text>
            <Text style={[type.title, styles.centered]} maxFontSizeMultiplier={MAX_FIXED_SCALE}>
              {name}
            </Text>
          </View>
          {current.discovered ? (
            <>
              <UniverseSwitch value={tab} onChange={changeTab} />
              <ScrollView
                // Otra era u otro lado: la lista nueva arranca arriba.
                key={`${current.key}-${tab}`}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.cards}
              >
                <Animated.View style={slideStyle}>
                  {tab === 'facts' ? (
                    <FactsPanel page={current.key} />
                  ) : (
                    <HistoryPanel page={current.key} />
                  )}
                </Animated.View>
              </ScrollView>
            </>
          ) : (
            <Text style={[type.body, styles.centered, styles.lead, hardShadow]}>
              {t('timeline.unknownSummary')}
            </Text>
          )}
        </Animated.View>
        <View style={[styles.dots, { paddingBottom: insets.bottom }]}>
          <EraDots pages={pages} size="large" selected={page} onSelect={goTo} labelFor={dotLabel} />
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  back: { minWidth: 80, minHeight: 48, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  muted: { color: colors.textMuted },
  title: { flex: 1, textAlign: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  unknown: { fontFamily: fonts.pixel, fontSize: 76, color: colors.textMuted, ...hardShadow },
  text: { flex: 1 },
  name: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  centered: { textAlign: 'center' },
  lead: { paddingHorizontal: spacing.lg },
  cards: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  dots: { alignItems: 'center' },
});
