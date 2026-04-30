// src/screens/GroupScreen.tsx
import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Animated,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { LeaderboardEntry, subscribeLeaderboard } from "../services/firebase";

const MEDALS = ["🥇", "🥈", "🥉"];
const RANK_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];

interface Props {
  uid: string;
  groupId: string;
}

function LeaderboardRow({
  entry,
  rank,
  isMe,
  delay,
}: {
  entry: LeaderboardEntry;
  rank: number;
  isMe: boolean;
  delay: number;
}) {
  const slideAnim = useRef(new Animated.Value(50)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const isTop3 = rank <= 3;
  const rankColor = isTop3 ? RANK_COLORS[rank - 1] : "rgba(255,255,255,0.2)";
  const barWidth = `${Math.min((entry.todaySteps / 10000) * 100, 100)}%`;

  return (
    <Animated.View
      style={[
        styles.row,
        isMe && styles.rowMe,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      {/* Rank */}
      <View style={styles.rankWrap}>
        {isTop3 ? (
          <Text style={styles.medal}>{MEDALS[rank - 1]}</Text>
        ) : (
          <Text style={[styles.rankNum, { color: rankColor }]}>{rank}</Text>
        )}
      </View>

      {/* Avatar */}
      <View style={[styles.avatar, isMe && styles.avatarMe]}>
        <Text style={styles.avatarText}>
          {entry.displayName.charAt(0).toUpperCase()}
        </Text>
      </View>

      {/* Info */}
      <View style={styles.info}>
        <View style={styles.infoTop}>
          <Text style={[styles.name, isMe && styles.nameMe]} numberOfLines={1}>
            {entry.displayName}
            {isMe ? " (you)" : ""}
          </Text>
          <Text style={[styles.stepCount, isTop3 && { color: rankColor }]}>
            {entry.todaySteps.toLocaleString()}
          </Text>
        </View>

        {/* Progress bar */}
        <View style={styles.barTrack}>
          <View
            style={[
              styles.barFill,
              {
                width: barWidth as any,
                backgroundColor: isMe ? "#00FF87" : rankColor,
              },
            ]}
          />
        </View>

        <View style={styles.infoBottom}>
          <Text style={styles.subLabel}>
            avg {entry.dailyAverage.toLocaleString()} · {entry.daysTracked}d
          </Text>
          <Text style={styles.subLabel}>
            {Math.min(100, Math.round((entry.todaySteps / 10000) * 100))}% of
            goal
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

export function GroupScreen({ uid, groupId }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const headerFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(headerFade, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    const unsub = subscribeLeaderboard(groupId, (data) => {
      setEntries(data);
      setLoading(false);
    });

    return unsub;
  }, [groupId]);

  const totalGroupSteps = entries.reduce((s, e) => s + e.todaySteps, 0);
  const myRank = entries.findIndex((e) => e.uid === uid) + 1;

  return (
    <LinearGradient
      colors={["#0A0A0F", "#080C10", "#0A0A0F"]}
      style={styles.bg}
    >
      <StatusBar style="light" />

      {/* Header */}
      <Animated.View style={[styles.header, { opacity: headerFade }]}>
        <View>
          <Text style={styles.groupLabel}>GROUP</Text>
          <Text style={styles.groupName}>#{groupId}</Text>
        </View>
        <View style={styles.membersBadge}>
          <Text style={styles.membersText}>{entries.length} members</Text>
        </View>
      </Animated.View>

      {/* Group Stats Bar */}
      <Animated.View style={[styles.groupStats, { opacity: headerFade }]}>
        <View style={styles.groupStatItem}>
          <Text style={styles.groupStatValue}>
            {totalGroupSteps.toLocaleString()}
          </Text>
          <Text style={styles.groupStatLabel}>Group Steps Today</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.groupStatItem}>
          <Text style={[styles.groupStatValue, { color: "#00FF87" }]}>
            #{myRank || "—"}
          </Text>
          <Text style={styles.groupStatLabel}>Your Rank</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.groupStatItem}>
          <Text style={styles.groupStatValue}>
            {entries.length > 0
              ? Math.round(totalGroupSteps / entries.length).toLocaleString()
              : "0"}
          </Text>
          <Text style={styles.groupStatLabel}>Avg Steps</Text>
        </View>
      </Animated.View>

      {/* Leaderboard */}
      <FlatList
        data={entries}
        keyExtractor={(item) => item.uid}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <Text style={styles.sectionTitle}>TODAY'S LEADERBOARD</Text>
        }
        ListEmptyComponent={
          loading ? (
            <Text style={styles.emptyText}>Loading rankings...</Text>
          ) : (
            <Text style={styles.emptyText}>
              No members yet. Share your group code!
            </Text>
          )
        }
        renderItem={({ item, index }) => (
          <LeaderboardRow
            entry={item}
            rank={index + 1}
            isMe={item.uid === uid}
            delay={index * 60}
          />
        )}
      />

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Invite friends with code:{" "}
          <Text style={styles.footerCode}>{groupId}</Text>
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  groupLabel: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  groupName: {
    color: "#fff",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginTop: 2,
  },
  membersBadge: {
    backgroundColor: "rgba(0,212,255,0.1)",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(0,212,255,0.2)",
  },
  membersText: {
    color: "#00D4FF",
    fontSize: 12,
    fontWeight: "600",
  },
  groupStats: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  groupStatItem: {
    flex: 1,
    alignItems: "center",
  },
  groupStatValue: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  groupStatLabel: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 10,
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 3,
    textAlign: "center",
  },
  divider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginVertical: 4,
  },
  sectionTitle: {
    color: "rgba(255,255,255,0.25)",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: 12,
    marginHorizontal: 4,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    gap: 12,
  },
  rowMe: {
    backgroundColor: "rgba(0,255,135,0.05)",
    borderColor: "rgba(0,255,135,0.2)",
  },
  rankWrap: {
    width: 28,
    alignItems: "center",
  },
  medal: {
    fontSize: 20,
  },
  rankNum: {
    fontSize: 16,
    fontWeight: "700",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: {
    backgroundColor: "rgba(0,255,135,0.15)",
  },
  avatarText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  info: {
    flex: 1,
    gap: 6,
  },
  infoTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  name: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  nameMe: {
    color: "#00FF87",
  },
  stepCount: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  barTrack: {
    height: 3,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 2,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 2,
  },
  infoBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  subLabel: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 11,
  },
  emptyText: {
    color: "rgba(255,255,255,0.3)",
    textAlign: "center",
    fontSize: 14,
    marginTop: 40,
  },
  footer: {
    position: "absolute",
    bottom: 100,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  footerText: {
    color: "rgba(255,255,255,0.25)",
    fontSize: 12,
  },
  footerCode: {
    color: "#00D4FF",
    fontWeight: "700",
  },
});
