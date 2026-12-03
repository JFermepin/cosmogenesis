import '@/i18n';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useGameLoop } from '@/store/use-game-loop';
import { colors } from '@/theme';

export default function RootLayout() {
  useGameLoop();
  const { t } = useTranslation();

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.surfaceAlt },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.universe') }} />
        <Tabs.Screen name="upgrades" options={{ title: t('tabs.upgrades') }} />
      </Tabs>
    </>
  );
}
