// Temporary screen for tabs a teammate is building. Keeps the shared look and tab bar.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Duck, { DuckLook } from './Duck';
import { TAB_BAR_SPACE } from './TabBar';
import { colors, radius, type } from '../theme';

export default function Placeholder({
  title,
  note,
  look = 'sleepy',
  children,
}: {
  title: string;
  note: string;
  look?: DuckLook;
  children?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: TAB_BAR_SPACE + insets.bottom }}
    >
      <Text style={type.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={st.card}>
        <Duck look={look} size={110} />
        <Text style={[type.body, { textAlign: 'center', marginTop: 12 }]}>{note}</Text>
      </View>
      {children}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.hero, borderRadius: radius.lg, padding: 24, alignItems: 'center', marginTop: 16, marginBottom: 20 },
});
