import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, type RequestResult, type Settings } from './mockRequest';

const KEYS = { settings: 'netpulse.settings.v1', history: 'netpulse.history.v1' };
export const HISTORY_LIMIT = 50;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback; // corrupt or unavailable storage: start clean instead of crashing
  }
}

export const loadSettings = async (): Promise<Settings> => ({
  ...DEFAULT_SETTINGS,
  ...(await readJson<Partial<Settings>>(KEYS.settings, {})),
});
export const loadHistory = () => readJson<RequestResult[]>(KEYS.history, []);
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEYS.settings, JSON.stringify(s));
export const saveHistory = (h: RequestResult[]) => AsyncStorage.setItem(KEYS.history, JSON.stringify(h));
