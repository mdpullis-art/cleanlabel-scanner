import React, { useEffect } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";

const SIZE = 160;
const STROKE = 14;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function getScoreColor(
  score: number,
  colors: ReturnType<typeof useColors>
): string {
  if (score >= 80) return colors.scoreExcellent;
  if (score >= 60) return colors.scoreGood;
  if (score >= 40) return colors.scorePoor;
  return colors.scoreBad;
}

interface ScoreRingProps {
  score: number;
  rating: string;
  size?: number;
}

export default function ScoreRing({ score, rating, size = SIZE }: ScoreRingProps) {
  const colors = useColors();
  const progress = useSharedValue(0);
  const strokeColor = getScoreColor(score, colors);
  const scale = size / SIZE;

  useEffect(() => {
    progress.value = withTiming(score / 100, {
      duration: 1200,
      easing: Easing.out(Easing.cubic),
    });
  }, [score, progress]);

  if (Platform.OS === "web") {
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <View
          style={[
            styles.webRing,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: STROKE * scale,
              borderColor: strokeColor,
            },
          ]}
        />
        <View style={styles.textContainer}>
          <Text style={[styles.score, { color: strokeColor, fontSize: 40 * scale }]}>
            {score}
          </Text>
          <Text style={[styles.rating, { color: colors.mutedForeground, fontSize: 13 * scale }]}>
            {rating}
          </Text>
        </View>
      </View>
    );
  }

  const AnimatedCircle = Animated.createAnimatedComponent(
    require("react-native-svg").Circle
  );
  const Svg = require("react-native-svg").Svg;

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={colors.border}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={0}
        />
        <AnimatedCircle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={strokeColor}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          animatedProps={animatedProps}
          strokeLinecap="round"
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <View style={styles.textContainer}>
        <Text style={[styles.score, { color: strokeColor, fontSize: 40 * scale }]}>
          {score}
        </Text>
        <Text style={[styles.rating, { color: colors.mutedForeground, fontSize: 13 * scale }]}>
          {rating}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  webRing: {
    position: "absolute",
    opacity: 0.3,
  },
  textContainer: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  score: {
    fontFamily: "Inter_700Bold",
    lineHeight: 44,
  },
  rating: {
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
});
