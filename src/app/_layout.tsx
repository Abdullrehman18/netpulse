import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ColorValue } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppStateProvider } from '../state/AppState';
import { useTheme } from '../theme';

type IconName = keyof typeof Ionicons.glyphMap;

// iOS convention: filled glyph when selected, outline otherwise.
function TabIcon({ name, color, focused }: { name: IconName; color: ColorValue; focused: boolean }) {
  return <Ionicons name={focused ? name : (`${name}-outline` as IconName)} size={25} color={color as string} />;
}

function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarActiveTintColor: t.blue,
        tabBarInactiveTintColor: t.gray,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.separator },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Status', tabBarIcon: p => <TabIcon name="pulse" {...p} /> }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity', tabBarIcon: p => <TabIcon name="list" {...p} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: p => <TabIcon name="settings" {...p} /> }} />
    </Tabs>
  );
}

export default function RootLayout() {
  return (
    <AppStateProvider>
      <StatusBar style="auto" />
      <TabsLayout />
    </AppStateProvider>
  );
}
