// Shared building blocks. One button system, one list row, one header, so every
// screen looks and behaves the same (HE #4, #34, #37, #49, #61; Rec. 4).

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, space, type } from '../theme';

/* ---------- Screen ---------- */

export function Screen({
  children,
  scroll = true,
  footer,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode; // pinned to the bottom (e.g. the Continue button)
  style?: ViewStyle;
}) {
  return (
    <SafeAreaView style={st.safe} edges={['top', 'bottom']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[st.content, style]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[st.content, { flex: 1 }, style]}>{children}</View>
      )}
      {footer ? <View style={st.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/* ---------- Buttons ---------- */

type ButtonKind = 'primary' | 'secondary' | 'text' | 'danger';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  icon?: keyof typeof Feather.glyphMap;
}) {
  const bg =
    kind === 'primary' ? colors.ink : kind === 'danger' ? colors.danger : kind === 'secondary' ? colors.surface : 'transparent';
  const fg = kind === 'primary' || kind === 'danger' ? colors.white : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        st.btn,
        { backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.8 : 1 },
        kind === 'secondary' && { borderWidth: 1, borderColor: colors.line },
        kind === 'text' && { paddingVertical: 10 },
      ]}
    >
      {icon ? <Feather name={icon} size={18} color={fg} style={{ marginRight: 8 }} /> : null}
      <Text style={[st.btnText, { color: fg }, kind === 'text' && { textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

/* ---------- Round icon button (bell, back, arrow) ---------- */

export function IconButton({
  icon,
  onPress,
  label,
  tint = colors.surface,
}: {
  icon: keyof typeof Feather.glyphMap;
  onPress?: () => void;
  label: string;
  tint?: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={[st.iconBtn, { backgroundColor: tint }]}>
      <Feather name={icon} size={18} color={colors.ink} />
    </Pressable>
  );
}

/* ---------- Onboarding header: back + "Step 2 of 4" (HE #15) ---------- */

export const ONBOARDING_STEPS = ['Account', 'Duck', 'Blocking', 'People'] as const;

export function StepHeader({ step, onBack, showBack = true }: { step?: number; onBack?: () => void; showBack?: boolean }) {
  const router = useRouter();
  return (
    <View style={st.stepHeader}>
      {showBack ? (
        <IconButton icon="chevron-left" label="Back" onPress={onBack ?? (() => router.back())} />
      ) : (
        <View style={{ width: 40 }} />
      )}
      {step ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={type.caption}>
            Step {step} of {ONBOARDING_STEPS.length} · {ONBOARDING_STEPS[step - 1]}
          </Text>
          <View style={st.dots}>
            {ONBOARDING_STEPS.map((_, i) => (
              <View key={i} style={[st.dot, i < step && { backgroundColor: colors.ink, width: 18 }]} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* ---------- Title block ---------- */

export function Title({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={type.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[type.body, { marginTop: space.sm }]}>{subtitle}</Text> : null}
    </View>
  );
}

/* ---------- App icon: the same tile everywhere an app is shown (HE #5, #28) ---------- */

const APP_ICON: Record<string, { icon: keyof typeof Feather.glyphMap; bg: string }> = {
  instagram: { icon: 'instagram', bg: '#F2D3DD' },
  tiktok: { icon: 'music', bg: '#D9E4EA' },
  youtube: { icon: 'youtube', bg: '#F4D3CC' },
  netflix: { icon: 'film', bg: '#EFD2D2' },
  x: { icon: 'twitter', bg: '#DDE3EA' },
  messages: { icon: 'message-circle', bg: '#D7EBD3' },
  phone: { icon: 'phone', bg: '#D7EBD3' },
  gmail: { icon: 'mail', bg: '#F3DDD3' },
  outlook: { icon: 'mail', bg: '#D6E2F2' },
  slack: { icon: 'hash', bg: '#E5DAEE' },
  canvas: { icon: 'book-open', bg: '#F2DCD3' },
  notion: { icon: 'file-text', bg: '#E6E2DA' },
};

export function AppIcon({ id, size = 36 }: { id: string; size?: number }) {
  const a = APP_ICON[id] ?? { icon: 'grid' as const, bg: colors.line };
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: a.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={a.icon} size={size * 0.5} color={colors.ink} />
    </View>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.hero, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontWeight: '700', color: colors.ink }}>{name.slice(0, 1)}</Text>
    </View>
  );
}

/* ---------- Selectable row with a checkbox (multi-select uses squares, HE #61) ---------- */

export function SelectRow({
  label,
  sub,
  left,
  selected,
  onToggle,
}: {
  label: string;
  sub?: string;
  left?: React.ReactNode;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [st.row, selected && { borderColor: colors.ink }, pressed && { opacity: 0.8 }]}
    >
      {left}
      <View style={{ flex: 1, marginLeft: left ? 12 : 0 }}>
        <Text style={type.label}>{label}</Text>
        {sub ? <Text style={type.caption}>{sub}</Text> : null}
      </View>
      <View style={[st.check, selected && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
        {selected ? <Feather name="check" size={14} color={colors.white} /> : null}
      </View>
    </Pressable>
  );
}

/* ---------- Note card (one-line explanations, HE #16) ---------- */

export function Note({ children, icon = 'info' }: { children: React.ReactNode; icon?: keyof typeof Feather.glyphMap }) {
  return (
    <View style={st.note}>
      <Feather name={icon} size={16} color={colors.inkSoft} style={{ marginTop: 2 }} />
      <Text style={[type.body, { flex: 1, marginLeft: 10, fontSize: 14 }]}>{children}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: space.xl },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  btn: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  btnText: { fontSize: 16, fontWeight: '600' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.lg },
  dots: { flexDirection: 'row', gap: 4, marginTop: 6 },
  dot: { width: 8, height: 6, borderRadius: 3, backgroundColor: colors.line },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: 14,
    marginBottom: 10,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.inkMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    flexDirection: 'row',
    backgroundColor: colors.hero,
    borderRadius: radius.sm,
    padding: 12,
    marginBottom: space.md,
  },
});
