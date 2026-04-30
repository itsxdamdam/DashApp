// App.tsx — Root entry point
import React, { useState, useEffect } from "react";
import { View, ActivityIndicator, StyleSheet, AppRegistry } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ensureAuth } from "./src/services/firebase";
import { OnboardingScreen } from "@/screens/OnboardingScreen";
import { useAuth } from "@/hooks/useAuth";
import { HomeScreen } from "@/screens/HomeScreen";
import { GroupScreen } from "@/screens/GroupScreen";
import { TabBar } from "@/components/TabBar";

export default function App() {
  const { uid, isOnboarded, isLoading, onboard } = useAuth();
  const [activeTab, setActiveTab] = useState<"home" | "group">("home");
  const [displayName, setDisplayName] = useState("");
  const [groupId, setGroupId] = useState("");

  useEffect(() => {
    // Load stored name/group for display
    (async () => {
      const name = await AsyncStorage.getItem("dash_display_name");
      const group = await AsyncStorage.getItem("dash_group_id");
      if (name) setDisplayName(name);
      if (group) setGroupId(group);
    })();
  }, [isOnboarded]);

  if (isLoading || isOnboarded === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#00FF87" size="large" />
      </View>
    );
  }

  if (!isOnboarded) {
    return (
      <SafeAreaProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <OnboardingScreen
            onComplete={async (name, group) => {
              await onboard(name, group);
              setDisplayName(name);
              setGroupId(group);
            }}
          />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: "#0A0A0F" }}>
          {/* Screens */}
          <View style={{ flex: 1 }}>
            {activeTab === "home" ? (
              <HomeScreen uid={uid!} displayName={displayName} />
            ) : (
              <GroupScreen uid={uid!} groupId={groupId} />
            )}
          </View>

          {/* Tab Bar */}
          <TabBar
            active={activeTab}
            onPress={(key) => setActiveTab(key as "home" | "group")}
          />
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: "#0A0A0F",
    alignItems: "center",
    justifyContent: "center",
  },
});

AppRegistry.registerComponent("main", () => App);
