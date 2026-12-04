// Shared building blocks matched to the Figma: one button system, one header,
// one list style, one dialog, so every screen looks and behaves the same
// (HE #4, #34, #37, #49, #61).

import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, font, radius, type } from '../theme';
import Duck, { DuckLook } from './Duck';

const DUCK_ART = require('../../assets/duck/duck.png');

export type IconName = keyof typeof Feather.glyphMap;

/* ---------- Screen ---------- */

export function Screen({
  children,
  scroll = true,
  footer,
  style,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <SafeAreaView style={st.safe} edges={['top', 'bottom']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[st.content, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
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

/**
 * The one button in the Figma. Full-size buttons hug their label and sit centered
 * (that is the design system's default); pass `wide` for the few screens where the
 * Figma shows a button stretched across the page. Small buttons are unchanged.
 */
export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  icon,
  small,
  wide,
  tone,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'white' | 'text' | 'danger';
  disabled?: boolean;
  icon?: IconName;
  small?: boolean;
  wide?: boolean;
  /** Red label on a light button (the destructive half of a dialog). */
  tone?: 'danger';
}) {
  const bg = kind === 'primary' ? colors.ink : kind === 'secondary' ? colors.card : kind === 'white' ? colors.white : 'transparent';
  const fg = kind === 'primary' ? colors.white : tone === 'danger' ? colors.danger : kind === 'danger' ? colors.danger : kind === 'text' ? colors.inkSoft : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        small ? st.btnSmall : st.btn,
        kind === 'text' && { minHeight: 44 },
        !small && wide ? { alignSelf: 'stretch' } : null,
        { backgroundColor: bg, opacity: disabled ? 0.35 : pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[st.btnText, (small || kind === 'text') && { fontSize: 14 }, { color: fg }]}>{label}</Text>
      {icon ? <Feather name={icon} size={small ? 14 : 16} color={fg} style={{ marginLeft: 6 }} /> : null}
    </Pressable>
  );
}

/* ---------- Switch ---------- */

/** The Figma's switch: black when on, grey when off. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange?: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      onPress={() => onChange?.(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [st.switchTrack, { backgroundColor: value ? colors.ink : colors.switchOff, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[st.switchKnob, value ? { alignSelf: 'flex-end' } : { alignSelf: 'flex-start' }]} />
    </Pressable>
  );
}

/* ---------- Section label (BLOCKING, WHO GETS THROUGH…) ---------- */

export function SectionLabel({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <Text style={[type.caption, { color: colors.inkSoft, fontFamily: font.semibold, fontSize: 12, letterSpacing: 0.96, marginTop: 6, marginBottom: 8 }, style]}>{children}</Text>;
}

/* ---------- Duck coins ---------- */

/** A duck coin: yellow disc with the duck stamped on it. */
export function Coin({ size = 18 }: { size?: number }) {
  return (
    <View style={[st.coin, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1, size * 0.09) }]}>
      <Image source={DUCK_ART} style={{ width: size * 0.66, height: size * 0.66 * (600 / 558), tintColor: colors.white }} resizeMode="contain" />
    </View>
  );
}

/** A balance chip: coin then number ("70"), as in the My duck header and the wallet. */
export function CoinChip({ amount, size = 16 }: { amount: number | string; size?: number }) {
  return (
    <View style={st.coinChip}>
      <Coin size={size} />
      <Text style={{ fontFamily: font.semibold, fontSize: 13, color: colors.ink }}>{amount}</Text>
    </View>
  );
}

/** "+12" / "−10" with a coin, right-aligned on wallet rows. */
export function CoinDelta({ amount }: { amount: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Text style={{ fontFamily: font.semibold, fontSize: 14, color: amount < 0 ? colors.danger : colors.ink }}>
        {amount < 0 ? `−${Math.abs(amount)}` : `+${amount}`}
      </Text>
      <Coin size={16} />
    </View>
  );
}

/** Round grey button: back, bell, arrows. */
export function RoundButton({ icon, onPress, label, bg = colors.card, size = 40 }: { icon: IconName; onPress?: () => void; label: string; bg?: string; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 }]}
    >
      <Feather name={icon} size={size * 0.42} color={colors.ink} />
    </Pressable>
  );
}

/* ---------- Header: back button + 4-step progress bar (HE #15) ---------- */

export const ONBOARDING_STEPS = 4;

export function StepHeader({ step, onBack, right }: { step?: number; onBack?: () => void; right?: React.ReactNode }) {
  const router = useRouter();
  return (
    <View style={st.header}>
      <RoundButton icon="chevron-left" label="Back" onPress={onBack ?? (() => router.back())} />
      {step ? (
        <View style={st.progress} accessibilityLabel={`Step ${step} of ${ONBOARDING_STEPS}`}>
          {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
            <View key={i} style={[st.bar, i < step && { backgroundColor: colors.ink }]} />
          ))}
          <Text style={[type.small, { fontSize: 11, marginLeft: 6 }]}>
            {step}/{ONBOARDING_STEPS}
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {right}
    </View>
  );
}

/** Small back-arrow header with a title, used by detail screens ("Duck's health"). */
export function DetailHeader({ title, right, titleAccessory }: { title: string; right?: React.ReactNode; titleAccessory?: React.ReactNode }) {
  const router = useRouter();
  return (
    <View style={[st.header, { gap: 12 }]}>
      <RoundButton icon="chevron-left" label="Back" onPress={() => router.back()} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[type.label, { flexShrink: 1, fontFamily: font.semibold }]} accessibilityRole="header">
          {title}
        </Text>
        {titleAccessory}
      </View>
      {right}
    </View>
  );
}

/* ---------- Title with a yellow marker under one word ("Create your account") ---------- */

export function Title({ title, highlight, subtitle, big, centered }: { title: string; highlight?: string; subtitle?: string; big?: boolean; centered?: boolean }) {
  const words = title.split(' ');
  const strip = (w: string) => w.replace(/[.,!?…]/g, '');
  const marked = new Set((highlight ?? '').split(' ').filter(Boolean).map(strip));
  const base = centered ? [type.display, { lineHeight: 38, letterSpacing: -1.19 }] : big ? type.display : type.title;
  return (
    <View style={centered ? { paddingTop: 8 } : { marginBottom: 20 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: centered ? 'center' : 'flex-start', columnGap: centered ? 7 : 0 }} accessible accessibilityRole="header" accessibilityLabel={title}>
        {words.map((w, i) => {
          const isMarked = marked.has(strip(w));
          return (
            <View key={i} style={{ marginRight: centered ? 0 : 7 }}>
              {isMarked ? <View style={[st.marker, { height: centered ? 14 : big ? 10 : 8, backgroundColor: centered ? '#FFE38A' : colors.marker }]} /> : null}
              <Text style={base}>{w}</Text>
            </View>
          );
        })}
      </View>
      {subtitle ? <Text style={[type.body, { marginTop: 6 }, centered && { textAlign: 'center', fontSize: 17, lineHeight: 25, marginTop: 10 }]}>{subtitle}</Text> : null}
    </View>
  );
}

/* ---------- Duck card: butter card with bubbles + 3D duck ---------- */

export function DuckCard({
  look = 'healthy',
  size = 150,
  height = 210,
  say,
  badge,
  grey,
  children,
  check,
}: {
  look?: DuckLook;
  size?: number;
  height?: number;
  say?: string;
  badge?: string;
  grey?: boolean;
  check?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <View style={[st.duckCard, { height, backgroundColor: grey ? colors.card : colors.butter }]}>
      <Bubbles />
      {children}
      {say ? (
        <View style={st.speech}>
          <Text style={[type.small, { color: colors.ink }]}>{say}</Text>
        </View>
      ) : null}
      <View>
        <Duck look={look} size={size} />
        {check ? (
          <View style={st.checkBadge}>
            <Feather name="check" size={16} color={colors.white} />
          </View>
        ) : null}
      </View>
      {badge ? (
        <View style={st.badge}>
          <Text style={[type.caption, { color: colors.ink, letterSpacing: 1 }]}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Soft white circles in the corners of yellow cards. */
export function Bubbles() {
  return (
    <>
      <View style={[st.bubble, { width: 30, height: 30, top: 14, left: 14 }]} />
      <View style={[st.bubble, { width: 18, height: 18, top: 16, right: 18 }]} />
      <View style={[st.bubble, { width: 16, height: 16, bottom: 18, left: 18 }]} />
      <View style={[st.bubble, { width: 14, height: 14, bottom: 22, right: 22 }]} />
    </>
  );
}

/** White square card with an icon (envelope, calendar) instead of a duck. */
export function IconCard({ icon }: { icon: IconName }) {
  return (
    <View style={[st.duckCard, { height: 190 }]}>
      <Bubbles />
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={26} color={colors.ink} />
      </View>
    </View>
  );
}

/* ---------- Inputs ---------- */

export function Field({ label, compact, style, ...props }: { label: string; compact?: boolean } & TextInputProps) {
  return (
    <View style={compact ? undefined : { marginBottom: 16 }}>
      <Text style={[type.label, compact ? { fontSize: 13, lineHeight: 16, marginBottom: 6 } : { fontSize: 14, marginBottom: 8 }]}>{label}</Text>
      <TextInput placeholderTextColor={colors.inkMuted} style={[st.input, compact && { backgroundColor: '#F4F4F3', minHeight: 54, borderRadius: 18, paddingHorizontal: 18 }, style]} accessibilityLabel={label} {...props} />
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View style={st.search}>
      <Feather name="search" size={16} color={colors.inkSoft} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkSoft}
        style={st.searchInput}
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

/* ---------- Lists ---------- */

/** Grey rounded group that holds rows separated by thin lines. */
export function Group({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[st.group, style]}>
      {items.map((c, i) => (
        <View key={i}>
          {i > 0 ? <View style={st.divider} /> : null}
          {c}
        </View>
      ))}
    </View>
  );
}

/** Yellow circle with an icon or a letter. */
export function Badge({ icon, letter, size = 30, bg = colors.butterDeep }: { icon?: IconName; letter?: string; size?: number; bg?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {icon ? <Feather name={icon} size={size * 0.48} color={colors.ink} /> : <Text style={{ fontFamily: font.semibold, fontSize: size * 0.42, color: colors.ink }}>{letter}</Text>}
    </View>
  );
}

/** Selection indicator: empty outline, or black with a check. */
export function Check({ on, square = false }: { on: boolean; square?: boolean }) {
  return (
    <View style={[st.check, square && st.checkbox, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
      {on ? <Feather name="check" size={13} color={colors.white} /> : null}
    </View>
  );
}

export function Row({
  left,
  label,
  sub,
  right,
  onPress,
  role = 'button',
  selected,
}: {
  left?: React.ReactNode;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  role?: 'button' | 'checkbox';
  selected?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: !!selected } : undefined}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={({ pressed }) => [st.row, pressed && { backgroundColor: colors.cardPressed }]}
    >
      {left}
      <View style={{ flex: 1 }}>
        <Text style={[type.label, { fontSize: 14 }]}>{label}</Text>
        {sub ? <Text style={[type.small, { fontSize: 12 }]}>{sub}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

export const Chevron = () => <Feather name="chevron-right" size={18} color={colors.ink} />;

/** Grey pill with a centered line of text ("Health = focus + rest + consistency"). */
export function Pill({ children }: { children: React.ReactNode }) {
  return (
    <View style={st.pill}>
      <Text style={[type.label, { fontSize: 13, textAlign: 'center', fontFamily: font.semibold }]}>{children}</Text>
    </View>
  );
}

/** Light info card with a yellow icon ("Requested access: …"). */
export function Note({ children, icon = 'info' }: { children: React.ReactNode; icon?: IconName }) {
  return (
    <View style={st.note}>
      <Badge icon={icon} size={28} />
      <Text style={[type.small, { flex: 1, color: colors.ink }]}>{children}</Text>
    </View>
  );
}

/* ---------- Dialog (Allow Bluetooth?, Save your schedule?, Log out?) ---------- */

export function Dialog({
  visible,
  icon,
  title,
  body,
  cancel = 'Cancel',
  confirm,
  onCancel,
  onConfirm,
  confirmDanger,
  children,
}: {
  visible: boolean;
  icon: IconName;
  title: string;
  body?: string;
  cancel?: string | false;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmDanger?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={st.scrim}>
        <View style={[st.dialog, cancel === false && { maxHeight: '100%' }]} accessibilityViewIsModal>
          <Badge icon={icon} size={44} />
          <Text style={[type.h2, { fontSize: 20, textAlign: 'center', marginTop: 14 }]}>{title}</Text>
          {body ? <Text style={[type.small, { textAlign: 'center', marginTop: 8 }]}>{body}</Text> : null}
          {children}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' }}>
            {cancel !== false && (
              <View style={{ flex: 1 }}>
                <Button label={cancel} kind={confirmDanger ? 'primary' : 'secondary'} wide onPress={onCancel} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Button label={confirm} kind={confirmDanger ? 'secondary' : 'primary'} tone={confirmDanger ? 'danger' : undefined} wide onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/* ---------- Undo toast (HE #32) ---------- */

export function UndoToast({ message, onUndo, onDismiss }: { message: string; onUndo: () => void; onDismiss: () => void }) {
  React.useEffect(() => {
    const t = setTimeout(onDismiss, 5000);
    return () => clearTimeout(t);
  }, [message, onDismiss]);
  return (
    <View style={st.toast} accessibilityLiveRegion="polite">
      <Text style={{ color: colors.white, flex: 1, fontFamily: font.regular, fontSize: 15 }}>{message}</Text>
      <Pressable onPress={onUndo} accessibilityRole="button" hitSlop={10}>
        <Text style={{ color: colors.marker, fontFamily: font.semibold, fontSize: 15 }}>Undo</Text>
      </Pressable>
    </View>
  );
}

/** True when a setup screen is opened from Settings (/settings/...): Save + Back, no step bar. */
export function useInSettings(): boolean {
  return usePathname().startsWith('/settings');
}

const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 24 },
  footer: { alignItems: 'center', paddingHorizontal: 22, paddingBottom: 8, paddingTop: 8, gap: 10 },
  btn: { minHeight: 54, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 36 },
  btnSmall: { minHeight: 42, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: font.semibold, fontSize: 16 },
  switchTrack: { width: 51, height: 31, borderRadius: 999, justifyContent: 'center', paddingHorizontal: 2 },
  switchKnob: { width: 27, height: 27, borderRadius: 14, backgroundColor: colors.white, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  coin: { backgroundColor: colors.marker, borderColor: colors.butterDeep, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.butterDeep, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, minHeight: 44 },
  progress: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 14 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.line },
  marker: { position: 'absolute', left: -2, right: -2, bottom: 3, backgroundColor: colors.marker, borderRadius: 3 },
  duckCard: { borderRadius: radius.lg, backgroundColor: colors.butter, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 16 },
  bubble: { position: 'absolute', borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.75)' },
  speech: {
    position: 'absolute',
    right: 14,
    top: 18,
    maxWidth: 150,
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    zIndex: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  badge: { position: 'absolute', bottom: 14, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  checkBadge: { position: 'absolute', top: 0, right: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 15, fontFamily: font.regular, fontSize: 15, color: colors.ink },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 16, marginBottom: 14 },
  searchInput: { flex: 1, paddingVertical: 12, marginLeft: 8, fontFamily: font.regular, fontSize: 14, color: colors.ink },
  group: { backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', marginBottom: 14 },
  divider: { height: 1, backgroundColor: colors.line, marginHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 52 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center' },
  checkbox: { borderRadius: 5, borderColor: colors.inkSoft },
  pill: { backgroundColor: colors.card, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 14 },
  note: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 14 },
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 26 },
  dialog: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: radius.lg, padding: 22, alignItems: 'center' },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
});
