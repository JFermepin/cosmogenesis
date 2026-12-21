import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useShallow } from 'zustand/react/shallow';
import { ERA_RESOURCES, visibleResources, type EraId, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';
import { heroResource, stripResources } from './hud-model';
import {
  PANEL_MARGIN,
  collapseProgress,
  foldProgress,
  sheetScrollY,
  useFoldMetrics,
} from './sheet/sheet-scroll';
import { clampStripOffset } from './strip-offset';
import { useResourceCounter } from './use-resource-counter';

/** Alto de la tira mientras no se midió (una ficha + el aire de arriba). */
const FALLBACK_STRIP_HEIGHT = 46;
/** Desde qué parte del progreso aparece la tira. */
const STRIP_FADE_START = 0.35;

/**
 * Los recursos de la era elegida en la hoja, salvo el héroe del HUD. En reposo, un recuadro con un
 * renglón por recurso; al desplazar la lista se pliega en una tira de fichas. Con una era anterior
 * elegida (o ya pasada de era) entra también su recurso elemental.
 */
export function ResourcePanel({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) => {
      const visible = visibleResources(s.game);
      return stripResources(
        visible.filter((id) => ERA_RESOURCES[era].includes(id)),
        heroResource(s.game.unlocked.eras, visible),
      );
    }),
  );
  const reduceMotion = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [boxHeight, setBoxHeight] = useState(0);
  const [stripHeight, setStripHeight] = useState(FALLBACK_STRIP_HEIGHT);
  const empty = ids.length === 0;
  // Sin recursos no hay recuadro: al volver, se vuelve a medir en vez de usar un alto viejo.
  useEffect(() => {
    if (empty) setBoxHeight(0);
  }, [empty]);

  // Cruzar la mitad del colapso avisa a JS: las anclas y la accesibilidad cambian de forma.
  useAnimatedReaction(
    () => collapseProgress(sheetScrollY.get()) >= 0.5,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setCollapsed, now);
    },
  );

  // El plegado es solo visual: en el layout el panel ocupa siempre el alto de la tira y el recuadro
  // flota sobre la lista. Si el alto animado moviera la lista bajo un dedo apoyado, Android leería ese
  // movimiento como arrastre en contra y el panel parpadearía entre recuadro y tira.
  const containerStyle = boxHeight > 0 ? { height: stripHeight } : undefined;
  const boxStyle = useAnimatedStyle(() => {
    const p = foldProgress(sheetScrollY.get(), reduceMotion);
    return {
      opacity: 1 - p,
      transform: [{ scaleY: 1 - 0.6 * p }],
    };
  });
  const stripStyle = useAnimatedStyle(() => {
    const p = foldProgress(sheetScrollY.get(), reduceMotion);
    const e = Math.min(1, Math.max(0, (p - STRIP_FADE_START) / (1 - STRIP_FADE_START)));
    return { opacity: e, transform: [{ translateY: 6 * (1 - e) }] };
  });

  // Las listas de abajo necesitan el alto de la tira para poder plegar la cabecera del todo.
  const publishStrip = useFoldMetrics((st) => st.setStripHeight);
  // Layout effect: la lista toma el relleno en este mismo commit y no un cuadro después.
  useLayoutEffect(() => {
    publishStrip(empty ? null : stripHeight);
    return () => publishStrip(null);
  }, [empty, stripHeight, publishStrip]);

  // La lista reserva arriba lo que el recuadro sobresale de la tira.
  const publishOverflow = useFoldMetrics((st) => st.setBoxOverflow);
  const overflow = empty || boxHeight === 0 ? 0 : Math.max(0, Math.ceil(boxHeight - stripHeight));
  useLayoutEffect(() => {
    publishOverflow(overflow);
    return () => publishOverflow(0);
  }, [overflow, publishOverflow]);

  if (ids.length === 0) return null;
  return (
    <Animated.View testID="resource-panel" style={[styles.container, containerStyle]}>
      <Animated.View
        testID="resource-box"
        style={[styles.box, boxHeight > 0 && styles.boxFloating, boxStyle]}
        onLayout={({ nativeEvent }) => setBoxHeight(nativeEvent.layout.height)}
        pointerEvents={collapsed ? 'none' : 'auto'}
        importantForAccessibility={collapsed ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={collapsed}
      >
        {ids.map((id) => (
          <BoxRow key={id} id={id} anchor={!collapsed} />
        ))}
      </Animated.View>
      <Animated.View
        testID="resource-strip"
        style={[styles.stripLayer, stripStyle]}
        onLayout={({ nativeEvent }) => setStripHeight(nativeEvent.layout.height)}
        pointerEvents={collapsed ? 'auto' : 'none'}
        importantForAccessibility={collapsed ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!collapsed}
      >
        <Strip key={era} ids={ids} anchor={collapsed} />
      </Animated.View>
    </Animated.View>
  );
}

/**
 * La tira horizontal. Nunca conserva un desplazamiento mayor que el que permite su contenido: el
 * `ScrollView` horizontal de Android no lo recorta cuando las fichas se achican (cambia la era o un
 * número pierde cifras). `key={era}` en el que la monta la hace arrancar en 0 al cambiar de era.
 */
function Strip({ ids, anchor }: { ids: ResourceId[]; anchor: boolean }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(0);
  const viewportWidth = useRef(0);
  const onContentSizeChange = useCallback((width: number) => {
    const clamped = clampStripOffset(scrollX.current, width, viewportWidth.current);
    if (clamped !== scrollX.current) {
      scrollX.current = clamped;
      ref.current?.scrollTo({ x: clamped, animated: false });
    }
  }, []);
  return (
    <ScrollView
      ref={ref}
      testID="resource-strip-scroll"
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        scrollX.current = nativeEvent.contentOffset.x;
      }}
      onLayout={({ nativeEvent }) => {
        viewportWidth.current = nativeEvent.layout.width;
      }}
      onContentSizeChange={onContentSizeChange}
    >
      {ids.map((id) => (
        <StripItem key={id} id={id} anchor={anchor} />
      ))}
    </ScrollView>
  );
}

function BoxRow({ id, anchor }: { id: ResourceId; anchor: boolean }) {
  const { t } = useTranslation();
  const { ref, bumpStyle, onLayout, name, amount, rate, a11yLabel } = useResourceCounter(id, {
    inSheet: true,
    anchor,
  });
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={[styles.boxRow, bumpStyle]}
      accessible
      accessibilityLabel={a11yLabel}
    >
      <Text style={[type.muted, styles.boxName]} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[type.number, styles.boxAmount]} numberOfLines={1}>
        {amount}
      </Text>
      <Text style={[type.muted, styles.boxRate, { color: colors.amount }]} numberOfLines={1}>
        {t('resourceBar.rate', { value: rate })}
      </Text>
    </Animated.View>
  );
}

function StripItem({ id, anchor }: { id: ResourceId; anchor: boolean }) {
  const { t } = useTranslation();
  const { ref, bumpStyle, onLayout, name, amount, rate, a11yLabel } = useResourceCounter(id, {
    inSheet: true,
    anchor,
  });
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={[styles.item, bumpStyle]}
      accessible
      accessibilityLabel={a11yLabel}
    >
      <Text style={type.muted} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.amountBox}>
        <Text style={[type.number, styles.amount]} numberOfLines={1}>
          {amount}
        </Text>
      </View>
      <Text style={[type.muted, styles.rate]} numberOfLines={1}>
        {t('resourceBar.rate', { value: rate })}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { marginHorizontal: spacing.md, marginVertical: PANEL_MARGIN },
  box: {
    backgroundColor: colors.scrim,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    transformOrigin: 'top',
  },
  // Ya medido, el recuadro flota sobre el contenedor (de alto fijo) y sobre el comienzo de la lista.
  boxFloating: { position: 'absolute', left: 0, right: 0, top: 0 },
  boxRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  boxName: { flex: 1 },
  boxAmount: { fontSize: 20, height: 24, fontVariant: ['tabular-nums'] },
  boxRate: { minWidth: 64, textAlign: 'right', fontSize: 15, fontVariant: ['tabular-nums'] },
  stripLayer: { position: 'absolute', left: 0, right: 0, top: 0 },
  row: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  amountBox: { minWidth: 28 },
  rate: { fontSize: 15, fontVariant: ['tabular-nums'] },
  amount: { fontSize: 20, height: 22, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
});
