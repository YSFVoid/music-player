import AsyncStorage from '@react-native-async-storage/async-storage';

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface TrackLyrics {
  synced: LyricLine[];
  plain: string | null;
  fetchedAt: number;
}

const LYRICS_PREFIX = '@lyrics_';

function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

  for (const raw of lrc.split('\n')) {
    const match = raw.match(regex);
    if (!match) continue;
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    const msStr = match[3] ? match[3].padEnd(3, '0').slice(0, 3) : '0';
    const ms = parseInt(msStr, 10);
    const time = mins * 60 + secs + ms / 1000;
    const text = match[4].trim();
    if (text) {
      lines.push({ time, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Fetches synced or plain lyrics for a track and caches them locally for offline use.
 */
export async function getLyricsForTrack(
  trackId: string,
  title: string,
  artist: string,
  duration?: number
): Promise<TrackLyrics | null> {
  const cacheKey = `${LYRICS_PREFIX}${trackId}`;

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as TrackLyrics;
    }
  } catch {}

  try {
    const cleanTitle = title.replace(/\(.*?\)|\[.*?\]/g, '').trim();
    const cleanArtist =
      artist && artist !== 'Unknown Artist' && artist !== 'YouTube' ? artist.trim() : '';

    const params = new URLSearchParams({
      track_name: cleanTitle || title,
    });
    if (cleanArtist) params.set('artist_name', cleanArtist);
    if (duration && duration > 0) params.set('duration', String(Math.round(duration)));

    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });

    if (res.ok) {
      const data = await res.json();
      const synced = data.syncedLyrics ? parseLrc(data.syncedLyrics) : [];
      const plain = data.plainLyrics || null;

      if (synced.length > 0 || plain) {
        const result: TrackLyrics = {
          synced,
          plain,
          fetchedAt: Date.now(),
        };
        await AsyncStorage.setItem(cacheKey, JSON.stringify(result));
        return result;
      }
    }
  } catch (error) {
    console.warn('Lyrics lookup failed:', error);
  }

  return null;
}
