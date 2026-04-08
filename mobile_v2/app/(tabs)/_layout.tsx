import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { C } from '../../constants/Colors';

const Icon = ({ e, focused }: { e: string; focused: boolean }) => (
  <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.4 }}>{e}</Text>
);

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarStyle: { backgroundColor: C.bg2, borderTopColor: C.border, borderTopWidth: 1, height: 60, paddingBottom: 8 },
      tabBarActiveTintColor:   C.purple,
      tabBarInactiveTintColor: C.textMute,
      tabBarLabelStyle: { fontSize: 10, marginTop: -2 },
    }}>
      <Tabs.Screen name="index"    options={{ title: 'Home',     tabBarIcon: ({ focused }) => <Icon e="⬡" focused={focused} /> }} />
      <Tabs.Screen name="detect"   options={{ title: 'Detect',   tabBarIcon: ({ focused }) => <Icon e="🎭" focused={focused} /> }} />
      <Tabs.Screen name="analyze"  options={{ title: 'Analyze',  tabBarIcon: ({ focused }) => <Icon e="🔍" focused={focused} /> }} />
      <Tabs.Screen name="history"  options={{ title: 'History',  tabBarIcon: ({ focused }) => <Icon e="📋" focused={focused} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ focused }) => <Icon e="⚙" focused={focused} /> }} />
    </Tabs>
  );
}
