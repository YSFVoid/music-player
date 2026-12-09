import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  Animated,
  Dimensions,
  FlatList,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  PanResponder,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../constants/theme';
import { SPRING_PRESETS, rubberBand } from '../constants/motion';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useAudio, usePlaybackProgress, PlaybackRate } from '../context/AudioContext';
import { useLibrary } from '../context/LibraryContext';
import { useSettings } from '../context/SettingsContext';
import { getLyricsForTrack, TrackLyrics } from '../services/lyricsService';
import { RollingNumber, SquashPressable, PeakCelebrateBadge } from './MotionPrimitives';

const { width } = Dimensions.get('window');
const ARTWORK_SIZE = width - 48;
const SPEED_OPTIONS: PlaybackRate[] = [0.75, 1, 1.25, 1.5, 2, 0.5];

interface FullPlayerProps {
  visible: boolean;
  onClose: () => void;
}

export function FullPlayer({ visible, onClose }: FullPlayerProps) {
  const insets = useSafeAreaInsets();
  const { gradientColors, activeTheme, t } = useSettings();
  const { toggleFavoriteOptimistic, tracks } = useLibrary();
  const {
    currentTrack,
    isPlaying,
    queue,
    queueIndex,
    togglePlayPause,
    skipNext,
    skipPrevious,
    isShuffle,
    toggleShuffle,
    repeatMode,
    toggleRepeat,
    seekTo,
    playbackRate,
    setPlaybackRate,
    sleepTimerMode,
    sleepTimerRemaining,
    setSleepTimer,
    jumpToQueueIndex,
    removeFromQueue,
    clearQueue,
    syncTrackUpdate,
  } = useAudio();
  const { position, duration } = usePlaybackProgress();

  const [isSliding, setIsSliding] = useState(false);
  const [slidePosition, setSlidePosition] = useState(0);
  const [queueVisible, setQueueVisible] = useState(false);
  const [sleepModalVisible, setSleepModalVisible] = useState(false);
  const [lyricsMode, setLyricsMode] = useState(false);
  const [lyrics, setLyrics] = useState<TrackLyrics | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(isPlaying ? 1 : 0.92)).current;
  const playMorphRotate = useRef(new Animated.Value(isPlaying ? 1 : 0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Principles 9, 17, 19: Rubber-banding + Interruptible Fling-to-dismiss
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 14 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4,
      onPanResponderGrant: () => {
        dragY.stopAnimation();
      },
      onPanResponderMove: (_, g) => {
        if (reducedMotion) return;
        dragY.setValue(g.dy < 0 ? rubberBand(g.dy, 40) : g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 130 || g.vy > 0.65) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (reducedMotion) {
            onCloseRef.current();
            return;
          }
          Animated.timing(dragY, {
            toValue: 700,
            duration: 200,
            useNativeDriver: true,
          }).start(() => {
            dragY.setValue(0);
            onCloseRef.current();
          });
        } else {
          Animated.spring(dragY, {
            toValue: 0,
            ...SPRING_PRESETS.fling,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const liveTrack = currentTrack
    ? tracks.find((tr) => tr.id === currentTrack.id) || currentTrack
    : null;
  const isFavorite = liveTrack?.isFavorite || false;

  useEffect(() => {
    if (reducedMotion) {
      scaleAnim.setValue(1);
      playMorphRotate.setValue(isPlaying ? 1 : 0);
      return;
    }
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: isPlaying ? 1 : 0.92,
        ...SPRING_PRESETS.gentle,
        useNativeDriver: true,
      }),
      Animated.spring(playMorphRotate, {
        toValue: isPlaying ? 1 : 0,
        ...SPRING_PRESETS.snappy,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isPlaying, reducedMotion, scaleAnim, playMorphRotate]);

  useEffect(() => {
    setLyrics(null);
    if (!lyricsMode || !liveTrack) return;
    let cancelled = false;
    setLyricsLoading(true);
    getLyricsForTrack(liveTrack.id, liveTrack.title, liveTrack.artist, liveTrack.duration)
      .then((res) => {
        if (!cancelled) setLyrics(res);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lyricsMode, liveTrack?.id]);

  if (!liveTrack) return null;

  const handleToggleFavorite = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newStatus = await toggleFavoriteOptimistic(liveTrack.id);
    syncTrackUpdate(liveTrack.id, { isFavorite: newStatus });
  };

  const handleCycleSpeed = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const displayPos = isSliding ? slidePosition : position;
  const remaining = duration - displayPos;

  const activeLyricIndex =
    lyrics && lyrics.synced.length > 0
      ? lyrics.synced.reduce((acc, line, idx) => (displayPos >= line.time ? idx : acc), -1)
      : -1;

  const sleepLabel =
    sleepTimerMode === 'end_of_track'
      ? '1T'
      : sleepTimerMode === 'minutes'
        ? `${Math.ceil(sleepTimerRemaining / 60)}m`
        : null;

  const morphRotation = playMorphRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Animated.View style={[styles.container, { transform: [{ translateY: dragY }] }]}>
      <LinearGradient
        colors={gradientColors}
        style={[styles.container, { paddingTop: insets.top }]}
      >
        {/* Top Bar (draggable fling handle) */}
        <View style={styles.topBar} {...panResponder.panHandlers}>
          <View style={styles.dragIndicator} />
          <Pressable onPress={onClose} style={styles.closeButton} hitSlop={15}>
            <Ionicons name="chevron-down" size={30} color={THEME.colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={handleCycleSpeed}
            style={styles.speedPill}
            hitSlop={10}
          >
            <Text style={styles.speedPillText}>{playbackRate}x</Text>
          </Pressable>
        </View>

        {/* Artwork OR Synced Lyrics */}
        <View style={styles.artworkContainer}>
          {lyricsMode ? (
            <View style={styles.lyricsBox}>
              {lyricsLoading ? (
                <View style={styles.lyricsCenter}>
                  <ActivityIndicator size="large" color={activeTheme.accentColor} />
                </View>
              ) : lyrics && lyrics.synced.length > 0 ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.lyricsScroll}
                >
                  {lyrics.synced.map((line, idx) => {
                    const isCurrent = idx === activeLyricIndex;
                    return (
                      <TouchableOpacity
                        key={`${line.time}_${idx}`}
                        onPress={() => {
                          Haptics.selectionAsync();
                          seekTo(line.time);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.lyricLine,
                            isCurrent && [styles.lyricLineActive, { color: activeTheme.accentColor }],
                          ]}
                        >
                          {line.text}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : lyrics?.plain ? (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.lyricsScroll}
                >
                  <Text style={styles.plainLyrics}>{lyrics.plain}</Text>
                </ScrollView>
              ) : (
                <View style={styles.lyricsCenter}>
                  <Ionicons name="document-text-outline" size={40} color={THEME.colors.textTertiary} />
                  <Text style={styles.noLyricsText}>{t('noLyricsFound')}</Text>
                </View>
              )}
            </View>
          ) : (
            <Animated.View style={[styles.artworkWrapper, { transform: [{ scale: scaleAnim }] }]}>
              {liveTrack.artworkUri || liveTrack.artwork ? (
                <Animated.Image
                  source={{ uri: liveTrack.artworkUri || liveTrack.artwork }}
                  style={styles.artwork}
                />
              ) : (
                <View style={[styles.artwork, styles.placeholderArtwork]}>
                  <Ionicons name="musical-notes" size={72} color={THEME.colors.textTertiary} />
                </View>
              )}
            </Animated.View>
          )}
        </View>

        {/* Track Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {liveTrack.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {liveTrack.artist}
          </Text>
        </View>

        {/* Scrubber */}
        <View style={styles.progressContainer}>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={duration || 1}
            value={displayPos}
            minimumTrackTintColor={THEME.colors.textPrimary}
            maximumTrackTintColor="rgba(255,255,255,0.14)"
            thumbTintColor={THEME.colors.textPrimary}
            onSlidingStart={() => setIsSliding(true)}
            onValueChange={(val) => setSlidePosition(val)}
            onSlidingComplete={(val) => {
              seekTo(val);
              setIsSliding(false);
            }}
          />
          <View style={styles.timeContainer}>
            <RollingNumber value={formatTime(displayPos)} style={styles.timeText} />
            <RollingNumber
              value={`-${formatTime(remaining > 0 ? remaining : 0)}`}
              style={styles.timeText}
            />
          </View>
        </View>

        {/* Main Controls */}
        <View style={styles.mainControls}>
          <SquashPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              toggleShuffle();
            }}
            style={[styles.controlPill, isShuffle && styles.controlPillActive]}
            haptic={false}
          >
            <Ionicons
              name="shuffle"
              size={22}
              color={isShuffle ? THEME.colors.textPrimary : THEME.colors.textTertiary}
            />
          </SquashPressable>

          <SquashPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              skipPrevious();
            }}
            style={styles.iconButton}
            haptic={false}
          >
            <Ionicons name="play-skip-back" size={28} color={THEME.colors.textPrimary} />
          </SquashPressable>

          {/* Von Restorff primary CTA + Morphing Play/Pause */}
          <SquashPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              togglePlayPause();
            }}
            style={styles.playPauseButton}
            haptic={false}
          >
            <Animated.View style={{ transform: [{ rotate: morphRotation }] }}>
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={30}
                color="#000000"
                style={{
                  marginLeft: isPlaying ? 0 : 3,
                  transform: [{ rotate: isPlaying ? '-90deg' : '0deg' }],
                }}
              />
            </Animated.View>
          </SquashPressable>

          <SquashPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              skipNext();
            }}
            style={styles.iconButton}
            haptic={false}
          >
            <Ionicons name="play-skip-forward" size={28} color={THEME.colors.textPrimary} />
          </SquashPressable>

          <SquashPressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              toggleRepeat();
            }}
            style={[styles.controlPill, repeatMode !== 'off' && styles.controlPillActive]}
            haptic={false}
          >
            <Ionicons
              name="repeat"
              size={22}
              color={repeatMode !== 'off' ? THEME.colors.textPrimary : THEME.colors.textTertiary}
            />
            {repeatMode === 'one' && (
              <View style={styles.repeatOneBadge}>
                <Text style={styles.repeatOneText}>1</Text>
              </View>
            )}
          </SquashPressable>
        </View>

        {/* Bottom Controls: Favorite, Lyrics, Sleep Timer, Queue */}
        <View style={styles.bottomControls}>
          <SquashPressable onPress={handleToggleFavorite} style={styles.bottomButton} haptic={false}>
            <PeakCelebrateBadge triggerKey={isFavorite}>
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={22}
                color={isFavorite ? activeTheme.accentColor : THEME.colors.textSecondary}
              />
            </PeakCelebrateBadge>
          </SquashPressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setLyricsMode((prev) => !prev);
            }}
            hitSlop={12}
            style={[styles.bottomButton, lyricsMode && styles.bottomButtonActive]}
          >
            <Ionicons
              name="chatbox-ellipses-outline"
              size={21}
              color={lyricsMode ? '#FFFFFF' : THEME.colors.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSleepModalVisible(true);
            }}
            hitSlop={12}
            style={[styles.bottomButton, sleepLabel !== null && styles.bottomButtonActive]}
          >
            <Ionicons
              name="moon-outline"
              size={21}
              color={sleepLabel ? activeTheme.accentColor : THEME.colors.textSecondary}
            />
            {sleepLabel && (
              <View style={styles.sleepBadge}>
                <Text style={styles.sleepBadgeText}>{sleepLabel}</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setQueueVisible(true);
            }}
            hitSlop={12}
            style={styles.bottomButton}
          >
            <Ionicons name="list" size={22} color={THEME.colors.textSecondary} />
          </Pressable>
        </View>
      </LinearGradient>
      </Animated.View>

      {/* Queue Modal */}
      <Modal
        visible={queueVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQueueVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setQueueVisible(false)} />
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {t('upNext')} ({queue.length})
              </Text>
              {queue.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    clearQueue();
                    setQueueVisible(false);
                  }}
                >
                  <Text style={styles.sheetActionText}>{t('clearQueue')}</Text>
                </TouchableOpacity>
              )}
            </View>
            <FlatList
              data={queue}
              keyExtractor={(item, index) => `${item.id}_${index}`}
              renderItem={({ item, index }) => {
                const isCurrent = index === queueIndex;
                return (
                  <View style={[styles.queueRow, isCurrent && styles.queueRowActive]}>
                    <TouchableOpacity
                      style={styles.queueRowMain}
                      onPress={() => {
                        Haptics.selectionAsync();
                        jumpToQueueIndex(index);
                      }}
                    >
                      <Text style={styles.queueIndex}>{index + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.queueTitle,
                            isCurrent && { color: activeTheme.accentColor },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.queueArtist} numberOfLines={1}>
                          {item.artist}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        removeFromQueue(index);
                      }}
                      hitSlop={10}
                    >
                      <Ionicons name="close-circle-outline" size={20} color={THEME.colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Sleep Timer Modal */}
      <Modal
        visible={sleepModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSleepModalVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSleepModalVisible(false)} />
          <View style={styles.sheetContainer}>
            <Text style={[styles.sheetTitle, { marginBottom: 12 }]}>{t('sleepTimer')}</Text>
            {(
              [
                { label: t('sleepOff'), value: 'off' },
                { label: t('endOfTrack'), value: 'end_of_track' },
                { label: '15 min', value: 15 },
                { label: '30 min', value: 30 },
                { label: '45 min', value: 45 },
                { label: '60 min', value: 60 },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={String(opt.value)}
                style={styles.sleepOption}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSleepTimer(opt.value);
                  setSleepModalVisible(false);
                }}
              >
                <Text style={styles.sleepOptionText}>{opt.label}</Text>
                {((opt.value === 'off' && sleepTimerMode === 'off') ||
                  (opt.value === 'end_of_track' && sleepTimerMode === 'end_of_track')) && (
                  <Ionicons name="checkmark" size={20} color={activeTheme.accentColor} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    alignItems: 'center',
    marginBottom: THEME.spacing.md,
    height: 44,
    justifyContent: 'center',
  },
  dragIndicator: {
    width: 36,
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2.5,
  },
  closeButton: {
    position: 'absolute',
    left: THEME.spacing.lg,
  },
  speedPill: {
    position: 'absolute',
    right: THEME.spacing.lg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  speedPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  artworkContainer: {
    alignItems: 'center',
    marginTop: THEME.spacing.sm,
  },
  artworkWrapper: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  artwork: {
    width: '100%',
    height: '100%',
    borderRadius: THEME.radii.md,
  },
  placeholderArtwork: {
    backgroundColor: THEME.colors.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lyricsBox: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: THEME.radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 18,
  },
  lyricsScroll: {
    paddingVertical: 16,
    gap: 14,
  },
  lyricLine: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 26,
  },
  lyricLineActive: {
    fontSize: 21,
    fontWeight: '800',
  },
  plainLyrics: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 16,
    lineHeight: 24,
  },
  lyricsCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  noLyricsText: {
    color: THEME.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  infoContainer: {
    alignItems: 'center',
    marginTop: THEME.spacing.lg,
    paddingHorizontal: THEME.spacing.xl,
  },
  title: {
    color: THEME.colors.textPrimary,
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: THEME.spacing.xs,
  },
  artist: {
    color: THEME.colors.textSecondary,
    fontSize: 16,
  },
  progressContainer: {
    marginTop: THEME.spacing.lg,
    paddingHorizontal: THEME.spacing.xl,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.xs,
    marginTop: -8,
  },
  timeText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
  },
  mainControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: THEME.spacing.lg,
    paddingHorizontal: THEME.spacing.xl,
  },
  controlPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  repeatOneBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    width: 12,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  repeatOneText: {
    color: '#000000',
    fontSize: 8,
    fontWeight: 'bold',
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 'auto',
    marginBottom: 34,
    paddingHorizontal: THEME.spacing.xl,
  },
  bottomButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  sleepBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  sleepBadgeText: {
    color: '#000000',
    fontSize: 9,
    fontWeight: '800',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: 'rgba(18, 18, 24, 0.96)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    padding: 20,
    maxHeight: '65%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  sheetActionText: {
    color: THEME.colors.error,
    fontSize: 14,
    fontWeight: '600',
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  queueRowActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  queueRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 8,
  },
  queueIndex: {
    color: THEME.colors.textTertiary,
    fontSize: 13,
    width: 22,
  },
  queueTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  queueArtist: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  sleepOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  sleepOptionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
  },
});
