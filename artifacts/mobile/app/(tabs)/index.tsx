import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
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
  const didAutoLaunchRef = useRef(false);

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

  async function openCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Camera Permission Needed",
        "Please allow camera access in your device settings to scan products."
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: "images",
      quality: 0.85,
      base64: true,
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

  async function openGallery() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Needed", "Please allow photo library access in settings.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.85,
      base64: true,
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

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "web") return;
      if (didAutoLaunchRef.current || analyzing) return;
      didAutoLaunchRef.current = true;
      const timer = setTimeout(openCamera, 300);
      return () => clearTimeout(timer);
    }, [analyzing])
  );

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
            ? `Personalized for ${profile.conditions.length > 0 ? profile.conditions[0] : "you"}`
            : "Know what's in your food"}
        </Text>
      </View>

      <View style={styles.body}>
        <Pressable
          style={({ pressed }) => [
            styles.scanButton,
            {
              backgroundColor: colors.primary,
              borderRadius: 80,
              opacity: pressed || analyzing ? 0.8 : 1,
            },
          ]}
          onPress={() => {
            didAutoLaunchRef.current = false;
            openCamera();
          }}
          disabled={analyzing}
        >
          <Ionicons name="camera" size={48} color="#fff" />
          <Text style={styles.scanButtonText}>
            {Platform.OS === "web" ? "Take Photo" : "Tap to Scan"}
          </Text>
        </Pressable>

        <Text style={[styles.orText, { color: colors.mutedForeground }]}>or</Text>

        <Pressable
          style={({ pressed }) => [
            styles.galleryBtn,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderRadius: colors.radius,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={openGallery}
          disabled={analyzing}
        >
          <Ionicons name="images-outline" size={18} color={colors.primary} />
          <Text style={[styles.galleryBtnText, { color: colors.foreground }]}>
            Choose from Photo Library
          </Text>
        </Pressable>

        {!profile && (
          <Pressable
            style={({ pressed }) => [
              styles.profileBanner,
              {
                backgroundColor: colors.secondary,
                borderColor: colors.border,
                borderRadius: colors.radius,
                opacity: pressed ? 0.85 : 1,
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
    paddingHorizontal: 32,
    gap: 24,
  },
  scanButton: {
    width: 160,
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#166534",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  scanButtonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
  },
  orText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  galleryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    paddingHorizontal: 20,
    gap: 8,
    borderWidth: 1,
    width: "100%",
  },
  galleryBtnText: {
    fontSize: 14,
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
    backgroundColor: "rgba(0,0,0,0.55)",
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
