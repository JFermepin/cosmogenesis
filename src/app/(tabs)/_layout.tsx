import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SettingsButton } from '@/components/settings-button';
import { colors } from '@/theme';

export default function TabsLayout() {
  const { t } = useTranslation();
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
      <Tabs.Screen name="journal" options={{ title: t('tabs.journal') }} />
    </Tabs>
  );
}
