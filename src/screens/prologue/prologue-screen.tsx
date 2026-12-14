import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  cancelAnimation,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feedback } from '@/audio';
import { prologueTaps } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { skipIntro } from '@/screens/logo/intro';
import { persistSeenAnimation } from '@/store/persistence';
import { isSeen } from '@/store/seen-store';
import { markInteraction } from '@/store/ui-store';
import { cosmosCore } from '@/visuals/layout-registry';
import { cosmosLayout, emitVisual, revealState } from '@/visuals/visual-bus';
import { fonts, colors, hardShadow } from '@/theme';
import { detonate } from './detonate';
import { createPrologue, pressDot, progress } from './prologue-model';

/** Cuánto baja el "Tocá" respecto del centro del punto, en dp. */
const HINT_OFFSET = 64;
const HINT_BLINK_MS = 700;
/** El "Tocá" de la intro aparece con un fundido. */
const HINT_IN_MS = 500;
/** Acción de accesibilidad y onPress del mismo doble toque no cuentan dos veces. */
const ACTIVATE_DEDUP_MS = 150;

/**
 * El prólogo: la pantalla de antes del Big Bang. No dibuja nada (el vacío, las partículas y el
 * punto de luz son del canvas); solo recibe los toques y los cuenta. El conteo vive acá y no se
 * guarda: si se cierra la app a mitad, empieza de nuevo. Con TalkBack el toque es el botón "punto".
 */
export function PrologueScreen() {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const goal = useGameStore((s) => prologueTaps(s.game));
  const model = useRef(createPrologue(goal));
  const [touched, setTouched] = useState(false);

  // Un toque físico llama a onPressIn y después a onPress; el doble toque de TalkBack, solo a
  // onPress (y/o a la acción `activate`). `physical` evita contar dos veces el mismo toque.
  const physical = useRef(false);
  const lastActivateAt = useRef(0);
  const activate = () => {
    const now = Date.now();
    if (now - lastActivateAt.current < ACTIVATE_DEDUP_MS) return;
    lastActivateAt.current = now;
    const core = cosmosCore();
    press(core.x, core.y);
  };

  const press = (x: number, y: number) => {
    // Mientras el vacío reaparece los toques no cuentan para el Big Bang: la primera vez hay que verlo
    // entero; después un toque lo termina rápido.
    if (revealState.get().revealing) {
      if (isSeen('reveal')) skipIntro();
      return;
    }
    const before = model.current;
    if (before.detonating) return;
    const after = pressDot(before);
    model.current = after;
    markInteraction();
    emitVisual({ type: 'prologueTap', x, y, progress: progress(after) });
    feedback.prologueTap();
    setTouched(true);
    if (after.detonating) detonate();
  };

  // El "Tocá" titila; con movimiento reducido queda fijo.
  const blink = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      blink.set(1);
      return;
    }
    blink.set(
      withRepeat(
        withSequence(
          withTiming(0.25, { duration: HINT_BLINK_MS }),
          withTiming(1, { duration: HINT_BLINK_MS }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(blink);
  }, [reduceMotion, blink]);
  // El "Tocá" llega cuando el renderer avisa que el vacío ya reapareció (y pasó un instante).
  const hintIn = useSharedValue(0);
  useAnimatedReaction(
    () => revealState.get().hintReady,
    (ready) => {
      hintIn.set(
        reduceMotion ? (ready ? 1 : 0) : withTiming(ready ? 1 : 0, { duration: HINT_IN_MS }),
      );
    },
    [reduceMotion],
  );
  // Un revelado que llegó hasta el final cuenta como visto: la próxima vez se podrá saltear.
  useAnimatedReaction(
    () => revealState.get().revealing,
    (now, previous) => {
      if (previous === true && !now) scheduleOnRN(persistSeenAnimation, 'reveal');
    },
  );
  const hintStyle = useAnimatedStyle(() => {
    const layout = cosmosLayout.get();
    return {
      opacity: blink.get() * hintIn.get(),
      top: layout.zoneY + layout.zoneHeight / 2 + HINT_OFFSET,
    };
  });

  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('prologue.dot')}
        accessibilityHint={t('prologue.dotHint')}
        accessibilityActions={[{ name: 'activate' }]}
        // TalkBack no da coordenadas: el toque cae en el punto, que está en el centro de la zona.
        onAccessibilityAction={activate}
        onPress={() => {
          if (physical.current) physical.current = false;
          else activate();
        }}
        // El Pressable ocupa el mismo rectángulo que el canvas: el toque ya viene en sus dp.
        onPressIn={({ nativeEvent }) => {
          physical.current = true;
          press(nativeEvent.locationX, nativeEvent.locationY);
        }}
      />
      {!touched && (
        <Animated.Text
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.hint, hintStyle]}
        >
          {t('prologue.tap')}
        </Animated.Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: fonts.pixel,
    fontSize: 24,
    color: colors.text,
    ...hardShadow,
  },
});
