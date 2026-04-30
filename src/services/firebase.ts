// src/services/firebase.ts
// ─────────────────────────────────────────────────────────────────────────────
// SETUP INSTRUCTIONS:
// 1. Go to https://console.firebase.google.com/ and create a new project
// 2. Add a Web app to your project
// 3. Copy the firebaseConfig object and replace the values below
// 4. Enable Firestore Database (in test mode to start)
// 5. Enable Authentication → Anonymous sign-in
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp, getApps } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment,
  Timestamp,
  getDocs,
} from "firebase/firestore";
import {
  initializeAuth,
  getReactNativePersistence,
  signInAnonymously,
  onAuthStateChanged,
} from "firebase/auth";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";

// Import the functions you need from the SDKs you need
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBK7b6NywlbD63NRq4b9Shjgydn-fmDO2s",
  authDomain: "dash-62636.firebaseapp.com",
  projectId: "dash-62636",
  storageBucket: "dash-62636.firebasestorage.app",
  messagingSenderId: "101161607197",
  appId: "1:101161607197:web:487d74747ffd4833f426f4",
  measurementId: "G-J9C0W72T20",
};

// Initialize Firebase

// Initialize Firebase (avoid re-init on hot reload)
const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app);
const analytics = getAnalytics(app);

// initializeAuth can only be called once per app instance.
// The try/catch handles hot reload where it may already be initialized.
let _auth: ReturnType<typeof initializeAuth>;
try {
  _auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage),
  });
} catch {
  const { getAuth } = require("firebase/auth");
  _auth = getAuth(app);
}
export const auth = _auth;

// ─────────────────────────────────────────────────────────────────────────────
// Auth
// ─────────────────────────────────────────────────────────────────────────────
export async function ensureAuth(): Promise<string> {
  if (auth.currentUser) return auth.currentUser.uid;
  const { user } = await signInAnonymously(auth);
  return user.uid;
}

export function onAuthReady(cb: (uid: string | null) => void) {
  return onAuthStateChanged(auth, (user) => cb(user?.uid ?? null));
}

// ─────────────────────────────────────────────────────────────────────────────
// Firestore schema
//
// /users/{uid}
//   displayName: string
//   groupId: string
//   todaySteps: number
//   totalSteps: number
//   dailyAverage: number
//   daysTracked: number
//   lastUpdated: Timestamp
//   lastResetDate: string  (YYYY-MM-DD)
//
// /groups/{groupId}
//   name: string
//   createdAt: Timestamp
//   memberCount: number
//
// /groups/{groupId}/members/{uid}  (mirrors user data for leaderboard)
//   displayName: string
//   todaySteps: number
//   totalSteps: number
//   dailyAverage: number
//   daysTracked: number
//   lastUpdated: Timestamp
// ─────────────────────────────────────────────────────────────────────────────

export interface UserProfile {
  uid: string;
  displayName: string;
  groupId: string;
  todaySteps: number;
  totalSteps: number;
  dailyAverage: number;
  daysTracked: number;
  lastUpdated: Timestamp | null;
  lastResetDate: string;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  todaySteps: number;
  totalSteps: number;
  dailyAverage: number;
  daysTracked: number;
}

// Create or fetch user profile
export async function initUserProfile(
  uid: string,
  displayName: string,
  groupId: string,
): Promise<UserProfile> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return { uid, ...(snap.data() as Omit<UserProfile, "uid">) };
  }

  const today = getTodayString();
  const profile: Omit<UserProfile, "uid"> = {
    displayName,
    groupId,
    todaySteps: 0,
    totalSteps: 0,
    dailyAverage: 0,
    daysTracked: 0,
    lastUpdated: null,
    lastResetDate: today,
  };

  await setDoc(ref, profile);

  // Join group
  await joinGroup(uid, displayName, groupId);

  return { uid, ...profile };
}

// Sync step count — handles daily reset automatically
export async function syncSteps(uid: string, pedometerSteps: number) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data() as Omit<UserProfile, "uid">;
  const today = getTodayString();
  const isNewDay = data.lastResetDate !== today;

  let todaySteps = pedometerSteps;
  let totalSteps = data.totalSteps;
  let daysTracked = data.daysTracked;

  if (isNewDay) {
    // Accumulate yesterday's steps into totals
    if (data.todaySteps > 0) {
      totalSteps += data.todaySteps;
      daysTracked += 1;
    }
    todaySteps = pedometerSteps; // fresh start from pedometer
  }

  const dailyAverage =
    daysTracked > 0 ? Math.round(totalSteps / daysTracked) : 0;

  const update = {
    todaySteps,
    totalSteps,
    dailyAverage,
    daysTracked,
    lastUpdated: serverTimestamp(),
    lastResetDate: today,
  };

  await updateDoc(ref, update);

  // Sync to group leaderboard
  if (data.groupId) {
    await updateGroupMember(uid, data.groupId, {
      displayName: data.displayName,
      todaySteps,
      totalSteps,
      dailyAverage,
      daysTracked,
    });
  }
}

async function joinGroup(uid: string, displayName: string, groupId: string) {
  // Create group if doesn't exist
  const groupRef = doc(db, "groups", groupId);
  const groupSnap = await getDoc(groupRef);
  if (!groupSnap.exists()) {
    await setDoc(groupRef, {
      name: groupId,
      createdAt: serverTimestamp(),
      memberCount: 0,
    });
  }

  // Add member
  const memberRef = doc(db, "groups", groupId, "members", uid);
  await setDoc(memberRef, {
    displayName,
    todaySteps: 0,
    totalSteps: 0,
    dailyAverage: 0,
    daysTracked: 0,
    lastUpdated: serverTimestamp(),
  });

  await updateDoc(groupRef, { memberCount: increment(1) });
}

async function updateGroupMember(
  uid: string,
  groupId: string,
  data: Omit<LeaderboardEntry, "uid">,
) {
  const ref = doc(db, "groups", groupId, "members", uid);
  await setDoc(
    ref,
    { ...data, lastUpdated: serverTimestamp() },
    { merge: true },
  );
}

// Real-time leaderboard listener
export function subscribeLeaderboard(
  groupId: string,
  callback: (entries: LeaderboardEntry[]) => void,
) {
  const q = query(
    collection(db, "groups", groupId, "members"),
    orderBy("todaySteps", "desc"),
  );

  return onSnapshot(q, (snap) => {
    const entries: LeaderboardEntry[] = snap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as Omit<LeaderboardEntry, "uid">),
    }));
    callback(entries);
  });
}

// Get user profile once
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return { uid, ...(snap.data() as Omit<UserProfile, "uid">) };
}

function getTodayString(): string {
  return new Date().toISOString().split("T")[0];
}
