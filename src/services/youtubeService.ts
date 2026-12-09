import { YouTubeSearchResult, Track } from '../types/music';
import { saveAudioFile, saveArtworkFile } from './fileManager';
import { saveTrack } from './storageService';
import { logError } from './errorLogger';

/**
 * Detects if input is a YouTube URL and extracts the 11-character video ID
 */
export function extractYouTubeId(input: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Searches YouTube directly via Innertube API for high reliability and speed
 */
export async function searchYouTube(query: string): Promise<YouTubeSearchResult[]> {
  if (!query || !query.trim()) return [];

  const videoId = extractYouTubeId(query.trim());
  if (videoId) {
    let title = 'YouTube Track';
    let artist = 'YouTube';
    const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
      );
      if (oembedRes.ok) {
        const meta = await oembedRes.json();
        if (meta.title) title = meta.title;
        if (meta.author_name) artist = meta.author_name;
      }
    } catch {}

    const directResult: YouTubeSearchResult = {
      id: videoId,
      title,
      artist,
      duration: 0,
      durationFormatted: 'Audio',
      thumbnail,
      thumbnailUrl: thumbnail,
      channelTitle: artist,
    };
    return [directResult];
  }

  try {
    const response = await fetch('https://www.youtube.com/youtubei/v1/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20231201.00.00',
          },
        },
        query: query.trim(),
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const sections =
        data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
          ?.contents || [];

      const results: YouTubeSearchResult[] = [];

      for (const section of sections) {
        const items = section.itemSectionRenderer?.contents || [];
        for (const item of items) {
          if (item.videoRenderer) {
            const v = item.videoRenderer;
            const id = v.videoId;
            if (!id) continue;

            const title = v.title?.runs?.[0]?.text || 'Titre inconnu';
            const artist = v.ownerText?.runs?.[0]?.text || 'Artiste inconnu';
            const durationFormatted = v.lengthText?.simpleText || '3:30';

            const thumbs = v.thumbnail?.thumbnails || [];
            const thumbnail =
              thumbs.length > 0
                ? thumbs[thumbs.length - 1].url
                : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

            results.push({
              id,
              title,
              artist,
              duration: parseDurationToSeconds(durationFormatted),
              durationFormatted,
              thumbnail,
              thumbnailUrl: thumbnail,
              channelTitle: artist,
            });
          }
        }
      }

      if (results.length > 0) {
        return results.slice(0, 25);
      }
    }
  } catch (error) {
    console.warn('Primary Innertube search failed, trying fallback:', error);
  }

  // Fallback: Invidious public instance
  try {
    const fallbackRes = await fetch(
      `https://invidious.projectsegfau.lt/api/v1/search?q=${encodeURIComponent(query)}&type=video`,
      { headers: { Accept: 'application/json' } }
    );
    if (fallbackRes.ok) {
      const items = await fallbackRes.json();
      return (items || []).slice(0, 20).map((item: any) => ({
        id: item.videoId,
        title: item.title || 'Inconnu',
        artist: item.author || 'Artiste',
        duration: item.lengthSeconds || 0,
        durationFormatted: formatDuration(item.lengthSeconds || 0),
        thumbnail:
          item.videoThumbnails?.[0]?.url ||
          `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        thumbnailUrl:
          item.videoThumbnails?.[0]?.url ||
          `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        channelTitle: item.author || '',
      }));
    }
  } catch {}

  return [];
}

const PLAYER_CLIENTS = [
  {
    name: 'ANDROID_VR',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    context: {
      client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        androidSdkVersion: 32,
        osName: 'Android',
        osVersion: '12L',
      },
    },
  },
  {
    name: 'IOS',
    userAgent:
      'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    context: {
      client: {
        clientName: 'IOS',
        clientVersion: '20.10.4',
        deviceMake: 'Apple',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.3.2.22D82',
      },
    },
  },
  {
    name: 'ANDROID',
    userAgent: 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip',
    context: {
      client: {
        clientName: 'ANDROID',
        clientVersion: '20.10.38',
        androidSdkVersion: 30,
      },
    },
  },
] as const;

/**
 * Gets the direct audio stream URL for a YouTube video using Innertube player clients
 * (audio/mp4 .m4a, natively supported by iOS AVPlayer / expo-audio) with Invidious fallback.
 */
export async function getAudioStreamWithHeaders(
  videoId: string,
  onProgress?: (progress: number) => void
): Promise<{ url: string; userAgent?: string } | null> {
  onProgress?.(0.15);

  // 1. Direct YouTube Innertube player extraction (fastest, no 3rd party API key)
  for (const client of PLAYER_CLIENTS) {
    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': client.userAgent,
        },
        body: JSON.stringify({
          videoId,
          context: client.context,
        }),
      });

      if (!res.ok) continue;
      const data = await res.json();
      const formats: any[] = data?.streamingData?.adaptiveFormats || [];

      // Prefer audio/mp4 (AAC .m4a) with highest bitrate for iOS native playback
      const mp4Audio = formats
        .filter((f) => f.mimeType && f.mimeType.includes('audio/mp4') && f.url)
        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

      if (mp4Audio.length > 0) {
        onProgress?.(0.45);
        return { url: mp4Audio[0].url, userAgent: client.userAgent };
      }

      // Secondary fallback: muxed format with audio+video mp4
      const muxed = (data?.streamingData?.formats || []).filter(
        (f: any) => f.mimeType && f.mimeType.includes('video/mp4') && f.url
      );
      if (muxed.length > 0) {
        onProgress?.(0.45);
        return { url: muxed[0].url, userAgent: client.userAgent };
      }
    } catch (error) {
      console.warn(`Innertube ${client.name} failed:`, error);
      logError(`YouTube.${client.name}`, error, `videoId=${videoId}`);
    }
  }

  // 2. Fallback: Invidious public instances
  const invidiousInstances = [
    'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de',
    'https://iv.ggtyler.dev',
  ];

  for (const host of invidiousInstances) {
    try {
      const res = await fetch(`${host}/api/v1/videos/${videoId}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) continue;
      const data = await res.json();
      const adaptive: any[] = data?.adaptiveFormats || [];
      const mp4Audio = adaptive
        .filter((f) => f.type && f.type.includes('audio/mp4') && f.url)
        .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
      if (mp4Audio.length > 0) {
        onProgress?.(0.45);
        return { url: mp4Audio[0].url };
      }
    } catch {}
  }

  return null;
}

export async function getAudioStreamUrl(
  videoId: string,
  onProgress?: (progress: number) => void
): Promise<string | null> {
  const resolved = await getAudioStreamWithHeaders(videoId, onProgress);
  return resolved?.url ?? null;
}

/**
 * Downloads a YouTube video audio stream (.m4a) and saves it locally for 100% offline playback
 */
export async function downloadYouTubeAudio(
  videoId: string,
  metadata: YouTubeSearchResult,
  onProgress?: (progress: number) => void
): Promise<Track | null> {
  const resolved = await getAudioStreamWithHeaders(videoId, onProgress);
  if (!resolved) {
    throw new Error('Could not resolve audio stream for this video');
  }

  const cleanTitle =
    metadata.title.replace(/[^a-zA-Z0-9 ._-]/g, '').trim().substring(0, 60) || videoId;

  onProgress?.(0.5);
  // Download audio file to sandboxed document storage (.m4a AAC)
  const audioUri = await saveAudioFile(
    resolved.url,
    `${cleanTitle}.m4a`,
    onProgress,
    resolved.userAgent ? { 'User-Agent': resolved.userAgent } : undefined
  );

  onProgress?.(0.88);
  // Download high-resolution cover artwork
  let artworkUri: string | undefined;
  const thumbUrl = metadata.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (thumbUrl) {
    artworkUri = await saveArtworkFile(thumbUrl, cleanTitle);
  }

  onProgress?.(1.0);
  const track: Track = {
    id: `yt_${videoId}_${Date.now()}`,
    title: metadata.title,
    artist: metadata.artist,
    duration: metadata.duration || 0,
    uri: audioUri,
    artworkUri,
    artwork: artworkUri,
    source: 'youtube',
    youtubeId: videoId,
    addedAt: Date.now(),
    isFavorite: false,
    isDownloaded: true,
  };

  await saveTrack(track);
  return track;
}

/**
 * Batch download multiple selected YouTube videos
 */
export async function batchDownload(
  items: YouTubeSearchResult[],
  onItemProgress?: (index: number, progress: number) => void,
  onItemComplete?: (index: number, track: Track | null) => void
): Promise<Track[]> {
  const downloadedTracks: Track[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let track: Track | null = null;
    try {
      track = await downloadYouTubeAudio(
        item.id,
        item,
        (progress) => onItemProgress?.(i, progress)
      );
    } catch (e) {
      console.warn('Batch item failed:', item.id, e);
    }
    onItemComplete?.(i, track);
    if (track) {
      downloadedTracks.push(track);
    }
  }

  return downloadedTracks;
}

// ──────────────────────────── HELPERS ────────────────────────────

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function parseDurationToSeconds(durationStr: string): number {
  if (!durationStr) return 0;
  const parts = durationStr.split(':').map((p) => parseInt(p, 10) || 0);
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  } else if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}
