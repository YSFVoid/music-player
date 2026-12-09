import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, PanResponder, Animated } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';
import { useAudio, usePlaybackProgress } from '../context/AudioContext';
import { SPRING_PRESETS, rubberBand } from '../constants/motion';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { SquashPressable } from './MotionPrimitives';

interface MiniPlayerProps {
  onExpand: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = React.memo(({ onExpand }) => {
  const { currentTrack, isPlaying, togglePlayPause, skipNext, skipPrevious } = useAudio();
  const { position, duration } = usePlaybackProgress();
  const reducedMotion = useReducedMotion();
  const [barWidth, setBarWidth] = useState(0);

  const dragX = useRef(new Animated.Value(0)).current;
  const skipNextRef = useRef(skipNext);
  const skipPrevRef = useRef(skipPrevious);
  skipNextRef.current = skipNext;
  skipPrevRef.current = skipPrevious;

  // Principle 9, 17, 19: Live interruptible gesture + rubber-banding + velocity fling
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderGrant: () => {
        dragX.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        if (!reducedMotion) {
          dragX.setValue(rubberBand(gesture.dx, 75));
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -45 || gesture.vx < -0.5) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          skipNextRef.current();
        } else if (gesture.dx > 45 || gesture.vx > 0.5) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          skipPrevRef.current();
        }
        Animated.spring(dragX, {
          toValue: 0,
          ...SPRING_PRESETS.fling,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, {
          toValue: 0,
          ...SPRING_PRESETS.fling,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  if (!currentTrack) return null;

  const ratio = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;
  // GPU-composited progress bar via translateX + scaleX (zero layout width animation)
  const translateProgressX = barWidth > 0 ? -((1 - ratio) * barWidth) / 2 : 0;

  const handlePlayPause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    togglePlayPause();
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    skipNext();
  };

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{ transform: [{ translateX: dragX }] }}
    >
      <Pressable onPress={onExpand} style={styles.container}>
        <BlurView
          tint="dark"
          intensity={90}
          style={styles.blurView}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        >
          {/* GPU-composited thin progress bar */}
          <View style={styles.progressBarContainer}>
            <View
              style={[
                styles.progressBar,
                {
                  transform: [
                    { translateX: translateProgressX },
                    { scaleX: ratio },
                  ],
                },
              ]}
            />
          </View>

          <View style={styles.content}>
            {currentTrack.artworkUri || currentTrack.artwork ? (
              <Image
                source={{ uri: currentTrack.artworkUri || currentTrack.artwork }}
                style={styles.artwork}
              />
            ) : (
              <View style={styles.placeholderArtwork}>
                <Ionicons name="musical-notes" size={22} color={THEME.colors.textSecondary} />
              </View>
            )}

            <View style={styles.textContainer}>
              <Text style={styles.title} numberOfLines={1}>
                {currentTrack.title}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {currentTrack.artist}
              </Text>
            </View>

            <View style={styles.controls}>
              <SquashPressable onPress={handlePlayPause} style={styles.playButton} haptic={false}>
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={20}
                  color={THEME.colors.textPrimary}
                />
              </SquashPressable>
              <SquashPressable onPress={handleNext} style={styles.nextButton} haptic={false}>
                <Ionicons name="play-skip-forward" size={20} color={THEME.colors.textSecondary} />
              </SquashPressable>
            </View>
          </View>
        </BlurView>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 60,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.glassBorderHighlight,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  blurView: {
    flex: 1,
    backgroundColor: 'rgba(22, 22, 28, 0.72)',
  },
  progressBarContainer: {
    height: 2,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1,
    overflow: 'hidden',
  },
  progressBar: {
    width: '100%',
    height: '100%',
    backgroundColor: THEME.colors.accent,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  artwork: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  placeholderArtwork: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    marginLeft: 10,
    marginRight: 10,
    justifyContent: 'center',
  },
  title: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
    letterSpacing: -0.2,
  },
  artist: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '400',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  nextButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 2,
  },
});
