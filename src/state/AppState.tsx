import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { DEFAULT_SETTINGS, runMockRequest, type RequestResult, type Settings } from '../lib/mockRequest';
import { HISTORY_LIMIT, loadHistory, loadSettings, saveHistory, saveSettings } from '../lib/storage';

type Progress = { attempt: number; total: number; phase: 'sending' | 'waiting' };

type AppState = {
  ready: boolean;
  online: boolean;
  connectionType: string; // wifi | cellular | ethernet | none | unknown | simulated
  internetReachable: boolean | null;
  changedAt: number;
  settings: Settings;
  history: RequestResult[];
  progress: Progress | null;
  lastResult: RequestResult | null;
  send: () => void;
  cancel: () => void;
  updateSettings: (s: Settings) => Promise<void>;
  clearHistory: () => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const net = useNetInfo();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<RequestResult[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [lastResult, setLastResult] = useState<RequestResult | null>(null);
  const [changedAt, setChangedAt] = useState(() => Date.now());
  const abortRef = useRef<AbortController | null>(null);

  // Restore persisted settings + history on launch.
  useEffect(() => {
    Promise.all([loadSettings(), loadHistory()]).then(([s, h]) => {
      setSettings(s);
      setHistory(h);
      setLastResult(h[0] ?? null);
      setReady(true);
    });
    return () => abortRef.current?.abort();
  }, []);

  // Timestamp the last connectivity event (type or connected flag changed).
  useEffect(() => {
    let prev = '';
    return NetInfo.addEventListener(s => {
      const key = `${s.type}-${s.isConnected}`;
      if (key !== prev) setChangedAt(Date.now());
      prev = key;
    });
  }, []);

  const online = !settings.simulateOffline && net.isConnected !== false;
  const connectionType = settings.simulateOffline ? 'simulated' : net.isConnected === false ? 'none' : net.type;

  const send = useCallback(() => {
    if (abortRef.current) return; // one request at a time
    const ac = new AbortController();
    abortRef.current = ac;
    setLastResult(null);
    setProgress({ attempt: 1, total: settings.maxRetries + 1, phase: 'sending' });
    runMockRequest({ online, settings, signal: ac.signal, onProgress: setProgress })
      .then(result => {
        setLastResult(result);
        setHistory(prev => {
          const next = [result, ...prev].slice(0, HISTORY_LIMIT);
          saveHistory(next).catch(() => {});
          return next;
        });
      })
      .finally(() => {
        abortRef.current = null;
        setProgress(null);
      });
  }, [online, settings]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const updateSettings = useCallback(async (s: Settings) => {
    if (s.simulateOffline !== settings.simulateOffline) setChangedAt(Date.now());
    setSettings(s);
    await saveSettings(s);
  }, [settings.simulateOffline]);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    setLastResult(null);
    await saveHistory([]);
  }, []);

  return (
    <Ctx.Provider
      value={{
        ready,
        online,
        connectionType,
        internetReachable: settings.simulateOffline ? false : net.isInternetReachable,
        changedAt,
        settings,
        history,
        progress,
        lastResult,
        send,
        cancel,
        updateSettings,
        clearHistory,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}
