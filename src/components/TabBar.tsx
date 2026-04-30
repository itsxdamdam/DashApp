// src/components/TabBar.tsx
import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface TabItem {
  key: string;
  label: string;
  icon: string;
}

const TABS: TabItem[] = [
  { key: 'home', label: 'My Steps', icon: '🏃' },
  { key: 'group', label: 'Group', icon: '🏆' },
];

interface Props {
  active: string;
  onPress: (key: string) => void;
}

export function TabBar({ active, onPress }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 8 }]}>
      <LinearGradient
        colors={['rgba(10,10,15,0.95)', 'rgba(10,10,15,1)']}
        style={styles.bg}
      >
        <View style={styles.inner}>
          {TABS.map((tab) => {
            const isActive = active === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tab}
                onPress={() => onPress(tab.key)}
                activeOpacity={0.7}
              >
                {isActive && (
                  <LinearGradient
                    colors={['rgba(0,255,135,0.12)', 'rgba(0,212,255,0.08)']}
                    style={styles.activeGrad}
                  />
                )}
                <Text style={[styles.icon, isActive && styles.iconActive]}>
                  {tab.icon}
                </Text>
                <Text style={[styles.label, isActive && styles.labelActive]}>
                  {tab.label}
                </Text>
                {isActive && <View style={styles.indicator} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  bg: { paddingTop: 8 },
  inner: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  activeGrad: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
  },
  icon: {
    fontSize: 22,
    marginBottom: 2,
    opacity: 0.5,
  },
  iconActive: {
    opacity: 1,
  },
  label: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    fontWeight: '600',
  },
  labelActive: {
    color: '#00FF87',
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    width: 24,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#00FF87',
  },
});
