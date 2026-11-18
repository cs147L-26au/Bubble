// Flow 9 · My duck: "Customize your pet". Backgrounds, hats, outfits, accessories.
// Items you own say Use/Wear; others say Buy and ask first (HE #42: the price is shown in the dialog).
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Duck from '../../components/Duck';
import { TAB_BAR_SPACE } from '../../components/TabBar';
import { Bubbles, Dialog, Group, IconName, Row } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { SHOP, ShopItem } from '../../data/sampleData';
import { ItemCategory } from '../../data/types';
import { colors, font, radius, type } from '../../theme';

const TABS: { id: ItemCategory; label: string; icon: IconName }[] = [
  { id: 'background', label: 'Backgrounds', icon: 'image' },
  { id: 'hat', label: 'Hats', icon: 'triangle' },
  { id: 'outfit', label: 'Outfits', icon: 'shopping-bag' },
  { id: 'accessory', label: 'Accessories', icon: 'star' },
];

export default function MyDuck() {
  const insets = useSafeAreaInsets();
  const { state, health, actions } = useBubble();
  const [tab, setTab] = useState<ItemCategory>('background');
  const [buying, setBuying] = useState<ShopItem | null>(null);
  const [broke, setBroke] = useState(false);
  const { coins, owned, wearing } = state.duck;

  const bg = SHOP.find((i) => i.id === wearing.background)?.swatch ?? colors.butter;
  const worn = (['hat', 'outfit', 'accessory'] as ItemCategory[]).map((c) => SHOP.find((i) => i.id === wearing[c])).filter(Boolean) as ShopItem[];
  const verb = tab === 'background' ? 'Use' : 'Wear';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top + 12, paddingBottom: TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
      <View style={st.header}>
        <Text style={[type.label, { fontFamily: font.semibold, flex: 1 }]} accessibilityRole="header">
          Customize your pet
        </Text>
        <View style={st.balance}>
          <Text style={{ fontFamily: font.semibold, fontSize: 12, color: colors.ink }}>Balance ${coins}</Text>
        </View>
      </View>

      <View style={[st.stage, { backgroundColor: bg }]}>
        <Bubbles />
        <View>
          <Duck look={health.mood} size={140} />
          {worn.map((w, i) => (
            <Text key={w.id} style={[st.worn, i === 0 && { top: -10, left: 40 }, i === 1 && { bottom: 0, left: 10 }, i === 2 && { top: 40, right: -6 }]}>
              {w.emoji}
            </Text>
          ))}
        </View>
        {worn.length ? (
          <View style={st.wearing}>
            <Text style={[type.caption, { color: colors.ink }]}>WEARING: {worn.map((w) => w.name.toUpperCase()).join(', ')}</Text>
          </View>
        ) : null}
      </View>

      <View style={st.tabs} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <Pressable key={t.id} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.tab, on && { backgroundColor: colors.ink }]}>
              <Feather name={t.icon} size={15} color={on ? colors.white : colors.ink} />
              <Text style={{ fontFamily: font.medium, fontSize: 10, color: on ? colors.white : colors.ink, marginTop: 4 }}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Group>
        {SHOP.filter((i) => i.category === tab).map((item) => {
          const has = owned.includes(item.id);
          const on = wearing[item.category] === item.id;
          const left = item.swatch ? (
            <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: item.swatch }} />
          ) : (
            <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20 }}>{item.emoji}</Text>
            </View>
          );
          const right = on ? (
            <Pressable onPress={() => item.category !== 'background' && actions.wearItem(item.category, undefined)} accessibilityRole="button" style={st.using}>
              <View style={st.tick}>
                <Feather name="check" size={11} color={colors.white} />
              </View>
              <Text style={st.btnText}>{tab === 'background' ? 'Using Now' : 'Wearing Now'}</Text>
            </Pressable>
          ) : has ? (
            <Pressable onPress={() => actions.wearItem(item.category, item.id)} accessibilityRole="button" style={st.use}>
              <Text style={st.btnText}>{verb}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setBuying(item)} accessibilityRole="button" accessibilityLabel={`Buy ${item.name} for $${item.price}`} style={st.buy}>
              <Feather name="lock" size={11} color={colors.white} />
              <Text style={[st.btnText, { color: colors.white }]}>Buy · ${item.price}</Text>
            </Pressable>
          );
          return <Row key={item.id} left={left} label={item.name} right={right} />;
        })}
      </Group>

      <Dialog
        visible={!!buying}
        icon="star"
        title="Are you sure you want to buy this product?"
        body={`Your current balance is $${coins}.`}
        cancel="Cancel"
        confirm="Yes! Buy"
        onCancel={() => setBuying(null)}
        onConfirm={() => {
          if (buying) {
            const ok = actions.buyItem(buying.id, buying.price);
            if (ok) actions.wearItem(buying.category, buying.id);
            else setBroke(true);
          }
          setBuying(null);
        }}
      >
        <Text style={[type.label, { alignSelf: 'flex-start', marginTop: 12, fontSize: 14 }]}>Item price: ${buying?.price}</Text>
      </Dialog>
      <Dialog
        visible={broke}
        icon="alert-circle"
        title="Not enough coins yet"
        body="Keep focusing to earn more for your duck."
        cancel="Close"
        confirm="Okay"
        onCancel={() => setBroke(false)}
        onConfirm={() => setBroke(false)}
      />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, minHeight: 40 },
  balance: { backgroundColor: colors.butterDeep, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  stage: { height: 230, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 12 },
  worn: { position: 'absolute', fontSize: 30 },
  wearing: { position: 'absolute', bottom: 12, left: 14, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm, backgroundColor: colors.card },
  use: { backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  using: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 7 },
  tick: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  buy: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  btnText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
});
