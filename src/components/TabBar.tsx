// Bottom tab bar from the Figma: white bar, icon + label, active tab bold with a dot.
// Expo SDK 58 tab bars get `emitter` + `navigateToTab` (no `navigation` prop).
import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '../theme';

const TABS: Record<string, { icon: keyof typeof Feather.glyphMap; label: string }> = {
  index: { icon: 'home', label: 'Home' },
  progress: { icon: 'bar-chart-2', label: 'Progress' },
  duck: { icon: 'cloud', label: 'My duck' },
  settings: { icon: 'sliders', label: 'Settings' },
};

export const TAB_BAR_SPACE = 24; // the bar takes its own space; screens just need a little breathing room

export default function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const tab = TABS[route.name] ?? { icon: 'circle', label: route.name };
        const onPress = () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable key={route.key} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label} style={st.item}>
            <Feather name={tab.icon} size={21} color={focused ? colors.ink : colors.inkSoft} />
            <Text style={[st.label, focused && { color: colors.ink, fontFamily: font.semibold }]}>{tab.label}</Text>
            <View style={[st.dot, { opacity: focused ? 1 : 0 }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  label: { fontFamily: font.regular, fontSize: 11, color: colors.inkSoft },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.ink },
});
