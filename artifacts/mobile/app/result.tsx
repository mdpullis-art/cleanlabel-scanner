import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { useScan, type IngredientItem } from "@/context/ScanContext";
import ScoreRing from "@/components/ScoreRing";

function RiskDot({ risk, colors }: { risk: string; colors: ReturnType<typeof useColors> }) {
  const color =
    risk === "high"
      ? colors.riskHigh
      : risk === "moderate"
      ? colors.riskModerate
      : colors.riskLow;
  return <View style={[styles.riskDot, { backgroundColor: color }]} />;
}

function IngredientRow({
  item,
  colors,
}: {
  item: IngredientItem;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.ingredientRow, { borderBottomColor: colors.border }]}>
      <RiskDot risk={item.risk} colors={colors} />
      <View style={styles.ingredientInfo}>
        <Text style={[styles.ingredientName, { color: colors.foreground }]}>
          {item.name}
        </Text>
        {item.reason && (
          <Text style={[styles.ingredientReason, { color: colors.mutedForeground }]}>
            {item.reason}
          </Text>
        )}
      </View>
      <Text
        style={[
          styles.riskLabel,
          {
            color:
              item.risk === "high"
                ? colors.riskHigh
                : item.risk === "moderate"
                ? colors.riskModerate
                : colors.riskLow,
          },
        ]}
      >
        {item.risk}
      </Text>
    </View>
  );
}

export default function ResultScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentResult } = useScan();
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  if (!currentResult) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.emptyState, { paddingTop: insets.top + webTopPad }]}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No result to display
          </Text>
          <Pressable
            style={[styles.backBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
            onPress={() => router.back()}
          >
            <Text style={styles.backBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const {
    score,
    rating,
    productName,
    ingredients,
    flagged,
    summary,
    personalizedNotes,
  } = currentResult;

  const highCount = ingredients.filter((i) => i.risk === "high").length;
  const moderateCount = ingredients.filter((i) => i.risk === "moderate").length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12 + webTopPad,
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={styles.closeBtn}
        >
          <Ionicons name="chevron-down" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          {productName}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 100 },
        ]}
      >
        <View style={[styles.scoreSection, { backgroundColor: colors.card }]}>
          <ScoreRing score={score} rating={rating} size={160} />
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.riskHigh }]}>
                {highCount}
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                High Risk
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.riskModerate }]}>
                {moderateCount}
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                Moderate
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>
                {ingredients.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
                Total
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
            SUMMARY
          </Text>
          <Text style={[styles.summaryText, { color: colors.foreground }]}>{summary}</Text>
        </View>

        {personalizedNotes ? (
          <View
            style={[
              styles.section,
              {
                backgroundColor: colors.secondary,
                borderLeftWidth: 3,
                borderLeftColor: colors.primary,
              },
            ]}
          >
            <View style={styles.sectionTitleRow}>
              <Ionicons name="person-circle-outline" size={16} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.primary }]}>
                YOUR PROFILE
              </Text>
            </View>
            <Text style={[styles.summaryText, { color: colors.foreground }]}>
              {personalizedNotes}
            </Text>
          </View>
        ) : null}

        {flagged.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
              FLAGGED INGREDIENTS
            </Text>
            {flagged.map((item, i) => (
              <IngredientRow key={i} item={item} colors={colors} />
            ))}
          </View>
        )}

        {ingredients.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>
              ALL INGREDIENTS ({ingredients.length})
            </Text>
            {ingredients.map((item, i) => (
              <IngredientRow key={i} item={item} colors={colors} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  scroll: {
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  scoreSection: {
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    gap: 24,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 32,
    marginHorizontal: 8,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  section: {
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  riskDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  ingredientInfo: {
    flex: 1,
    gap: 2,
  },
  ingredientName: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  ingredientReason: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  riskLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "capitalize",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  backBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
