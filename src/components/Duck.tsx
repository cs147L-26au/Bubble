// The Bubble duck, drawn with plain Views so it needs no image files.
// It looks different in every state, so users can read status at a glance
// (fixes HE #1: pairing screens looked identical; Rec. 1: one expression per state).
// To use the 3D duck from the Figma instead, swap the body for an <Image>.

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

export type DuckLook = 'healthy' | 'okay' | 'sick' | 'searching' | 'found' | 'sleepy';

const BODY: Record<DuckLook, string> = {
  healthy: colors.duckYellow,
  okay: '#F4D46A',
  sick: '#D9CC9A',
  searching: colors.duckYellow,
  found: colors.duckYellow,
  sleepy: '#EDD98C',
};

export default function Duck({ look = 'healthy', size = 120 }: { look?: DuckLook; size?: number }) {
  const s = size / 120; // all measurements below are for a 120px duck
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // gentle bob when healthy/found, slow sway while searching, still when sick
    if (look === 'sick' || look === 'sleepy') return;
    const speed = look === 'searching' ? 500 : 1400;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [look, bob]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4 * s] });
  const rotate = bob.interpolate({
    inputRange: [0, 1],
    outputRange: look === 'searching' ? ['-8deg', '8deg'] : ['0deg', '0deg'],
  });
  const body = BODY[look];
  const droopy = look === 'sick' || look === 'sleepy';

  return (
    <Animated.View
      style={{ width: size, height: size, transform: [{ translateY }, { rotate }] }}
      accessibilityRole="image"
      accessibilityLabel={`Duck, ${look}`}
    >
      {/* body */}
      <View style={[st.abs, { left: 14 * s, top: 56 * s, width: 92 * s, height: 56 * s, borderRadius: 30 * s, backgroundColor: body }]} />
      {/* tail */}
      <View style={[st.abs, { left: 92 * s, top: 50 * s, width: 22 * s, height: 22 * s, borderRadius: 6 * s, backgroundColor: body, transform: [{ rotate: '35deg' }] }]} />
      {/* wing */}
      <View style={[st.abs, { left: 48 * s, top: 70 * s, width: 40 * s, height: 26 * s, borderRadius: 14 * s, backgroundColor: 'rgba(0,0,0,0.06)' }]} />
      {/* head */}
      <View style={[st.abs, { left: 20 * s, top: 14 * s, width: 56 * s, height: 56 * s, borderRadius: 28 * s, backgroundColor: body }]} />
      {/* beak */}
      <View style={[st.abs, { left: 6 * s, top: droopy ? 46 * s : 40 * s, width: 24 * s, height: 13 * s, borderRadius: 7 * s, backgroundColor: colors.duckOrange }]} />
      {/* eye */}
      {droopy ? (
        <View style={[st.abs, { left: 34 * s, top: 36 * s, width: 12 * s, height: 3 * s, borderRadius: 2 * s, backgroundColor: colors.ink }]} />
      ) : (
        <View style={[st.abs, { left: 36 * s, top: 30 * s, width: 9 * s, height: look === 'found' ? 5 * s : 11 * s, borderRadius: 5 * s, backgroundColor: colors.ink }]} />
      )}
      {/* cheek when happy */}
      {(look === 'healthy' || look === 'found') && (
        <View style={[st.abs, { left: 50 * s, top: 44 * s, width: 10 * s, height: 6 * s, borderRadius: 3 * s, backgroundColor: 'rgba(240,138,36,0.35)' }]} />
      )}
    </Animated.View>
  );
}

const st = StyleSheet.create({ abs: { position: 'absolute' } });
