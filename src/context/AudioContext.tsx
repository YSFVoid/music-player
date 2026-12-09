import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  useMemo,
} from 'react';
import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Track, RepeatMode } from '../types/music';
import { shuffleArray } from '../utils/helpers';
import { useLibrary } from './LibraryContext';
import { logError } from '../services/errorLogger';

// ──────────────────────────── TYPES ────────────────────────────

export type SleepTimerMode = 'off' | 'end_of_track' | 'minutes';
export type PlaybackRate = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

interface PlaybackProgressContextType {
  position: number;
  duration: number;
}

interface AudioContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  queue: Track[];
  queueIndex: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: PlaybackRate;
  sleepTimerMode: SleepTimerMode;
  sleepTimerRemaining: number; // seconds remaining when mode === 'minutes'
  player: AudioPlayer | null;

  playTrack: (track: Track, trackList?: Track[]) => void;
  playQueue: (tracks: Track[], startIndex?: number) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  skipNext: () => void;
  skipPrevious: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  jumpToQueueIndex: (index: number) => void;
  clearQueue: () => void;
  setPlaybackRate: (rate: PlaybackRate) => void;
  setSleepTimer: (minutes: number | 'end_of_track' | 'off') => void;
  syncTrackUpdate: (trackId: string, updates: Partial<Track>) => void;
}

const AudioContext = createContext<AudioContextType | null>(null);
const PlaybackProgressContext = createContext<PlaybackProgressContextType>({
  position: 0,
  duration: 0,
});

// ──────────────────────────── PROVIDER ────────────────────────────

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const { recordPlayOptimistic, updateTrackMetaOptimistic } = useLibrary();

  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRateState] = useState<PlaybackRate>(1);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState(0);

  const playerRef = useRef<AudioPlayer | null>(null);
  const originalQueueRef = useRef<Track[]>([]);
  const playStartTimeRef = useRef<number>(0);
  const statusIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Refs to prevent stale closures inside native event listeners
  const currentTrackRef = useRef<Track | null>(null);
  const queueRef = useRef<Track[]>([]);
  const queueIndexRef = useRef<number>(-1);
  const repeatModeRef = useRef<RepeatMode>('off');
  const playbackRateRef = useRef<PlaybackRate>(1);
  const sleepTimerModeRef = useRef<SleepTimerMode>('off');
  const positionRef = useRef<number>(0);

  currentTrackRef.current = currentTrack;
  queueRef.current = queue;
  queueIndexRef.current = queueIndex;
  repeatModeRef.current = repeatMode;
  playbackRateRef.current = playbackRate;
  sleepTimerModeRef.current = sleepTimerMode;

  // Initialize audio mode for background playback
  useEffect(() => {
    (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
        });
        await setIsAudioActiveAsync(true);
      } catch (e) {
        console.warn('Failed to init audio mode:', e);
      }
    })();

    return () => {
      if (statusIntervalRef.current) clearInterval(statusIntervalRef.current);
      if (sleepIntervalRef.current) clearInterval(sleepIntervalRef.current);
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {}
      }
    };
  }, []);

  // Status polling for position updates (isolated into PlaybackProgressContext)
  useEffect(() => {
    if (statusIntervalRef.current) {
      clearInterval(statusIntervalRef.current);
    }

    if (currentTrack && playerRef.current) {
      statusIntervalRef.current = setInterval(() => {
        const p = playerRef.current;
        if (!p) return;

        const currentPos = p.currentTime || 0;
        positionRef.current = currentPos;
        setPosition(currentPos);

        if (p.duration && p.duration > 0) {
          setDuration(p.duration);
        }
        setIsPlaying(p.playing);
        setIsLoading(p.isBuffering);
      }, 300);
    }

    return () => {
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
      }
    };
  }, [currentTrack]);

  // Forward declaration ref for loadTrack so handleTrackEnd can call it cleanly
  const loadTrackRef = useRef<(track: Track, index: number) => Promise<void>>(async () => {});

  const handleTrackEnd = useCallback(() => {
    const activeTrack = currentTrackRef.current;
    const activeQueue = queueRef.current;
    const activeIndex = queueIndexRef.current;
    const activeRepeat = repeatModeRef.current;

    if (activeTrack) {
      const listenedSeconds = Math.max(
        1,
        Math.floor((Date.now() - playStartTimeRef.current) / 1000)
      );
      recordPlayOptimistic(
        activeTrack.id,
        Math.min(listenedSeconds, activeTrack.duration || 300)
      );
    }

    // Stop if sleep timer is set to 'end_of_track'
    if (sleepTimerModeRef.current === 'end_of_track') {
      setSleepTimerMode('off');
      setSleepTimerRemaining(0);
      setIsPlaying(false);
      return;
    }

    if (activeRepeat === 'one') {
      playerRef.current?.seekTo(0);
      playerRef.current?.play();
      playStartTimeRef.current = Date.now();
      return;
    }

    if (activeIndex < activeQueue.length - 1) {
      loadTrackRef.current(activeQueue[activeIndex + 1], activeIndex + 1);
    } else if (activeRepeat === 'all' && activeQueue.length > 0) {
      loadTrackRef.current(activeQueue[0], 0);
    } else {
      setIsPlaying(false);
    }
  }, [recordPlayOptimistic]);

  // ─── Core: Load and play a track ───
  const loadTrack = useCallback(
    async (track: Track, index: number) => {
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch (e) {
          console.warn('Error pausing old player:', e);
        }
        playerRef.current = null;
      }

      setCurrentTrack(track);
      currentTrackRef.current = track;
      setQueueIndex(index);
      queueIndexRef.current = index;
      setIsLoading(true);
      setPosition(0);
      positionRef.current = 0;
      setDuration(track.duration || 0);
      playStartTimeRef.current = Date.now();

      try {
        const newPlayer = createAudioPlayer(track.uri, {
          keepAudioSessionActive: true,
        });
        playerRef.current = newPlayer;

        newPlayer.setActiveForLockScreen(
          true,
          {
            title: track.title,
            artist: track.artist,
            albumTitle: track.album || 'Music Player',
            artworkUrl: track.artworkUri || track.artwork || undefined,
          },
          {
            isLiveStream: false,
            showSeekForward: false,
            showSeekBackward: false,
          }
        );

        let durationSaved = false;
        newPlayer.addListener('playbackStatusUpdate', (status) => {
          if (status.isLoaded) {
            setIsLoading(false);
            const loadedDur = newPlayer.duration || track.duration || 0;
            if (loadedDur > 0) {
              setDuration(loadedDur);
            }

            if (!durationSaved && (!track.duration || track.duration === 0) && loadedDur > 0) {
              durationSaved = true;
              track.duration = loadedDur;
              updateTrackMetaOptimistic(track.id, { duration: loadedDur });
            }

            newPlayer.updateLockScreenMetadata({
              title: track.title,
              artist: track.artist,
              albumTitle: track.album || 'Music Player',
              artworkUrl: track.artworkUri || track.artwork || undefined,
            });
          }

          if (status.didJustFinish) {
            handleTrackEnd();
          }
        });

        if (playbackRateRef.current !== 1) {
          try {
            newPlayer.setPlaybackRate(playbackRateRef.current);
          } catch {}
        }

        newPlayer.play();
        setIsPlaying(true);
      } catch (error) {
        console.error('Error loading track:', error);
        logError('Audio.loadTrack', error, `id=${track.id} uri=${track.uri}`);
        setIsLoading(false);
        setIsPlaying(false);
      }
    },
    [handleTrackEnd, updateTrackMetaOptimistic]
  );

  loadTrackRef.current = loadTrack;

  // ─── Sleep Timer Countdown ───
  useEffect(() => {
    if (sleepIntervalRef.current) {
      clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }

    if (sleepTimerMode !== 'minutes' || sleepTimerRemaining <= 0) return;

    sleepIntervalRef.current = setInterval(() => {
      setSleepTimerRemaining((prev) => {
        if (prev <= 1) {
          playerRef.current?.pause();
          setIsPlaying(false);
          setSleepTimerMode('off');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (sleepIntervalRef.current) {
        clearInterval(sleepIntervalRef.current);
        sleepIntervalRef.current = null;
      }
    };
  }, [sleepTimerMode, sleepTimerRemaining > 0]);

  // ─── Public Actions ───

  const playTrack = useCallback(
    (track: Track, trackList?: Track[]) => {
      const newQueue = trackList && trackList.length > 0 ? trackList : [track];
      const index = newQueue.findIndex((t) => t.id === track.id);
      originalQueueRef.current = newQueue;

      if (isShuffle) {
        const shuffled = shuffleArray(newQueue);
        const selectedIdx = shuffled.findIndex((t) => t.id === track.id);
        if (selectedIdx > 0) {
          [shuffled[0], shuffled[selectedIdx]] = [shuffled[selectedIdx], shuffled[0]];
        }
        setQueue(shuffled);
        queueRef.current = shuffled;
        loadTrack(track, 0);
      } else {
        setQueue(newQueue);
        queueRef.current = newQueue;
        loadTrack(track, index >= 0 ? index : 0);
      }
    },
    [isShuffle, loadTrack]
  );

  const playQueue = useCallback(
    (tracks: Track[], startIndex = 0) => {
      if (tracks.length === 0) return;
      originalQueueRef.current = tracks;

      if (isShuffle) {
        const shuffled = shuffleArray(tracks);
        setQueue(shuffled);
        queueRef.current = shuffled;
        loadTrack(shuffled[0], 0);
      } else {
        setQueue(tracks);
        queueRef.current = tracks;
        loadTrack(tracks[startIndex] || tracks[0], startIndex);
      }
    },
    [isShuffle, loadTrack]
  );

  const togglePlayPause = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (p.playing) {
      p.pause();
      setIsPlaying(false);
    } else {
      p.play();
      setIsPlaying(true);
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    playerRef.current?.seekTo(seconds);
    positionRef.current = seconds;
    setPosition(seconds);
  }, []);

  const skipNext = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;
    const nextIndex = idx + 1;
    if (nextIndex < q.length) {
      loadTrack(q[nextIndex], nextIndex);
    } else if (repeatModeRef.current === 'all') {
      loadTrack(q[0], 0);
    }
  }, [loadTrack]);

  const skipPrevious = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;
    if (positionRef.current > 3) {
      playerRef.current?.seekTo(0);
      positionRef.current = 0;
      setPosition(0);
      return;
    }
    const prevIndex = idx - 1;
    if (prevIndex >= 0) {
      loadTrack(q[prevIndex], prevIndex);
    } else if (repeatModeRef.current === 'all') {
      loadTrack(q[q.length - 1], q.length - 1);
    }
  }, [loadTrack]);

  const toggleShuffle = useCallback(() => {
    const nextShuffle = !isShuffle;
    setIsShuffle(nextShuffle);

    if (queue.length === 0) return;

    if (nextShuffle) {
      const remaining = queue.slice(queueIndex + 1);
      const shuffled = shuffleArray(remaining);
      const nextQueue = [...queue.slice(0, queueIndex + 1), ...shuffled];
      setQueue(nextQueue);
      queueRef.current = nextQueue;
    } else {
      const current = queue[queueIndex];
      const restored = originalQueueRef.current.length > 0 ? originalQueueRef.current : queue;
      const originalIndex = restored.findIndex((t) => t.id === current?.id);
      setQueue(restored);
      queueRef.current = restored;
      if (originalIndex >= 0) {
        setQueueIndex(originalIndex);
        queueIndexRef.current = originalIndex;
      }
    }
  }, [isShuffle, queue, queueIndex]);

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      const next = [...prev, track];
      queueRef.current = next;
      return next;
    });
    originalQueueRef.current = [...originalQueueRef.current, track];
  }, []);

  const removeFromQueue = useCallback(
    (index: number) => {
      if (index < 0 || index >= queueRef.current.length) return;
      const nextQueue = queueRef.current.filter((_, i) => i !== index);
      setQueue(nextQueue);
      queueRef.current = nextQueue;

      if (index < queueIndexRef.current) {
        const nextIdx = queueIndexRef.current - 1;
        setQueueIndex(nextIdx);
        queueIndexRef.current = nextIdx;
      } else if (index === queueIndexRef.current) {
        if (nextQueue.length > 0) {
          const nextIdx = Math.min(index, nextQueue.length - 1);
          loadTrack(nextQueue[nextIdx], nextIdx);
        } else {
          playerRef.current?.pause();
          setCurrentTrack(null);
          setQueueIndex(-1);
          setIsPlaying(false);
        }
      }
    },
    [loadTrack]
  );

  const jumpToQueueIndex = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index >= 0 && index < q.length) {
        loadTrack(q[index], index);
      }
    },
    [loadTrack]
  );

  const clearQueue = useCallback(() => {
    setQueue([]);
    queueRef.current = [];
    setQueueIndex(-1);
    queueIndexRef.current = -1;
    originalQueueRef.current = [];
  }, []);

  const setPlaybackRate = useCallback((rate: PlaybackRate) => {
    setPlaybackRateState(rate);
    playbackRateRef.current = rate;
    try {
      playerRef.current?.setPlaybackRate(rate);
    } catch {}
  }, []);

  const setSleepTimer = useCallback((modeOrMinutes: number | 'end_of_track' | 'off') => {
    if (modeOrMinutes === 'off') {
      setSleepTimerMode('off');
      setSleepTimerRemaining(0);
    } else if (modeOrMinutes === 'end_of_track') {
      setSleepTimerMode('end_of_track');
      setSleepTimerRemaining(0);
    } else {
      setSleepTimerMode('minutes');
      setSleepTimerRemaining(modeOrMinutes * 60);
    }
  }, []);

  const syncTrackUpdate = useCallback((trackId: string, updates: Partial<Track>) => {
    setCurrentTrack((prev) => (prev && prev.id === trackId ? { ...prev, ...updates } : prev));
    setQueue((prev) => prev.map((t) => (t.id === trackId ? { ...t, ...updates } : t)));
    originalQueueRef.current = originalQueueRef.current.map((t) =>
      t.id === trackId ? { ...t, ...updates } : t
    );
  }, []);

  const progressValue = useMemo(
    () => ({ position, duration }),
    [position, duration]
  );

  const value = useMemo<AudioContextType>(
    () => ({
      currentTrack,
      isPlaying,
      isLoading,
      queue,
      queueIndex,
      isShuffle,
      repeatMode,
      playbackRate,
      sleepTimerMode,
      sleepTimerRemaining,
      player: playerRef.current,
      playTrack,
      playQueue,
      togglePlayPause,
      seekTo,
      skipNext,
      skipPrevious,
      toggleShuffle,
      toggleRepeat,
      addToQueue,
      removeFromQueue,
      jumpToQueueIndex,
      clearQueue,
      setPlaybackRate,
      setSleepTimer,
      syncTrackUpdate,
    }),
    [
      currentTrack,
      isPlaying,
      isLoading,
      queue,
      queueIndex,
      isShuffle,
      repeatMode,
      playbackRate,
      sleepTimerMode,
      sleepTimerRemaining,
      playTrack,
      playQueue,
      togglePlayPause,
      seekTo,
      skipNext,
      skipPrevious,
      toggleShuffle,
      toggleRepeat,
      addToQueue,
      removeFromQueue,
      jumpToQueueIndex,
      clearQueue,
      setPlaybackRate,
      setSleepTimer,
      syncTrackUpdate,
    ]
  );

  return (
    <AudioContext.Provider value={value}>
      <PlaybackProgressContext.Provider value={progressValue}>
        {children}
      </PlaybackProgressContext.Provider>
    </AudioContext.Provider>
  );
}

// ──────────────────────────── HOOKS ────────────────────────────

export function useAudio(): AudioContextType {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
}

export function usePlaybackProgress(): PlaybackProgressContextType {
  return useContext(PlaybackProgressContext);
}
