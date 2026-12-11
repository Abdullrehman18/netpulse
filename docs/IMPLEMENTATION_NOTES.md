# NetPulse: Implementation Notes

**Assessment:** MOB-020, Mobile App Development (individual assignment)
**Task:** Network status utility. Display the connectivity state and retry a mock request.
**Author:** AbdulRehman
**Repository:** https://github.com/Abdullrehman18/netpulse
**Live web demo:** https://netpulse-bice.vercel.app
**Device test video:** [Mobile Screenrecording Test.mp4](Mobile%20Screenrecording%20Test.mp4)

---

## 1. Overview

NetPulse is a standalone mobile prototype for a fictional client, *Nimbus Field Services*, whose field technicians need to answer two questions quickly:

1. **Is my device online right now, and on which kind of network?**
2. **Would a request to the server go through, and what happens when it fails?**

The app shows live connectivity and sends a **simulated** request (`GET /api/ping`). That request can fail or time out, and the app then retries it with backoff. The user can cancel it at any time, and every result is saved on the device. There is no real backend and no company integration: all data is synthetic and nothing leaves the device.

### Requirement coverage

| Requirement (from the brief) | Where it is met |
|---|---|
| Display connectivity state | Status tab: live orb, connection type, internet reachability, last change time |
| Retry a mock request | Send button, automatic retries with exponential backoff, and a manual Retry button |
| Simple navigation | Three-tab native tab bar: Status, Activity, Settings |
| Clear input feedback | Inline validation messages on every Settings field; Save turns off while input is invalid |
| Synthetic data | Mock latency, 503 errors and timeouts generated in the app |
| Handle cancellation | Cancel button backed by `AbortController` |
| Handle invalid input | `validateSettings()` rejects empty, non-numeric, negative, decimal and out-of-range values |
| Required state persists | AsyncStorage keeps settings and the last 50 results across restarts |
| Minimal permissions | Only `ACCESS_NETWORK_STATE`; other default permissions are blocked |

---

## 2. Technology choices

| Tool | Version | Why it was chosen |
|---|---|---|
| React Native | 0.88 | One codebase for iOS and Android (suggested in the brief) |
| Expo SDK | 58 | No native build setup; runs instantly on a real phone through **Expo Go** |
| Expo Router | 58 | File-based navigation; `NativeTabs` gives the real platform tab bar |
| TypeScript | 6.0 | Type safety for the data model and the request states |
| `@react-native-community/netinfo` | 12 | Standard connectivity API; needs only the network-state permission |
| `@react-native-async-storage/async-storage` | 2.2 | Simple key–value storage inside the app sandbox, with no permission |
| `expo-haptics` | 58 | Native-feeling touch feedback |
| Node test runner (`node --test`) | Node 24 | Unit tests with no extra test dependency |
| ESLint (`expo lint`) | – | Includes the React Compiler rules, which catch unsafe hook patterns |
| Vercel | – | Hosting for the web build, so reviewers can try the app in a browser |
| Git and GitHub | – | Version control and submission |

---

## 3. Three-day execution plan (as followed)

| Day | Planned | Done |
|---|---|---|
| 1 | Screen flow, data model, device capability needs, skeleton | Expo + TypeScript project; three-screen flow; `Settings` and `RequestResult` types; decision to use NetInfo only (no location); Expo Router skeleton |
| 2 | Core interaction, local storage, cancellation, invalid input | Mock request engine with retry, backoff and timeout; `AbortController` cancellation; validated settings form; AsyncStorage persistence; unit tests |
| 3 | Emulator/device test, restart and small-screen behaviour, docs, demo | Tested on an iPhone with Expo Go (recorded); restart persistence checked; 375 px small screen and desktop checked; native iOS 26 tab bar; README, these notes, PPTX; Vercel deployment |

---

## 4. Architecture

```
┌───────────────────────────────────────────────────────────────┐
│  Screens (src/app/)                                           │
│  index.tsx (Status) · activity.tsx · settings.tsx             │
│  Render state, call actions. No business logic.               │
└──────────────────────────────┬────────────────────────────────┘
                               │ useApp()
┌──────────────────────────────▼────────────────────────────────┐
│  AppStateProvider (src/state/AppState.tsx)                    │
│  Combines NetInfo + settings + history + the running request  │
│  Actions: send(), cancel(), updateSettings(), clearHistory()  │
└───────┬───────────────────────┬──────────────────────┬────────┘
        │                       │                      │
┌───────▼─────────┐   ┌─────────▼──────────┐   ┌───────▼────────┐
│ mockRequest.ts  │   │ storage.ts         │   │ NetInfo        │
│ pure TypeScript │   │ AsyncStorage I/O   │   │ device events  │
│ unit tested     │   │ safe fallbacks     │   │                │
└─────────────────┘   └────────────────────┘   └────────────────┘
```

**Design principle:** the screens stay thin and the logic stays pure. `mockRequest.ts` imports nothing from React or React Native, so it runs directly under Node's test runner. Its randomness and timers are passed in as parameters, which makes the tests fast and deterministic.

### Project structure

```
netpulse/
├── src/
│   ├── app/                    Expo Router routes (every file is a screen)
│   │   ├── _layout.tsx         Root: state provider + native tab bar
│   │   ├── index.tsx           Status screen
│   │   ├── activity.tsx        Activity (history) screen
│   │   └── settings.tsx        Settings screen
│   ├── components/
│   │   ├── ui.tsx              Screen, Group, Row, Button, FadeIn, IconTile, tap()
│   │   ├── StatusOrb.tsx       Animated connectivity orb
│   │   └── resultLook.ts       Icon / colour / title for each result status
│   ├── lib/
│   │   ├── mockRequest.ts      Request engine + validation (pure)
│   │   ├── mockRequest.test.ts 8 unit tests
│   │   └── storage.ts          AsyncStorage helpers
│   ├── state/AppState.tsx      React context with app state and actions
│   └── theme.ts                iOS system colours, light + dark
├── docs/                       Screenshots, PPTX, recording, these notes
├── app.json                    Expo config, including permissions
└── vercel.json                 Web build + hosting config
```

---

## 5. Screen flow and user journey

```
            ┌────────── Native tab bar (Liquid Glass on iOS 26) ──────────┐
            │                                                              │
      ┌─────▼─────┐               ┌──────▼──────┐               ┌──────▼──────┐
      │  Status   │               │  Activity   │               │  Settings   │
      ├───────────┤               ├─────────────┤               ├─────────────┤
      │ Orb       │  result saved │ Totals      │               │ Simulate    │
      │ Send ─────┼──────────────►│ History     │               │  offline    │
      │ Cancel    │               │ Clear       │               │ Retries     │
      │ Result    │◄──────────────┼─────────────┼───────────────┤ Timeout     │
      │ Retry     │   settings used by the next request         │ Failure %   │
      └───────────┘                                             └─────────────┘
```

**Typical journey:**
1. Open the app. Status shows **Connected · Wi‑Fi**, with a pulsing green orb.
2. Tap **Send mock request**. A progress card shows "Sending · attempt 1 of 3".
3. If an attempt fails, the card turns orange ("Attempt 1 failed — retrying…") and the app waits before trying again.
4. The final result appears as a card: **Success** with 200 OK, **Request failed** with a Retry button, **Cancelled**, or **No connection**.
5. The result is saved, and the Activity tab lists it with its attempts and duration.

---

## 6. Data model

```ts
type Settings = {
  maxRetries: number;      // 0–5   extra attempts after the first
  timeoutMs: number;       // 500–10000  slower attempts count as timeouts
  failureRate: number;     // 0–1   chance an attempt returns a synthetic 503
  simulateOffline: boolean // demo switch: treat the device as offline
};

type AttemptLog = { attempt: number; outcome: 'ok' | 'error' | 'timeout'; ms: number };

type RequestResult = {
  id: string;
  status: 'success' | 'failed' | 'cancelled' | 'offline';
  message: string;         // human-readable summary shown in the UI
  attempts: AttemptLog[];
  startedAt: number;       // epoch ms
  durationMs: number;
};
```

Defaults: `maxRetries = 2`, `timeoutMs = 2000`, `failureRate = 0.5`, `simulateOffline = false`.

**Request status states:**

```
            ┌──────────── offline ──────────► [offline]
 [idle] ──send──►[sending]──200──────────────► [success]
                   │   ▲
              503 /│   │ after backoff
            timeout▼   │
                [waiting] ──retries used up──► [failed]
     cancel (any time while sending/waiting) ► [cancelled]
```

---

## 7. Connectivity detection

- `useNetInfo()` from NetInfo gives `type` (wifi, cellular, ethernet, none, unknown…), `isConnected` and `isInternetReachable`. The UI re-renders whenever any of them changes.
- **Effective online state** = `!simulateOffline && isConnected !== false`. `isConnected` is `null` until the first check finishes, and the app does not mark the device as offline during that moment.
- A separate `NetInfo.addEventListener` records the **time of the last change**. The timestamp updates only when the type or the connected flag actually changes, not on every reachability poll.
- Turning **Simulate offline** on or off also updates that timestamp, so the demo behaves like a real network change.
- A medium haptic fires whenever the device goes online or offline.

**Why not show the Wi‑Fi name (SSID)?** Reading the SSID needs the location permission on both iOS and Android, and the brief asks for minimal permissions. The connection type is enough for this utility.

---

## 8. The mock request engine (`src/lib/mockRequest.ts`)

### Algorithm

```
runMockRequest(online, settings, signal):
    if not online:
        return OFFLINE (no attempts)

    total = maxRetries + 1
    for i in 0 .. total-1:
        report progress (attempt i+1 of total, "sending")
        latency = 250 + random() * 1500             # synthetic server time
        wait(min(latency, timeoutMs), signal)        # cancellable
        if latency > timeoutMs:         log TIMEOUT
        else if random() < failureRate: log ERROR (503)
        else:                           log OK  → return SUCCESS (200 OK)

        if more attempts remain:
            report progress ("waiting")
            wait(400 * 2^i, signal)                  # 400, 800, 1600 ms …

    return FAILED ("All N attempts failed — last one timed out / returned 503")

    on AbortError anywhere → return CANCELLED
```

### Key decisions

| Decision | Reason |
|---|---|
| **Exponential backoff** (400 → 800 → 1600 ms) | The standard way to retry without hammering a struggling server, and easy to see during a demo |
| **Timeout = waiting only `timeoutMs`** | A slow attempt does not make the user wait for the full latency; it stops at the timeout, as a real HTTP client would |
| **One request at a time** | `send()` returns early while a request is running, so a double tap cannot start two requests |
| **Offline check before sending** | No pointless retries without a network; the user gets "No connection" at once |
| **Injectable `random`, `wait` and `now`** | Lets the unit tests force each outcome (success, error, timeout) and skip real delays |

### Cancellation

- Each request creates an `AbortController`, stored in a `useRef`.
- `sleep(ms, signal)` rejects with an `AbortError` the moment the signal aborts. It also clears its timer and removes its listener, so nothing leaks.
- Because every wait (attempt latency and backoff) goes through `sleep`, **Cancel works instantly, whatever phase the request is in**.
- The engine catches `AbortError` and returns a `cancelled` result, which is saved to history like any other result.
- If the app's root component unmounts, the running request is aborted in the cleanup function.

---

## 9. Input validation (`validateSettings`)

The Settings form works with **raw text**. Values are converted to numbers only after validation passes.

| Rule | Example input | Message |
|---|---|---|
| Required | (empty) | "Retries is required." |
| Whole number only | `abc`, `1.5`, `-1` | "Retries must be a whole number." |
| Range | `9` (for retries 0–5) | "Retries must be between 0 and 5." |
| Leading and trailing spaces are trimmed | ` 3 ` | accepted as `3` |

Ranges: **Retries 0–5**, **Timeout 500–10000 ms**, **Failure rate 0–100 %** (stored as 0–1).

**UX feedback:**
- Errors are shown live under the field as the user types, in red, and the field's value also turns red.
- **Save** is disabled until the form is valid *and* something has changed.
- After a save, a green "Saved. Settings persist after restart." confirmation fades in.
- `keyboardType="number-pad"` brings up the numeric keypad, so most invalid characters cannot be typed on a phone.
- Screen readers announce errors through `accessibilityLiveRegion="assertive"`.

---

## 10. Persistence (`src/lib/storage.ts`)

| Key | Content |
|---|---|
| `netpulse.settings.v1` | `Settings` JSON |
| `netpulse.history.v1` | `RequestResult[]`, newest first, capped at **50** |

- **On launch:** settings and history load in parallel. The latest history entry is restored as the last result on the Status screen, and `ready` is set to `true`.
- The Settings form mounts only after `ready`, so it always starts from the saved values, never from the defaults.
- **On each result:** the new history list is saved right away.
- **Failure safety:** if the stored JSON is missing or corrupt, `readJson` returns the defaults instead of crashing.
- **Versioned keys (`.v1`):** a future change to the data shape can use new keys without breaking old data.
- **Clear history** asks for confirmation first: a native `Alert` on iOS and Android, `window.confirm` on web.

---

## 11. Permissions and privacy

| Platform | Permission | Prompt shown? |
|---|---|---|
| Android | `ACCESS_NETWORK_STATE` | No (a normal permission) |
| iOS | none | – |

`app.json` lists only the permission above and explicitly **blocks** defaults that a prebuild might otherwise add: `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` and `RECORD_AUDIO`. The app collects no personal data, makes no real network calls for its feature, and keeps everything in its own sandbox.

---

## 12. UI and UX design (iOS style)

- **Native tab bar:** Expo Router `NativeTabs` renders a real `UITabBar`. On **iOS 26** this is the system **Liquid Glass** bar: it floats, blurs the content behind it and minimizes when you scroll down (`minimizeBehavior="onScrollDown"`). Icons are **SF Symbols**, with filled variants when selected. Android gets a Material bottom bar and web gets a floating pill.
- **Layout:** large titles (34 pt bold) and **inset grouped lists** in the style of iOS Settings, with rounded cards, hairline separators and coloured icon tiles.
- **Colour:** Apple system colours (systemBlue, systemGreen and so on) with full **dark-mode** variants that follow the phone setting.
- **Motion:** spring animations on the native driver keep 60 fps.
  - The status orb pulses with two rings while online and springs ("pops") when the state changes.
  - Buttons scale down on press and spring back.
  - Cards fade and slide in, and history rows are staggered.
  - The progress bar animates between attempts and turns orange while waiting to retry.
- **Haptics:** light taps on buttons, a medium tap on connectivity change, and a light tap on success (skipped on web).
- **Accessibility:** buttons have roles and labels; progress and results use live regions; touch targets are at least 44 pt; decorative animation is hidden from screen readers.
- **Responsive:** content is capped at 640 px and centred on tablets and desktop. The layout was checked at 375 px with no horizontal overflow.

---

## 13. Error handling summary

| Situation | Behaviour |
|---|---|
| No network | Instant "No connection" result. Retry stays disabled until the device is back online, then a "You're back online" hint appears |
| Attempt returns 503 or times out | Automatic retry with backoff, then "Request failed" with a manual Retry button |
| User cancels | Request stops immediately and is saved as "Cancelled" |
| Double tap on Send | Ignored while a request is running |
| Invalid settings | Inline errors; Save disabled; nothing invalid is ever stored |
| Corrupt or missing storage | Falls back to defaults, with no crash |
| App closed mid-request | Request aborted; history and settings remain intact |

---

## 14. Testing

### Automated (`npm test`): 8/8 passing

| # | Test | What it proves |
|---|---|---|
| 1 | offline returns immediately without attempts | Offline handling |
| 2 | succeeds on first attempt when roll passes | Happy path |
| 3 | retries then fails after maxRetries + 1 attempts | Retry count is correct |
| 4 | slow attempt counts as timeout | Timeout detection |
| 5 | cancel mid-request returns cancelled | Cancellation with a real timer |
| 6 | sleep rejects when already aborted | The abort edge case |
| 7 | validation rejects empty, non-numeric, negative and out-of-range input | Invalid input |
| 8 | validation accepts good input and converts percent | Valid input and conversion |

Static checks: `npx tsc --noEmit` (TypeScript) and `npx expo lint` (ESLint with React Compiler rules) both pass with zero errors.

### Manual and device tests (acceptance checks)

| Acceptance check | Method | Result |
|---|---|---|
| App launches and completes the named action | iPhone (Expo Go): Send mock request | ✅ |
| Connectivity is shown and updates live | Toggle Wi‑Fi / airplane mode on the iPhone | ✅ |
| Retry works | Failure rate 100 %, watch 3 attempts, tap Retry | ✅ |
| Cancellation handled | Tap Cancel during a request | ✅ |
| Invalid inputs handled | `abc`, `-1`, `9` in Settings | ✅ |
| Required state persists | Force-close and reopen the app; history and settings are restored | ✅ |
| Small-screen behaviour | 375 px viewport: no overflow, all content scrollable | ✅ |
| Permissions are minimal | `app.json`: network state only | ✅ |
| Web build | Live Vercel site at mobile and desktop widths | ✅ |

The iPhone test session is recorded in [Mobile Screenrecording Test.mp4](Mobile%20Screenrecording%20Test.mp4).

---

## 15. Build, run and deploy

```bash
# Run locally
npm install
npx expo start            # scan the QR with Expo Go (iPhone camera / Android app)
                          # a = Android emulator, w = web

# Quality checks
npm test                  # unit tests
npm run typecheck         # TypeScript
npx expo lint             # ESLint

# Web deployment (Vercel)
vercel deploy --prod      # vercel.json runs: npx expo export --platform web → dist/
```

`vercel.json` serves the static `dist/` folder and rewrites unknown paths to `/`, so deep links such as `/activity` and `/settings` work on refresh.

---

## 16. Limitations and future work

| Limitation | Possible next step |
|---|---|
| The request is simulated | Put a real endpoint behind the same `runMockRequest` signature; the UI would not change |
| No alerts while the app is in the background | Add a background task or a notification when the connection drops |
| No SSID or signal strength | Possible only with the location permission (left out on purpose) |
| On web, the connection type shows "Other" | A browser limitation; phones report Wi‑Fi or Cellular |
| UI has no automated tests | Add React Native Testing Library tests for the three screens |

---

## 17. Use of AI tools

AI assistance (Claude) was used during development, which the assessment allows. It helped with scaffolding, code and documentation. Every part was reviewed, run and tested on a real device, and I can explain the full implementation: connectivity detection, the retry/backoff algorithm, `AbortController` cancellation, validation and persistence.
