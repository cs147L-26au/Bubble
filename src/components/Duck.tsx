// The 3D duck from the Figma (assets/duck/duck.png).
// Healthy = full color, okay = a little faded, sick = full color with an ice pack
// on its head, so the duck's state reads at a glance (HE #1, #13).

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export type DuckLook = 'healthy' | 'okay' | 'sick' | 'searching' | 'found';

const DUCK = require('../../assets/duck/duck.png');
const RATIO = 600 / 558; // height / width of the image

export default function Duck({ look = 'healthy', size = 120, still }: { look?: DuckLook; size?: number; still?: boolean }) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (still || look === 'sick') return;
    const speed = look === 'searching' ? 600 : 1600;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [look, still, bob]);

  const w = size;
  const h = size * RATIO;
  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.03] });
  const tint = look === 'okay' ? '#F3E3B0' : undefined;

  return (
    <Animated.View style={{ width: w, height: h, transform: [{ translateY }] }} accessibilityRole="image" accessibilityLabel={`Duck, ${look}`}>
      <Image source={DUCK} style={{ width: w, height: h }} resizeMode="contain" />
      {tint ? (
        <View style={{ position: 'absolute', left: 0, top: 0, opacity: 0.45 }}>
          <Image source={DUCK} style={{ width: w, height: h, tintColor: tint }} resizeMode="contain" />
        </View>
      ) : null}
      {look === 'sick' ? (
        <View style={[st.ice, { left: w * 0.33, top: h * 0.09, width: w * 0.5, height: h * 0.115, borderRadius: w * 0.06 }]}>
          <View style={[st.iceLine, { top: h * 0.028, left: w * 0.06, right: w * 0.06 }]} />
          <View style={[st.iceLine, { bottom: h * 0.026, left: w * 0.13, right: w * 0.13, opacity: 0.7 }]} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const st = StyleSheet.create({
  ice: {
    position: 'absolute',
    backgroundColor: colors.ice,
    borderWidth: 2,
    borderColor: colors.white,
    transform: [{ rotate: '-7deg' }],
    overflow: 'hidden',
  },
  iceLine: { position: 'absolute', height: 2, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.95)' },
});
