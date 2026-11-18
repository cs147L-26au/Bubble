// Shared pieces for the score screens and tutorial.
import { Feather } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { colors, font, radius, type } from '../theme';
import { Badge } from './ui';

const WEEK = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

export function ScoreHero({ icon, value, tag, text }: { icon: 'target' | 'moon' | 'zap'; value: number | string; tag: string; text: string }) {
  return (
    <View style={{ backgroundColor: colors.butter, borderRadius: radius.lg, padding: 18, marginBottom: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Badge icon={icon} size={30} bg={colors.white} />
        <View style={{ backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'center' }}>
          <Text style={[type.caption, { color: colors.ink }]}>{tag}</Text>
        </View>
      </View>
      <Text style={[type.bigStat, { marginTop: 10 }]}>{value}</Text>
      <Text style={[type.small, { color: colors.ink }]}>{text}</Text>
    </View>
  );
}

export const B = ({ children }: { children: string }) => <Text style={{ fontFamily: font.semibold, fontSize: 14, color: colors.ink }}>{children}</Text>;

export function WeekDots({ done }: { done: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.white, borderRadius: radius.md, padding: 10 }}>
      {WEEK.map((d, i) => {
        const on = i >= WEEK.length - done;
        return (
          <View key={d} style={{ alignItems: 'center', gap: 4 }}>
            <View style={[dot, on && { backgroundColor: colors.butterDeep, borderColor: colors.butterDeep }]}>{on ? <Feather name="check" size={13} color={colors.ink} /> : null}</View>
            <Text style={{ fontFamily: font.regular, fontSize: 10, color: colors.inkSoft }}>{d}</Text>
          </View>
        );
      })}
    </View>
  );
}


const dot = { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.inkMuted, alignItems: 'center' as const, justifyContent: 'center' as const };
