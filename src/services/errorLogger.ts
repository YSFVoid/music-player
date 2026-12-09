import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ErrorLogEntry {
  id: string;
  timestamp: number;
  tag: string;
  message: string;
  details?: string;
}

const ERROR_LOGS_KEY = '@error_logs';
const MAX_LOGS = 50;

let memoryLogs: ErrorLogEntry[] = [];
let loaded = false;

async function ensureLoaded(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(ERROR_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) memoryLogs = parsed;
    }
  } catch {}
}

export async function logError(tag: string, error: unknown, context?: string): Promise<void> {
  await ensureLoaded();
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : JSON.stringify(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const details = [context, stack].filter(Boolean).join('\n');

  const entry: ErrorLogEntry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    tag,
    message: message || 'Unknown error',
    details: details ? details.slice(0, 600) : undefined,
  };

  memoryLogs = [entry, ...memoryLogs].slice(0, MAX_LOGS);
  try {
    await AsyncStorage.setItem(ERROR_LOGS_KEY, JSON.stringify(memoryLogs));
  } catch {}
}

export async function getErrorLogs(): Promise<ErrorLogEntry[]> {
  await ensureLoaded();
  return memoryLogs;
}

export async function clearErrorLogs(): Promise<void> {
  memoryLogs = [];
  loaded = true;
  try {
    await AsyncStorage.removeItem(ERROR_LOGS_KEY);
  } catch {}
}
