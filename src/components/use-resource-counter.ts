import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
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
import { resourceRatePerSecond, type ResourceId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { useTutorialAnchor } from '@/tutorial/use-tutorial-anchor';
import { useFxStore } from '@/visuals/fx/fx-store';
import { SPRINGS } from '@/visuals/fx/motion';
import { measureInWindowOnce } from '@/visuals/fx/measure';
import { clearAnchor, setAnchor } from '@/visuals/layout-registry';

/** Lo que dura la transición entre pantallas y el resorte de la hoja, con margen. */
const SETTLE_MS = 450;

interface Options {
  /** Marca este contador como el que señala el paso "producing" del tutorial (solo energía). */
  tutorial?: boolean;
  /** El contador vive en la hoja: su ancla solo vale con la hoja a la vista y se re-mide al asentarse. */
  inSheet?: boolean;
  /** Si el contador publica su ancla (default true). El recuadro y la tira se turnan: solo uno la tiene. */
  anchor?: boolean;
}

/**
 * Lo común a los contadores de recurso (el héroe del HUD y los de la tira de la hoja): texto
 * formateado, salto al recibir producción y el ancla `resource:<id>` para estelas y "-costo".
 */
export function useResourceCounter(
  id: ResourceId,
  { tutorial = false, inSheet = false, anchor: anchored = true }: Options,
) {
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
  const bumpStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }, { rotate: `${tilt.get()}deg` }],
  }));

  const ref = useRef<ComponentRef<typeof Animated.View>>(null);
  const focused = useRef(false);
  // Token estable por instancia: el ancla solo se borra si sigue siendo de este contador.
  const owner = useRef({}).current;
  const sheetLow = useUiStore((s) => s.sheet.height === 'low');
  const visible = anchored && (!inSheet || !sheetLow);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const measure = useCallback(() => {
    if (!visibleRef.current) return;
    measureInWindowOnce(ref.current, (rect) => {
      if (focused.current && visibleRef.current && rect) {
        setAnchor(`resource:${id}`, rect, owner);
      }
    });
  }, [id, owner]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      measure();
      // Otra vez al terminar la transición: si se movió sin disparar onLayout, se corrige.
      // (InteractionManager ya no existe en React Native 0.88: se usa un temporizador.)
      const task = setTimeout(measure, SETTLE_MS);
      return () => {
        focused.current = false;
        clearTimeout(task);
        clearAnchor(`resource:${id}`, owner);
      };
    }, [id, owner, measure]),
  );
  // Con la hoja baja el contador está fuera de pantalla: sin ancla, solo salta. Al subirla se
  // mide otra vez cuando el resorte se asienta.
  const prevAnchored = useRef(anchored);
  const prevSheetLow = useRef(sheetLow);
  useEffect(() => {
    const regained = anchored && !prevAnchored.current;
    const wasLow = prevSheetLow.current;
    prevAnchored.current = anchored;
    prevSheetLow.current = sheetLow;
    if (!inSheet && anchored) return;
    if (!visible) {
      clearAnchor(`resource:${id}`, owner);
      return;
    }
    // Recuadro y tira se turnan el ancla: al recuperarla se mide ya (las estelas salen enseguida) y
    // otra vez al asentarse. Si la hoja sube desde abajo, no: en pleno resorte el rect sería falso.
    if (regained && !wasLow) measure();
    const task = setTimeout(measure, SETTLE_MS);
    return () => clearTimeout(task);
  }, [inSheet, anchored, sheetLow, visible, id, owner, measure]);

  const anchor = useTutorialAnchor(tutorial && id === 'energy' ? 'hud:rate' : null, ref);
  const onLayout = () => {
    measure();
    anchor.onLayout();
  };
  const a11yLabel = t('resourceBar.a11y', { resource: name, amount, rate });
  return { ref, bumpStyle, onLayout, name, amount, rate, a11yLabel };
}
