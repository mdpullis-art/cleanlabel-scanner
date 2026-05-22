import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColors";
import { useProfile, type UserProfile } from "@/context/ProfileContext";

const POPCORN_MASCOT = require("../../assets/images/popcorn-mascot.png");

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function ProfileView({
  profile,
  onEdit,
  onRetake,
  colors,
}: {
  profile: UserProfile;
  onEdit: () => void;
  onRetake: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  const hasContent =
    profile.conditions.length > 0 ||
    profile.avoid.length > 0 ||
    profile.allergies.length > 0 ||
    profile.diet;

  return (
    <View style={styles.profileView}>
      <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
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
            style={[styles.editBtn, { backgroundColor: colors.secondary, borderRadius: colors.radius - 4 }]}
            onPress={onEdit}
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
        onPress={onRetake}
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
    </View>
  );
}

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
  const { profile, setProfile, clearProfile } = useProfile();
  const [chatMode, setChatMode] = useState(!profile);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const webTopPad = Platform.OS === "web" ? 67 : 0;

  async function startChat() {
    setStarted(true);
    setMessages([]);
    setLoading(true);
    try {
      const resp = await fetch(
        `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/profile/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: [] }),
        }
      );
      const data = await resp.json();
      const aiMsg: ChatMessage = {
        id: String(Date.now()),
        role: "assistant",
        content: data.message,
      };
      setMessages([aiMsg]);
    } catch {
      Alert.alert("Error", "Could not start the chat. Please try again.");
      setStarted(false);
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput("");
    const userMsg: ChatMessage = {
      id: String(Date.now()),
      role: "user",
      content: text,
    };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setLoading(true);
    try {
      const resp = await fetch(
        `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/profile/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
          }),
        }
      );
      const data = await resp.json();
      const aiMsg: ChatMessage = {
        id: String(Date.now() + 1),
        role: "assistant",
        content: data.message,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (data.done && data.profile) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await setProfile(data.profile);
        setTimeout(() => {
          setChatMode(false);
          setStarted(false);
          setMessages([]);
        }, 1200);
      }
    } catch {
      Alert.alert("Error", "Could not send message. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleEdit() {
    setChatMode(true);
    setStarted(false);
    setMessages([]);
  }

  async function handleClear() {
    Alert.alert("Clear Profile", "Remove your health profile?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await clearProfile();
          setChatMode(true);
          setStarted(false);
          setMessages([]);
        },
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
        <Text style={[styles.title, { color: colors.foreground }]}>Profile</Text>
        {(chatMode || started) && (
          <Pressable onPress={() => { setChatMode(false); setStarted(false); setMessages([]); }}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </Pressable>
        )}
        {profile && !chatMode && (
          <Pressable onPress={handleClear}>
            <Ionicons name="trash-outline" size={20} color={colors.destructive} />
          </Pressable>
        )}
      </View>

      {!chatMode && profile ? (
        <ProfileView
          profile={profile}
          onEdit={handleEdit}
          onRetake={() => router.push("/onboarding?retake=true")}
          colors={colors}
        />
      ) : !started ? (
        <View style={styles.startView}>
          <View style={[styles.startCard, { backgroundColor: colors.card, borderRadius: colors.radius, borderColor: colors.border }]}>
            <View style={[styles.startIcon, { backgroundColor: colors.secondary }]}>
              <Ionicons name="sparkles-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.startTitle, { color: colors.foreground }]}>
              {profile ? "Update your profile" : "Set up your health profile"}
            </Text>
            <Text style={[styles.startDesc, { color: colors.mutedForeground }]}>
              Answer a few quick questions and CleanLabel will personalize every scan to your unique health needs.
            </Text>
            <Pressable
              style={({ pressed }) => [
                styles.startBtn,
                { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={startChat}
            >
              <Text style={styles.startBtnText}>
                {profile ? "Update Profile" : "Get Started"}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: true })
            }
            contentContainerStyle={[
              styles.chatList,
              { paddingBottom: 16 },
            ]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View
                style={[
                  styles.bubble,
                  item.role === "user"
                    ? [styles.userBubble, { backgroundColor: colors.primary }]
                    : [
                        styles.aiBubble,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ],
                ]}
              >
                <Text
                  style={[
                    styles.bubbleText,
                    {
                      color:
                        item.role === "user" ? "#fff" : colors.foreground,
                    },
                  ]}
                >
                  {item.content}
                </Text>
              </View>
            )}
            ListFooterComponent={
              loading ? (
                <View style={[styles.aiBubble, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 8 }]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : null
            }
          />
          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: colors.card,
                borderTopColor: colors.border,
                paddingBottom: insets.bottom + webBottomPad + 8,
              },
            ]}
          >
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  color: colors.foreground,
                  borderRadius: colors.radius - 2,
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder="Type your response..."
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="send"
              onSubmitEditing={sendMessage}
              editable={!loading}
              multiline
            />
            <Pressable
              style={({ pressed }) => [
                styles.sendBtn,
                { backgroundColor: colors.primary, borderRadius: colors.radius - 2, opacity: pressed || loading || !input.trim() ? 0.6 : 1 },
              ]}
              onPress={sendMessage}
              disabled={loading || !input.trim()}
            >
              <Ionicons name="arrow-up" size={20} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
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
  profileView: {
    flex: 1,
    padding: 16,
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
    marginTop: 12,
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
  startView: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  startCard: {
    padding: 24,
    alignItems: "center",
    gap: 14,
    borderWidth: 1,
  },
  startIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  startTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  startDesc: {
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
    marginTop: 4,
  },
  startBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  chatList: {
    padding: 16,
    gap: 10,
  },
  bubble: {
    maxWidth: "82%",
    padding: 12,
    borderRadius: 16,
  },
  userBubble: {
    alignSelf: "flex-end",
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    alignSelf: "flex-start",
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    minWidth: 48,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  bubbleText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 21,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
