import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, StyleSheet, View, type ColorValue } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { feedback } from '@/audio';
import { PixelIcon } from '@/components/pixel-icon';
import { SettingsButton } from '@/components/settings-button';
import { TAB_ICONS } from '@/components/tab-icons';
import { crunchUnlocksPurchase } from '@/screens/constants/crunch-badge';
import { useGameStore } from '@/store/game-store';
import { setLiveHandler } from '@/store/live-handler';
import { reportError } from '@/store/report';
import { useUiStore } from '@/store/ui-store';
import { colors, fonts, hardShadow } from '@/theme';
import { CosmosCanvas } from '@/visuals/cosmos-canvas';
import { CrtOverlay } from '@/visuals/crt-overlay';
import { FxLayer } from '@/visuals/fx/fx-layer';
import { setCanvasFrame } from '@/visuals/layout-registry';
import { createAppLiveDeps } from '@/visuals/app-live-deps';
import { createLiveHandler } from '@/visuals/live-dispatch';
import { createScheduler } from '@/visuals/live-schedule';
import { useCosmosHost } from '@/visuals/use-cosmos-host';
import { emitVisual, uiShake } from '@/visuals/visual-bus';

const icon =
  (name: keyof typeof TAB_ICONS) =>
  ({ color }: { color: ColorValue }) => (
    <PixelIcon grid={TAB_ICONS[name]} color={color} size={22} />
  );

const TAB_PATHS = ['/', '/upgrades', '/constants', '/journal'];

export default function TabsLayout() {
  const { t } = useTranslation();
  const badge = useGameStore((s) => crunchUnlocksPurchase(s.game));
  const pathname = usePathname();
  // Fuera de las pestañas (p. ej. Ajustes, a pantalla completa) el canvas no se ve: se pausa.
  const active = TAB_PATHS.includes(pathname);
  useCosmosHost(pathname !== '/');
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const reduceMotion = useReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const tRef = useRef(t);
  tRef.current = t;
  // El live handler depende de que las pestañas no se congelen al abrir Ajustes (sin freezeOnBlur).
  useEffect(() => {
    const scheduler = createScheduler(reportError);
    setLiveHandler(
      createLiveHandler(
        createAppLiveDeps({
          getPathname: () => pathnameRef.current,
          getT: () => (key, options) => tRef.current(key as never, options ?? {}),
          reduceMotion: () => reduceMotionRef.current,
          isAppActive: () => AppState.currentState === 'active',
          emitVisual,
          feedback,
          schedule: scheduler.schedule,
        }),
      ),
    );
    return () => {
      // Los pasos diferidos del handler viejo no deben correr con el nuevo.
      scheduler.clear();
      setLiveHandler(null);
    };
  }, []);
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const shakeStyle = useAnimatedStyle(() => {
    const s = uiShake.get();
    return { transform: [{ translateX: s.x }, { translateY: s.y }, { rotate: `${s.r}deg` }] };
  });
  return (
    <View
      ref={rootRef}
      collapsable={false}
      style={styles.root}
      onLayout={({ nativeEvent }) => {
        setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height });
        rootRef.current?.measureInWindow((x, y, width, height) =>
          setCanvasFrame({ x, y, width, height }),
        );
      }}
    >
      <CosmosCanvas active={active} />
      <Animated.View style={[styles.root, shakeStyle]}>
        <Tabs
          screenOptions={{
            freezeOnBlur: true,
            headerStyle: { backgroundColor: 'transparent' },
            headerShadowVisible: false,
            // Mide el alto real del header (con la barra de estado) para ubicar los avisos.
            headerBackground: () => (
              <View
                style={StyleSheet.absoluteFill}
                onLayout={({ nativeEvent }) =>
                  useUiStore.getState().setHeaderHeight(nativeEvent.layout.height)
                }
              />
            ),
            headerTintColor: colors.text,
            headerTitleStyle: { fontFamily: fonts.pixel, fontSize: 26, ...hardShadow },
            headerRight: () => <SettingsButton />,
            sceneStyle: { backgroundColor: 'transparent' },
            tabBarStyle: {
              backgroundColor: colors.surfaceSolid,
              borderTopColor: colors.border,
              borderTopWidth: 2,
            },
            tabBarLabelStyle: { fontFamily: fonts.pixel, fontSize: 16 },
            tabBarActiveTintColor: colors.number,
            tabBarInactiveTintColor: colors.tabInactive,
          }}
        >
          <Tabs.Screen
            name="index"
            options={{ title: t('tabs.universe'), tabBarIcon: icon('index') }}
          />
          <Tabs.Screen
            name="upgrades"
            options={{ title: t('tabs.upgrades'), tabBarIcon: icon('upgrades') }}
          />
          <Tabs.Screen
            name="constants"
            options={{
              title: t('tabs.constants'),
              tabBarIcon: icon('constants'),
              // Glifo, no texto: el significado lo da tabBarAccessibilityLabel.
              tabBarBadge: badge ? '✦' : undefined,
              tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.text },
              tabBarAccessibilityLabel: badge ? t('tabs.constantsReadyA11y') : t('tabs.constants'),
            }}
          />
          <Tabs.Screen
            name="journal"
            options={{ title: t('tabs.journal'), tabBarIcon: icon('journal') }}
          />
        </Tabs>
      </Animated.View>
      <FxLayer />
      {size.width > 0 && <CrtOverlay width={size.width} height={size.height} />}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
