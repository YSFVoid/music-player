import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  Text,
  TextStyle,
  View,
  ViewStyle,
  StyleProp,
  GestureResponderEvent,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { SPRING_PRESETS, TIMING_TOKENS, EASING_CURVES } from '../constants/motion';
import { useReducedMotion } from '../hooks/useReducedMotion';

/**
 * Principle 1: Rolling Numbers with tabular-nums so layout widths never jitter.
 */
export const RollingNumber: React.FC<{
  value: string | number;
  style?: StyleProp<TextStyle>;
}> = React.memo(({ value, style }) => {
  const reducedMotion = useReducedMotion();
  const str = String(value);
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const prevRef = useRef(str);

  useEffect(() => {
    if (prevRef.current === str) return;
    prevRef.current = str;

    if (reducedMotion) {
      translateY.setValue(0);
      opacity.setValue(1);
      return;
    }

    translateY.setValue(6);
    opacity.setValue(0.35);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        ...SPRING_PRESETS.snappy,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: TIMING_TOKENS.fast,
        easing: EASING_CURVES.entrance,
        useNativeDriver: true,
      }),
    ]).start();
  }, [str, reducedMotion, translateY, opacity]);

  return (
    <Animated.Text
      style={[
        style,
        { fontVariant: ['tabular-nums'], opacity, transform: [{ translateY }] },
      ]}
    >
      {str}
    </Animated.Text>
  );
});

/**
 * Principle 2: Staggered entrance (38ms per item, capped at 300ms total).
 */
export const StaggerItem: React.FC<{
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = React.memo(({ index, children, style }) => {
  const reducedMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 12)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }

    const delay = Math.min(index * TIMING_TOKENS.staggerStep, TIMING_TOKENS.staggerCap);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: TIMING_TOKENS.fast,
        delay,
        easing: EASING_CURVES.entrance,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        ...SPRING_PRESETS.snappy,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [index, reducedMotion, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
});

/**
 * Principles 8, 12, 14, 17: Squash & Stretch + Anticipation + Fitts's Law (>=44px) + Interruptible Spring.
 */
export const SquashPressable: React.FC<{
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  disabled?: boolean;
  haptic?: boolean;
  minTouchSize?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({
  onPress,
  onLongPress,
  disabled = false,
  haptic = true,
  minTouchSize = true,
  style,
  children,
}) => {
  const reducedMotion = useReducedMotion();
  const scaleX = useRef(new Animated.Value(1)).current;
  const scaleY = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (haptic) {
      Haptics.selectionAsync();
    }
    if (reducedMotion) return;
    // Squash & stretch along press vector
    Animated.parallel([
      Animated.spring(scaleX, {
        toValue: 1.03,
        ...SPRING_PRESETS.squash,
        useNativeDriver: true,
      }),
      Animated.spring(scaleY, {
        toValue: 0.93,
        ...SPRING_PRESETS.squash,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    Animated.parallel([
      Animated.spring(scaleX, {
        toValue: 1,
        ...SPRING_PRESETS.elastic,
        useNativeDriver: true,
      }),
      Animated.spring(scaleY, {
        toValue: 1,
        ...SPRING_PRESETS.elastic,
        useNativeDriver: true,
      }),
    ]).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={6}
      style={minTouchSize ? { minWidth: 44, minHeight: 44, justifyContent: 'center' } : undefined}
    >
      <Animated.View style={[style, { transform: [{ scaleX }, { scaleY }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

/**
 * Principles 3 & 18: Exaggeration (underdamped overshoot) + Peak-End celebratory micro-interaction.
 */
export const PeakCelebrateBadge: React.FC<{
  triggerKey: string | number | boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ triggerKey, children, style }) => {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!triggerKey || reducedMotion) return;
    scale.setValue(0.75);
    Animated.spring(scale, {
      toValue: 1,
      ...SPRING_PRESETS.elastic,
      useNativeDriver: true,
    }).start();
  }, [triggerKey, reducedMotion, scale]);

  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
};

/**
 * Principle 16: Change Blindness — draws brief highlight pulse on state/item updates.
 */
export const ChangePulseWrapper: React.FC<{
  pulseKey: string | number | boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ pulseKey, children, style }) => {
  const reducedMotion = useReducedMotion();
  const highlightOpacity = useRef(new Animated.Value(0)).current;
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (reducedMotion) return;
    highlightOpacity.setValue(0.22);
    Animated.timing(highlightOpacity, {
      toValue: 0,
      duration: TIMING_TOKENS.slow,
      easing: EASING_CURVES.exit,
      useNativeDriver: true,
    }).start();
  }, [pulseKey, reducedMotion, highlightOpacity]);

  return (
    <View style={style}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: 16,
          backgroundColor: '#FFFFFF',
          opacity: highlightOpacity,
        }}
      />
    </View>
  );
};
