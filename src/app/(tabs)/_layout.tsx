import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SettingsButton } from '@/components/settings-button';
import { canBigCrunch } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors } from '@/theme';

export default function TabsLayout() {
  const { t } = useTranslation();
  const crunchReady = useGameStore((s) => canBigCrunch(s.game));
  return (
    <Tabs
      screenOptions={{
        freezeOnBlur: true,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerRight: () => <SettingsButton />,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.surfaceAlt },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.universe') }} />
      <Tabs.Screen name="upgrades" options={{ title: t('tabs.upgrades') }} />
      <Tabs.Screen
        name="constants"
        options={{
          title: t('tabs.constants'),
          // Glifo, no texto: el significado lo da tabBarAccessibilityLabel.
          tabBarBadge: crunchReady ? '✦' : undefined,
          // Texto oscuro sobre el acento: contraste ~8:1.
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.background },
          tabBarAccessibilityLabel: crunchReady
            ? t('tabs.constantsReadyA11y')
            : t('tabs.constants'),
        }}
      />
      <Tabs.Screen name="journal" options={{ title: t('tabs.journal') }} />
    </Tabs>
  );
}
