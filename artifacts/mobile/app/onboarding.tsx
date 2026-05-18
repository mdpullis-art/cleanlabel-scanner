import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Animated,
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

const POPCORN_STRONG = require("../assets/images/popcorn-strong.png");
const POPCORN_SCAN = require("../assets/images/popcorn-scan.png");

import { useProfile } from "@/context/ProfileContext";

const ONBOARDING_KEY = "@cleanlabel/onboarding_done";

const GREEN = "#2D5016";
const GREEN_MID = "#4A7C2F";
const CREAM = "#F5F2EA";
const CARD_BG = "#FFFFFF";
const MUTED = "#7A7A6A";

const SYMPTOMS = [
  { id: "low_energy", label: "Low energy", icon: "battery-dead-outline" },
  { id: "brain_fog", label: "Brain fog", icon: "cloud-outline" },
  { id: "anxiety", label: "Anxiety", icon: "thunderstorm-outline" },
  { id: "depression", label: "Depression", icon: "moon-outline" },
  { id: "sleep_problems", label: "Sleep problems", icon: "bed-outline" },
  { id: "weight_gain", label: "Weight gain", icon: "scale-outline" },
  { id: "gut_issues", label: "Gut issues", icon: "medical-outline" },
  { id: "skin_issues", label: "Skin issues", icon: "sunny-outline" },
] as const;

const DIETARY = [
  "None",
  "Gluten-Free",
  "Vegan",
  "Vegetarian",
  "Pescatarian",
  "Kosher",
  "Halal",
  "Pork-Free",
  "Palm-Oil-Free",
  "Seed-Oil-Free",
  "Lactose-Free",
  "Folic-Acid-Free",
  "Fluoride-Free",
];

const ALLERGIES = [
  "None",
  "Fish",
  "Dairy",
  "Eggs",
  "Soy/Soybeans",
  "All Nuts",
  "Peanuts",
  "Sesame",
  "Sulfites",
  "Gluten",
  "Corn",
  "Shellfish",
];

const CALIBRATION_STEPS = [
  "Toxins",
  "Seed oils",
  "Clean swaps",
  "Allergens",
  "Label scanner",
];

const TOTAL_STEPS = 6;

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { retake } = useLocalSearchParams<{ retake?: string }>();
  const isRetake = retake === "true";
  const { setProfile, profile } = useProfile();

  // Pre-populate from existing profile when retaking
  const existingSymptomLabels = profile?.symptoms ?? profile?.conditions ?? [];
  const initialSymptoms = SYMPTOMS
    .filter((s) => existingSymptomLabels.includes(s.label))
    .map((s) => s.id);
  const initialDietary =
    (profile?.avoid?.length ?? 0) > 0 || profile?.diet
      ? [
          ...(profile?.avoid ?? []),
          ...(profile?.diet === "vegan"
            ? ["Vegan"]
            : profile?.diet === "vegetarian"
            ? ["Vegetarian"]
            : profile?.diet === "pescatarian"
            ? ["Pescatarian"]
            : []),
        ]
      : ["None"];
  const initialAllergies =
    (profile?.allergies?.length ?? 0) > 0 ? profile!.allergies : ["None"];

  const [step, setStep] = useState(isRetake ? 1 : 0);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(initialSymptoms);
  const [selectedDietary, setSelectedDietary] = useState<string[]>(
    initialDietary.length > 0 ? initialDietary : ["None"]
  );
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(initialAllergies);
  const [calibrationProgress] = useState(new Animated.Value(0));
  const [calibrationDone, setCalibrationDone] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const calibrationStarted = useRef(false);

  function goBack() {
    if (step > 0) setStep((s) => s - 1);
  }

  function toggleSymptom(id: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function toggleDietary(item: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (item === "None") {
      setSelectedDietary(["None"]);
    } else {
      setSelectedDietary((prev) => {
        const without = prev.filter((d) => d !== "None");
        return without.includes(item)
          ? without.filter((d) => d !== item).length === 0
            ? ["None"]
            : without.filter((d) => d !== item)
          : [...without, item];
      });
    }
  }

  function toggleAllergy(item: string) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (item === "None") {
      setSelectedAllergies(["None"]);
    } else {
      setSelectedAllergies((prev) => {
        const without = prev.filter((d) => d !== "None");
        return without.includes(item)
          ? without.filter((d) => d !== item).length === 0
            ? ["None"]
            : without.filter((d) => d !== item)
          : [...without, item];
      });
    }
  }

  function startCalibration() {
    if (calibrationStarted.current) return;
    calibrationStarted.current = true;
    let stepIdx = 0;
    const interval = setInterval(() => {
      stepIdx++;
      setCompletedSteps((prev) => [...prev, stepIdx - 1]);
      if (stepIdx >= CALIBRATION_STEPS.length) {
        clearInterval(interval);
        setTimeout(() => setCalibrationDone(true), 600);
      }
    }, 700);
    Animated.timing(calibrationProgress, {
      toValue: 1,
      duration: CALIBRATION_STEPS.length * 700 + 400,
      useNativeDriver: false,
    }).start();
  }

  async function finish() {
    const diet = selectedDietary.includes("Vegan")
      ? "vegan"
      : selectedDietary.includes("Vegetarian")
      ? "vegetarian"
      : selectedDietary.includes("Pescatarian")
      ? "pescatarian"
      : "";

    const avoid = selectedDietary.filter(
      (d) => d !== "None" && d !== "Vegan" && d !== "Vegetarian" && d !== "Pescatarian"
    );

    const allergies = selectedAllergies.filter((a) => a !== "None");

    const symptoms = selectedSymptoms.map((id) => {
      const found = SYMPTOMS.find((s) => s.id === id);
      return found ? found.label : id;
    });

    await setProfile({
      conditions: symptoms,
      symptoms,
      avoid,
      allergies,
      diet,
    });

    await AsyncStorage.setItem(ONBOARDING_KEY, "true");
    if (isRetake) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }

  const progressWidth = `${((step + 1) / TOTAL_STEPS) * 100}%`;
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { backgroundColor: CREAM }]}>
      {/* Progress bar */}
      <View style={[styles.progressTrack, { marginTop: insets.top + webTopPad + 12 }]}>
        <View style={[styles.progressFill, { width: progressWidth as `${number}%` }]} />
      </View>

      {/* Back button */}
      {step > 0 && step < 5 && (
        <Pressable style={[styles.backBtn, { top: insets.top + webTopPad + 4 }]} onPress={goBack}>
          <Ionicons name="chevron-back" size={24} color={GREEN} />
        </Pressable>
      )}

      {/* Step 0: Welcome */}
      {step === 0 && (
        <View style={styles.centerContent}>
          <Image source={POPCORN_STRONG} style={styles.welcomeMascot} resizeMode="contain" />
          <View style={styles.welcomeTextBlock}>
            <Text style={styles.welcomeNum}>#1</Text>
            <Text style={styles.welcomeLabel}>clean eating{"\n"}companion</Text>
          </View>
          <Text style={styles.welcomeTagline}>
            Take your health & well-being to{"\n"}the next level with CleanLabel
          </Text>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setStep(1);
            }}
          >
            <Text style={styles.primaryBtnText}>Personalize my experience</Text>
          </Pressable>
        </View>
      )}

      {/* Step 1: Symptoms */}
      {step === 1 && (
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>Which symptoms are{"\n"}holding you back?</Text>
          <ScrollView
            contentContainerStyle={styles.gridContainer}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.grid}>
              {SYMPTOMS.map((s) => {
                const selected = selectedSymptoms.includes(s.id);
                return (
                  <Pressable
                    key={s.id}
                    style={[styles.symptomCard, selected && styles.symptomCardSelected]}
                    onPress={() => toggleSymptom(s.id)}
                  >
                    <Ionicons
                      name={s.icon as keyof typeof Ionicons.glyphMap}
                      size={28}
                      color={selected ? CARD_BG : GREEN_MID}
                    />
                    <Text style={[styles.symptomLabel, selected && styles.symptomLabelSelected]}>
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.bottomActions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setStep(2);
              }}
            >
              <Text style={styles.primaryBtnText}>Continue</Text>
            </Pressable>
            <Pressable onPress={() => setStep(2)}>
              <Text style={styles.skipText}>Skip for now</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Step 2: Dietary restrictions */}
      {step === 2 && (
        <View style={styles.stepContent}>
          <Text style={[styles.stepTitle, { color: GREEN }]}>
            Do you have any dietary{"\n"}restrictions?
          </Text>
          <ScrollView contentContainerStyle={styles.pillsContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.pills}>
              {DIETARY.map((item) => {
                const selected = selectedDietary.includes(item);
                return (
                  <Pressable
                    key={item}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => toggleDietary(item)}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.bottomActions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setStep(3);
              }}
            >
              <Text style={styles.primaryBtnText}>Next</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Step 3: Allergies */}
      {step === 3 && (
        <View style={styles.stepContent}>
          <Text style={[styles.stepTitle, { color: GREEN }]}>
            Any allergies we should{"\n"}know about?
          </Text>
          <ScrollView contentContainerStyle={styles.pillsContainer} showsVerticalScrollIndicator={false}>
            <View style={styles.pills}>
              {ALLERGIES.map((item) => {
                const selected = selectedAllergies.includes(item);
                return (
                  <Pressable
                    key={item}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => toggleAllergy(item)}
                  >
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.disclaimer}>
              <Ionicons name="warning-outline" size={16} color="#C0392B" />
              <Text style={styles.disclaimerText}>
                CleanLabel is not a substitute for medical advice. Always consult your healthcare provider.
              </Text>
            </View>
          </ScrollView>
          <View style={styles.bottomActions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setStep(4);
                setTimeout(startCalibration, 300);
              }}
            >
              <Text style={styles.primaryBtnText}>Next</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Step 4: Calibration loading */}
      {step === 4 && (
        <View style={styles.centerContent}>
          {!calibrationDone ? (
            <>
              <Image source={POPCORN_SCAN} style={styles.calibrationMascot} resizeMode="contain" />
              <CalibrationCounter progress={calibrationProgress} />
              <Text style={styles.calibrationSubtitle}>We're setting everything up for you</Text>
              <View style={styles.progressBarTrack}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    {
                      width: calibrationProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0%", "100%"],
                      }),
                    },
                  ]}
                />
              </View>
              <Text style={styles.calibrationHint}>Calibrating your CleanLabel profile...</Text>
              <View style={styles.calibrationList}>
                <Text style={styles.calibrationListTitle}>Activating your safeguards:</Text>
                {CALIBRATION_STEPS.map((label, idx) => (
                  <View key={label} style={styles.calibrationRow}>
                    <Text style={styles.calibrationStepLabel}>• {label}</Text>
                    {completedSteps.includes(idx) && (
                      <View style={styles.checkCircle}>
                        <Ionicons name="checkmark" size={12} color="#fff" />
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </>
          ) : (
            <>
              <Image source={POPCORN_STRONG} style={styles.welcomeMascot} resizeMode="contain" />
              <Text style={styles.stepTitle}>
                {isRetake ? "Profile updated! 🐱" : "You're all set! 🎉"}
              </Text>
              <Text style={styles.calibrationSubtitle}>
                {isRetake
                  ? "Popcorn has updated your preferences. Every scan will now reflect your latest profile."
                  : "Your profile is ready. Start scanning to see personalized scores."}
              </Text>
              <Pressable
                style={[styles.primaryBtn, { marginTop: 24 }]}
                onPress={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  finish();
                }}
              >
                <Text style={styles.primaryBtnText}>
                  {isRetake ? "Back to Profile" : "Start My Journey"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </View>
  );
}

function CalibrationCounter({ progress }: { progress: Animated.Value }) {
  const [display, setDisplay] = useState(0);
  progress.addListener(({ value }) => {
    setDisplay(Math.round(value * 100));
  });
  return <Text style={styles.calibrationPercent}>{display}%</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  progressTrack: {
    height: 4,
    backgroundColor: "#D8D5CC",
    borderRadius: 2,
    marginHorizontal: 20,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: GREEN,
    borderRadius: 2,
  },
  backBtn: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },

  // Welcome
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 20,
  },
  welcomeMascot: {
    width: 200,
    height: 200,
  },
  calibrationMascot: {
    width: 120,
    height: 120,
    marginBottom: -8,
  },
  welcomeTextBlock: {
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeNum: {
    fontSize: 72,
    fontFamily: "Inter_700Bold",
    color: GREEN,
    lineHeight: 80,
  },
  welcomeLabel: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: GREEN,
    textAlign: "center",
    lineHeight: 30,
  },
  welcomeTagline: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: "#3A3A2A",
    textAlign: "center",
    lineHeight: 24,
  },

  // Steps
  stepContent: {
    flex: 1,
    paddingTop: 60,
  },
  stepTitle: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: "#1A1A0A",
    textAlign: "center",
    lineHeight: 32,
    marginBottom: 28,
    paddingHorizontal: 24,
  },

  // Symptoms grid
  gridContainer: { paddingHorizontal: 16, paddingBottom: 16 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
  },
  symptomCard: {
    width: "45%",
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 18,
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 2,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  symptomCardSelected: {
    backgroundColor: GREEN,
    borderColor: GREEN,
  },
  symptomLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#1A1A0A",
  },
  symptomLabelSelected: { color: CARD_BG },

  // Pills
  pillsContainer: { paddingHorizontal: 24, paddingBottom: 16 },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 100,
    borderWidth: 1.5,
    borderColor: "#C8C5BC",
    backgroundColor: CARD_BG,
  },
  pillSelected: {
    backgroundColor: GREEN,
    borderColor: GREEN,
  },
  pillText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "#1A1A0A",
  },
  pillTextSelected: { color: "#fff" },

  disclaimer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FFF0EE",
    borderRadius: 12,
    padding: 14,
    marginTop: 24,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#5A2A20",
    lineHeight: 20,
  },

  // Bottom actions
  bottomActions: {
    padding: 24,
    gap: 12,
    alignItems: "center",
  },
  primaryBtn: {
    backgroundColor: GREEN,
    borderRadius: 100,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  skipText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: MUTED,
    textDecorationLine: "underline",
  },

  // Calibration
  calibrationPercent: {
    fontSize: 64,
    fontFamily: "Inter_700Bold",
    color: "#1A1A0A",
  },
  calibrationSubtitle: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: "#3A3A2A",
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 24,
  },
  progressBarTrack: {
    height: 8,
    width: "80%",
    backgroundColor: "#D8D5CC",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: GREEN,
    borderRadius: 4,
  },
  calibrationHint: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: MUTED,
  },
  calibrationList: {
    alignSelf: "stretch",
    paddingHorizontal: 40,
    gap: 8,
    marginTop: 8,
  },
  calibrationListTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#1A1A0A",
    marginBottom: 4,
  },
  calibrationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  calibrationStepLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#3A3A2A",
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
});
