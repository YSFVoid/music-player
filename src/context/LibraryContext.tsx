import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { Track, Playlist, ListeningStats } from '../types/music';
import {
  getAllTracks,
  getAllPlaylists,
  getListeningStats,
  saveTrack,
  saveTracks,
  deleteTrack as deleteTrackStorage,
  toggleFavorite as toggleFavoriteStorage,
  updateTrackMeta as updateTrackMetaStorage,
  savePlaylist,
  deletePlaylist as deletePlaylistStorage,
  addTrackToPlaylist as addTrackToPlaylistStorage,
  removeTrackFromPlaylist as removeTrackFromPlaylistStorage,
  recordPlay as recordPlayStorage,
} from '../services/storageService';
import { generateId } from '../utils/helpers';

interface LibraryContextType {
  tracks: Track[];
  playlists: Playlist[];
  stats: ListeningStats;
  isLoaded: boolean;
  recentTracks: Track[];
  favorites: Track[];
  topTrackName: string | null;
  downloadedYoutubeIds: Set<string>;
  refreshLibrary: () => Promise<void>;
  addTrack: (track: Track) => Promise<void>;
  addTracks: (newTracks: Track[]) => Promise<void>;
  toggleFavoriteOptimistic: (trackId: string) => Promise<boolean>;
  deleteTrackOptimistic: (trackId: string) => Promise<void>;
  updateTrackMetaOptimistic: (
    trackId: string,
    updates: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'artworkUri' | 'duration'>>
  ) => Promise<void>;
  createPlaylistOptimistic: (title: string, initialTrackId?: string) => Promise<Playlist>;
  deletePlaylistOptimistic: (playlistId: string) => Promise<void>;
  addTrackToPlaylistOptimistic: (playlistId: string, trackId: string) => Promise<void>;
  addTracksToPlaylistOptimistic: (playlistId: string, trackIds: string[]) => Promise<void>;
  removeTrackFromPlaylistOptimistic: (playlistId: string, trackId: string) => Promise<void>;
  recordPlayOptimistic: (trackId: string, durationSeconds: number) => Promise<void>;
}

const DEFAULT_STATS: ListeningStats = {
  totalSecondsListened: 0,
  playCounts: {},
  lastPlayed: {},
};

const LibraryContext = createContext<LibraryContextType | null>(null);

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [stats, setStats] = useState<ListeningStats>(DEFAULT_STATS);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshLibrary = useCallback(async () => {
    try {
      const [loadedTracks, loadedPlaylists, loadedStats] = await Promise.all([
        getAllTracks(),
        getAllPlaylists(),
        getListeningStats(),
      ]);
      setTracks(loadedTracks);
      setPlaylists(loadedPlaylists);
      setStats(loadedStats);
    } catch (error) {
      console.error('Error loading library:', error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const favorites = useMemo(() => tracks.filter((t) => t.isFavorite), [tracks]);

  const recentTracks = useMemo(() => {
    return tracks
      .filter((t) => stats.lastPlayed[t.id])
      .sort((a, b) => (stats.lastPlayed[b.id] || 0) - (stats.lastPlayed[a.id] || 0))
      .slice(0, 12);
  }, [tracks, stats.lastPlayed]);

  const topTrackName = useMemo(() => {
    const entries = Object.entries(stats.playCounts);
    if (entries.length === 0) return null;
    entries.sort((a, b) => b[1] - a[1]);
    const top = tracks.find((t) => t.id === entries[0][0]);
    return top?.title || null;
  }, [tracks, stats.playCounts]);

  const downloadedYoutubeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of tracks) {
      if (t.youtubeId) ids.add(t.youtubeId);
    }
    return ids;
  }, [tracks]);

  const addTrack = useCallback(async (track: Track) => {
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = track;
        return next;
      }
      return [track, ...prev];
    });
    await saveTrack(track);
  }, []);

  const addTracks = useCallback(async (newTracks: Track[]) => {
    if (newTracks.length === 0) return;
    setTracks((prev) => {
      const next = [...prev];
      for (const track of newTracks) {
        const idx = next.findIndex((t) => t.id === track.id);
        if (idx >= 0) next[idx] = track;
        else next.unshift(track);
      }
      return next;
    });
    await saveTracks(newTracks);
  }, []);

  const toggleFavoriteOptimistic = useCallback(async (trackId: string): Promise<boolean> => {
    let newStatus = false;
    let previousTracks: Track[] = [];
    setTracks((prev) => {
      previousTracks = prev;
      return prev.map((t) => {
        if (t.id === trackId) {
          newStatus = !t.isFavorite;
          return { ...t, isFavorite: newStatus };
        }
        return t;
      });
    });

    try {
      await toggleFavoriteStorage(trackId);
      return newStatus;
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
      setTracks(previousTracks);
      return !newStatus;
    }
  }, []);

  const deleteTrackOptimistic = useCallback(async (trackId: string) => {
    const prevTracks = tracks;
    const prevPlaylists = playlists;

    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    setPlaylists((prev) =>
      prev.map((pl) => ({
        ...pl,
        trackIds: pl.trackIds.filter((id) => id !== trackId),
      }))
    );

    try {
      await deleteTrackStorage(trackId);
    } catch (error) {
      console.error('Failed to delete track:', error);
      setTracks(prevTracks);
      setPlaylists(prevPlaylists);
    }
  }, [tracks, playlists]);

  const updateTrackMetaOptimistic = useCallback(
    async (
      trackId: string,
      updates: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'artworkUri' | 'duration'>>
    ) => {
      setTracks((prev) =>
        prev.map((t) =>
          t.id === trackId
            ? {
                ...t,
                ...updates,
                artwork: updates.artworkUri ?? t.artwork,
              }
            : t
        )
      );
      await updateTrackMetaStorage(trackId, updates);
    },
    []
  );

  const createPlaylistOptimistic = useCallback(
    async (title: string, initialTrackId?: string): Promise<Playlist> => {
      const newPlaylist: Playlist = {
        id: generateId('pl'),
        title: title.trim(),
        name: title.trim(),
        trackIds: initialTrackId ? [initialTrackId] : [],
        createdAt: Date.now(),
      };
      setPlaylists((prev) => [newPlaylist, ...prev]);
      await savePlaylist(newPlaylist);
      return newPlaylist;
    },
    []
  );

  const deletePlaylistOptimistic = useCallback(async (playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    await deletePlaylistStorage(playlistId);
  }, []);

  const addTrackToPlaylistOptimistic = useCallback(
    async (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId && !pl.trackIds.includes(trackId)
            ? { ...pl, trackIds: [...pl.trackIds, trackId] }
            : pl
        )
      );
      await addTrackToPlaylistStorage(playlistId, trackId);
    },
    []
  );

  const addTracksToPlaylistOptimistic = useCallback(
    async (playlistId: string, trackIds: string[]) => {
      let updatedPlaylist: Playlist | undefined;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const merged = Array.from(new Set([...pl.trackIds, ...trackIds]));
          updatedPlaylist = { ...pl, trackIds: merged };
          return updatedPlaylist;
        })
      );
      if (updatedPlaylist) {
        await savePlaylist(updatedPlaylist);
      }
    },
    []
  );

  const removeTrackFromPlaylistOptimistic = useCallback(
    async (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
            : pl
        )
      );
      await removeTrackFromPlaylistStorage(playlistId, trackId);
    },
    []
  );

  const recordPlayOptimistic = useCallback(async (trackId: string, durationSeconds: number) => {
    setStats((prev) => ({
      totalSecondsListened: prev.totalSecondsListened + durationSeconds,
      playCounts: {
        ...prev.playCounts,
        [trackId]: (prev.playCounts[trackId] || 0) + 1,
      },
      lastPlayed: {
        ...prev.lastPlayed,
        [trackId]: Date.now(),
      },
    }));
    await recordPlayStorage(trackId, durationSeconds);
  }, []);

  const value = useMemo<LibraryContextType>(
    () => ({
      tracks,
      playlists,
      stats,
      isLoaded,
      recentTracks,
      favorites,
      topTrackName,
      downloadedYoutubeIds,
      refreshLibrary,
      addTrack,
      addTracks,
      toggleFavoriteOptimistic,
      deleteTrackOptimistic,
      updateTrackMetaOptimistic,
      createPlaylistOptimistic,
      deletePlaylistOptimistic,
      addTrackToPlaylistOptimistic,
      addTracksToPlaylistOptimistic,
      removeTrackFromPlaylistOptimistic,
      recordPlayOptimistic,
    }),
    [
      tracks,
      playlists,
      stats,
      isLoaded,
      recentTracks,
      favorites,
      topTrackName,
      downloadedYoutubeIds,
      refreshLibrary,
      addTrack,
      addTracks,
      toggleFavoriteOptimistic,
      deleteTrackOptimistic,
      updateTrackMetaOptimistic,
      createPlaylistOptimistic,
      deletePlaylistOptimistic,
      addTrackToPlaylistOptimistic,
      addTracksToPlaylistOptimistic,
      removeTrackFromPlaylistOptimistic,
      recordPlayOptimistic,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextType => {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return ctx;
};
