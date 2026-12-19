import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { expoHapticsPlayer } from '@/audio/expo-haptics-player';
import { EraSelector } from '@/components/era-selector';
import { ResourcePanel } from '@/components/resource-panel';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { ConstantsScreen } from '@/screens/constants';
import { crunchUnlocksPurchase } from '@/screens/constants/crunch-badge';
import { JournalScreen } from '@/screens/journal';
import { SingularityBar, scrollConstantsToTop } from '@/screens/constants/singularity-bar';
import { UniverseScreen } from '@/screens/universe';
import { UpgradesScreen } from '@/screens/upgrades';
import { anyUpgradeAffordable } from '@/screens/upgrades/upgrade-badge';
import { useGameStore } from '@/store/game-store';
import { useSettingsStore } from '@/store/settings-store';
import { markInteraction, useUiStore } from '@/store/ui-store';
import { colors, radius, spacing } from '@/theme';
import { SectionBar } from './section-bar';
import { PANEL_MARGIN, resetSheetScroll, useFoldMetrics } from './sheet-scroll';
import { constantsUnlocked } from './sheet-locks';
import {
  back,
  contentBottomInset,
  selectSection,
  snapHeight,
  step,
  toggleHandle,
  type SheetHeight,
  type SheetSection,
  type SheetState,
} from './sheet-model';

/** Resorte sin rebote: la hoja no debe pasarse de su tope. */
const SHEET_SPRING = { damping: 28, stiffness: 300, mass: 1 } as const;
/** Con movimiento reducido: un ajuste corto en lugar de resorte. */
const REDUCED_MS = 160;
/** Cuánto antes de llegar abajo el contenido termina de desvanecerse (px). */
const FADE_DISTANCE = 56;
/** Borde de arriba de la hoja: come alto del interior. */
const SHEET_BORDER = 2;
/** Área táctil mínima de Android. */
const HANDLE_HEIGHT = 48;

const SECTION_VIEWS = {
  generate: UniverseScreen,
  upgrades: UpgradesScreen,
  constants: ConstantsScreen,
  journal: JournalScreen,
} as const satisfies Record<SheetSection, () => React.JSX.Element>;

/**
 * Cambia la altura o la sección, con un toque háptico suave si cambió la altura. También cuenta
 * como interacción (modo contemplar): así lo hacen las acciones de accesibilidad del asa y de las
 * secciones, que no generan toques.
 */
function commit(next: SheetState): void {
  const { sheet, setSheet } = useUiStore.getState();
  markInteraction();
  if (next.height !== sheet.height && useSettingsStore.getState().haptics) {
    expoHapticsPlayer.play('light');
  }
  setSheet(next);
}

interface BottomSheetProps {
  /** Alto de la pantalla (la raíz). */
  rootHeight: number;
  /** Donde termina el HUD: la hoja alta llega hasta ahí. */
  hudBottom: number;
  /** Alto visible de la hoja baja (asa + secciones), para ubicar el centro del cosmos. */
  onLowHeight: (height: number) => void;
}

/**
 * Hoja inferior de 3 alturas (baja, media, alta). Se anima solo con `translateY` en el hilo de UI:
 * mide su alto máximo una vez y se desplaza. Solo la cabecera arrastra; las listas solo scrollean.
 */
export function BottomSheet({ rootHeight, hudBottom, onLowHeight }: BottomSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const sheet = useUiStore((s) => s.sheet);
  const dragging = useUiStore((s) => s.sheetDragging);
  const era = useSelectedEra();
  const constantsBadge = useGameStore((s) => crunchUnlocksPurchase(s.game));
  const constantsLocked = useGameStore((s) => !constantsUnlocked(s.game));
  const upgradesBadge = useGameStore((s) => anyUpgradeAffordable(s.game));
  const [topHeight, setTopHeight] = useState(0);
  const [chipsHeight, setChipsHeight] = useState(0);

  const maxHeight = Math.max(0, rootHeight - hudBottom);
  const midVisible = Math.min(Math.round(rootHeight * 0.5), maxHeight);
  const lowVisible = Math.min(topHeight + insets.bottom, midVisible);
  const offsets: Record<SheetHeight, number> = {
    high: 0,
    mid: maxHeight - midVisible,
    low: maxHeight - lowVisible,
  };

  const translateY = useSharedValue(rootHeight);
  const startY = useSharedValue(0);
  const midOffset = useSharedValue(offsets.mid);
  const lowOffset = useSharedValue(offsets.low);
  // Destino al que ya se mandó la animación (-1 = todavía no se posicionó).
  const lastTarget = useSharedValue(-1);

  useEffect(() => {
    midOffset.set(offsets.mid);
    lowOffset.set(offsets.low);
  }, [offsets.mid, offsets.low, midOffset, lowOffset]);

  useEffect(() => {
    if (topHeight > 0) onLowHeight(lowVisible);
  }, [topHeight, lowVisible, onLowHeight]);

  const target = offsets[sheet.height];
  useEffect(() => {
    if (maxHeight === 0 || topHeight === 0 || lastTarget.get() === target) return;
    const first = lastTarget.get() < 0;
    lastTarget.set(target);
    translateY.set(
      first
        ? target
        : reduceMotion
          ? withTiming(target, { duration: REDUCED_MS })
          : withSpring(target, SHEET_SPRING),
    );
  }, [target, maxHeight, topHeight, reduceMotion, lastTarget, translateY]);

  const commitHeight = useCallback((height: SheetHeight) => {
    // Soltar: la altura de reposo y el fin del arrastre van juntos (un solo render, sin un cuadro recortado).
    useUiStore.getState().setSheetDragging(false);
    commit({ ...useUiStore.getState().sheet, height });
  }, []);
  const setDragging = useCallback((dragging: boolean) => {
    useUiStore.getState().setSheetDragging(dragging);
  }, []);

  const pan = usePanGesture({
    // Vertical gana: un arrastre horizontal es de los chips de era.
    activeOffsetY: [-8, 8],
    failOffsetX: [-24, 24],
    onBegin: () => {
      'worklet';
      startY.set(translateY.get());
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(setDragging, true);
    },
    // Si el gesto se cancela sin soltar bien, el arrastre igual termina.
    onFinalize: () => {
      'worklet';
      scheduleOnRN(setDragging, false);
    },
    onUpdate: (event) => {
      'worklet';
      translateY.set(Math.min(lowOffset.get(), Math.max(0, startY.get() + event.translationY)));
    },
    onDeactivate: (event) => {
      'worklet';
      const mid = midOffset.get();
      const low = lowOffset.get();
      const next = snapHeight({ high: 0, mid, low }, translateY.get(), event.velocityY);
      const to = next === 'high' ? 0 : next === 'mid' ? mid : low;
      lastTarget.set(to);
      translateY.set(
        reduceMotion
          ? withTiming(to, { duration: REDUCED_MS })
          : withSpring(to, { ...SHEET_SPRING, velocity: event.velocityY }),
      );
      scheduleOnRN(commitHeight, next);
    },
  });

  // Atrás de Android: baja un escalón. Solo con esta pantalla a la vista (si no, taparía el de Ajustes).
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        const next = back(useUiStore.getState().sheet);
        if (next === null) return false;
        commit(next);
        return true;
      });
      return () => subscription.remove();
    }, []),
  );

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.get() }] }));

  // El contenido (selector de era y cards) sigue a la hoja: se ve al subirla y se desvanece al
  // bajarla, de modo que en reposo abajo solo queden el asa y los íconos de las secciones.
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateY.get(),
      [lowOffset.get() - FADE_DISTANCE, lowOffset.get()],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  const low = sheet.height === 'low';
  const showChips = sheet.section === 'generate' || sheet.section === 'upgrades';
  // Arrastrando desde abajo las cards ya son tocables aunque la altura de reposo siga siendo la baja.
  const inert = low && !dragging;
  const SectionView = SECTION_VIEWS[sheet.section];

  // Otra sección o (con selector de era) otra era: la lista nueva arranca arriba, así que el recuadro
  // se rearma. Layout effect: antes de pintar. `selectSection` ya lo rearma antes de cambiar de
  // sección; esto cubre los cambios que no pasan por ahí (Atrás, la era elegida).
  useLayoutEffect(() => {
    resetSheetScroll(reduceMotion);
  }, [sheet.section, showChips ? era : null]);
  // Con la hoja a media altura el borde de abajo de la ventana es el de la pantalla: el scroll
  // termina ahí y no en el fondo de la hoja alta. Arrastrando, el contenido ocupa todo el alto.
  const hiddenBelow = contentBottomInset(sheet.height, dragging, offsets.mid);

  // Lo que comparten el panel de recursos y la lista: no depende de cuánto esté plegado el panel.
  // Las listas lo usan para saber cuánto contenido necesitan para plegarlo del todo.
  const setBody = useFoldMetrics((st) => st.setBody);
  // `ceil`, nunca `round`: un mínimo corto por menos de 1 dp deja el plegado en p≈0,9999.
  const body = Math.ceil(
    maxHeight -
      SHEET_BORDER -
      topHeight -
      chipsHeight -
      2 * PANEL_MARGIN -
      hiddenBelow -
      insets.bottom,
  );
  // En un layout effect: al empezar un arrastre `hiddenBelow` baja en este mismo render y la lista
  // gana alto; si el mínimo se actualizara un commit después, Android recortaría el desplazamiento.
  useLayoutEffect(() => {
    setBody(showChips ? Math.max(0, body) : 0);
  }, [body, showChips, setBody]);

  return (
    <Animated.View style={[styles.sheet, { height: maxHeight }, sheetStyle]}>
      <GestureDetector gesture={pan}>
        <View collapsable={false}>
          <View
            testID="sheet-top"
            onLayout={({ nativeEvent }) => setTopHeight(nativeEvent.layout.height)}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('sheet.handle')}
              accessibilityHint={t('sheet.handleHint')}
              // Expandida = cualquier altura distinta de la baja.
              accessibilityState={{ expanded: !low }}
              // Arrastrar no es accesible: el lector ofrece subir y bajar como acciones.
              accessibilityActions={[
                { name: 'expand', label: t('sheet.expand') },
                { name: 'collapse', label: t('sheet.collapse') },
              ]}
              onAccessibilityAction={({ nativeEvent }) =>
                commit(
                  step(
                    useUiStore.getState().sheet,
                    nativeEvent.actionName === 'expand' ? 'up' : 'down',
                  ),
                )
              }
              onPress={() => commit(toggleHandle(useUiStore.getState().sheet))}
              style={styles.handleArea}
            >
              <View style={styles.handle} />
            </Pressable>
            <SectionBar
              selected={sheet.section}
              badges={{ constants: constantsBadge, upgrades: upgradesBadge }}
              locked={{ constants: constantsLocked }}
              onSelect={(section) => {
                const current = useUiStore.getState().sheet;
                // Rearmar antes de cambiar: la cabecera nueva no puede montar con el pliegue viejo.
                if (section !== current.section) resetSheetScroll(reduceMotion);
                commit(selectSection(current, section));
              }}
            />
            <View style={styles.gap} />
          </View>
          {showChips && (
            <Animated.View
              style={contentStyle}
              pointerEvents={inert ? 'none' : 'auto'}
              accessibilityElementsHidden={low}
              importantForAccessibility={low ? 'no-hide-descendants' : 'auto'}
            >
              <View
                testID="sheet-chips"
                onLayout={({ nativeEvent }) => setChipsHeight(nativeEvent.layout.height)}
              >
                <EraSelector />
              </View>
              <ResourcePanel era={era} />
            </Animated.View>
          )}
          {sheet.section === 'constants' && !constantsLocked && (
            <Animated.View
              style={contentStyle}
              pointerEvents={inert ? 'none' : 'auto'}
              accessibilityElementsHidden={low}
              importantForAccessibility={low ? 'no-hide-descendants' : 'auto'}
            >
              <SingularityBar onGoToCrunch={scrollConstantsToTop} />
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      <Animated.View
        style={[
          styles.content,
          { marginBottom: hiddenBelow, paddingBottom: insets.bottom },
          contentStyle,
        ]}
        pointerEvents={inert ? 'none' : 'auto'}
        // Con la hoja baja las cards están fuera de pantalla: que el lector no las recorra.
        accessibilityElementsHidden={low}
        importantForAccessibility={low ? 'no-hide-descendants' : 'auto'}
      >
        <SectionView />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.sheet,
    borderTopWidth: 2,
    borderColor: colors.border,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
  },
  handleArea: { height: HANDLE_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 48, height: 5, borderRadius: 3, backgroundColor: colors.border },
  gap: { height: spacing.xs },
  content: { flex: 1 },
});
