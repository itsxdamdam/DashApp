// src/hooks/useStepTracker.ts
import { useState, useEffect, useRef, useCallback } from "react";
import {
  AppState,
  AppStateStatus,
  Platform,
  PermissionsAndroid,
  Alert,
} from "react-native";
import { Pedometer } from "expo-sensors";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { syncSteps, getUserProfile } from "../services/firebase";

const STORAGE_KEYS = {
  BASELINE: "dash_step_baseline",
  TODAY_DATE: "dash_today_date",
  CACHED_STEPS: "dash_cached_steps",
};

export interface StepData {
  todaySteps: number;
  totalSteps: number;
  dailyAverage: number;
  daysTracked: number;
  isPedometerAvailable: boolean;
  isLoading: boolean;
  permissionDenied: boolean;
  currentGoal: number;
  goalProgress: number;
}

function getTodayString() {
  return new Date().toISOString().split("T")[0];
}

function getMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Request Android ACTIVITY_RECOGNITION permission at runtime
async function requestAndroidPermission(): Promise<boolean> {
  if (Platform.OS !== "android") return true;

  try {
    // Android 10+ (API 29+) requires runtime permission
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION,
      {
        title: "Step Counter Permission",
        message:
          "Dash needs access to your physical activity to count your steps.",
        buttonNeutral: "Ask Me Later",
        buttonNegative: "Cancel",
        buttonPositive: "Allow",
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch (e) {
    console.warn("Permission error:", e);
    return false;
  }
}

export function useStepTracker(uid: string | null, goal = 10000) {
  const [data, setData] = useState<StepData>({
    todaySteps: 0,
    totalSteps: 0,
    dailyAverage: 0,
    daysTracked: 0,
    isPedometerAvailable: false,
    isLoading: true,
    permissionDenied: false,
    currentGoal: goal,
    goalProgress: 0,
  });

  const subscriptionRef = useRef<{ remove(): void } | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestStepsRef = useRef(0);

  const updateSteps = useCallback(
    (raw: number) => {
      latestStepsRef.current = raw;
      setData((prev) => ({
        ...prev,
        todaySteps: raw,
        goalProgress: Math.min(raw / goal, 1),
        isLoading: false,
      }));
    },
    [goal],
  );

  const loadProfile = useCallback(async () => {
    if (!uid) return;
    try {
      const profile = await getUserProfile(uid);
      if (!profile) return;
      setData((prev) => ({
        ...prev,
        totalSteps: profile.totalSteps,
        dailyAverage: profile.dailyAverage,
        daysTracked: profile.daysTracked,
      }));
    } catch (e) {
      console.warn("loadProfile error:", e);
    }
  }, [uid]);

  const doSync = useCallback(async () => {
    if (!uid) return;
    try {
      await syncSteps(uid, latestStepsRef.current);
      await loadProfile();
    } catch (e) {
      console.warn("syncSteps error:", e);
    }
  }, [uid, loadProfile]);

  const startPedometer = useCallback(async () => {
    // Step 1: Request permission on Android
    if (Platform.OS === "android") {
      const granted = await requestAndroidPermission();
      if (!granted) {
        setData((prev) => ({
          ...prev,
          isLoading: false,
          permissionDenied: true,
          isPedometerAvailable: false,
        }));
        Alert.alert(
          "Permission Required",
          "Dash needs Activity Recognition permission to count steps. Please enable it in Settings → Apps → Dash → Permissions.",
          [{ text: "OK" }],
        );
        return;
      }
    }

    // Step 2: Check if pedometer hardware is available
    const available = await Pedometer.isAvailableAsync();
    setData((prev) => ({ ...prev, isPedometerAvailable: available }));

    if (!available) {
      setData((prev) => ({ ...prev, isLoading: false }));
      return;
    }

    // Step 3: Start counting
    if (Platform.OS === "ios") {
      // iOS: query Apple Health from midnight → now
      try {
        const result = await Pedometer.getStepCountAsync(
          getMidnight(),
          new Date(),
        );
        updateSteps(result.steps);
        await AsyncStorage.setItem(
          STORAGE_KEYS.CACHED_STEPS,
          JSON.stringify({ steps: result.steps, date: getTodayString() }),
        );
      } catch (e) {
        console.warn("iOS stepCount error:", e);
        setData((prev) => ({ ...prev, isLoading: false }));
      }

      // Live updates
      subscriptionRef.current?.remove();
      subscriptionRef.current = Pedometer.watchStepCount(async () => {
        try {
          const r = await Pedometer.getStepCountAsync(
            getMidnight(),
            new Date(),
          );
          updateSteps(r.steps);
        } catch (e) {
          console.warn("iOS watch error:", e);
        }
      });
    } else {
      // Android: uses cumulative steps since last reboot
      // We store a baseline at the start of each day
      const storedDate = await AsyncStorage.getItem(STORAGE_KEYS.TODAY_DATE);
      const today = getTodayString();

      if (storedDate !== today) {
        // New day — clear yesterday's baseline
        await AsyncStorage.setItem(STORAGE_KEYS.TODAY_DATE, today);
        await AsyncStorage.removeItem(STORAGE_KEYS.BASELINE);
      }

      // Remove old subscription before starting new one
      subscriptionRef.current?.remove();

      subscriptionRef.current = Pedometer.watchStepCount(async (result) => {
        const baselineStr = await AsyncStorage.getItem(STORAGE_KEYS.BASELINE);

        if (!baselineStr) {
          // First reading — record as today's starting point
          await AsyncStorage.setItem(
            STORAGE_KEYS.BASELINE,
            String(result.steps),
          );
          updateSteps(0);
        } else {
          const baseline = parseInt(baselineStr, 10);
          const todaySteps = Math.max(0, result.steps - baseline);
          updateSteps(todaySteps);
        }
      });
    }
  }, [updateSteps]);

  useEffect(() => {
    if (!uid) return;

    loadProfile();
    startPedometer();

    syncTimerRef.current = setInterval(doSync, 60_000);

    const sub = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "active") {
        startPedometer();
        doSync();
      }
      if (state === "background") {
        doSync();
      }
    });

    return () => {
      subscriptionRef.current?.remove();
      if (syncTimerRef.current) clearInterval(syncTimerRef.current);
      sub.remove();
    };
  }, [uid]);

  return data;
}
