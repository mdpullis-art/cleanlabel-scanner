import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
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

type ScanMode = "barcode" | "label";

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useProfile();
  const { setCurrentResult } = useScan();
  const { addScan } = useHistory();

  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState<ScanMode>("barcode");
  const [analyzing, setAnalyzing] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [lockedOn, setLockedOn] = useState(false);
  const barcodeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processingRef = useRef(false);

  // Animated scan laser line — restarted every time the screen gains focus
  const laserAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      processingRef.current = false;
      setLockedOn(false);

      // Restart laser from the top each time we're back on this screen
      laserAnim.setValue(0);
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(laserAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
          Animated.timing(laserAnim, { toValue: 0, duration: 1400, useNativeDriver: true }),
        ])
      );
      loop.start();

      return () => {
        loop.stop();
        if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
      };
    }, [laserAnim])
  );

  const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

  async function postAndNavigate(endpoint: string, body: Record<string, unknown>) {
    const resp = await fetch(`${BASE_URL}/api/analyze/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await resp.json();

    if (!resp.ok) {
      throw new Error(data?.error ?? `Server error ${resp.status}`);
    }

    const result: ScanResult = { ...(data as ScanResult), scannedAt: Date.now() };
    setCurrentResult(result);
    await addScan(result);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push("/result");
  }

  // ── Barcode scan ──────────────────────────────────────────────────────────
  async function handleBarcode(barcode: string) {
    if (processingRef.current || analyzing) return;
    processingRef.current = true;
    // Instant lock-on feedback before API call
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLockedOn(true);
    setStatusText("Barcode locked — fetching product…");
    // Brief moment to show the green lock-on frame
    await new Promise((r) => setTimeout(r, 120));
    setAnalyzing(true);
    setLockedOn(false);
    try {
      const body: Record<string, unknown> = { barcode };
      if (profile) body.profile = profile;
      await postAndNavigate("barcode", body);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Not Found",
        err instanceof Error
          ? err.message
          : "Product not found. Try scanning the ingredient label instead.",
        [{ text: "OK", onPress: () => { processingRef.current = false; setLockedOn(false); } }]
      );
    } finally {
      setAnalyzing(false);
      setLockedOn(false);
      setStatusText("");
    }
  }

  // ── Label photo (uses ImagePicker so base64 comes back directly) ──────────
  async function captureLabel() {
    if (analyzing) return;

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Camera Permission Needed", "Please allow camera access in settings.");
      return;
    }

    const picked = await ImagePicker.launchCameraAsync({
      mediaTypes: "images",
      quality: 0.5,   // keeps payload well under 25 MB limit
      base64: true,
      exif: false,
    });

    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];

    if (!asset.base64) {
      Alert.alert("Error", "Could not read image data. Please try again.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStatusText("Analyzing ingredient label…");
    setAnalyzing(true);
    try {
      const body: Record<string, unknown> = {
        imageBase64: asset.base64,
        mimeType: asset.mimeType ?? "image/jpeg",
      };
      if (profile) body.profile = profile;
      await postAndNavigate("photo", body);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Analysis Failed",
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
        [{ text: "OK" }]
      );
    } finally {
      setAnalyzing(false);
      setStatusText("");
    }
  }

  // ── Web fallback ──────────────────────────────────────────────────────────
  if (Platform.OS === "web") {
    const webTopPad = 67;
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 16 + webTopPad, borderBottomColor: colors.border },
          ]}
        >
          <Text style={[styles.logo, { color: colors.primary }]}>CleanLabel</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            {profile ? "Personalized for you" : "Know what's in your food"}
          </Text>
        </View>

        <View style={styles.webBody}>
          <View style={[styles.webIconBox, { backgroundColor: colors.secondary }]}>
            <Ionicons name="scan-outline" size={52} color={colors.primary} />
          </View>

          <Text style={[styles.webTitle, { color: colors.foreground }]}>
            Scan an Ingredient Label
          </Text>
          <Text style={[styles.webNote, { color: colors.mutedForeground }]}>
            Take a photo of the ingredient list and AI will score it instantly.
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.webBtn,
              { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed || analyzing ? 0.8 : 1 },
            ]}
            onPress={captureLabel}
            disabled={analyzing}
          >
            {analyzing ? (
              <>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.webBtnText}>{statusText || "Analyzing…"}</Text>
              </>
            ) : (
              <>
                <Ionicons name="camera" size={20} color="#fff" />
                <Text style={styles.webBtnText}>Take Photo</Text>
              </>
            )}
          </Pressable>

          {!profile && (
            <Pressable
              style={[
                styles.profileBanner,
                { backgroundColor: colors.secondary, borderColor: colors.border, borderRadius: colors.radius },
              ]}
              onPress={() => router.push("/(tabs)/profile")}
            >
              <Ionicons name="person-add-outline" size={16} color={colors.primary} />
              <Text style={[styles.profileBannerText, { color: colors.foreground }]}>
                Set up your health profile for personalized scores
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  // ── Camera permission gate ────────────────────────────────────────────────
  if (!permission) return <View style={[styles.container, { backgroundColor: "#000" }]} />;

  if (!permission.granted) {
    return (
      <View style={[styles.permContainer, { backgroundColor: colors.background }]}>
        <Ionicons name="camera-outline" size={64} color={colors.mutedForeground} />
        <Text style={[styles.permTitle, { color: colors.foreground }]}>Camera Access Needed</Text>
        <Text style={[styles.permDesc, { color: colors.mutedForeground }]}>
          CleanLabel needs camera access to scan barcodes and ingredient labels.
        </Text>
        <Pressable
          style={[styles.permBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
          onPress={requestPermission}
        >
          <Text style={styles.permBtnText}>Allow Camera</Text>
        </Pressable>
      </View>
    );
  }

  // ── Live camera view ──────────────────────────────────────────────────────
  return (
    <View style={[styles.container, { backgroundColor: "#000" }]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={
          mode === "barcode" && !analyzing
            ? ({ data }) => {
                if (processingRef.current) return;
                if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
                barcodeDebounceRef.current = setTimeout(() => handleBarcode(data), 180);
              }
            : undefined
        }
        barcodeScannerSettings={{
          barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "qr"],
        }}
      />

      {/* Top header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.topLogo}>CleanLabel</Text>
        {profile && (
          <View style={styles.profilePill}>
            <Ionicons name="person-circle" size={13} color="#4ade80" />
            <Text style={styles.profilePillText}>Personalized</Text>
          </View>
        )}
      </View>

      {/* Analyzing overlay */}
      {analyzing && (
        <View style={styles.analyzingOverlay}>
          <View style={styles.analyzingCard}>
            <ActivityIndicator size="large" color="#4ade80" />
            <Text style={styles.analyzingTitle}>{statusText || "Analyzing…"}</Text>
            <Text style={styles.analyzingSubtitle}>AI is reading the ingredients</Text>
          </View>
        </View>
      )}

      {/* Scan frame */}
      {!analyzing && (
        <View style={styles.frameArea} pointerEvents="none">
          <View style={mode === "barcode" ? styles.barcodeFrame : styles.labelFrame}>
            {/* Corners — green when locked on */}
            <View style={[styles.corner, styles.cornerTL, lockedOn && styles.cornerLocked]} />
            <View style={[styles.corner, styles.cornerTR, lockedOn && styles.cornerLocked]} />
            <View style={[styles.corner, styles.cornerBL, lockedOn && styles.cornerLocked]} />
            <View style={[styles.corner, styles.cornerBR, lockedOn && styles.cornerLocked]} />

            {/* Animated laser line (barcode mode only) */}
            {mode === "barcode" && !lockedOn && (
              <Animated.View
                style={[
                  styles.laser,
                  {
                    transform: [
                      {
                        translateY: laserAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-58, 58],
                        }),
                      },
                    ],
                  },
                ]}
              />
            )}

            {/* Lock-on flash */}
            {lockedOn && (
              <View style={styles.lockOnFill} />
            )}

            <Text style={[styles.frameHint, lockedOn && styles.frameHintLocked]}>
              {lockedOn
                ? "✓ Barcode detected"
                : mode === "barcode"
                ? "Hover over any barcode"
                : "Frame the ingredient list"}
            </Text>
          </View>
        </View>
      )}

      {/* Bottom controls */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 24 }]}>
        {/* Mode toggle */}
        <View style={styles.modeToggle}>
          <Pressable
            style={[styles.modeBtn, mode === "barcode" && styles.modeBtnActive]}
            onPress={() => {
              setMode("barcode");
              processingRef.current = false;
            }}
          >
            <Ionicons
              name="barcode-outline"
              size={16}
              color={mode === "barcode" ? "#fff" : "rgba(255,255,255,0.5)"}
            />
            <Text style={[styles.modeBtnText, mode === "barcode" && styles.modeBtnTextActive]}>
              Barcode
            </Text>
          </Pressable>
          <Pressable
            style={[styles.modeBtn, mode === "label" && styles.modeBtnActive]}
            onPress={() => setMode("label")}
          >
            <Ionicons
              name="document-text-outline"
              size={16}
              color={mode === "label" ? "#fff" : "rgba(255,255,255,0.5)"}
            />
            <Text style={[styles.modeBtnText, mode === "label" && styles.modeBtnTextActive]}>
              Label Photo
            </Text>
          </Pressable>
        </View>

        {/* Shutter button in label mode */}
        {mode === "label" && !analyzing && (
          <Pressable
            style={({ pressed }) => [styles.shutter, { opacity: pressed ? 0.7 : 1 }]}
            onPress={captureLabel}
          >
            <View style={styles.shutterInner} />
          </Pressable>
        )}

        {mode === "barcode" && (
          <Text style={styles.barcodeHint}>Auto-detects when a barcode is in frame</Text>
        )}

        {!profile && (
          <Pressable
            style={styles.profileBannerDark}
            onPress={() => router.push("/(tabs)/profile")}
          >
            <Ionicons name="person-add-outline" size={14} color="#4ade80" />
            <Text style={styles.profileBannerDarkText}>
              Add health profile for personalized scores
            </Text>
            <Ionicons name="chevron-forward" size={13} color="rgba(255,255,255,0.4)" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const CORNER_SIZE = 28;
const CORNER_W = 3;

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Web
  header: { paddingHorizontal: 24, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  logo: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  tagline: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  webBody: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 18 },
  webIconBox: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center" },
  webTitle: { fontSize: 20, fontFamily: "Inter_700Bold", textAlign: "center" },
  webNote: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  webBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 28,
    paddingVertical: 15,
    minWidth: 180,
    justifyContent: "center",
  },
  webBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
  profileBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
    borderWidth: 1,
    width: "100%",
  },
  profileBannerText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular" },

  // Permission
  permContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  permTitle: { fontSize: 20, fontFamily: "Inter_700Bold", textAlign: "center" },
  permDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  permBtn: { paddingHorizontal: 28, paddingVertical: 14, marginTop: 8 },
  permBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },

  // Live camera overlay
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  topLogo: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" },
  profilePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(74,222,128,0.15)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.3)",
  },
  profilePillText: { fontSize: 12, fontFamily: "Inter_500Medium", color: "#4ade80" },

  // Scan frame
  frameArea: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  barcodeFrame: {
    width: 280,
    height: 160,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  labelFrame: {
    width: 320,
    height: 240,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  corner: { position: "absolute", width: CORNER_SIZE, height: CORNER_SIZE, borderColor: "#fff" },
  cornerTL: { top: 0, left: 0, borderTopWidth: CORNER_W, borderLeftWidth: CORNER_W, borderTopLeftRadius: 6 },
  cornerTR: { top: 0, right: 0, borderTopWidth: CORNER_W, borderRightWidth: CORNER_W, borderTopRightRadius: 6 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: CORNER_W, borderLeftWidth: CORNER_W, borderBottomLeftRadius: 6 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: CORNER_W, borderRightWidth: CORNER_W, borderBottomRightRadius: 6 },
  cornerLocked: { borderColor: "#4ade80" },
  laser: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 2,
    borderRadius: 1,
    backgroundColor: "#4ade80",
    shadowColor: "#4ade80",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  lockOnFill: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(74,222,128,0.12)",
    borderRadius: 4,
  },
  frameHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    position: "absolute",
    bottom: -28,
  },
  frameHintLocked: {
    color: "#4ade80",
    fontFamily: "Inter_600SemiBold",
  },

  // Analyzing overlay
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  analyzingCard: {
    backgroundColor: "#111b13",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    gap: 12,
    minWidth: 240,
  },
  analyzingTitle: { color: "#fff", fontSize: 17, fontFamily: "Inter_600SemiBold" },
  analyzingSubtitle: { color: "rgba(255,255,255,0.5)", fontSize: 13, fontFamily: "Inter_400Regular" },

  // Bottom controls
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 16,
    paddingTop: 20,
    paddingHorizontal: 24,
    backgroundColor: "rgba(0,0,0,0.52)",
  },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 100,
    padding: 3,
  },
  modeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 100,
  },
  modeBtnActive: { backgroundColor: "rgba(255,255,255,0.2)" },
  modeBtnText: { color: "rgba(255,255,255,0.5)", fontSize: 13, fontFamily: "Inter_500Medium" },
  modeBtnTextActive: { color: "#fff" },

  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },

  barcodeHint: { color: "rgba(255,255,255,0.45)", fontSize: 12, fontFamily: "Inter_400Regular" },

  profileBannerDark: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  profileBannerDarkText: {
    flex: 1,
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
