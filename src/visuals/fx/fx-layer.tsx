import { memo, useEffect, useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { ResourceId } from '@/engine';
import { colors, fonts } from '@/theme';
import { cosmosZoneTop } from '../layout-registry';
import type { Point } from '../visual-events';
import { CosmicClock } from './cosmic-clock';
import { useFxStore, type FxItem } from './fx-store';
import { TimeLabel } from './time-label';
import { TITLE_MS } from './title-timing';

type Of<K extends FxItem['kind']> = Extract<FxItem, { kind: K }>;

function finish(id: number): void {
  useFxStore.getState().remove(id);
}

function finishTrail(id: number, resource: ResourceId): void {
  const store = useFxStore.getState();
  // Si el ítem ya no está (cupo liberado antes), el contador no salta dos veces.
  if (!store.items.some((item) => item.id === id)) return;
  store.remove(id);
  store.bump(resource);
}

function landProjectile(id: number): void {
  useFxStore.getState().land(id);
}

/**
 * Textos, proyectiles y títulos sobre las pestañas, y el destello. Comparte origen con el canvas.
 * Cada ítem anima al montarse y se saca solo al terminar.
 */
export function FxLayer() {
  const items = useFxStore((s) => s.items);
  const cosmicClock = useFxStore((s) => s.cosmicClock);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {items.map((item) => {
        switch (item.kind) {
          case 'float':
            return <FloatFx key={item.id} item={item} />;
          case 'projectile':
            return <ProjectileFx key={item.id} item={item} />;
          case 'title':
            return <TitleFx key={item.id} item={item} />;
          case 'trail':
            return <TrailFx key={item.id} item={item} />;
        }
      })}
      <TimeLabelFx />
      {cosmicClock && <CosmicClock />}
      <FlashFx />
    </View>
  );
}

const FloatFx = memo(function FloatFx({ item }: { item: Of<'float'> }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(0);
  const { id, size, tone } = item;
  const spin = useMemo(() => (Math.random() - 0.5) * 16, []);
  const gain = tone === 'gain';

  useEffect(() => {
    const duration = reduceMotion ? 600 : gain ? 950 : 800;
    p.set(
      withTiming(1, { duration, easing: gain ? Easing.out(Easing.quad) : Easing.linear }, () => {
        'worklet';
        scheduleOnRN(finish, id);
      }),
    );
  }, [p, id, gain, reduceMotion]);

  const style = useAnimatedStyle(() => {
    const t = p.get();
    if (reduceMotion) return { opacity: 1 - t };
    if (!gain) {
      return {
        opacity: interpolate(t, [0, 0.7, 1], [1, 1, 0]),
        transform: [{ translateY: 24 * t }],
      };
    }
    return {
      opacity: interpolate(t, [0, 0.4, 1], [1, 1, 0]),
      transform: [
        { translateY: interpolate(t, [0, 0.18, 0.4, 1], [0, -0.45, -0.7, -1.9]) * size },
        { scale: interpolate(t, [0, 0.18, 0.4, 1], [0.4, 1.35, 1, 0.9]) },
        { rotate: `${interpolate(t, [0, 0.18, 0.4, 1], [spin, -spin / 2, 0, 0])}deg` },
      ],
    };
  });

  return (
    <Animated.Text
      style={[
        styles.float,
        { left: item.at.x - 120, top: item.at.y - size / 2, fontSize: size },
        gain ? styles.gain : styles.spend,
        style,
      ]}
    >
      {item.text}
    </Animated.Text>
  );
});

const FLIGHT_MS = 460;
/** Tamaño del subtítulo respecto del título y paso del rótulo rodante. */
const SUBTITLE_RATIO = 0.45;
const TIME_LABEL_STEP_MS = 180;

const ProjectileFx = memo(function ProjectileFx({ item }: { item: Of<'projectile'> }) {
  const p = useSharedValue(0);
  const { id, from, to } = item;
  const mid = useMemo(
    () => ({
      x: (from.x + to.x) / 2 + (Math.random() < 0.5 ? -40 : 40),
      y: Math.min(from.y, to.y) - 50,
    }),
    [from, to],
  );

  useEffect(() => {
    p.set(
      withTiming(1, { duration: FLIGHT_MS, easing: Easing.steps(14) }, () => {
        'worklet';
        // También si la animación se cancela: el proyectil aterriza una vez y libera su cupo.
        scheduleOnRN(landProjectile, id);
      }),
    );
  }, [p, id]);

  const style = useAnimatedStyle(() => {
    const t = p.get();
    const u = 1 - t;
    const x = u * u * from.x + 2 * u * t * mid.x + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * mid.y + t * t * to.y;
    return {
      transform: [
        { translateX: x - 4 },
        { translateY: y - 4 },
        { rotate: `${360 * t}deg` },
        { scale: interpolate(t, [0, 0.5, 1], [1, 1.4, 1]) },
      ],
    };
  });

  return <Animated.View style={[styles.projectile, style]} />;
});

const TRAIL_DOTS = 8;
const TRAIL_STAGGER_MS = 35;
const TRAIL_MS = 520;

/** 8 cuadrados por una curva cuadrática de `from` a `to`; al llegar el último, el contador salta. */
const TrailFx = memo(function TrailFx({ item }: { item: Of<'trail'> }) {
  const { id, from, to, resource } = item;
  const mid = useMemo(() => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - 40 }), [from, to]);
  return (
    <>
      {Array.from({ length: TRAIL_DOTS }, (_, i) => (
        <TrailDot
          key={i}
          index={i}
          from={from}
          mid={mid}
          to={to}
          last={i === TRAIL_DOTS - 1}
          id={id}
          resource={resource}
        />
      ))}
    </>
  );
});

function TrailDot({
  index,
  from,
  mid,
  to,
  last,
  id,
  resource,
}: {
  index: number;
  from: Point;
  mid: Point;
  to: Point;
  last: boolean;
  id: number;
  resource: ResourceId;
}) {
  const p = useSharedValue(0);

  useEffect(() => {
    const tween = (done?: () => void) =>
      withTiming(1, { duration: TRAIL_MS, easing: Easing.inOut(Easing.quad) }, done);
    p.set(
      withDelay(
        index * TRAIL_STAGGER_MS,
        last
          ? tween(() => {
              'worklet';
              // También si se cancela: libera el cupo y hace saltar el contador una vez.
              scheduleOnRN(finishTrail, id, resource);
            })
          : tween(),
      ),
    );
  }, [p, index, last, id, resource]);

  const style = useAnimatedStyle(() => {
    const t = p.get();
    const u = 1 - t;
    return {
      opacity: t > 0 ? 1 : 0,
      transform: [
        { translateX: u * u * from.x + 2 * u * t * mid.x + t * t * to.x - 2 },
        { translateY: u * u * from.y + 2 * u * t * mid.y + t * t * to.y - 2 },
      ],
    };
  });

  return <Animated.View style={[styles.dot, style]} />;
}

const TitleFx = memo(function TitleFx({ item }: { item: Of<'title'> }) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(0);
  const { id, text, subtitle, tone, size } = item;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(subtitle ? `${text}. ${subtitle}` : text);
    p.set(
      withTiming(1, { duration: TITLE_MS[tone], easing: Easing.linear }, () => {
        'worklet';
        scheduleOnRN(finish, id);
      }),
    );
  }, [p, id, text, subtitle, tone]);

  const style = useAnimatedStyle(() => {
    const t = p.get();
    if (reduceMotion) return { opacity: interpolate(t, [0, 0.15, 0.85, 1], [0, 1, 1, 0]) };
    return {
      opacity: interpolate(t, [0, 0.8, 1], [1, 1, 0]),
      transform: [
        {
          scale: interpolate(
            t,
            [0, 0.12, 0.22, 0.3, 0.38, 0.8, 1],
            [0, 1.35, 0.95, 1.05, 1, 1, 1.4],
          ),
        },
        {
          rotate: `${interpolate(t, [0, 0.12, 0.22, 0.3, 0.38, 0.8, 1], [-20, 6, -3, 1, 0, 0, 0])}deg`,
        },
      ],
    };
  });

  const shadow = tone === 'hot' ? styles.hot : styles.titleDefault;
  return (
    <Animated.View style={[styles.titleBox, { top: cosmosZoneTop() + 40 }, style]}>
      <Text style={[styles.title, { fontSize: size, lineHeight: size * 0.95 }, shadow]}>
        {text}
      </Text>
      {subtitle !== undefined && (
        <Text
          style={[
            styles.title,
            styles.subtitle,
            { fontSize: size * SUBTITLE_RATIO, lineHeight: size * SUBTITLE_RATIO * 1.2 },
            shadow,
          ]}
        >
          {subtitle}
        </Text>
      )}
    </Animated.View>
  );
});

/** Rótulo de tiempo arriba del cosmos mientras corre una secuencia. */
function TimeLabelFx() {
  const timeLabels = useFxStore((s) => s.timeLabels);
  if (timeLabels === null) return null;
  return (
    <TimeLabel
      labels={timeLabels.labels}
      index={timeLabels.index}
      stepMs={TIME_LABEL_STEP_MS}
      top={cosmosZoneTop() + 8}
    />
  );
}

function FlashFx() {
  const flash = useFxStore((s) => s.flash);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (flash === null) return;
    opacity.set(
      withSequence(
        withTiming(flash.opacity, { duration: flash.durationMs * 0.3, easing: Easing.linear }),
        withTiming(0, { duration: flash.durationMs * 0.7, easing: Easing.linear }),
      ),
    );
  }, [flash, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[StyleSheet.absoluteFill, styles.flash, style]} />;
}

const styles = StyleSheet.create({
  float: {
    position: 'absolute',
    width: 240,
    textAlign: 'center',
    fontFamily: fonts.pixel,
  },
  gain: {
    color: colors.number,
    textShadowColor: colors.accentShadow,
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 0.1,
  },
  spend: {
    color: colors.accent,
    textShadowColor: colors.shadow,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0.1,
  },
  projectile: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 8,
    height: 8,
    backgroundColor: colors.number,
    borderWidth: 2,
    borderColor: colors.text,
    boxShadow: `4px 4px 0px ${colors.accentShadow}`,
  },
  dot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 4,
    height: 4,
    backgroundColor: colors.amount,
  },
  titleBox: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  subtitle: { marginTop: 10 },
  title: {
    textAlign: 'center',
    fontFamily: fonts.pixel,
    textShadowOffset: { width: 4, height: 4 },
    textShadowRadius: 0.1,
  },
  titleDefault: { color: colors.text, textShadowColor: colors.accent },
  hot: { color: colors.number, textShadowColor: '#c4302b' },
  flash: { backgroundColor: colors.text },
});
