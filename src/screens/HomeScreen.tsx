// src/screens/HomeScreen.tsx
import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { StepRing } from "../components/StepRing";
import { StatCard } from "../components/StatCard";
import { useStepTracker } from "../hooks/useStepTracker";

const DAILY_GOAL = 10_000;

const MOTIVATIONS = [
  { min: 0, max: 0.1, msg: "Let's get moving! 🚶" },
  { min: 0.1, max: 0.3, msg: "Good start, keep going! 💪" },
  { min: 0.3, max: 0.5, msg: "You're warming up! 🔥" },
  { min: 0.5, max: 0.75, msg: "Halfway there, crush it! ⚡" },
  { min: 0.75, max: 0.99, msg: "Almost at goal! Sprint! 🏃" },
  { min: 0.99, max: 2, msg: "Goal smashed! You're on fire! 🎯" },
];

function getMotivation(progress: number) {
  return (
    MOTIVATIONS.find((m) => progress >= m.min && progress < m.max)?.msg ??
    "Let's go!"
  );
}

interface Props {
  uid: string;
  displayName: string;
}

export function HomeScreen({ uid, displayName }: Props) {
  const steps = useStepTracker(uid, DAILY_GOAL);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const percent = Math.round(steps.goalProgress * 100);
  const motivation = getMotivation(steps.goalProgress);
  const remaining = Math.max(0, DAILY_GOAL - steps.todaySteps);

  const firstName = displayName.split(" ")[0];

  return (
    <LinearGradient
      colors={["#0A0A0F", "#080C10", "#0A0A0F"]}
      style={styles.bg}
    >
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View
          style={[
            styles.header,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View>
            <Text style={styles.greeting}>Hey {firstName} 👋</Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </Text>
          </View>
          <View style={styles.goalBadge}>
            <Text style={styles.goalBadgeText}>
              {DAILY_GOAL.toLocaleString()} goal
            </Text>
          </View>
        </Animated.View>

        {/* Main Ring */}
        <Animated.View
          style={[
            styles.ringWrap,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          {/* Glow */}
          <View style={styles.glow} />

          <StepRing progress={steps.goalProgress} size={280} strokeWidth={18} />

          {/* Center content */}
          <View style={styles.ringCenter}>
            {steps.isLoading ? (
              <Text style={styles.loadingText}>Counting...</Text>
            ) : (
              <>
                <Text style={styles.stepCount}>
                  {steps.todaySteps.toLocaleString()}
                </Text>
                <Text style={styles.stepLabel}>STEPS TODAY</Text>
                <View style={styles.percentBadge}>
                  <Text style={styles.percentText}>{percent}%</Text>
                </View>
              </>
            )}
          </View>
        </Animated.View>

        {/* Motivation */}
        <Animated.View style={{ opacity: fadeAnim }}>
          <Text style={styles.motivation}>{motivation}</Text>

          {remaining > 0 && (
            <Text style={styles.remaining}>
              {remaining.toLocaleString()} steps to goal
            </Text>
          )}
        </Animated.View>

        {steps.permissionDenied && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              🔒 Permission denied. Go to Settings → Apps → Dash → Permissions →
              Enable Physical Activity.
            </Text>
          </View>
        )}
        {!steps.permissionDenied &&
          !steps.isPedometerAvailable &&
          !steps.isLoading && (
            <View style={styles.warningBanner}>
              <Text style={styles.warningText}>
                ⚠️ Step counter hardware not found on this device.
              </Text>
            </View>
          )}

        {/* Stat Cards */}
        <Animated.View style={[styles.stats, { opacity: fadeAnim }]}>
          <StatCard
            label="Daily Avg"
            value={steps.dailyAverage}
            unit="steps"
            accent="#00FF87"
          />
          <StatCard
            label="Total Steps"
            value={steps.totalSteps}
            accent="#00D4FF"
          />
          <StatCard
            label="Days Active"
            value={steps.daysTracked}
            unit="days"
            accent="#FF6B6B"
          />
        </Animated.View>

        {/* Distance estimate */}
        <View style={styles.distanceCard}>
          <LinearGradient
            colors={["rgba(0,255,135,0.05)", "rgba(0,212,255,0.05)"]}
            style={styles.distanceGrad}
          >
            <Text style={styles.distanceValue}>
              {(steps.todaySteps * 0.000762).toFixed(2)} km
            </Text>
            <Text style={styles.distanceLabel}>estimated distance today</Text>
          </LinearGradient>
        </View>

        {/* Calories estimate */}
        <View style={styles.distanceCard}>
          <LinearGradient
            colors={["rgba(255,107,107,0.05)", "rgba(255,180,0,0.05)"]}
            style={styles.distanceGrad}
          >
            <Text style={[styles.distanceValue, { color: "#FF9A3C" }]}>
              ~{Math.round(steps.todaySteps * 0.04)} kcal
            </Text>
            <Text style={styles.distanceLabel}>estimated calories burned</Text>
          </LinearGradient>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  scroll: {
    paddingTop: 60,
    paddingBottom: 120,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  header: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 36,
  },
  greeting: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  date: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 13,
    marginTop: 2,
  },
  goalBadge: {
    backgroundColor: "rgba(0,255,135,0.1)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(0,255,135,0.2)",
  },
  goalBadgeText: {
    color: "#00FF87",
    fontSize: 12,
    fontWeight: "600",
  },
  ringWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  glow: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "rgba(0,255,135,0.04)",
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 16,
  },
  stepCount: {
    color: "#fff",
    fontSize: 52,
    fontWeight: "800",
    letterSpacing: -2,
  },
  stepLabel: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginTop: 2,
  },
  percentBadge: {
    marginTop: 8,
    backgroundColor: "rgba(0,255,135,0.12)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  percentText: {
    color: "#00FF87",
    fontSize: 13,
    fontWeight: "700",
  },
  motivation: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 6,
  },
  remaining: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 28,
  },
  warningBanner: {
    backgroundColor: "rgba(255,180,0,0.1)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(255,180,0,0.2)",
    width: "100%",
  },
  warningText: {
    color: "#FFB400",
    fontSize: 12,
    textAlign: "center",
  },
  stats: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginBottom: 12,
  },
  distanceCard: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  distanceGrad: {
    padding: 18,
    alignItems: "center",
  },
  distanceValue: {
    color: "#00FF87",
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  distanceLabel: {
    color: "rgba(255,255,255,0.35)",
    fontSize: 12,
    marginTop: 2,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});
