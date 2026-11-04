import { Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#ffffff",
      }}
    >
      <Text style={{ color: "#111111" }}>Bubble! - CS147/147L</Text>
    </View>
  );
}
