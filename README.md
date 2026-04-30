# 🏃 Dash — Step Tracker App

A React Native + Expo step tracking app with real-time group leaderboards powered by Firebase.

---

## Screenshots

| My Steps | Group Leaderboard | Onboarding |
|---|---|---|
| Circular ring showing today's steps | Real-time ranked group members | Name + group code setup |

---

## Features

- **📱 Native step counting** using device accelerometer/pedometer (iOS Health + Android Activity Recognition)
- **🔄 Daily reset** — steps reset at midnight, previous day's count accumulates into running total
- **📊 Stats** — today's steps, daily average, total steps, days active, distance (km), calories
- **🏆 Live leaderboard** — real-time Firestore updates sorted by today's steps
- **👥 Group system** — join any group by sharing a code
- **💾 Offline-tolerant** — steps cached locally, synced to Firebase every 60s
- **🌑 Dark UI** — sleek dark theme with gradient accents

---

## Quick Start

### 1. Clone & Install

```bash
git clone <your-repo>
cd dash
npm install
```

### 2. Set up Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project (e.g. "dash-app")
3. Add a **Web app** (the SDK works for React Native too)
4. Copy the `firebaseConfig` object
5. Open `src/services/firebase.ts` and replace the placeholder config:

```ts
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};
```

6. In Firebase Console → **Authentication** → Sign-in method → Enable **Anonymous**
7. In Firebase Console → **Firestore Database** → Create database (start in **test mode** for development)

### 3. Deploy Firestore Security Rules

```bash
npm install -g firebase-tools
firebase login
firebase init firestore  # select your project
firebase deploy --only firestore:rules
```

### 4. Run the App

```bash
# Start Expo
npx expo start

# On your phone: scan QR code with Expo Go app
# Or run on simulator:
npx expo run:ios
npx expo run:android
```

---

## Project Structure

```
dash/
├── App.tsx                    # Root with auth gate + tab nav
├── app.json                   # Expo config + permissions
├── src/
│   ├── services/
│   │   └── firebase.ts        # All Firebase operations
│   ├── hooks/
│   │   ├── useAuth.ts         # Auth + onboarding state
│   │   └── useStepTracker.ts  # Pedometer + sync logic
│   ├── screens/
│   │   ├── OnboardingScreen.tsx  # Name + group code setup
│   │   ├── HomeScreen.tsx        # Steps ring + stats
│   │   └── GroupScreen.tsx       # Real-time leaderboard
│   └── components/
│       ├── StepRing.tsx       # Animated SVG progress ring
│       ├── StatCard.tsx       # Stat display card
│       └── TabBar.tsx         # Custom bottom tab bar
├── firestore.rules            # Security rules
└── babel.config.js
```

---

## How Step Tracking Works

### iOS
- Uses `Pedometer.getStepCountAsync(midnight, now)` to get today's accurate step count from Apple Health
- Subscribes to live updates via `Pedometer.watchStepCount`
- Requires motion & fitness permission

### Android
- Uses `Pedometer.watchStepCount` which returns cumulative steps since last reboot
- Stores a **baseline** reading at the start of each day in AsyncStorage
- `todaySteps = currentReading - baseline`
- Requires `ACTIVITY_RECOGNITION` permission

### Daily Reset Logic (Firebase)
When `syncSteps()` runs and `lastResetDate !== today`:
1. Previous day's `todaySteps` are added to `totalSteps`
2. `daysTracked` increments
3. `dailyAverage = totalSteps / daysTracked` is recalculated
4. `todaySteps` resets to current pedometer reading

---

## Firestore Data Schema

```
/users/{uid}
  displayName: string
  groupId: string
  todaySteps: number
  totalSteps: number
  dailyAverage: number
  daysTracked: number
  lastUpdated: Timestamp
  lastResetDate: string   // "YYYY-MM-DD"

/groups/{groupId}
  name: string
  createdAt: Timestamp
  memberCount: number

/groups/{groupId}/members/{uid}
  displayName: string
  todaySteps: number
  totalSteps: number
  dailyAverage: number
  daysTracked: number
  lastUpdated: Timestamp
```

---

## Permissions Required

| Platform | Permission | Why |
|---|---|---|
| iOS | NSMotionUsageDescription | Count steps via accelerometer |
| iOS | NSHealthShareUsageDescription | Read from Apple Health |
| Android | ACTIVITY_RECOGNITION | Count steps via sensor |

---

## Customization

- **Daily goal**: Change `DAILY_GOAL = 10_000` in `HomeScreen.tsx`
- **Sync frequency**: Change the `60_000` ms interval in `useStepTracker.ts`
- **Colors**: Edit gradient stops in `StepRing.tsx` and across screens

---

## Known Limitations

- **Simulator/Emulator**: Pedometer doesn't work in simulators. Test on a real device.
- **Background tracking**: Expo's managed workflow has limited background capabilities. For full background step counting, consider ejecting to bare workflow and adding a native background service.
- **Firebase free tier**: Spark plan allows 50K reads + 20K writes/day — plenty for personal use.
