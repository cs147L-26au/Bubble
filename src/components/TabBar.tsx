// Floating pill tab bar from the new design: four round buttons on a white pill,
// the active one filled dark. Shown on every main tab, including Settings and
// My Duck (HE #51: the old prototype hid it there).

import { Feather } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme';

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  index: 'home',
  progress: 'bar-chart-2',
  duck: 'cloud',
  settings: 'sliders',
};

export const TAB_BAR_SPACE = 110; // bottom padding screens need so content isn't hidden

export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[st.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={st.pill}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const onPress = () => {
            const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.title ?? route.name}
              style={[st.btn, focused && { backgroundColor: colors.ink }]}
            >
              <Feather name={ICONS[route.name] ?? 'circle'} size={20} color={focused ? colors.white : colors.ink} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    gap: 10,
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  btn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
