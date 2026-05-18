import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { useHistory } from "@/context/HistoryContext";
import { useScan, type ScanResult } from "@/context/ScanContext";

function ScoreBadge({ score, rating, colors }: { score: number; rating: string; colors: ReturnType<typeof useColors> }) {
  const color =
    score >= 80
      ? colors.scoreExcellent
      : score >= 60
      ? colors.scoreGood
      : score >= 40
      ? colors.scorePoor
      : colors.scoreBad;

  return (
    <View style={[styles.badge, { backgroundColor: color + "20", borderColor: color + "40" }]}>
      <Text style={[styles.badgeScore, { color }]}>{score}</Text>
      <Text style={[styles.badgeRating, { color }]}>{rating}</Text>
    </View>
  );
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${Math.floor(diffHours)}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return d.toLocaleDateString();
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { history, removeScan, clearHistory } = useHistory();
  const { setCurrentResult } = useScan();
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  function handleOpen(item: ScanResult) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentResult(item);
    router.push("/result");
  }

  function handleDelete(scannedAt: number) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Remove Scan", "Remove this scan from your history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => removeScan(scannedAt),
      },
    ]);
  }

  function handleClear() {
    Alert.alert("Clear History", "Remove all scan history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear All",
        style: "destructive",
        onPress: () => clearHistory(),
      },
    ]);
  }

  const webBottomPad = Platform.OS === "web" ? 34 : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 16 + webTopPad,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.foreground }]}>History</Text>
        {history.length > 0 && (
          <Pressable onPress={handleClear}>
            <Text style={[styles.clearBtn, { color: colors.destructive }]}>Clear</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => String(item.scannedAt)}
        scrollEnabled={history.length > 0}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.list,
          {
            paddingBottom: insets.bottom + webBottomPad + 100,
            flexGrow: history.length === 0 ? 1 : undefined,
          },
        ]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={52} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No scans yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
              Scan a product label to see its health score here
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: colors.radius,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
            onPress={() => handleOpen(item)}
            onLongPress={() => handleDelete(item.scannedAt)}
          >
            <View style={styles.cardLeft}>
              <Text
                style={[styles.productName, { color: colors.foreground }]}
                numberOfLines={1}
              >
                {item.productName}
              </Text>
              <Text style={[styles.cardDate, { color: colors.mutedForeground }]}>
                {formatDate(item.scannedAt)} · {item.ingredients.length} ingredients
              </Text>
              {item.flagged.length > 0 && (
                <View style={styles.flagRow}>
                  <Ionicons name="warning-outline" size={12} color={colors.scoreBad} />
                  <Text style={[styles.flagText, { color: colors.scoreBad }]}>
                    {item.flagged.length} flagged
                  </Text>
                </View>
              )}
            </View>
            <ScoreBadge score={item.score} rating={item.rating} colors={colors} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  clearBtn: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    paddingBottom: 4,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderWidth: 1,
    marginBottom: 0,
    gap: 12,
  },
  cardLeft: {
    flex: 1,
    gap: 4,
  },
  productName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  cardDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  flagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  flagText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  badge: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 60,
    gap: 1,
  },
  badgeScore: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    lineHeight: 22,
  },
  badgeRating: {
    fontSize: 9,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
});
