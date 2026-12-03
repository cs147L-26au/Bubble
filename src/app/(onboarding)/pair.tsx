// Step 1 · Pair, name, and adopt a duck without leaving the setup step. Settings keeps its shorter Done flow.
//
// Two real ways to pair (signed-in account), plus a fallback:
//  1. Press the duck's button: the duck tells Supabase (duck-signal), the app finds it (find_pressed_duck)
//     and "Pair This Duck" links it (claim_pressed_duck). (Quynh)
//  2. The team's demo duck: EXPO_PUBLIC_DEMO_DUCK_ID / EXPO_PUBLIC_DEMO_DUCK_CODE in .env link it with its
//     ID + code (claim_duck), for the USB-connected duck that doesn't send button presses. (Sofia)
//  3. Signed out, or neither is available: Wizard of Oz, so the walkthrough never gets stuck.
// The duck talks over Wi-Fi/USB; the Bluetooth wording is the Figma's.

import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Duck from "../../components/Duck";
import {
  Button,
  Dialog,
  Field,
  Screen,
  StepHeader,
  Title,
  useInSettings,
} from "../../components/ui";
import { useBubble } from "../../data/BubbleStore";
import { colors, font, radius, type } from "../../theme";

type Phase =
  | "intro"
  | "bluetooth-needed"
  | "searching"
  | "found"
  | "paired"
  | "name"
  | "adopted"
  | "lost"
  | "rescan";
const SUGGESTIONS = ["Pip", "Sunny", "Waddles", "Nugget"];

export default function Pair() {
  const router = useRouter();
  const { state, actions } = useBubble();
  const inSettings = useInSettings();
  const [phase, setPhase] = useState<Phase>(inSettings ? "rescan" : "intro");
  const [askBluetooth, setAskBluetooth] = useState(false);
  const [name, setName] = useState(state.duck.name || "Pip");
  const [adoptedAt, setAdoptedAt] = useState(() => new Date());

  const [pairing, setPairing] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [found, setFound] = useState<{ id: string; name: string } | null>(null);
  const realPairing = !!state.user?.cloud;
  const demoId = process.env.EXPO_PUBLIC_DEMO_DUCK_ID;
  const demoCode = process.env.EXPO_PUBLIC_DEMO_DUCK_CODE;

  const pairDuck = async () => {
    setPairing(true);
    setPairError(null);

    try {
      if (realPairing && found) {
        // 1. The duck whose button was just pressed.
        const result = await actions.pairNearbyDuck(found.id);
        if (!result.ok) throw new Error(result.error);
      } else if (realPairing && demoId && demoCode) {
        // 2. The team's demo duck, by its ID + code.
        const result = await actions.linkDuck(demoId, demoCode);
        if (!result.ok) throw new Error(result.error);
      } else {
        // 3. Wizard of Oz.
        actions.setDuckConnection("paired");
      }
      setPhase("paired");
    } catch (error) {
      setPairError(
        error instanceof Error ? error.message : "Could not pair duck",
      );
    } finally {
      setPairing(false);
    }
  };

  useEffect(() => {
    if (phase !== "searching") return;
    if (!realPairing) {
      const timer = setTimeout(() => setPhase("found"), 5000); // Wizard of Oz when signed out
      return () => clearTimeout(timer);
    }
    // Ask Supabase every 2 s for a duck whose button was just pressed. With a demo duck in .env, show it
    // after 5 s if nothing was pressed; otherwise give up after 60 s.
    let live = true;
    const startedAt = Date.now();
    setFound(null);
    setPairError(null);
    const poll = async () => {
      if (!live) return;
      const duck = await actions.findNearbyDuck();
      if (!live) return;
      const waited = Date.now() - startedAt;
      if (duck) {
        setFound(duck);
        setPhase("found");
      } else if (demoId && demoCode && waited > 5000) setPhase("found");
      else if (waited > 60_000) setPhase("lost");
      else setTimeout(poll, 2000);
    };
    void poll();
    return () => {
      live = false;
    };
  }, [phase, realPairing]); // eslint-disable-line react-hooks/exhaustive-deps

  const onward = () =>
    inSettings ? router.back() : router.push("/(onboarding)/block");
  const back = () => {
    if (phase === "intro" || (inSettings && phase === "rescan"))
      return router.back();
    const previous: Partial<Record<Phase, Phase>> = {
      "bluetooth-needed": "intro",
      searching: inSettings ? "rescan" : "intro",
      found: "searching",
      paired: "found",
      name: "paired",
      adopted: "name",
      lost: "searching",
      rescan: "found",
    };
    Keyboard.dismiss();
    setPhase(previous[phase] ?? "intro");
  };
  const adopt = () => {
    if (!name.trim()) return;
    Keyboard.dismiss();
    actions.setDuckName(name.trim());
    setName(name.trim());
    setAdoptedAt(new Date());
    setPhase("adopted");
  };

  const copy: Record<Phase, { title: string; hl: string; sub: string }> = {
    intro: {
      title: "Meet your duck",
      hl: "duck",
      sub: "Your duck is a reflection of your digital habits. Healthy digital habits = a healthy duck.",
    },
    "bluetooth-needed": {
      title: "Bluetooth is needed to find your duck",
      hl: "",
      sub: "Your duck talks to your phone over Bluetooth. Turn it on for Bubble to keep pairing.",
    },
    searching: {
      title: inSettings ? "Pair another duck" : "Looking for your duck…",
      hl: "duck",
      sub: realPairing
        ? "Press the button on your duck. Make sure it’s plugged in and on Wi-Fi."
        : inSettings
          ? "Keep the duck you want to pair nearby."
          : "Keep your duck nearby while we look.",
    },
    found: {
      title: "We found your duck!",
      hl: "duck",
      sub: found
        ? `${found.name} (${found.id}) is ready to be your focus buddy.`
        : "Bubble Duck is ready to be your focus buddy.",
    },
    paired: {
      title: "You’re paired!",
      hl: "paired",
      sub: "You and your duck are ready for a fresh start.",
    },
    name: {
      title: "Name your duck",
      hl: "duck",
      sub: "This little one is yours now. What should we call it?",
    },
    adopted: {
      title: `${state.duck.name} is officially yours!`,
      hl: "yours",
      sub: `${state.duck.name} is now yours to take care of. When your digital habits are healthy, ${state.duck.name} is too.`,
    },
    lost: {
      title: "Can’t find your duck?",
      hl: "duck",
      sub: realPairing
        ? "Check it’s plugged in and on Wi-Fi, then press its button again."
        : "That’s okay. Bring it closer and try again.",
    },
    rescan: {
      title: "Pair another duck",
      hl: "duck",
      sub: "Keep the duck you want to pair nearby.",
    },
  };
  const c = copy[phase];
  const rings = phase === "searching" || phase === "rescan";
  const faded = phase === "lost" || phase === "bluetooth-needed";
  const duckSize = rings
    ? 120
    : phase === "name"
      ? 128
      : phase === "adopted"
        ? 138
        : phase === "intro" || phase === "bluetooth-needed"
          ? 168
          : 156;
  const adoptionDate = adoptedAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const footer =
    phase === "intro" ? (
      <Button label="Start Pairing" onPress={() => setAskBluetooth(true)} />
    ) : phase === "bluetooth-needed" ? (
      <>
        <Button
          label="Open iOS Settings"
          onPress={() => {
            void Linking.openSettings().catch(() => setAskBluetooth(true));
          }}
        />
        <Button
          label="Try again"
          kind="text"
          onPress={() => setAskBluetooth(true)}
        />
      </>
    ) : phase === "searching" ? (
      <Pressable
        accessibilityRole="link"
        onPress={() => setPhase("lost")}
        style={st.searchLink}
        hitSlop={8}
      >
        <Text style={st.searchLinkText}>Can’t find your duck?</Text>
      </Pressable>
    ) : phase === "rescan" ? (
      <Button label="Scan Again" onPress={() => setPhase("searching")} />
    ) : phase === "found" ? (
      <>
        <Button
          label={pairing ? "Pairing…" : "Pair This Duck"}
          disabled={pairing}
          onPress={pairDuck}
        />
        {pairError ? (
          <Text style={[type.small, { color: colors.danger }]}>
            {pairError}
          </Text>
        ) : null}{" "}
        <Button
          label="Find Another Duck"
          kind="text"
          onPress={() => setPhase("rescan")}
        />
      </>
    ) : phase === "paired" ? (
      <Button
        label={inSettings ? "Done" : "Continue"}
        onPress={() => (inSettings ? onward() : setPhase("name"))}
      />
    ) : phase === "name" ? (
      <>
        <View style={st.nameForm}>
          <View>
            <Field
              label="Your duck’s name"
              compact
              value={name}
              onChangeText={setName}
              maxLength={16}
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={adopt}
              style={st.nameInput}
            />
            <Text pointerEvents="none" style={st.counter}>
              {name.length}/16
            </Text>
          </View>
          <Text style={[type.small, st.ideas]}>Need ideas?</Text>
          <View style={st.suggestions}>
            {SUGGESTIONS.map((suggestion) => (
              <Pressable
                key={suggestion}
                accessibilityRole="button"
                accessibilityLabel={`Name your duck ${suggestion}`}
                accessibilityState={{ selected: name === suggestion }}
                onPress={() => setName(suggestion)}
                style={[
                  st.suggestion,
                  name === suggestion && st.selectedSuggestion,
                ]}
              >
                <Text style={[type.label, st.suggestionText]}>
                  {suggestion}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Button
          label={`Adopt ${name.trim() || "Pip"}`}
          disabled={!name.trim()}
          onPress={adopt}
        />
      </>
    ) : phase === "adopted" ? (
      <>
        <View style={st.certificate}>
          <Text style={[type.caption, st.certificateHeading]}>
            ADOPTION CERTIFICATE
          </Text>
          {[
            ["Name", state.duck.name],
            ["Adopted", adoptionDate],
            ["Caretaker", state.user?.name || "You"],
          ].map(([label, value]) => (
            <View key={label} style={st.certificateRow}>
              <Text style={type.body}>{label}</Text>
              <Text style={[type.label, st.certificateValue]}>{value}</Text>
            </View>
          ))}
        </View>
        <Button label="Continue to Focus Setup" onPress={onward} />
      </>
    ) : (
      <>
        <Button label="Try Again" onPress={() => setPhase("searching")} />
        {/* No duck yet (or testing without one): finish setup now, pair later in Settings · Duck & device. */}
        <Button label="Set up my duck later" kind="text" onPress={onward} />
      </>
    );

  return (
    <Screen scroll={false} style={st.content} footer={footer}>
      <StepHeader step={inSettings ? undefined : 1} onBack={back} />
      <Title title={c.title} highlight={c.hl} subtitle={c.sub} centered />
      <View style={st.hero}>
        {rings ? <Rings grey={phase === "rescan" || inSettings} /> : null}
        <View style={faded ? st.fadedDuck : undefined}>
          <Duck
            size={duckSize}
            look={phase === "searching" ? "searching" : "healthy"}
          />
        </View>
        {phase === "paired" ? (
          <View style={st.checkBadge} accessibilityLabel="Duck paired">
            <Feather name="check" size={26} color={colors.white} />
          </View>
        ) : null}
      </View>
      <Dialog
        visible={askBluetooth}
        icon="bluetooth"
        title="Allow Bluetooth?"
        body="Bubble uses Bluetooth to find and pair with your nearby duck."
        cancel="Not Now"
        confirm="Allow"
        onCancel={() => {
          setAskBluetooth(false);
          setPhase("bluetooth-needed");
        }}
        onConfirm={() => {
          setAskBluetooth(false);
          setPhase("searching");
        }}
      />
    </Screen>
  );
}

/** Three yellow rings breathe through the three Figma discovery frames. */
function Rings({ grey }: { grey: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View
      style={st.rings}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[180, 260, 340].map((size, index) => (
        <Animated.View
          key={size}
          style={[
            st.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: grey ? colors.line : colors.marker,
              opacity: grey ? 1 : 1 - index * 0.15,
              transform: [
                {
                  scale: grey
                    ? 1
                    : pulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.88, 1],
                      }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 0 },
  hero: {
    flex: 1,
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  fadedDuck: { opacity: 0.45 },
  rings: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
  },
  ring: { position: "absolute", borderWidth: 1.5 },
  checkBadge: {
    position: "absolute",
    top: "35%",
    right: 30,
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  searchLink: { minHeight: 54, justifyContent: "center", alignItems: "center" },
  searchLinkText: {
    ...type.small,
    fontFamily: font.medium,
    fontSize: 14,
    fontStyle: "italic",
    textDecorationLine: "underline",
  },
  nameForm: { alignSelf: "stretch", marginBottom: 6 },
  nameInput: {
    borderWidth: 1,
    borderColor: colors.marker,
    paddingRight: 68,
    fontFamily: font.medium,
    fontSize: 17,
  },
  counter: {
    ...type.small,
    position: "absolute",
    right: 20,
    bottom: 18,
    fontSize: 12,
  },
  ideas: { marginTop: 12, marginBottom: 10 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  suggestion: {
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selectedSuggestion: { backgroundColor: colors.butterDeep },
  suggestionText: { fontSize: 14, lineHeight: 18 },
  certificate: {
    backgroundColor: colors.butterDeep,
    borderRadius: radius.lg,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignSelf: "stretch",
    gap: 8,
    marginBottom: 6,
  },
  certificateHeading: {
    fontFamily: font.semibold,
    fontSize: 11,
    letterSpacing: 1.1,
    color: colors.inkSoft,
  },
  certificateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  certificateValue: {
    fontFamily: font.semibold,
    flexShrink: 1,
    textAlign: "right",
  },
});
