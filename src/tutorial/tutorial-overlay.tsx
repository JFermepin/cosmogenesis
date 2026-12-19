import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { PixelIcon } from '@/components/pixel-icon';
import { D } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';
import type { Rect } from '@/visuals/cosmos/types';
import { anchorRect, cosmosZoneWindow, windowToCanvas } from '@/visuals/layout-registry';
import { holdWhileSheetMoves, placeBubble } from './placement';
import { TUTORIAL_DONE, tutorialActive } from './progress';
import { TUTORIAL_STEPS, type TutorialAnchor, type TutorialTextKey } from './steps';
import { useTutorialStore } from './tutorial-store';
import { tutorialAnchorKey } from './use-tutorial-anchor';

/** Ancho máximo de la burbuja: se ajusta al texto y no pasa de acá. */
const BUBBLE_MAX_WIDTH = 240;
/** Tamaño inicial hasta medirla (una línea de texto). */
const BUBBLE_HEIGHT = 40;
/** Lo que tarda la hoja en asentarse (resorte + remedida del ancla + relectura): hasta entonces no se sigue. */
const SHEET_SETTLE_MS = 700;
const ARROW_SIZE = 28;
const MARGIN = spacing.sm;
const FADE_IN_MS = 250;
const FADE_OUT_MS = 150;
const MOVE_MS = 200;
const PULSE_MS = 450;
/** Cada cuánto se relee el ancla y la condición de la flecha. */
const POLL_MS = 200;

/** Flecha pixel de 7 × 7 apuntando hacia abajo; hacia arriba es la misma con las filas al revés. */
const ARROW_DOWN = [
  '..###..',
  '..###..',
  '..###..',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
] as const;
const ARROW_UP = [...ARROW_DOWN].reverse();

/** Lo que se muestra: el paso (o el "¡Listo!") con su texto. */
type Shown = { key: string; textKey: TutorialTextKey | 'tutorial.done' } | null;

/** Rect del objetivo en coordenadas del canvas; el cosmos apunta al centro de su zona visible. */
function targetRect(anchor: TutorialAnchor): Rect | null {
  if (anchor === 'cosmos') {
    const zone = cosmosZoneWindow();
    if (zone === null) return null;
    const { x, y } = windowToCanvas(zone.x + zone.width / 2, zone.y + zone.height / 2);
    return { x, y, width: 0, height: 0 };
  }
  const rect = anchorRect(tutorialAnchorKey(anchor));
  if (rect === null) return null;
  const { x, y } = windowToCanvas(rect.x, rect.y);
  return { x, y, width: rect.width, height: rect.height };
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === null || b === null) return a === b;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/**
 * Burbuja de texto y flecha del tutorial. No bloquea nada: solo el botón "Saltar" recibe toques.
 * Aparece y cambia de paso con fundido.
 */
export function TutorialOverlay({
  width,
  height,
  onSkip,
  hidden = false,
}: {
  width: number;
  height: number;
  onSkip: () => void;
  /** Algo cubre la pantalla (la línea de tiempo): se desvanece y no se anuncia, pero no se desmonta. */
  hidden?: boolean;
}) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const reduceMotion = useReducedMotion();
  const step = useTutorialStore((s) => s.step);
  const celebrating = useTutorialStore((s) => s.celebrating);
  const bigBangDone = useGameStore((s) => s.game.bigBangDone);
  const sequence = useUiStore((s) => s.sequence);
  const active = tutorialActive(step, bigBangDone, sequence);
  const def = active ? TUTORIAL_STEPS[step] : undefined;
  const target: Shown = def
    ? { key: def.id, textKey: def.textKey }
    : celebrating && sequence === null
      ? { key: 'done', textKey: 'tutorial.done' }
      : null;

  // Lo que está en pantalla puede ir un paso atrás mientras se desvanece.
  const [shown, setShown] = useState<Shown>(target);
  const opacity = useSharedValue(0);
  const targetKey = target?.key ?? null;
  const shownKey = shown?.key ?? null;
  useEffect(() => {
    if (targetKey === shownKey) {
      opacity.set(
        targetKey === null ? 0 : reduceMotion ? 1 : withTiming(1, { duration: FADE_IN_MS }),
      );
      return;
    }
    const swap = () => setShown(target);
    if (shownKey === null || reduceMotion) {
      opacity.set(0);
      swap();
      return;
    }
    // Fundido cruzado: sale lo viejo, entra lo nuevo.
    opacity.set(
      withTiming(0, { duration: FADE_OUT_MS }, (finished) => {
        if (finished) scheduleOnRN(swap);
      }),
    );
    // `target` va por su clave: el objeto se recrea en cada render.
  }, [targetKey, shownKey, reduceMotion, opacity]);

  // Ancla y condición de la flecha: la hoja se mueve y el jugador junta energía, se relee seguido.
  const shownDef = TUTORIAL_STEPS.find((s) => s.id === shown?.key);
  const [view, setView] = useState<{ rect: Rect | null; arrow: boolean }>({
    rect: null,
    arrow: false,
  });
  useEffect(() => {
    if (!shownDef) return;
    const read = () => {
      const rect = targetRect(shownDef.anchor);
      const arrow =
        rect !== null &&
        (shownDef.showArrow?.({
          game: useGameStore.getState().game,
          sheet: useUiStore.getState().sheet,
          elapsedMs: 0,
          interacted: false,
        }) ??
          true);
      setView((prev) =>
        sameRect(prev.rect, rect) && prev.arrow === arrow ? prev : { rect, arrow },
      );
    };
    read();
    const timer = setInterval(read, POLL_MS);
    return () => clearInterval(timer);
  }, [shownDef]);

  // Mientras la hoja se arrastra o se asienta, el ancla se mueve más rápido de lo que se la puede
  // medir: seguirla se ve a saltos. Se oculta con un fundido y reaparece ya en su lugar, sin deslizar.
  const sheet = useUiStore((s) => s.sheet);
  const dragging = useUiStore((s) => s.sheetDragging);
  const [settling, setSettling] = useState(true);
  useEffect(() => {
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), SHEET_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [sheet.height, sheet.section]);
  const hold = shownDef !== undefined && holdWhileSheetMoves(shownDef.anchor, dragging, settling);
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const holdOpacity = useSharedValue(hold ? 0 : 1);
  useEffect(() => {
    const to = hold ? 0 : 1;
    holdOpacity.set(
      reduceMotion ? to : withTiming(to, { duration: hold ? FADE_OUT_MS : FADE_IN_MS }),
    );
  }, [hold, reduceMotion, holdOpacity]);

  const [bubbleSize, setBubbleSize] = useState({ width: BUBBLE_MAX_WIDTH, height: BUBBLE_HEIGHT });
  const zoneTop = cosmosZoneWindow()?.y ?? 0;
  const place = placeBubble({
    anchor: shownDef ? view.rect : null,
    screen: { width, height },
    bubble: bubbleSize,
    fallbackTop: Math.max(MARGIN, windowToCanvas(0, zoneTop).y + spacing.xl),
    margin: MARGIN,
    arrow: ARROW_SIZE,
  });

  // Posición animada: cuando el ancla salta (la hoja se asienta) la burbuja se desliza.
  const left = useSharedValue(place.left);
  const top = useSharedValue(place.top);
  const arrowX = useSharedValue(place.arrowX);
  const arrowY = useSharedValue(place.arrowY);
  useEffect(() => {
    // Oculta (hoja en movimiento) o con movimiento reducido: directo, sin deslizar.
    const move = (value: number) =>
      reduceMotion || holdRef.current ? value : withTiming(value, { duration: MOVE_MS });
    left.set(move(place.left));
    top.set(move(place.top));
    arrowX.set(move(place.arrowX));
    arrowY.set(move(place.arrowY));
  }, [place.left, place.top, place.arrowX, place.arrowY, reduceMotion, left, top, arrowX, arrowY]);

  const showArrow = shownDef !== undefined && view.arrow && place.arrow !== null;
  const arrowOpacity = useSharedValue(0);
  useEffect(() => {
    arrowOpacity.set(
      reduceMotion ? (showArrow ? 1 : 0) : withTiming(showArrow ? 1 : 0, { duration: FADE_IN_MS }),
    );
  }, [showArrow, reduceMotion, arrowOpacity]);
  // Late; con movimiento reducido queda quieta.
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      pulse.set(1);
      return;
    }
    pulse.set(
      withRepeat(
        withSequence(
          withTiming(1.15, { duration: PULSE_MS }),
          withTiming(1, { duration: PULSE_MS }),
        ),
        -1,
      ),
    );
  }, [reduceMotion, pulse]);

  const coverOpacity = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    const to = hidden ? 0 : 1;
    coverOpacity.set(reduceMotion ? to : withTiming(to, { duration: FADE_OUT_MS }));
  }, [hidden, reduceMotion, coverOpacity]);
  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.get() * holdOpacity.get() * coverOpacity.get(),
  }));
  // Solo `transform`: mover `left`/`top` obliga a recalcular el layout en cada cuadro.
  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: left.get() }, { translateY: top.get() }],
  }));
  const arrowStyle = useAnimatedStyle(() => ({
    opacity: arrowOpacity.get(),
    transform: [
      { translateX: arrowX.get() - ARROW_SIZE / 2 },
      { translateY: arrowY.get() },
      { scale: pulse.get() },
    ],
  }));

  if (shown === null) return null;
  // Los números del texto (costos, cantidades) salen del contenido y se formatean como en el resto del juego.
  const textParams = Object.fromEntries(
    Object.entries(shownDef?.textParams ?? {}).map(([key, value]) => [key, fmt(D(value))]),
  );
  const isDone = shown.key === 'done';
  return (
    <Animated.View
      testID="tutorial-root"
      style={[StyleSheet.absoluteFill, containerStyle]}
      pointerEvents={hidden ? 'none' : 'box-none'}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={hidden}
    >
      <Animated.View
        style={[styles.arrow, arrowStyle]}
        pointerEvents="none"
        testID="tutorial-arrow"
      >
        <PixelIcon
          grid={place.arrow === 'up' ? ARROW_UP : ARROW_DOWN}
          color={colors.accent}
          size={ARROW_SIZE}
        />
      </Animated.View>
      <Animated.View
        style={[styles.bubble, bubbleStyle]}
        pointerEvents="box-none"
        onLayout={({ nativeEvent }) => {
          const { width: w, height: h } = nativeEvent.layout;
          setBubbleSize((prev) =>
            prev.width === w && prev.height === h ? prev : { width: w, height: h },
          );
        }}
      >
        <Text
          style={[type.body, styles.text]}
          accessibilityRole="text"
          accessibilityLiveRegion="polite"
          testID="tutorial-text"
        >
          {t(shown.textKey, { ...textParams, defaultValue: shown.textKey })}
        </Text>
        {!isDone && step < TUTORIAL_DONE && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tutorial.skipA11y')}
            hitSlop={12}
            onPress={onSkip}
            style={styles.skip}
          >
            <Text style={[type.muted, styles.skipText]}>{t('tutorial.skip')}</Text>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', left: 0, top: 0, width: ARROW_SIZE, height: ARROW_SIZE },
  // Una fila compacta: el texto y, a su lado, el "Saltar" chico. Se ajusta al texto (hasta el máximo).
  bubble: {
    position: 'absolute',
    left: 0,
    top: 0,
    maxWidth: BUBBLE_MAX_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSolid,
    borderColor: colors.accent,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  text: { flexShrink: 1 },
  skip: { minHeight: 24, justifyContent: 'center' },
  skipText: { textDecorationLine: 'underline', fontSize: 14 },
});
