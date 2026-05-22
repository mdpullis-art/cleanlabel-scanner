import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";

import { useColors } from "@/hooks/useColors";
import { useProfile, type UserProfile } from "@/context/ProfileContext";

const POPCORN_MASCOT = require("../../assets/images/popcorn-mascot.png");
const POPCORN_STRONG = require("../../assets/images/popcorn-strong.png");

function ProfileRow({
  label,
  value,
  icon,
  colors,
}: {
  label: string;
  value: string;
  icon: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.profileRow, { borderTopColor: colors.border }]}>
      <Ionicons name={icon as never} size={16} color={colors.primary} />
      <View style={styles.profileRowContent}>
        <Text style={[styles.profileRowLabel, { color: colors.mutedForeground }]}>
          {label}
        </Text>
        <Text style={[styles.profileRowValue, { color: colors.foreground }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, clearProfile } = useProfile();
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  const hasContent =
    profile &&
    (profile.conditions.length > 0 ||
      profile.avoid.length > 0 ||
      profile.allergies.length > 0 ||
      profile.diet);

  function handleClear() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Clear Profile", "Remove your health profile?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await clearProfile();
        },
      },
    ]);
  }

  function goToQuestionnaire() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(profile ? "/onboarding?retake=true" : "/onboarding");
  }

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
        <Text style={[styles.title, { color: colors.foreground }]}>Profile</Text>
        {profile && (
          <Pressable onPress={handleClear}>
            <Ionicons name="trash-outline" size={20} color={colors.destructive} />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {profile ? (
          <>
            {/* Profile card */}
            <View
              style={[
                styles.profileCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              <View style={styles.profileCardHeader}>
                <View style={[styles.profileIcon, { backgroundColor: colors.secondary }]}>
                  <Ionicons name="person" size={24} color={colors.primary} />
                </View>
                <View style={styles.profileCardTitle}>
                  <Text style={[styles.profileName, { color: colors.foreground }]}>
                    Your Health Profile
                  </Text>
                  <Text style={[styles.profileSub, { color: colors.mutedForeground }]}>
                    Scans are personalized to you
                  </Text>
                </View>
                <Pressable
                  style={[
                    styles.editBtn,
                    {
                      backgroundColor: colors.secondary,
                      borderRadius: colors.radius - 4,
                    },
                  ]}
                  onPress={goToQuestionnaire}
                >
                  <Text style={[styles.editBtnText, { color: colors.primary }]}>Edit</Text>
                </Pressable>
              </View>

              {!hasContent && (
                <Text style={[styles.emptyProfile, { color: colors.mutedForeground }]}>
                  No preferences saved yet.
                </Text>
              )}

              {profile.diet ? (
                <ProfileRow label="Diet" value={profile.diet} colors={colors} icon="leaf-outline" />
              ) : null}
              {profile.conditions.length > 0 ? (
                <ProfileRow
                  label="Conditions"
                  value={profile.conditions.join(", ")}
                  colors={colors}
                  icon="medical-outline"
                />
              ) : null}
              {profile.avoid.length > 0 ? (
                <ProfileRow
                  label="Avoiding"
                  value={profile.avoid.join(", ")}
                  colors={colors}
                  icon="ban-outline"
                />
              ) : null}
              {profile.allergies.length > 0 ? (
                <ProfileRow
                  label="Allergies"
                  value={profile.allergies.join(", ")}
                  colors={colors}
                  icon="alert-circle-outline"
                />
              ) : null}
            </View>

            {/* Popcorn re-evaluate card */}
            <Pressable
              style={[styles.retakeCard, { backgroundColor: "#EEF5E8", borderColor: "#C8DDB8" }]}
              onPress={goToQuestionnaire}
            >
              <Image source={POPCORN_MASCOT} style={styles.retakeMascot} />
              <View style={styles.retakeText}>
                <Text style={styles.retakeTitle}>Re-evaluate my profile</Text>
                <Text style={styles.retakeDesc}>
                  Retake the questionnaire so Popcorn can update your personalized scores
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#4A7C2F" />
            </Pressable>
          </>
        ) : (
          /* No profile yet — prompt to set up */
          <View style={styles.emptyState}>
            <Image source={POPCORN_STRONG} style={styles.emptyMascot} resizeMode="contain" />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Set up your health profile
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
              Answer a few quick questions and Popcorn will personalize every scan to your unique health needs.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.startBtn,
                {
                  backgroundColor: colors.primary,
                  borderRadius: colors.radius,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={goToQuestionnaire}
            >
              <Text style={styles.startBtnText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </Pressable>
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
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  profileCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  profileCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  profileIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCardTitle: { flex: 1 },
  profileName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  profileSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  editBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  editBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    paddingLeft: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  profileRowContent: { flex: 1 },
  profileRowLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  profileRowValue: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  emptyProfile: {
    padding: 16,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  retakeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  retakeMascot: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  retakeText: { flex: 1 },
  retakeTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#2D5016",
    marginBottom: 2,
  },
  retakeDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#4A7C2F",
    lineHeight: 18,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 40,
    paddingHorizontal: 12,
    gap: 14,
  },
  emptyMascot: {
    width: 140,
    height: 140,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    marginTop: 8,
  },
  startBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
