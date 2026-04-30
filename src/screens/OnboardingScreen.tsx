// src/screens/OnboardingScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';

interface Props {
  onComplete: (name: string, group: string) => Promise<void>;
}

export function OnboardingScreen({ onComplete }: Props) {
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'name' | 'group'>('name');

  async function handleSubmit() {
    if (!name.trim() || !group.trim()) {
      Alert.alert('Missing info', 'Please enter your name and group code.');
      return;
    }
    setLoading(true);
    try {
      await onComplete(name, group);
    } catch (e) {
      Alert.alert('Error', 'Could not connect. Check your Firebase config.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <LinearGradient colors={['#0A0A0F', '#0D1117', '#0A0A0F']} style={styles.bg}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        {/* Logo */}
        <View style={styles.logoWrap}>
          <View style={styles.logoRing}>
            <Text style={styles.logoText}>D</Text>
          </View>
          <Text style={styles.appName}>dash</Text>
          <Text style={styles.tagline}>Track. Compete. Move.</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>YOUR NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Alex"
              placeholderTextColor="rgba(255,255,255,0.2)"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => setStep('group')}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>GROUP CODE</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. teamalpha"
              placeholderTextColor="rgba(255,255,255,0.2)"
              value={group}
              onChangeText={(t) => setGroup(t.toLowerCase().replace(/\s/g, ''))}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />
            <Text style={styles.hint}>Share this code with friends to compete together</Text>
          </View>

          <TouchableOpacity
            style={[styles.btn, (!name || !group) && styles.btnDisabled]}
            onPress={handleSubmit}
            disabled={loading || !name || !group}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#00FF87', '#00D4FF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.btnGrad}
            >
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.btnText}>Start Dashing →</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 52,
  },
  logoRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: '#00FF87',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoText: {
    color: '#00FF87',
    fontSize: 32,
    fontWeight: '800',
  },
  appName: {
    color: '#fff',
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -2,
  },
  tagline: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 13,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 6,
  },
  form: { gap: 20 },
  inputGroup: { gap: 8 },
  inputLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    color: '#fff',
    fontSize: 17,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontWeight: '500',
  },
  hint: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 12,
  },
  btn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.4 },
  btnGrad: {
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
