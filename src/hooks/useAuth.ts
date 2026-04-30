// src/hooks/useAuth.ts
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ensureAuth,
  initUserProfile,
  onAuthReady,
  UserProfile,
} from "../services/firebase";

const STORAGE = {
  NAME: "dash_display_name",
  GROUP: "dash_group_id",
  UID: "dash_uid",
};

export function useAuth() {
  const [uid, setUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isOnboarded, setIsOnboarded] = useState<boolean | null>(null); // null = loading
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthReady(async (authUid) => {
      setIsLoading(false);
      if (!authUid) {
        setIsOnboarded(false);
        return;
      }
      setUid(authUid);
      const name = await AsyncStorage.getItem(STORAGE.NAME);
      const group = await AsyncStorage.getItem(STORAGE.GROUP);
      if (name && group) {
        setIsOnboarded(true);
      } else {
        setIsOnboarded(false);
      }
    });
    return unsub;
  }, []);

  async function onboard(displayName: string, groupId: string) {
    setIsLoading(true);
    try {
      const authUid = await ensureAuth();
      const p = await initUserProfile(
        authUid,
        displayName.trim(),
        groupId.trim(),
      );
      await AsyncStorage.setItem(STORAGE.NAME, displayName.trim());
      await AsyncStorage.setItem(STORAGE.GROUP, groupId.trim());
      await AsyncStorage.setItem(STORAGE.UID, authUid);
      setUid(authUid);
      setProfile(p);
      setIsOnboarded(true);
    } finally {
      setIsLoading(false);
    }
  }

  async function getStoredGroupId(): Promise<string | null> {
    return AsyncStorage.getItem(STORAGE.GROUP);
  }

  async function getStoredName(): Promise<string | null> {
    return AsyncStorage.getItem(STORAGE.NAME);
  }

  return {
    uid,
    profile,
    isOnboarded,
    isLoading,
    onboard,
    getStoredGroupId,
    getStoredName,
  };
}
