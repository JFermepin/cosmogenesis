import { type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PixelIcon } from '@/components/pixel-icon';
import { SettingsButton } from '@/components/settings-button';
import { TAB_ICONS } from '@/components/tab-icons';
import { crunchUnlocksPurchase } from '@/screens/constants/crunch-badge';
import { useGameStore } from '@/store/game-store';
import { colors, fonts, hardShadow } from '@/theme';

const icon =
  (name: keyof typeof TAB_ICONS) =>
  ({ color }: { color: ColorValue }) => (
    <PixelIcon grid={TAB_ICONS[name]} color={color} size={22} />
  );

export default function TabsLayout() {
  const { t } = useTranslation();
  const badge = useGameStore((s) => crunchUnlocksPurchase(s.game));
  return (
    <Tabs
      screenOptions={{
        freezeOnBlur: true,
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.pixel, fontSize: 26, ...hardShadow },
        headerRight: () => <SettingsButton />,
        sceneStyle: { backgroundColor: colors.background },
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
  );
}
