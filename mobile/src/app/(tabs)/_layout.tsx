import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

import { colors } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

const tab = (name: string, title: string, icon: IconName) => (
  <Tabs.Screen
    name={name}
    options={{
      title,
      tabBarIcon: ({ color, size }) => (
        <Ionicons name={icon} color={color as string} size={size} />
      ),
    }}
  />
);

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      }}
    >
      {tab("index", "Home", "home")}
      {tab("food", "Calories", "nutrition")}
      {tab("workout", "Workout", "barbell")}
      {tab("profile", "Profile", "person")}
    </Tabs>
  );
}
