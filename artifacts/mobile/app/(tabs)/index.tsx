import * as Haptics from "expo-haptics";
import * as ImageManipulator from "expo-image-manipulator";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useFocusEffect, useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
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
import * as ImagePicker from "expo-image-picker";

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
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const barcodeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processingRef = useRef(false);

  const webTopPad = Platform.OS === "web" ? 67 : 0;

  // Request camera permission on mount
  useEffect(() => {
    if (Platform.OS !== "web" && !permission?.granted) {
      requestPermission();
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setScannedBarcode(null);
      processingRef.current = false;
      return () => {
        if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
      };
    }, [])
  );

  async function submitToAPI(endpoint: string, body: Record<string, unknown>) {
    const resp = await fetch(
      `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/analyze/${endpoint}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ error: "Unknown error" }));
      throw new Error(err.error ?? `HTTP ${resp.status}`);
    }
    return resp.json();
  }

  async function handleResult(data: Record<string, unknown>) {
    const result: ScanResult = { ...(data as ScanResult), scannedAt: Date.now() };
    setCurrentResult(result);
    await addScan(result);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push("/result");
  }

  async function analyzeBarcode(barcode: string) {
    if (processingRef.current || analyzing) return;
    processingRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setScannedBarcode(barcode);
    setAnalyzing(true);
    try {
      const body: Record<string, unknown> = { barcode };
      if (profile) body.profile = profile;
      const data = await submitToAPI("barcode", body);
      await handleResult(data);
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "Lookup Failed",
        err instanceof Error ? err.message : "Could not find this product. Try scanning the ingredient label instead.",
        [{ text: "OK", onPress: () => { processingRef.current = false; setScannedBarcode(null); } }]
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function analyzePhoto(uri: string) {
    setAnalyzing(true);
    try {
      // Resize to keep payload manageable
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1200 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      if (!manipulated.base64) throw new Error("Could not read image");

      const body: Record<string, unknown> = {
        imageBase64: manipulated.base64,
        mimeType: "image/jpeg",
      };
      if (profile) body.profile = profile;
      const data = await submitToAPI("photo", body);
      await handleResult(data);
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

  async function capturePhoto() {
    if (!cameraRef.current || analyzing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (photo?.uri) await analyzePhoto(photo.uri);
    } catch {
      Alert.alert("Error", "Could not take photo. Please try again.");
    }
  }

  // Web fallback: use image picker since expo-camera doesn't run in browser
  async function webPickAndAnalyze() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Needed", "Photo library access is required.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (asset.base64) {
        await analyzePhoto(asset.uri);
      }
    }
  }

  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: insets.top + 16 + webTopPad, borderBottomColor: colors.border }]}>
          <Text style={[styles.logo, { color: colors.primary }]}>CleanLabel</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            {profile ? `Personalized for you` : "Know what's in your food"}
          </Text>
        </View>
        <View style={styles.webBody}>
          <Ionicons name="camera-outline" size={64} color={colors.border} />
          <Text style={[styles.webNote, { color: colors.mutedForeground }]}>
            Open in the Expo Go app on your phone to use the live scanner
          </Text>
          <Pressable
            style={[styles.webBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
            onPress={webPickAndAnalyze}
            disabled={analyzing}
          >
            {analyzing ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="images-outline" size={18} color="#fff" />
                <Text style={styles.webBtnText}>Upload Label Photo</Text>
              </>
            )}
          </Pressable>
          {!profile && (
            <Pressable
              style={[styles.profileBanner, { backgroundColor: colors.secondary, borderColor: colors.border, borderRadius: colors.radius }]}
              onPress={() => router.push("/(tabs)/profile")}
            >
              <Ionicons name="person-add-outline" size={16} color={colors.primary} />
              <Text style={[styles.profileBannerText, { color: colors.foreground }]}>Set up your health profile for personalized scores</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  if (!permission) return <View style={[styles.container, { backgroundColor: colors.background }]} />;

  if (!permission.granted) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center", padding: 32 }]}>
        <Ionicons name="camera-outline" size={64} color={colors.mutedForeground} />
        <Text style={[styles.permTitle, { color: colors.foreground }]}>Camera Access Needed</Text>
        <Text style={[styles.permDesc, { color: colors.mutedForeground }]}>CleanLabel needs camera access to scan barcodes and ingredient labels.</Text>
        <Pressable
          style={[styles.permBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}
          onPress={requestPermission}
        >
          <Text style={styles.permBtnText}>Allow Camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: "#000" }]}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={
          mode === "barcode" && !analyzing
            ? ({ data }) => {
                if (processingRef.current) return;
                if (barcodeDebounceRef.current) clearTimeout(barcodeDebounceRef.current);
                barcodeDebounceRef.current = setTimeout(() => analyzeBarcode(data), 600);
              }
            : undefined
        }
        barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "qr"] }}
      />

      {/* Top header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.topLogo}>CleanLabel</Text>
        {profile && (
          <View style={styles.profilePill}>
            <Ionicons name="person-circle" size={14} color="#4ade80" />
            <Text style={styles.profilePillText}>Personalized</Text>
          </View>
        )}
      </View>

      {/* Analyzing overlay */}
      {analyzing && (
        <View style={styles.analyzingOverlay}>
          <View style={styles.analyzingCard}>
            <ActivityIndicator size="large" color="#4ade80" />
            <Text style={styles.analyzingTitle}>
              {scannedBarcode ? "Looking up product…" : "Analyzing label…"}
            </Text>
            <Text style={styles.analyzingSubtitle}>AI is reading the ingredients</Text>
          </View>
        </View>
      )}

      {/* Scan frame */}
      {!analyzing && (
        <View style={styles.frameArea}>
          {mode === "barcode" ? (
            <View style={styles.barcodeFrame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
              <Text style={styles.frameHint}>Point at a barcode</Text>
            </View>
          ) : (
            <View style={styles.labelFrame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
              <Text style={styles.frameHint}>Frame the ingredient list</Text>
            </View>
          )}
        </View>
      )}

      {/* Bottom controls */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 24 }]}>
        {/* Mode toggle */}
        <View style={styles.modeToggle}>
          <Pressable
            style={[styles.modeBtn, mode === "barcode" && styles.modeBtnActive]}
            onPress={() => { setMode("barcode"); setScannedBarcode(null); processingRef.current = false; }}
          >
            <Ionicons name="barcode-outline" size={16} color={mode === "barcode" ? "#fff" : "rgba(255,255,255,0.5)"} />
            <Text style={[styles.modeBtnText, mode === "barcode" && styles.modeBtnTextActive]}>Barcode</Text>
          </Pressable>
          <Pressable
            style={[styles.modeBtn, mode === "label" && styles.modeBtnActive]}
            onPress={() => setMode("label")}
          >
            <Ionicons name="document-text-outline" size={16} color={mode === "label" ? "#fff" : "rgba(255,255,255,0.5)"} />
            <Text style={[styles.modeBtnText, mode === "label" && styles.modeBtnTextActive]}>Label</Text>
          </Pressable>
        </View>

        {/* Shutter (only in label mode) */}
        {mode === "label" && (
          <Pressable
            style={({ pressed }) => [styles.shutter, { opacity: pressed || analyzing ? 0.7 : 1 }]}
            onPress={capturePhoto}
            disabled={analyzing}
          >
            <View style={styles.shutterInner} />
          </Pressable>
        )}

        {mode === "barcode" && (
          <Text style={styles.barcodeHint}>Auto-detects when a barcode is in frame</Text>
        )}

        {/* Profile shortcut */}
        {!profile && (
          <Pressable style={styles.profileBannerDark} onPress={() => router.push("/(tabs)/profile")}>
            <Ionicons name="person-add-outline" size={14} color="#4ade80" />
            <Text style={styles.profileBannerDarkText}>Add health profile for personalized scores</Text>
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

  // Web fallback
  webBody: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 20 },
  webNote: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  webBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingVertical: 14 },
  webBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },

  // Header
  header: { paddingHorizontal: 24, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  logo: { fontSize: 26, fontFamily: "Inter_700Bold", letterSpacing: -0.5 },
  tagline: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },

  // Permission screen
  permTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginTop: 16, textAlign: "center" },
  permDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  permBtn: { paddingHorizontal: 28, paddingVertical: 14, marginTop: 8 },
  permBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },

  // Top bar (overlaid on camera)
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
    backgroundColor: "rgba(0,0,0,0.35)",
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
  corner: {
    position: "absolute",
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: "#fff",
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: CORNER_W, borderLeftWidth: CORNER_W, borderTopLeftRadius: 6 },
  cornerTR: { top: 0, right: 0, borderTopWidth: CORNER_W, borderRightWidth: CORNER_W, borderTopRightRadius: 6 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: CORNER_W, borderLeftWidth: CORNER_W, borderBottomLeftRadius: 6 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: CORNER_W, borderRightWidth: CORNER_W, borderBottomRightRadius: 6 },
  frameHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    position: "absolute",
    bottom: -28,
  },

  // Analyzing overlay
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  analyzingCard: {
    backgroundColor: "#111b13",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    gap: 12,
    minWidth: 220,
  },
  analyzingTitle: { color: "#fff", fontSize: 17, fontFamily: "Inter_600SemiBold" },
  analyzingSubtitle: { color: "rgba(255,255,255,0.55)", fontSize: 13, fontFamily: "Inter_400Regular" },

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
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 100,
    padding: 3,
    gap: 2,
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

  // Shutter button
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#fff",
  },

  barcodeHint: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },

  // Profile banner (light mode)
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

  // Profile banner (dark, on camera)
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
