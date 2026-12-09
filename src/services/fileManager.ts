import { Paths, Directory, File } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import { logError } from './errorLogger';

export const audioDirectory = new Directory(Paths.document, 'audio');
export const artworkDirectory = new Directory(Paths.document, 'artwork');

/**
 * Ensures the required directories exist in the app's sandboxed storage
 */
export async function initStorageDirectories(): Promise<void> {
  try {
    if (!audioDirectory.exists) {
      audioDirectory.create({ idempotent: true, intermediates: true });
    }
    if (!artworkDirectory.exists) {
      artworkDirectory.create({ idempotent: true, intermediates: true });
    }
  } catch (error) {
    console.error('Error initializing storage directories:', error);
  }
}

/**
 * Downloads a remote audio file to local storage for 100% offline playback
 */
export async function saveAudioFile(
  remoteUrl: string,
  filename: string,
  onProgress?: (progress: number) => void,
  headers?: Record<string, string>
): Promise<string> {
  await initStorageDirectories();
  const cleanName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const destFile = new File(audioDirectory, cleanName);

  // 1. Primary: Legacy createDownloadResumable (battle-tested on iOS + real byte progress)
  try {
    const downloadResumable = LegacyFileSystem.createDownloadResumable(
      remoteUrl,
      destFile.uri,
      headers ? { headers } : {},
      (progressData) => {
        if (progressData.totalBytesExpectedToWrite > 0 && onProgress) {
          const ratio = progressData.totalBytesWritten / progressData.totalBytesExpectedToWrite;
          onProgress(0.5 + ratio * 0.35);
        }
      }
    );
    const result = await downloadResumable.downloadAsync();
    if (result && result.status >= 200 && result.status < 300) {
      return result.uri;
    }
    throw new Error(`HTTP ${result?.status ?? 'unknown'} from legacy downloader`);
  } catch (legacyErr: any) {
    console.warn('Legacy downloadAsync failed, trying File.downloadFileAsync:', legacyErr?.message);
    logError('FileManager.legacyDownload', legacyErr, `url=${remoteUrl.slice(0, 120)} dest=${destFile.uri}`);
  }

  // 2. Fallback: New Expo File.downloadFileAsync
  try {
    const downloaded = await File.downloadFileAsync(remoteUrl, destFile, {
      idempotent: true,
      ...(headers ? { headers } : {}),
    });
    return downloaded.uri;
  } catch (newErr: any) {
    logError('FileManager.downloadFileAsync', newErr, `dest=${destFile.uri}`);
    throw newErr;
  }
}

/**
 * Saves a local file (e.g. from DocumentPicker) into app storage
 */
export async function copyToAppStorage(sourceUri: string, filename: string): Promise<string> {
  await initStorageDirectories();
  const cleanName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const source = new File(sourceUri);
  const destFile = new File(audioDirectory, cleanName);
  await source.copy(destFile);
  return destFile.uri;
}

/**
 * Downloads an image (e.g. YouTube thumbnail) to local storage for offline viewing
 */
export async function saveArtworkFile(imageUrl: string, filename: string): Promise<string | undefined> {
  try {
    await initStorageDirectories();
    const cleanName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}.jpg`;
    const destFile = new File(artworkDirectory, cleanName);
    const downloaded = await File.downloadFileAsync(imageUrl, destFile, { idempotent: true });
    return downloaded.uri;
  } catch (error) {
    console.warn('Failed to cache artwork locally, falling back to remote url:', error);
    return imageUrl;
  }
}

/**
 * Copies a user-picked local image (e.g. from ImagePicker) into permanent artwork storage
 * so iOS cache purges never break track covers or profile photos.
 */
export async function savePickedArtwork(sourceUri: string, filename = 'cover'): Promise<string> {
  try {
    await initStorageDirectories();
    const extMatch = sourceUri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const cleanName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}.${ext}`;
    const source = new File(sourceUri);
    const destFile = new File(artworkDirectory, cleanName);
    await source.copy(destFile);
    return destFile.uri;
  } catch (error) {
    console.warn('Failed to persist picked artwork, keeping original URI:', error);
    return sourceUri;
  }
}

/**
 * Deletes a local audio file and its artwork if stored locally
 */
export async function deleteLocalFile(fileUri?: string): Promise<void> {
  if (!fileUri || !fileUri.startsWith('file://')) return;
  try {
    const file = new File(fileUri);
    if (file.exists) {
      file.delete();
    }
  } catch (error) {
    console.error('Error deleting local file:', error);
  }
}

/**
 * Computes total bytes used by local audio and artwork directories
 */
export async function getStorageUsage(): Promise<{ audioBytes: number; artworkBytes: number; fileCount: number }> {
  await initStorageDirectories();
  let audioBytes = 0;
  let artworkBytes = 0;
  let fileCount = 0;

  try {
    for (const item of audioDirectory.list()) {
      if (item instanceof File) {
        audioBytes += item.size ?? 0;
        fileCount++;
      }
    }
  } catch {}

  try {
    for (const item of artworkDirectory.list()) {
      if (item instanceof File) {
        artworkBytes += item.size ?? 0;
        fileCount++;
      }
    }
  } catch {}

  return { audioBytes, artworkBytes, fileCount };
}

/**
 * Removes orphaned audio/artwork files that are no longer referenced by any track or profile
 */
export async function cleanupOrphanFiles(referencedUris: Set<string>): Promise<number> {
  await initStorageDirectories();
  let removedCount = 0;

  const cleanDir = (dir: Directory) => {
    try {
      for (const item of dir.list()) {
        if (item instanceof File && !referencedUris.has(item.uri)) {
          item.delete();
          removedCount++;
        }
      }
    } catch {}
  };

  cleanDir(audioDirectory);
  cleanDir(artworkDirectory);
  return removedCount;
}
