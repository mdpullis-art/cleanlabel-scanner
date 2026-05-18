import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const POPCORN_MASCOT = require("../assets/images/popcorn-mascot.png");

import { useScan } from "@/context/ScanContext";

const GREEN_DARK = "#2D5016";
const GREEN_MID = "#4A7C2F";
const CREAM = "#F5F2EA";
const CARD_BG = "#FFFFFF";
const MUTED = "#7A7A6A";

function scoreDotColor(score: number) {
  if (score >= 80) return "#2D7A1A";
  if (score >= 60) return "#E8A020";
  if (score >= 40) return "#E05A20";
  return "#C0392B";
}

function levelDotColor(level: string) {
  if (level === "Low") return "#2D7A1A";
  if (level === "Moderate") return "#E8A020";
  return "#C0392B";
}

function BadgeChip({
  label,
  color,
  bg,
}: {
  label: string;
  color: string;
  bg: string;
}) {
  return (
    <View style={[styles.badgeChip, { backgroundColor: bg }]}>
      <Text style={[styles.badgeChipText, { color }]}>{label}</Text>
    </View>
  );
}

function ExpandRow({
  icon,
  label,
  badge,
  badgeColor,
  badgeBg,
  dotColor,
  expanded,
  onToggle,
  children,
}: {
  icon: string;
  label: string;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  dotColor: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.expandRowWrapper}>
      <Pressable style={styles.expandRowHeader} onPress={onToggle}>
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={20} color={MUTED} />
        <Text style={styles.expandRowLabel}>{label}</Text>
        <BadgeChip label={badge} color={badgeColor} bg={badgeBg} />
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={MUTED}
        />
      </Pressable>
      {expanded && <View style={styles.expandRowBody}>{children}</View>}
    </View>
  );
}

export default function ResultScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentResult } = useScan();
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  const [seedExpanded, setSeedExpanded] = useState(false);
  const [procExpanded, setProcExpanded] = useState(false);
  const [addExpanded, setAddExpanded] = useState(false);

  if (!currentResult) {
    return (
      <View style={[styles.container, { backgroundColor: CREAM }]}>
        <View style={[styles.emptyState, { paddingTop: insets.top + webTopPad }]}>
          <Ionicons name="alert-circle-outline" size={48} color={MUTED} />
          <Text style={styles.emptyText}>No result to display</Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const {
    score,
    rating,
    productName,
    brand,
    aiSays,
    summary,
    personalizedNotes,
    seedOils,
    processingProfile,
    additives,
    rawIngredients,
    ingredients,
    alternative,
  } = currentResult;

  const dotColor = scoreDotColor(score);

  // Seed oils
  const seedPresent = seedOils?.present ?? false;
  const seedItems = seedOils?.items ?? [];
  const seedBadge = seedPresent ? "Present" : "None";
  const seedBadgeColor = seedPresent ? "#C0392B" : GREEN_DARK;
  const seedBadgeBg = seedPresent ? "#FEE8E8" : "#E8F5E0";
  const seedDot = seedPresent ? "#C0392B" : "#2D7A1A";

  // Processing
  const procLevel = processingProfile?.level ?? "Moderate";
  const procScore = processingProfile?.score ?? 50;
  const procBadge = procLevel;
  const procDot = levelDotColor(procLevel);
  const procBadgeColor = procDot;
  const procBadgeBg =
    procLevel === "Low" ? "#E8F5E0" : procLevel === "Moderate" ? "#FFF3D6" : "#FEE8E8";

  // Additives
  const addPresent = additives?.present ?? false;
  const addItems = additives?.items ?? [];
  const addBadge = addPresent ? `${addItems.length} additive${addItems.length !== 1 ? "s" : ""}` : "No additives";
  const addBadgeColor = addPresent ? "#C0392B" : GREEN_DARK;
  const addBadgeBg = addPresent ? "#FEE8E8" : "#E8F5E0";
  const addDot = addPresent ? "#C0392B" : "#2D7A1A";

  const displayIngredients =
    rawIngredients?.trim() ||
    ingredients.map((i) => i.name).join(", ");

  return (
    <View style={[styles.container, { backgroundColor: CREAM }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 12 + webTopPad },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={styles.closeBtn}
        >
          <Ionicons name="chevron-down" size={24} color="#1A1A0A" />
        </Pressable>
        <Text style={styles.headerTitle}>Here's why</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 120 },
        ]}
      >
        {/* Product card */}
        <View style={styles.productCard}>
          <View style={styles.productIconBox}>
            <Ionicons name="leaf" size={32} color={GREEN_MID} />
          </View>
          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={2}>
              {productName}
            </Text>
            {brand ? (
              <Text style={styles.productBrand}>{brand}</Text>
            ) : null}
            <View style={styles.scoreRow}>
              <View style={[styles.scoreDot, { backgroundColor: dotColor }]} />
              <Text style={[styles.scoreText, { color: dotColor }]}>
                {score}/100
              </Text>
              <Text style={styles.scoreRating}>{rating}</Text>
            </View>
          </View>
        </View>

        {/* AI Says */}
        {(aiSays || summary) ? (
          <View style={styles.aiCard}>
            <View style={styles.aiCardHeader}>
              <Image source={POPCORN_MASCOT} style={styles.aiMascot} />
              <Text style={styles.aiCardTitle}>Popcorn says</Text>
            </View>
            <Text style={styles.aiCardText}>{aiSays || summary}</Text>
            {personalizedNotes ? (
              <View style={styles.personalizedBadge}>
                <Ionicons name="person-circle-outline" size={14} color={GREEN_DARK} />
                <Text style={styles.personalizedText}>{personalizedNotes}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Product Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Product Breakdown</Text>

          <ExpandRow
            icon="leaf-outline"
            label="Seed Oils"
            badge={seedBadge}
            badgeColor={seedBadgeColor}
            badgeBg={seedBadgeBg}
            dotColor={seedDot}
            expanded={seedExpanded}
            onToggle={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSeedExpanded((v) => !v);
            }}
          >
            {seedItems.length > 0 ? (
              <View style={styles.chipRow}>
                {seedItems.map((oil) => (
                  <View key={oil} style={styles.ingredientChip}>
                    <Text style={styles.ingredientChipText}>{oil}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.expandBodyNone}>No seed oils found!</Text>
            )}
          </ExpandRow>

          <ExpandRow
            icon="git-branch-outline"
            label="Processing Profile"
            badge={procBadge}
            badgeColor={procBadgeColor}
            badgeBg={procBadgeBg}
            dotColor={procDot}
            expanded={procExpanded}
            onToggle={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setProcExpanded((v) => !v);
            }}
          >
            <Text style={styles.expandBodyLabel}>Processing Level</Text>
            <View style={styles.processingBarTrack}>
              <View
                style={[
                  styles.processingBarFill,
                  { width: `${procScore}%` as `${number}%` },
                ]}
              />
              <View
                style={[
                  styles.processingMarker,
                  { left: `${Math.min(Math.max(procScore - 2, 0), 95)}%` as `${number}%` },
                ]}
              />
            </View>
            <View style={styles.processingBarLabels}>
              <Text style={styles.processingBarLabel}>Unprocessed</Text>
              <Text style={styles.processingBarLabel}>Ultra-processed</Text>
            </View>
          </ExpandRow>

          <ExpandRow
            icon="flask-outline"
            label="Additives"
            badge={addBadge}
            badgeColor={addBadgeColor}
            badgeBg={addBadgeBg}
            dotColor={addDot}
            expanded={addExpanded}
            onToggle={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setAddExpanded((v) => !v);
            }}
          >
            {addItems.length > 0 ? (
              <View style={styles.chipRow}>
                {addItems.map((add) => (
                  <View key={add} style={[styles.ingredientChip, { backgroundColor: "#FEE8E8" }]}>
                    <Text style={[styles.ingredientChipText, { color: "#C0392B" }]}>{add}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.expandBodyNone}>No additives found!</Text>
            )}
          </ExpandRow>
        </View>

        {/* Ingredients */}
        {displayIngredients ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ingredients</Text>
            <View style={styles.ingredientsCard}>
              <Text style={styles.ingredientsText}>{displayIngredients}</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Alternative CTA */}
      {alternative?.productName ? (
        <View style={[styles.altBar, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable
            style={styles.altBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push("/alternative");
            }}
          >
            <Text style={styles.altBtnText}>Reveal better alternative</Text>
          </Pressable>
        </View>
      ) : null}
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
    backgroundColor: CARD_BG,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E0DDD5",
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#1A1A0A",
    fontStyle: "italic",
  },

  scroll: {
    gap: 12,
    paddingTop: 14,
    paddingHorizontal: 16,
  },

  // Product card
  productCard: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
  },
  productIconBox: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: "#EEF5E8",
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: { flex: 1, gap: 4 },
  productName: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#1A1A0A",
    lineHeight: 24,
  },
  productBrand: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: MUTED,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  scoreDot: { width: 10, height: 10, borderRadius: 5 },
  scoreText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  scoreRating: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: MUTED,
  },

  // AI Says
  aiCard: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  aiCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  aiMascot: { width: 36, height: 36, borderRadius: 18 },
  aiCardTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#1A1A0A",
  },
  aiCardText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#2A2A1A",
    lineHeight: 22,
  },
  personalizedBadge: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#EEF5E8",
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  personalizedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: GREEN_DARK,
    lineHeight: 20,
  },

  // Section
  section: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 16,
    gap: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: "#1A1A0A",
    marginBottom: 8,
  },

  // Expand rows
  expandRowWrapper: {
    borderRadius: 14,
    backgroundColor: "#F8F7F3",
    marginBottom: 8,
    overflow: "hidden",
  },
  expandRowHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  expandRowLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#1A1A0A",
  },
  expandRowBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  expandBodyNone: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: MUTED,
    fontStyle: "italic",
  },
  expandBodyLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: MUTED,
    marginBottom: 8,
  },

  // Badge chip
  badgeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
  },
  badgeChipText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },

  // Status dot
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },

  // Chips
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  ingredientChip: {
    backgroundColor: "#FEE8E8",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  ingredientChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#C0392B",
  },

  // Processing bar
  processingBarTrack: {
    height: 8,
    backgroundColor: "#E0DDD5",
    borderRadius: 4,
    overflow: "visible",
    position: "relative",
    marginBottom: 6,
  },
  processingBarFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: "#C0392B",
  },
  processingMarker: {
    position: "absolute",
    top: -3,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#1A1A0A",
  },
  processingBarLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  processingBarLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: MUTED,
  },

  // Ingredients
  ingredientsCard: {
    backgroundColor: "#F8F7F3",
    borderRadius: 14,
    padding: 14,
  },
  ingredientsText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#2A2A1A",
    lineHeight: 22,
  },

  // Alternative bar
  altBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: CARD_BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E0DDD5",
  },
  altBtn: {
    backgroundColor: GREEN_DARK,
    borderRadius: 100,
    paddingVertical: 16,
    alignItems: "center",
  },
  altBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },

  // Empty
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: MUTED,
  },
  primaryBtn: {
    backgroundColor: GREEN_DARK,
    borderRadius: 100,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
