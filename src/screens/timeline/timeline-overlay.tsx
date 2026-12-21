import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
/**
 * Capa base pareja (55 %) y, encima, un degradado que la lleva al 85 % abajo: 1 - (1 - 0,55)(1 - a) = 0,85
 * da a = 2/3. Si el degradado no se dibujara, el velo queda parejo y sigue capturando los toques.
 */
const VEIL_BASE = `rgba(7, 2, 15, ${VEIL_TOP})`;
const VEIL_GRADIENT_ALPHA = 1 - (1 - VEIL_BOTTOM) / (1 - VEIL_TOP);
const VEIL = `linear-gradient(to bottom, rgba(7, 2, 15, 0), rgba(7, 2, 15, ${VEIL_GRADIENT_ALPHA}))`;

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

/**
 * Lo que la ficha de la era actual dice de la próxima; nada en la última era. Se suscribe al juego
 * por su cuenta: es lo único de la capa que cambia con cada tick.
 */
function NextGoal() {
  const { t } = useTranslation();
  const format = useFormat();
  const game = useGameStore((s) => s.game);
  const goal = nextEraGoal(game);
  if (goal === null) return null;
  const { lockedBy, missing } = goal;
  const locked = lockedBy !== null || missing.length > 0;
  const text =
    lockedBy !== null
      ? t('nextEra.locked', { upgrade: t(`permanent.${lockedBy}.name`) })
      : missing.length > 0
        ? t('nextEra.missing', { list: missing.map((id) => t(`upgrade.${id}.name`)).join(', ') })
        : t('timeline.next', {
            target: format(goal.target, 'ceil'),
            resource: t(`resource.${goal.resource}`),
            current: format(goal.current, 'floor'),
          });
  const ratio = goal.current.div(goal.target).max(0).min(1).toNumber();
  return (
    <View style={styles.goal}>
      <Text style={type.muted}>{text}</Text>
      {!locked && (
        <View style={styles.track}>
          <View testID="timeline-progress" style={[styles.fill, { width: `${ratio * 100}%` }]} />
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

const Page = memo(function Page({
  page,
  width,
  last,
}: {
  page: TimelinePage;
  width: number;
  last: boolean;
}) {
  const { t } = useTranslation();
  const first = page.key === 'bigBang';
  const { name, time } = pageTexts(t, page);
  const summary = page.discovered
    ? t(`timeline.${page.key}.summary`)
    : t('timeline.unknownSummary');
  const current = page.state === 'current';
  return (
    <View style={[styles.page, { width }]}>
      {/* Un solo elemento para lectores de pantalla; la barra de progreso queda aparte, abajo. */}
      <View
        accessible
        accessibilityLabel={t('timeline.pageA11y', { name, time, summary })}
        style={styles.group}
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
      </View>
      <View
        testID={`timeline-card-${page.key}`}
        style={[styles.card, { borderColor: current ? colors.accent : colors.border }]}
      >
        {/* La etiqueta de arriba ya lo dice. */}
        <Text style={type.muted} importantForAccessibility="no" accessibilityElementsHidden>
          {summary}
        </Text>
        {current && <NextGoal />}
      </View>
    </View>
  );
});

/** Clave de página para la lista. */
const keyOf = (page: TimelinePage) => page.key;

/**
 * Las páginas, estables mientras no cambien las eras abiertas ni la más lejana alcanzada (lo único que
 * lee `timelinePages`): `game` cambia en cada tick y no se selecciona acá. Mismo truco que el título.
 */
function usePages(): TimelinePage[] {
  const key = useGameStore(
    (s) => `${s.game.unlocked.eras.join(',')}|${s.game.prestige.furthestEra}`,
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => timelinePages(useGameStore.getState().game), [key]);
}

/** Contenido de la capa: solo existe mientras está abierta, así `initialScrollIndex` es siempre la era actual de ese momento. */
function TimelineContent() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const pages = usePages();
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
      const index = Math.round(event.nativeEvent.contentOffset.x / width);
      setVisible(Math.min(Math.max(index, 0), pages.length - 1));
    },
    [width, pages.length],
  );
  const dotLabel = useCallback(
    (page: TimelinePage) => {
      const { name, time } = pageTexts(t, page);
      return page.discovered
        ? t('timeline.dotA11y', { name })
        : t('timeline.dotA11yUnknown', { time });
    },
    [t],
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: width, offset: width * index, index }),
    [width],
  );
  const renderItem = useCallback(
    ({ item, index }: { item: TimelinePage; index: number }) => (
      <Page page={item} width={width} last={index === pages.length - 1} />
    ),
    [width, pages.length],
  );

  return (
    <View testID="timeline-root" collapsable={false} accessibilityViewIsModal style={styles.root}>
      {/* Velo: oscurece el cosmos (más denso abajo) y captura todos los toques. */}
      <View
        testID="timeline-veil"
        collapsable={false}
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: VEIL_BASE, experimental_backgroundImage: VEIL },
        ]}
      />
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('timeline.backA11y')}
          onPress={() => useUiStore.getState().setTimelineOpen(false)}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Text style={[type.button, styles.backText]}>{t('timeline.back')}</Text>
        </Pressable>
      </View>
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={keyOf}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={currentIndex}
        getItemLayout={getItemLayout}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={renderItem}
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
  page: { paddingTop: spacing.xl },
  group: { alignItems: 'center' },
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
