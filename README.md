# NetPulse: Network Status Utility

**Assessment MOB-020 (individual assignment)**: a standalone mobile prototype for a fictional client. It **shows the device's connectivity state** and **sends a mock request with retry**. All data is synthetic, there is no real backend, and nothing leaves the device.

**Live web demo:** https://netpulse-bice.vercel.app (on a phone, use Expo Go for the native iOS / Android experience)
**Detailed implementation notes:** [docs/IMPLEMENTATION_NOTES.md](docs/IMPLEMENTATION_NOTES.md)
**Device test recording (iPhone):** [docs/Mobile Screenrecording Test.mp4](docs/Mobile%20Screenrecording%20Test.mp4)

Built with **React Native + Expo (SDK 58)**, **Expo Router** and **TypeScript**, with an iOS-style interface (Human Interface Guidelines colours, large titles, inset grouped lists, spring animations, haptics, automatic light/dark mode).

| Status | Sending | Offline | Activity | Validation |
|---|---|---|---|---|
| ![](docs/screenshots/1-status-success.jpg) | ![](docs/screenshots/2-sending.jpg) | ![](docs/screenshots/3-offline.jpg) | ![](docs/screenshots/4-activity.jpg) | ![](docs/screenshots/5-settings-validation.jpg) |

---

## Run it

```bash
npm install
npx expo start          # press a = Android emulator, i = iOS simulator, w = web
# or scan the QR code with the Expo Go app on a phone
npm test                # 8 unit tests for the request/retry/validation logic
npm run typecheck       # TypeScript
npx expo lint           # ESLint
```

Requires Node 22+. Every library used is bundled in **Expo Go**, so no custom native build is needed.

---

## Implementation notes

### Screen flow (simple tab navigation)

```
┌──────────┐   ┌──────────┐   ┌──────────┐
│  Status  │ ↔ │ Activity │ ↔ │ Settings │
└──────────┘   └──────────┘   └──────────┘
```

| Screen | Purpose |
|---|---|
| **Status** | Live connectivity orb (pulses while online), connection type and reachability, the time of the last change, the **Send mock request** button, live attempt progress with **Cancel**, and a result card with **Retry**. |
| **Activity** | Persisted history of requests (newest first, max 50), summary counts, and **Clear** with a confirmation step. |
| **Settings** | Retry count, timeout and failure rate, with inline validation. Also a **Simulate offline** switch for demos and Reset to defaults. |

### Data model

```ts
Settings      { maxRetries: 0–5, timeoutMs: 500–10000, failureRate: 0–1, simulateOffline: boolean }
RequestResult { id, status: 'success'|'failed'|'cancelled'|'offline', message,
                attempts: { attempt, outcome: 'ok'|'error'|'timeout', ms }[], startedAt, durationMs }
```

### How the mock request works ([`src/lib/mockRequest.ts`](src/lib/mockRequest.ts))

1. **Offline?** The request returns `offline` immediately, with no attempts.
2. Each attempt gets a synthetic latency of 250–1750 ms.
   - Latency above the timeout counts as a **timeout**.
   - Otherwise a random roll below the failure rate returns a synthetic **503**.
   - Anything else returns **200 OK**.
3. A failed attempt is retried with **exponential backoff** (400 ms, 800 ms, 1600 ms…) up to `maxRetries` times.
4. **Cancellation** uses a standard `AbortController`. Every wait listens to the signal, so Cancel stops the request at once and records it as `cancelled`.

This file is pure TypeScript with no React imports, so it is unit tested with Node's built-in test runner. `random` and `wait` are injectable to keep the tests fast and deterministic.

### Invalid input handling

`validateSettings()` rejects empty values, non-numeric text, negative numbers, decimals and out-of-range values, with a specific message for each field. Errors appear live as you type, and **Save** stays disabled until the form is valid. The numeric keyboard (`number-pad`) also lowers the chance of a bad entry.

### Persistence ([`src/lib/storage.ts`](src/lib/storage.ts))

Settings and history are saved with **AsyncStorage** and restored at launch, so the last result, the full history and the settings all survive an app restart. Storage that is corrupt or unavailable falls back to defaults instead of crashing.

### Device capabilities and permissions

| Need | How | Permission |
|---|---|---|
| Connectivity state | `@react-native-community/netinfo` | Android `ACCESS_NETWORK_STATE` (normal permission, no prompt). iOS needs none. |
| Local storage | AsyncStorage (app sandbox) | none |
| Haptics | `expo-haptics` | none at runtime |

`app.json` lists only `ACCESS_NETWORK_STATE` and **blocks** extra defaults (`SYSTEM_ALERT_WINDOW`, storage, `RECORD_AUDIO`). The app does not use location, so it cannot read the Wi‑Fi SSID, and it does not need to.

### Design and smoothness

- Navigation uses Expo Router **native tabs** (a real `UITabBar`). On iOS 26 that is the system **Liquid Glass** tab bar, which floats, blurs and minimizes while you scroll down, with SF Symbol icons. Android shows a Material bottom bar, and web shows a floating pill.
- iOS system colours with full dark-mode variants ([`src/theme.ts`](src/theme.ts)).
- Animations run on the **native driver** where possible: pulse rings, a spring "pop" when the status changes, a press-scale on buttons, and fade-and-slide when cards appear.
- Haptics fire on button presses, when connectivity changes and when a request succeeds.
- Accessibility: roles and labels on controls, live regions announce progress and errors, and every touch target is at least 44 pt.
- On tablets and desktop web, content stays centred at a maximum width of 640 px.

### Project structure

```
src/
  app/              Expo Router screens: _layout (tabs), index (Status), activity, settings
  components/       ui.tsx (Screen, Group, Row, Button, FadeIn), StatusOrb, resultLook
  lib/              mockRequest.ts (+ tests), storage.ts
  state/            AppState.tsx (React context: NetInfo + settings + history + request runner)
  theme.ts
```

---

## Testing checklist (acceptance checks)

| Check | How to verify | Result |
|---|---|---|
| App launches and shows connectivity | Open the app, then toggle Wi‑Fi or airplane mode on the emulator | ✅ status updates live |
| Completes the named action | Tap **Send mock request** | ✅ 200 OK, or failure plus Retry |
| Retry | Set failure rate to 100%, send, watch the attempts, tap Retry | ✅ |
| Cancellation | Tap **Cancel** while a request is running | ✅ recorded as "Cancelled" |
| Invalid input | Enter `abc`, `-1` or `99` in Settings | ✅ inline error, Save disabled |
| Offline handling | **Simulate offline** or airplane mode, then send | ✅ "No connection". Retry turns on when back online |
| State persists | Send a request, kill the app, reopen it | ✅ history, last result and settings restored |
| Small screen | 375 px wide viewport | ✅ no overflow, content scrolls |
| Minimal permissions | Check `app.json` / the merged manifest | ✅ network state only |
| Unit tests | `npm test` | ✅ 8/8 pass |

## Tools used

React Native 0.88, Expo SDK 58, Expo Router, TypeScript, NetInfo, AsyncStorage, expo-haptics, Ionicons, Node test runner, ESLint, and Git. AI assistance (Claude) was used during development. All code was reviewed and can be explained.

## Fictional scenario

The client, *"Nimbus Field Services"*, is fictional. Its field technicians need a quick way to see whether their device is online and to check that a sync request goes through. Endpoint names and responses are synthetic.
