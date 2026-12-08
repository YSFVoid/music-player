import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { THEME } from '../constants/theme';

const SkeletonBox: React.FC<{
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: any;
  opacity: Animated.Value;
}> = ({ width, height, borderRadius = 8, style, opacity }) => (
  <Animated.View
    style={[
      {
        width,
        height,
        borderRadius,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        opacity,
      },
      style,
    ]}
  />
);

export const SearchResultSkeletonList: React.FC<{ count?: number }> = ({ count = 6 }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <View style={styles.listContainer}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.searchCard}>
          <SkeletonBox width={68} height={50} borderRadius={10} opacity={pulse} />
          <View style={styles.searchInfo}>
            <SkeletonBox width="82%" height={14} borderRadius={6} opacity={pulse} />
            <SkeletonBox
              width="54%"
              height={12}
              borderRadius={6}
              opacity={pulse}
              style={{ marginTop: 8 }}
            />
          </View>
          <View style={styles.searchActions}>
            <SkeletonBox width={28} height={28} borderRadius={14} opacity={pulse} />
            <SkeletonBox width={28} height={28} borderRadius={14} opacity={pulse} />
          </View>
        </View>
      ))}
    </View>
  );
};

export const TrackListSkeleton: React.FC<{ count?: number }> = ({ count = 7 }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <View style={styles.listContainer}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.trackRow}>
          <SkeletonBox width={48} height={48} borderRadius={10} opacity={pulse} />
          <View style={styles.searchInfo}>
            <SkeletonBox width="70%" height={14} borderRadius={6} opacity={pulse} />
            <SkeletonBox
              width="45%"
              height={12}
              borderRadius={6}
              opacity={pulse}
              style={{ marginTop: 7 }}
            />
          </View>
          <SkeletonBox width={36} height={12} borderRadius={6} opacity={pulse} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  listContainer: {
    paddingTop: 4,
  },
  searchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginHorizontal: THEME.spacing.md,
    marginVertical: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  searchInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },
  searchActions: {
    flexDirection: 'row',
    gap: 10,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: THEME.spacing.md,
    marginHorizontal: 8,
    marginVertical: 2,
  },
});
