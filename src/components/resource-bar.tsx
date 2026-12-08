import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import {
  ERA_RESOURCES,
  resourceRatePerSecond,
  visibleResources,
  type EraId,
  type ResourceId,
} from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';
import { useFxStore } from '@/visuals/fx/fx-store';
import { SPRINGS } from '@/visuals/fx/motion';
import { measureInWindowOnce } from '@/visuals/fx/measure';
import { setAnchor } from '@/visuals/layout-registry';

/** Recursos visibles de la era, en orden de contenido, siempre en una sola fila. */
export function ResourceBar({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) => visibleResources(s.game).filter((id) => ERA_RESOURCES[era].includes(id))),
  );
  return (
    <View style={styles.bar}>
      {ids.map((id) => (
        <ResourceItem key={id} id={id} />
      ))}
    </View>
  );
}

function ResourceItem({ id }: { id: ResourceId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const amount = useGameStore((s) => format(s.game.resources[id]));
  const rate = useGameStore((s) => format(resourceRatePerSecond(s.game, id)));
  const name = t(`resource.${id}`);
  const reduceMotion = useReducedMotion();
  const bumps = useFxStore((s) => s.bumps[id] ?? 0);
  const lastBumps = useRef(bumps);
  const scale = useSharedValue(1);
  const tilt = useSharedValue(0);
  useEffect(() => {
    if (bumps === lastBumps.current) return;
    lastBumps.current = bumps;
    scale.set(withSequence(withTiming(1.3, { duration: 0 }), withSpring(1, SPRINGS.bouncy)));
    if (!reduceMotion) {
      tilt.set(withSequence(withTiming(-3, { duration: 0 }), withSpring(0, SPRINGS.bouncy)));
    }
  }, [bumps, reduceMotion, scale, tilt]);
  // Ancla del contador para los "-costo" y las estelas. Solo vale la barra de la pestaña a la vista.
  const ref = useRef<ComponentRef<typeof Animated.View>>(null);
  const focused = useRef(false);
  const measure = useCallback(() => {
    measureInWindowOnce(ref.current, (rect) => {
      if (focused.current && rect) setAnchor(`resource:${id}`, rect);
    });
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      measure();
      return () => {
        focused.current = false;
        setAnchor(`resource:${id}`, null);
      };
    }, [id, measure]),
  );
  const bumpStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }, { rotate: `${tilt.get()}deg` }],
  }));
  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      onLayout={measure}
      style={[styles.item, bumpStyle]}
      accessible
      accessibilityLabel={t('resourceBar.a11y', { resource: name, amount, rate })}
    >
      <Text style={type.muted} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[type.number, styles.amount]} numberOfLines={1} adjustsFontSizeToFit>
        {amount}
      </Text>
      <Text style={[type.muted, styles.rate]}>{t('resourceBar.rate', { value: rate })}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  item: {
    flexGrow: 1,
    flexBasis: 0,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  amount: { fontVariant: ['tabular-nums'] },
  rate: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
