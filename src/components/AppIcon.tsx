// App logos. iOS cannot hand a prototype the real app list, so the apps in
// src/data/sampleData.ts carry either a logo we shipped or a letter tile.

import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { appInfo } from '../data/sampleData';
import { font } from '../theme';

const icons: Record<string, ImageSourcePropType> = {
  instagram: require('../../assets/apps/instagram.jpg'),
  youtube: require('../../assets/apps/youtube.jpg'),
  tiktok: require('../../assets/apps/tiktok.jpg'),
  x: require('../../assets/apps/x.jpg'),
  linkedin: require('../../assets/apps/linkedin.jpg'),
  snapchat: require('../../assets/apps/snapchat.jpg'),
  reddit: require('../../assets/apps/reddit.jpg'),
  phone: require('../../assets/apps/phone.jpg'),
  messages: require('../../assets/apps/messages.jpg'),
  calendar: require('../../assets/apps/calendar.jpg'),
  maps: require('../../assets/apps/maps.jpg'),
  mail: require('../../assets/apps/mail.jpg'),
};

export default function AppIcon({ id, size = 28 }: { id: string; size?: number }) {
  const source = icons[id];
  if (source) return <Image source={source} accessible={false} style={{ width: size, height: size, borderRadius: size * 0.23 }} />;
  const app = appInfo(id);
  if (!app?.letter) return null;
  return (
    <View accessible={false} style={[st.tile, { width: size, height: size, borderRadius: size * 0.23, backgroundColor: app.color ?? '#1C1A17' }]}>
      <Text style={[st.letter, { fontSize: size * 0.55 }]}>{app.letter}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: font.bold, color: '#FFFFFF' },
});
