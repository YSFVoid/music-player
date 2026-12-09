import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../context/SettingsContext';
import { SPRING_PRESETS } from '../constants/motion';
import { useReducedMotion } from '../hooks/useReducedMotion';

export type TabName = 'home' | 'search' | 'library';

interface TabConfig {
  name: TabName;
  labelKey: 'home' | 'search' | 'library';
  icon: keyof typeof Ionicons.glyphMap;
  iconFilled: keyof typeof Ionicons.glyphMap;
}

const TABS: TabConfig[] = [
  { name: 'home', labelKey: 'home', icon: 'home-outline', iconFilled: 'home' },
  { name: 'search', labelKey: 'search', icon: 'search-outline', iconFilled: 'search' },
  { name: 'library', labelKey: 'library', icon: 'library-outline', iconFilled: 'library' },
];

interface LiquidGlassTabBarProps {
  activeTab: TabName;
  onTabPress: (tab: TabName) => void;
}

export const LiquidGlassTabBar: React.FC<LiquidGlassTabBarProps> = React.memo(
  ({ activeTab, onTabPress }) => {
    const insets = useSafeAreaInsets();
    const { t, activeTheme } = useSettings();
    const reducedMotion = useReducedMotion();
    const bottomOffset = Math.max(insets.bottom, 12);

    const [rowWidth, setRowWidth] = useState(0);
    const activeIndex = TABS.findIndex((tab) => tab.name === activeTab);
    const tabWidth = rowWidth > 0 ? (rowWidth - 10) / TABS.length : 0;

    // Principle 4 & 17: Interruptible shared-element sliding glass pill (GPU transform only)
    const pillTranslateX = useRef(new Animated.Value(0)).current;
    const pillScaleX = useRef(new Animated.Value(1)).current;
    const pillScaleY = useRef(new Animated.Value(1)).current;

    useEffect(() => {
      if (tabWidth <= 0) return;
      const targetX = activeIndex * tabWidth;

      if (reducedMotion) {
        pillTranslateX.setValue(targetX);
        pillScaleX.setValue(1);
        pillScaleY.setValue(1);
        return;
      }

      // Squash & stretch along travel vector as the shared pill glides
      pillScaleX.setValue(1.08);
      pillScaleY.setValue(0.92);

      Animated.parallel([
        Animated.spring(pillTranslateX, {
          toValue: targetX,
          ...SPRING_PRESETS.snappy,
          useNativeDriver: true,
        }),
        Animated.spring(pillScaleX, {
          toValue: 1,
          ...SPRING_PRESETS.elastic,
          useNativeDriver: true,
        }),
        Animated.spring(pillScaleY, {
          toValue: 1,
          ...SPRING_PRESETS.elastic,
          useNativeDriver: true,
        }),
      ]).start();
    }, [activeIndex, tabWidth, reducedMotion, pillTranslateX, pillScaleX, pillScaleY]);

    return (
      <View style={[styles.outerContainer, { bottom: bottomOffset }]} pointerEvents="box-none">
        <View style={styles.pillShadow}>
          <BlurView intensity={80} tint="dark" style={styles.pillBlur}>
            {/* Subtle top glass specular sheen */}
            <LinearGradient
              colors={[
                'rgba(255, 255, 255, 0.14)',
                'rgba(255, 255, 255, 0.02)',
                'rgba(0, 0, 0, 0.18)',
              ]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.specularOverlay}
              pointerEvents="none"
            />

            <View
              style={styles.row}
              onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
            >
              {/* Shared Sliding Active Glass Capsule */}
              {tabWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.sharedActivePill,
                    {
                      width: tabWidth,
                      shadowColor: activeTheme.accentColor,
                      transform: [
                        { translateX: pillTranslateX },
                        { scaleX: pillScaleX },
                        { scaleY: pillScaleY },
                      ],
                    },
                  ]}
                >
                  <LinearGradient
                    colors={[
                      'rgba(255, 255, 255, 0.22)',
                      activeTheme.ambientGlow,
                      'rgba(255, 255, 255, 0.06)',
                    ]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              )}

              {TABS.map((tab) => {
                const isActive = activeTab === tab.name;
                return (
                  <TouchableOpacity
                    key={tab.name}
                    style={styles.tabTouch}
                    onPress={() => {
                      if (!isActive) {
                        Haptics.selectionAsync();
                      }
                      onTabPress(tab.name);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={styles.tabContent}>
                      <Ionicons
                        name={isActive ? tab.iconFilled : tab.icon}
                        size={21}
                        color={isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.68)'}
                      />
                      <Text
                        style={[styles.label, isActive && styles.labelActive]}
                        numberOfLines={1}
                      >
                        {t(tab.labelKey)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </BlurView>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 20,
  },
  pillShadow: {
    height: 64,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.55,
    shadowRadius: 24,
    elevation: 12,
  },
  pillBlur: {
    flex: 1,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backgroundColor: 'rgba(18, 22, 26, 0.55)',
  },
  specularOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  sharedActivePill: {
    position: 'absolute',
    left: 5,
    top: 5,
    bottom: 5,
    borderRadius: 999,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  tabTouch: {
    flex: 1,
    height: '100%',
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.68)',
    letterSpacing: 0.1,
  },
  labelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
