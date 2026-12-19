import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameState } from '@/engine';
import { EraDots } from '@/components/era-dots';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { nextEraGoal, timelinePages, type TimelinePage } from './timeline-model';

const NODE = 36;
const NODE_CURRENT = 44;
const LINE = 3;
const DASH = 8;
const DASH_GAP = 6;
/** Cuántas rayitas hacen falta para llenar medio ancho de pantalla. */
const DASH_COUNT = 30;
/** Opacidad del velo arriba y abajo (spec: más denso abajo). */
const VEIL_TOP = 0.55;
const VEIL_BOTTOM = 0.85;
const VEIL = `linear-gradient(to bottom, rgba(7, 2, 15, ${VEIL_TOP}), rgba(7, 2, 15, ${VEIL_BOTTOM}))`;

/** Una mitad de línea: sólida (`textMuted`) o punteada (`border`). */
function Segment({
  side,
  pageKey,
  dashed,
}: {
  side: 'left' | 'right';
  pageKey: string;
  dashed: boolean;
}) {
  const place = side === 'left' ? styles.segmentLeft : styles.segmentRight;
  if (!dashed) {
    return (
      <View
        testID={`timeline-line-${side}-${pageKey}`}
        style={[styles.segment, place, { backgroundColor: colors.textMuted }]}
      />
    );
  }
  return (
    <View
      testID={`timeline-dash-${side}-${pageKey}`}
      style={[styles.segment, place, styles.dashes]}
    >
      {Array.from({ length: DASH_COUNT }, (_, i) => (
        <View key={i} style={styles.dash} />
      ))}
    </View>
  );
}

function Node({ page }: { page: TimelinePage }) {
  const bigBang = page.key === 'bigBang';
  if (bigBang) {
    return <View style={[styles.node, styles.nodeBigBang]} />;
  }
  if (!page.discovered) {
    return (
      <View style={[styles.node, styles.nodeFuture]}>
        <Text style={[type.heading, styles.nodeMark]}>?</Text>
      </View>
    );
  }
  if (page.state === 'current') return <View style={[styles.node, styles.nodeCurrent]} />;
  return <View style={[styles.node, styles.nodePast]} />;
}

interface GoalView {
  text: string;
  /** 0..1; null cuando la próxima era está bloqueada por una permanente (no hay barra). */
  ratio: number | null;
}

/** Lo que la ficha de la era actual dice de la próxima; null en la última era. */
function useGoalView(game: GameState): GoalView | null {
  const { t } = useTranslation();
  const format = useFormat();
  const goal = nextEraGoal(game);
  if (goal === null) return null;
  if (goal.lockedBy !== null) {
    return {
      text: t('nextEra.locked', { upgrade: t(`permanent.${goal.lockedBy}.name`) }),
      ratio: null,
    };
  }
  return {
    text: t('timeline.next', {
      target: format(goal.target, 'ceil'),
      resource: t(`resource.${goal.resource}`),
      current: format(goal.current, 'floor'),
    }),
    ratio: goal.current.div(goal.target).max(0).min(1).toNumber(),
  };
}

function NextGoal({ goal }: { goal: GoalView }) {
  return (
    <View style={styles.goal}>
      <Text style={type.muted}>{goal.text}</Text>
      {goal.ratio !== null && (
        <View style={styles.track}>
          <View
            testID="timeline-progress"
            style={[styles.fill, { width: `${goal.ratio * 100}%` }]}
          />
        </View>
      )}
    </View>
  );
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

function Page({
  page,
  width,
  last,
  goal,
}: {
  page: TimelinePage;
  width: number;
  last: boolean;
  goal: GoalView | null;
}) {
  const { t } = useTranslation();
  const first = page.key === 'bigBang';
  const { name, time } = pageTexts(t, page);
  const summary = page.discovered
    ? t(`timeline.${page.key}.summary`)
    : t('timeline.unknownSummary');
  const current = page.state === 'current';
  return (
    <View
      style={[styles.page, { width }]}
      accessible
      accessibilityLabel={
        goal === null
          ? t('timeline.pageA11y', { name, time, summary })
          : `${t('timeline.pageA11y', { name, time, summary })} ${goal.text}`
      }
    >
      <Text style={[type.muted, styles.when]}>{time}</Text>
      <View style={styles.rail}>
        {!first && <Segment side="left" pageKey={page.key} dashed={page.state === 'future'} />}
        {!last && <Segment side="right" pageKey={page.key} dashed={page.state !== 'past'} />}
        <Node page={page} />
      </View>
      <Text
        style={[type.heading, styles.name, !page.discovered && { color: colors.textMuted }]}
        numberOfLines={2}
      >
        {name}
      </Text>
      <View
        testID={`timeline-card-${page.key}`}
        style={[styles.card, { borderColor: current ? colors.accent : colors.border }]}
      >
        <Text style={type.muted}>{summary}</Text>
        {current && goal !== null && <NextGoal goal={goal} />}
      </View>
    </View>
  );
}

/** Contenido de la capa: solo existe mientras está abierta, así `initialScrollIndex` es siempre la era actual de ese momento. */
function TimelineContent() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const game = useGameStore((s) => s.game);
  const pages = useMemo(() => timelinePages(game), [game]);
  const goal = useGoalView(game);
  const currentIndex = pages.findIndex((p) => p.state === 'current');
  const listRef = useRef<FlatList<TimelinePage>>(null);
  const [visible, setVisible] = useState(currentIndex);

  const goTo = useCallback(
    (index: number) => {
      setVisible(index);
      listRef.current?.scrollToIndex({ index, animated: !reduceMotion });
    },
    [reduceMotion],
  );
  const onScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setVisible(Math.round(event.nativeEvent.contentOffset.x / width));
    },
    [width],
  );
  const dotLabel = useCallback(
    (page: TimelinePage) => t('timeline.dotA11y', { name: pageTexts(t, page).name }),
    [t],
  );

  return (
    <View style={styles.root}>
      {/* Velo: oscurece el cosmos (más denso abajo) y captura todos los toques. */}
      <View
        testID="timeline-veil"
        style={[StyleSheet.absoluteFill, { experimental_backgroundImage: VEIL }]}
      />
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('timeline.back')}
          onPress={() => useUiStore.getState().setTimelineOpen(false)}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Text style={[type.button, styles.backText]}>{t('timeline.back')}</Text>
        </Pressable>
      </View>
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(page) => page.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={currentIndex}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={({ item, index }) => (
          <Page page={item} width={width} last={index === pages.length - 1} goal={goal} />
        )}
        style={styles.list}
      />
      <View style={[styles.dots, { paddingBottom: insets.bottom + spacing.lg }]}>
        <EraDots
          pages={pages}
          size="large"
          selected={visible}
          onSelect={goTo}
          labelFor={dotLabel}
        />
      </View>
    </View>
  );
}

/**
 * La línea de tiempo: una capa a pantalla completa, de la hoja y el HUD hacia adelante, que muestra el
 * Big Bang y las ocho eras en una cinta paginada. Se abre desde el título de la era (`timelineOpen`).
 * Se cierra con "Atrás", con el atrás de Android, al empezar una secuencia o al salir de la pantalla
 * principal: nunca deja la hoja ni el cosmos sin toques.
 */
export function TimelineOverlay() {
  const open = useUiStore((s) => s.timelineOpen);
  const sequence = useUiStore((s) => s.sequence);
  const pathname = usePathname();
  const mustClose = sequence !== null || pathname !== '/';

  useEffect(() => {
    if (open && mustClose) useUiStore.getState().setTimelineOpen(false);
  }, [open, mustClose]);

  // Se registra al abrir, después del de la hoja, y Android llama primero al último registrado.
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      useUiStore.getState().setTimelineOpen(false);
      return true;
    });
    return () => subscription.remove();
  }, [open]);

  if (!open || mustClose) return null;
  return <TimelineContent />;
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill },
  top: { paddingHorizontal: spacing.md },
  back: {
    minHeight: 48,
    minWidth: 48,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  backText: { color: colors.textMuted },
  pressed: { opacity: 0.6 },
  list: { flex: 1 },
  page: { paddingTop: spacing.xl, alignItems: 'center' },
  when: { textAlign: 'center', paddingHorizontal: spacing.lg },
  rail: { width: '100%', height: NODE_CURRENT, justifyContent: 'center', alignItems: 'center' },
  segment: { position: 'absolute', top: (NODE_CURRENT - LINE) / 2, height: LINE, width: '50%' },
  segmentLeft: { left: 0 },
  segmentRight: { right: 0 },
  dashes: { flexDirection: 'row', gap: DASH_GAP, overflow: 'hidden' },
  dash: { width: DASH, height: LINE, backgroundColor: colors.border },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    borderColor: colors.shadow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodePast: { backgroundColor: colors.textMuted },
  nodeBigBang: { backgroundColor: colors.text, boxShadow: `0px 0px 20px ${colors.text}` },
  nodeCurrent: {
    width: NODE_CURRENT,
    height: NODE_CURRENT,
    borderRadius: NODE_CURRENT / 2,
    backgroundColor: colors.accent,
    boxShadow: `0px 0px 18px ${colors.accent}`,
  },
  nodeFuture: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  nodeMark: { color: colors.textMuted, fontFamily: fonts.pixel },
  name: { textAlign: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.lg },
  card: {
    alignSelf: 'stretch',
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderRadius: radius.md,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
  },
  goal: { marginTop: spacing.md },
  track: {
    height: 6,
    marginTop: spacing.sm,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  fill: { height: '100%', backgroundColor: colors.accent },
  dots: { alignItems: 'center' },
});
