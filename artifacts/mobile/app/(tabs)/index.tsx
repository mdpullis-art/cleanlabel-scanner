import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { useProfile } from "@/context/ProfileContext";
import { useScan } from "@/context/ScanContext";
import { useHistory } from "@/context/HistoryContext";
import type { ScanResult } from "@/context/ScanContext";

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useProfile();
  const { setCurrentResult } = useScan();
  const { addScan } = useHistory();
  const [analyzing, setAnalyzing] = useState(false);

  async function analyzeImage(base64: string, mimeType: string) {
    setAnalyzing(true);
    try {
      const body: Record<string, unknown> = { imageBase64: base64, mimeType };
      if (profile) body.profile = profile;

      const resp = await fetch(
        `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/analyze/photo`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error ?? "Analysis failed");
      }

      const data = await resp.json();
      const result: ScanResult = { ...data, scannedAt: Date.now() };
      setCurrentResult(result);
      await addScan(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push("/result");
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Analysis Failed",
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
        [{ text: "OK" }]
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleCamera() {
    if (Platform.OS === "web") {
      handleGallery();
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Camera access is required to scan products.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: "images",
      quality: 0.8,
      base64: true,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (!asset.base64) {
        Alert.alert("Error", "Could not read image data.");
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await analyzeImage(asset.base64, asset.mimeType ?? "image/jpeg");
    }
  }

  async function handleGallery() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Photo library access is required.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.8,
      base64: true,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (!asset.base64) {
        Alert.alert("Error", "Could not read image data.");
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await analyzeImage(asset.base64, asset.mimeType ?? "image/jpeg");
    }
  }

  const webTopPad = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {analyzing && (
        <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
          <View style={[styles.loadingCard, { backgroundColor: colors.card }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingTitle, { color: colors.foreground }]}>
              Analyzing ingredients...
            </Text>
            <Text style={[styles.loadingSubtitle, { color: colors.mutedForeground }]}>
              AI is reading the label
            </Text>
          </View>
        </View>
      )}

      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 16 + webTopPad,
            paddingBottom: 16,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.logo, { color: colors.primary }]}>CleanLabel</Text>
        <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
          {profile
            ? `Scanning for ${profile.conditions.length > 0 ? profile.conditions[0] : "you"}`
            : "Know what's in your food"}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={[styles.viewfinder, { borderColor: colors.primary + "40" }]}>
          <View
            style={[styles.cornerTL, { borderColor: colors.primary }]}
          />
          <View
            style={[styles.cornerTR, { borderColor: colors.primary }]}
          />
          <View
            style={[styles.cornerBL, { borderColor: colors.primary }]}
          />
          <View
            style={[styles.cornerBR, { borderColor: colors.primary }]}
          />
          <View style={styles.viewfinderInner}>
            <Ionicons name="scan-outline" size={64} color={colors.primary + "60"} />
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Point camera at ingredient label
            </Text>
          </View>
        </View>

        <Text style={[styles.orText, { color: colors.mutedForeground }]}>or</Text>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: colors.primary,
                opacity: pressed ? 0.85 : 1,
                borderRadius: colors.radius,
              },
            ]}
            onPress={handleCamera}
            disabled={analyzing}
          >
            <Ionicons name="camera" size={22} color="#fff" />
            <Text style={styles.primaryBtnText}>Take Photo</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: colors.secondary,
                opacity: pressed ? 0.8 : 1,
                borderRadius: colors.radius,
                borderColor: colors.border,
              },
            ]}
            onPress={handleGallery}
            disabled={analyzing}
          >
            <Ionicons name="images-outline" size={20} color={colors.primary} />
            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
              Choose Photo
            </Text>
          </Pressable>
        </View>

        {!profile && (
          <Pressable
            style={({ pressed }) => [
              styles.profileBanner,
              {
                backgroundColor: colors.card,
                opacity: pressed ? 0.85 : 1,
                borderRadius: colors.radius,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.push("/(tabs)/profile")}
          >
            <Ionicons name="person-add-outline" size={18} color={colors.primary} />
            <Text style={[styles.profileBannerText, { color: colors.foreground }]}>
              Set up your health profile for personalized scores
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const CORNER_SIZE = 24;
const CORNER_WIDTH = 3;

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logo: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 20,
  },
  viewfinder: {
    width: 260,
    height: 200,
    borderRadius: 16,
    borderWidth: 1,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  cornerTL: {
    position: "absolute",
    top: -1,
    left: -1,
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    position: "absolute",
    top: -1,
    right: -1,
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    position: "absolute",
    bottom: -1,
    left: -1,
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: 8,
  },
  viewfinderInner: {
    alignItems: "center",
    gap: 12,
  },
  hint: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  orText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  actions: {
    width: "100%",
    gap: 12,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 10,
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 8,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  profileBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderWidth: 1,
    width: "100%",
  },
  profileBannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  loadingOverlay: {
    zIndex: 100,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  loadingCard: {
    padding: 32,
    borderRadius: 20,
    alignItems: "center",
    gap: 12,
    minWidth: 220,
  },
  loadingTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  loadingSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
});
