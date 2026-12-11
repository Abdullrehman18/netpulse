// Pure logic: no React / native imports, so it runs under `node --test`.

export type Settings = {
  maxRetries: number; // extra attempts after the first one
  timeoutMs: number; // an attempt slower than this counts as a timeout
  failureRate: number; // 0..1 chance that an attempt returns a synthetic 503
  simulateOffline: boolean; // demo switch: treat device as offline
};

export const DEFAULT_SETTINGS: Settings = {
  maxRetries: 2,
  timeoutMs: 2000,
  failureRate: 0.5,
  simulateOffline: false,
};

export const LIMITS = {
  maxRetries: { min: 0, max: 5 },
  timeoutMs: { min: 500, max: 10000 },
  failureRate: { min: 0, max: 100 }, // entered as a percent
};

export type SettingsInput = { maxRetries: string; timeoutMs: string; failureRate: string };
export type SettingsErrors = Partial<Record<keyof SettingsInput, string>>;

function parseInteger(raw: string, label: string, min: number, max: number): number | string {
  const text = raw.trim();
  if (text === '') return `${label} is required.`;
  if (!/^\d+$/.test(text)) return `${label} must be a whole number.`;
  const n = Number(text);
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return n;
}

/** Validates raw text from the settings form. Returns either clean settings or per-field errors. */
export function validateSettings(
  input: SettingsInput,
  simulateOffline: boolean,
): { ok: true; value: Settings } | { ok: false; errors: SettingsErrors } {
  const retries = parseInteger(input.maxRetries, 'Retries', LIMITS.maxRetries.min, LIMITS.maxRetries.max);
  const timeout = parseInteger(input.timeoutMs, 'Timeout', LIMITS.timeoutMs.min, LIMITS.timeoutMs.max);
  const rate = parseInteger(input.failureRate, 'Failure rate', LIMITS.failureRate.min, LIMITS.failureRate.max);
  const errors: SettingsErrors = {};
  if (typeof retries === 'string') errors.maxRetries = retries;
  if (typeof timeout === 'string') errors.timeoutMs = timeout;
  if (typeof rate === 'string') errors.failureRate = rate;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      maxRetries: retries as number,
      timeoutMs: timeout as number,
      failureRate: (rate as number) / 100,
      simulateOffline,
    },
  };
}

export type AttemptLog = { attempt: number; outcome: 'ok' | 'error' | 'timeout'; ms: number };

export type RequestResult = {
  id: string;
  status: 'success' | 'failed' | 'cancelled' | 'offline';
  message: string;
  attempts: AttemptLog[];
  startedAt: number;
  durationMs: number;
};

export class AbortError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'AbortError';
  }
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AbortError());
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new AbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export const backoffMs = (retryIndex: number) => 400 * 2 ** retryIndex; // 400, 800, 1600...

type RunOptions = {
  online: boolean;
  settings: Settings;
  signal: AbortSignal;
  onProgress?: (p: { attempt: number; total: number; phase: 'sending' | 'waiting' }) => void;
  random?: () => number; // injectable for tests
  wait?: (ms: number, signal: AbortSignal) => Promise<void>; // injectable for tests
  now?: () => number;
};

/** Sends a synthetic GET /ping with retries + exponential backoff. Never touches the network. */
export async function runMockRequest(opts: RunOptions): Promise<RequestResult> {
  const { online, settings, signal, onProgress } = opts;
  const random = opts.random ?? Math.random;
  const wait = opts.wait ?? sleep;
  const now = opts.now ?? Date.now;
  const startedAt = now();
  const id = `${startedAt.toString(36)}-${Math.floor(random() * 1e6).toString(36)}`;
  const attempts: AttemptLog[] = [];
  const total = settings.maxRetries + 1;
  const done = (status: RequestResult['status'], message: string): RequestResult => ({
    id,
    status,
    message,
    attempts,
    startedAt,
    durationMs: now() - startedAt,
  });

  if (!online) return done('offline', 'Device is offline. Connect to a network, then retry.');

  try {
    for (let i = 0; i < total; i++) {
      onProgress?.({ attempt: i + 1, total, phase: 'sending' });
      const latency = 250 + Math.floor(random() * 1500); // synthetic server latency
      const elapsed = Math.min(latency, settings.timeoutMs);
      await wait(elapsed, signal);
      if (latency > settings.timeoutMs) {
        attempts.push({ attempt: i + 1, outcome: 'timeout', ms: elapsed });
      } else if (random() < settings.failureRate) {
        attempts.push({ attempt: i + 1, outcome: 'error', ms: elapsed });
      } else {
        attempts.push({ attempt: i + 1, outcome: 'ok', ms: elapsed });
        return done('success', `200 OK · pong from mock server (${elapsed} ms)`);
      }
      if (i < total - 1) {
        onProgress?.({ attempt: i + 1, total, phase: 'waiting' });
        await wait(backoffMs(i), signal);
      }
    }
    const last = attempts[attempts.length - 1];
    const reason = last.outcome === 'timeout' ? 'timed out' : 'returned 503 Service Unavailable';
    return done('failed', `All ${total} attempt${total > 1 ? 's' : ''} failed — last one ${reason}.`);
  } catch (e) {
    if (e instanceof AbortError) return done('cancelled', 'Request cancelled by user.');
    throw e;
  }
}
