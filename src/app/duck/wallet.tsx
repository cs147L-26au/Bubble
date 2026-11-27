// Flow 9 · Duck coins: the wallet behind the My duck balance chip. Shows where coins come from
// ("How to earn") and where they went ("Recent"), so the shop prices feel earnable.
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Coin, DetailHeader, Group, Note, Screen } from '../../components/ui';
import { useBubble } from '../../data/BubbleStore';
import { colors, font, radius, type } from '../../theme';

const EARN: { label: string; amount: string }[] = [
  { label: 'Keep your blocked hours', amount: '+12' },
  { label: 'Keep a healthy focus score', amount: '+5' },
  { label: 'Keep your streak going', amount: '+5 / day' },
  { label: 'Get a good night’s rest', amount: '+3' },
];

const DAY = 24 * 60 * 60 * 1000;

function dayLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function Amount({ text, color = colors.ink }: { text: string; color?: string }) {
  return (
    <View style={st.amount}>
      <Coin size={18} />
      <Text style={[st.amountText, { color }]}>{text}</Text>
    </View>
  );
}

export default function Wallet() {
  const router = useRouter();
  const { state } = useBubble();
  const now = new Date();
  const history = state.duck.coinEvents ?? [];
  const recent = history.slice(0, 10);
  const earnedThisWeek = history.filter((e) => e.amount > 0 && now.getTime() - new Date(e.at).getTime() < 7 * DAY).reduce((sum, e) => sum + e.amount, 0);

  const shop = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/duck'));

  return (
    <Screen>
      <DetailHeader title="Duck coins" />

      <View style={st.hero} accessible accessibilityLabel={`Your balance ${state.duck.coins} coins, plus ${earnedThisWeek} this week`}>
        <Coin size={68} />
        <View style={{ flex: 1 }}>
          <Text style={[type.small, { color: colors.inkSoft }]}>Your balance</Text>
          <Text style={st.big}>{state.duck.coins}</Text>
          <Text style={[type.small, { color: colors.inkSoft }]}>+{earnedThisWeek} this week</Text>
        </View>
        <Button label="Shop" small onPress={shop} />
      </View>

      <Text style={st.section} accessibilityRole="header">
        How to earn
      </Text>
      <Group>
        {EARN.map((e) => (
          <View key={e.label} style={st.row} accessible accessibilityLabel={`${e.label}, ${e.amount} coins`}>
            <Text style={[st.rowLabel, { flex: 1 }]}>{e.label}</Text>
            <Amount text={e.amount} />
          </View>
        ))}
      </Group>

      <Text style={st.section} accessibilityRole="header">
        Recent
      </Text>
      {recent.length === 0 ? (
        <Note icon="award">Nothing yet. Keep your blocked hours and the coins show up here.</Note>
      ) : (
        <Group>
          {recent.map((e) => {
            const amount = e.amount < 0 ? `−${Math.abs(e.amount)}` : `+${e.amount}`;
            const when = dayLabel(e.at, now);
            return (
              <View key={e.id} style={st.row} accessible accessibilityLabel={`${e.label}, ${when}, ${amount} coins`}>
                <View style={{ flex: 1 }}>
                  <Text style={st.rowLabel}>{e.label}</Text>
                  <Text style={[type.small, { fontSize: 12, color: colors.inkSoft }]}>{when}</Text>
                </View>
                <Amount text={amount} color={e.amount < 0 ? colors.ink : colors.green} />
              </View>
            );
          })}
        </Group>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.butter, borderRadius: radius.lg, paddingHorizontal: 20, paddingVertical: 22, marginBottom: 20 },
  big: { fontFamily: font.semibold, fontSize: 40, lineHeight: 48, color: colors.ink },
  section: { ...type.label, fontFamily: font.semibold, fontSize: 15, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, minHeight: 52 },
  rowLabel: { ...type.label, fontSize: 15 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  amountText: { fontFamily: font.semibold, fontSize: 14 },
});
