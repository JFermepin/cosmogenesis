import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { PixelIcon } from '@/components/pixel-icon';
import { colors, spacing, type } from '@/theme';

export type UniverseTab = 'facts' | 'history';
/** Lo que tarda la pieza en ir de un lado al otro (y el contenido en entrar). */
export const SWITCH_MS = 220;
/** Tope de letra grande para lo fijo de la pantalla; las tarjetas escalan sin tope. */
export const MAX_FIXED_SCALE = 1.3;

const PADDING = 4;
const ICON = 22;

const PLANET = [
  '...........',
  '....###....',
  '...#####...',
  '..#######..',
  '#.#######.#',
  '##.......##',
  '.#########.',
  '...........',
  '..#######..',
  '...#####...',
  '....###....',
];
const HOURGLASS = [
  '.#########.',
  '..#.....#..',
  '..#.....#..',
  '..#######..',
  '...#####...',
  '.....#.....',
  '....#.#....',
  '...#.#.#...',
  '..#..#..#..',
  '..#######..',
  '.#########.',
];

const TABS = [
  { key: 'facts', icon: PLANET },
  { key: 'history', icon: HOURGLASS },
] as const;

/** La cápsula "Cómo era" / "Tu historia": una pieza rosa se desliza hasta la elegida. */
export function UniverseSwitch({
  value,
  onChange,
}: {
  value: UniverseTab;
  onChange(value: UniverseTab): void;
}) {
  const { t } = useTranslation();
  const still = useReducedMotion();
  const [width, setWidth] = useState(0);
  const half = Math.max(0, (width - 2 * PADDING) / 2);
  const side = value === 'history' ? 1 : 0;
  const progress = useSharedValue(side);
  useEffect(() => {
    progress.set(still ? side : withTiming(side, { duration: SWITCH_MS }));
  }, [side, still, progress]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * half }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.capsule}
    >
      <Animated.View style={[styles.thumb, { width: half }, thumb]} />
      {TABS.map(({ key, icon }) => {
        const selected = key === value;
        const color = selected ? colors.text : colors.textMuted;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={styles.tab}
          >
            <PixelIcon grid={icon} color={color} size={ICON} />
            <Text
              style={[type.button, styles.label, { color }]}
              maxFontSizeMultiplier={MAX_FIXED_SCALE}
            >
              {t(`myUniverse.tab.${key}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  capsule: {
    flexDirection: 'row',
    padding: PADDING,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: 28,
    backgroundColor: colors.shadow,
    boxShadow: `inset 0px 3px 0px #000000, 0px 0px 0px 2px ${colors.border}`,
  },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: 24,
    backgroundColor: colors.accent,
    boxShadow: `inset 0px -3px 0px ${colors.accentShadow}`,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  label: { flexShrink: 1 },
});
