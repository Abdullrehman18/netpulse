// Run with: npm test  (Node's built-in test runner, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMockRequest, validateSettings, DEFAULT_SETTINGS, sleep } from './mockRequest.ts';

const instant = async () => {};
// Sequence of random values: [id, latency, failRoll, latency, failRoll, ...]
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('offline returns immediately without attempts', async () => {
  const r = await runMockRequest({ online: false, settings: DEFAULT_SETTINGS, signal: new AbortController().signal, wait: instant });
  assert.equal(r.status, 'offline');
  assert.equal(r.attempts.length, 0);
});

test('succeeds on first attempt when roll passes', async () => {
  const r = await runMockRequest({
    online: true,
    settings: { ...DEFAULT_SETTINGS, failureRate: 0.5 },
    signal: new AbortController().signal,
    random: seq(0.1, 0.1, 0.9), // id, low latency, roll 0.9 >= 0.5 → ok
    wait: instant,
  });
  assert.equal(r.status, 'success');
  assert.equal(r.attempts.length, 1);
});

test('retries then fails after maxRetries + 1 attempts', async () => {
  const r = await runMockRequest({
    online: true,
    settings: { ...DEFAULT_SETTINGS, maxRetries: 2, failureRate: 1 },
    signal: new AbortController().signal,
    random: seq(0.1),
    wait: instant,
  });
  assert.equal(r.status, 'failed');
  assert.deepEqual(r.attempts.map(a => a.outcome), ['error', 'error', 'error']);
});

test('slow attempt counts as timeout', async () => {
  const r = await runMockRequest({
    online: true,
    settings: { ...DEFAULT_SETTINGS, maxRetries: 0, timeoutMs: 500, failureRate: 0 },
    signal: new AbortController().signal,
    random: seq(0.9), // latency 250 + 1350 > 500
    wait: instant,
  });
  assert.equal(r.status, 'failed');
  assert.equal(r.attempts[0].outcome, 'timeout');
});

test('cancel mid-request returns cancelled', async () => {
  const ac = new AbortController();
  const p = runMockRequest({ online: true, settings: DEFAULT_SETTINGS, signal: ac.signal, random: seq(0.5) });
  setTimeout(() => ac.abort(), 20);
  const r = await p;
  assert.equal(r.status, 'cancelled');
});

test('sleep rejects when already aborted', async () => {
  const ac = new AbortController();
  ac.abort();
  await assert.rejects(sleep(10, ac.signal), { name: 'AbortError' });
});

test('validation rejects empty, non-numeric, negative and out-of-range input', () => {
  const bad = validateSettings({ maxRetries: '', timeoutMs: 'abc', failureRate: '150' }, false);
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.errors.maxRetries!, /required/);
    assert.match(bad.errors.timeoutMs!, /whole number/);
    assert.match(bad.errors.failureRate!, /between 0 and 100/);
  }
  assert.equal(validateSettings({ maxRetries: '-1', timeoutMs: '2000', failureRate: '10' }, false).ok, false);
});

test('validation accepts good input and converts percent', () => {
  const good = validateSettings({ maxRetries: ' 3 ', timeoutMs: '1500', failureRate: '25' }, true);
  assert.deepEqual(good, { ok: true, value: { maxRetries: 3, timeoutMs: 1500, failureRate: 0.25, simulateOffline: true } });
});
