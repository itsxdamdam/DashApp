// src/hooks/useStepTracker.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncSteps, getUserProfile } from '../services/firebase';

const STORAGE_KEYS = {
  BASELINE: 'dash_step_baseline',
  TODAY_DATE: 'dash_today_date',
  CACHED_STEPS: 'dash_cached_steps',
};

export interface StepData {
  todaySteps: number;
  totalSteps: number;
  dailyAverage: number;
  daysTracked: number;
  isPedometerAvailable: boolean;
  isLoading: boolean;
  currentGoal: number;
  goalProgress: number; // 0–1
}

function getTodayString() {
  return new Date().toISOString().split('T')[0];
}

function getMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function useStepTracker(uid: string | null, goal = 10000) {
  const [data, setData] = useState<StepData>({
    todaySteps: 0,
    totalSteps: 0,
    dailyAverage: 0,
    daysTracked: 0,
    isPedometerAvailable: false,
    isLoading: true,
    currentGoal: goal,
    goalProgress: 0,
  });

  const subscriptionRef = useRef<{ remove(): void } | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestStepsRef = useRef(0);

  const updateSteps = useCallback(
    (raw: number) => {
      latestStepsRef.current = raw;
      setData((prev) => {
        const progress = Math.min(raw / goal, 1);
        return {
          ...prev,
          todaySteps: raw,
          goalProgress: progress,
          isLoading: false,
        };
      });
    },
    [goal]
  );

  // Load Firebase profile data into state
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
      console.warn('loadProfile error:', e);
    }
  }, [uid]);

  // Sync steps to Firebase (debounced by interval)
  const doSync = useCallback(async () => {
    if (!uid) return;
    try {
      await syncSteps(uid, latestStepsRef.current);
      await loadProfile();
    } catch (e) {
      console.warn('syncSteps error:', e);
    }
  }, [uid, loadProfile]);

  const startPedometer = useCallback(async () => {
    const available = await Pedometer.isAvailableAsync();
    setData((prev) => ({ ...prev, isPedometerAvailable: available }));

    if (!available) {
      setData((prev) => ({ ...prev, isLoading: false }));
      return;
    }

    if (Platform.OS === 'ios') {
      // iOS: query historical steps from midnight → now for accuracy
      const start = getMidnight();
      const end = new Date();
      try {
        const result = await Pedometer.getStepCountAsync(start, end);
        updateSteps(result.steps);
        // Cache result
        await AsyncStorage.setItem(
          STORAGE_KEYS.CACHED_STEPS,
          JSON.stringify({ steps: result.steps, date: getTodayString() })
        );
      } catch (e) {
        console.warn('iOS stepCount error:', e);
      }

      // Also subscribe for live updates
      subscriptionRef.current = Pedometer.watchStepCount(async () => {
        const r = await Pedometer.getStepCountAsync(getMidnight(), new Date());
        updateSteps(r.steps);
      });
    } else {
      // Android: watch cumulative steps from sensor
      // We store a baseline at midnight to compute today's steps
      const cached = await AsyncStorage.getItem(STORAGE_KEYS.TODAY_DATE);
      const today = getTodayString();

      if (cached !== today) {
        // New day — reset baseline on first reading
        await AsyncStorage.setItem(STORAGE_KEYS.TODAY_DATE, today);
        await AsyncStorage.removeItem(STORAGE_KEYS.BASELINE);
      }

      subscriptionRef.current = Pedometer.watchStepCount(async (result) => {
        const baselineStr = await AsyncStorage.getItem(STORAGE_KEYS.BASELINE);

        if (!baselineStr) {
          // First reading of the day — set as baseline
          await AsyncStorage.setItem(
            STORAGE_KEYS.BASELINE,
            String(result.steps)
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

    // Sync to Firebase every 60 seconds
    syncTimerRef.current = setInterval(doSync, 60_000);

    // Sync when app comes to foreground
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        startPedometer(); // re-read steps (catches background steps on iOS)
        doSync();
      }
      if (state === 'background') {
        doSync(); // save before going to background
      }
    });

    return () => {
      subscriptionRef.current?.remove();
      if (syncTimerRef.current) clearInterval(syncTimerRef.current);
      sub.remove();
    };
  }, [uid, startPedometer, doSync, loadProfile]);

  return data;
}
