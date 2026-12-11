import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, FadeIn, Group, IconTile, Row, Screen, tap, type IconName } from '../components/ui';
import { StatusOrb } from '../components/StatusOrb';
import { useApp } from '../state/AppState';
import { useTheme } from '../theme';
import { resultLook } from '../components/resultLook';
import type { RequestResult } from '../lib/mockRequest';

const TYPE_LABEL: Record<string, string> = {
  wifi: 'Wi‑Fi',
  cellular: 'Cellular',
  ethernet: 'Ethernet',
  bluetooth: 'Bluetooth',
  wimax: 'WiMAX',
  vpn: 'VPN',
  other: 'Other',
  none: 'None',
  unknown: 'Unknown',
  simulated: 'Simulated offline',
};

const TYPE_ICON: Record<string, IconName> = {
  wifi: 'wifi',
  cellular: 'cellular',
  ethernet: 'git-network',
  none: 'cloud-offline',
  simulated: 'airplane',
};

export default function StatusScreen() {
  const t = useTheme();
  const app = useApp();
  const { online, connectionType, internetReachable, settings, progress, lastResult } = app;

  // Haptic nudge whenever connectivity flips.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    tap(Haptics.ImpactFeedbackStyle.Medium);
  }, [online]);

  const color = online ? t.green : connectionType === 'simulated' ? t.orange : t.red;
  const reach = internetReachable === null ? 'Checking…' : internetReachable ? 'Reachable' : 'Not reachable';

  return (
    <Screen title="Status">
      <View style={[styles.hero, { backgroundColor: t.card }]} accessible accessibilityLabel={`Network ${online ? 'connected' : 'offline'}, ${TYPE_LABEL[connectionType] ?? connectionType}`}>
        <StatusOrb color={color} icon={TYPE_ICON[connectionType] ?? (online ? 'globe-outline' : 'cloud-offline')} pulsing={online} />
        <FadeIn key={`${online}-${connectionType}`} style={{ alignItems: 'center' }}>
          <Text style={[styles.heroTitle, { color: t.text }]}>{online ? 'Connected' : 'Offline'}</Text>
          <Text style={[styles.heroSub, { color: t.secondary }]}>
            {TYPE_LABEL[connectionType] ?? connectionType}
            {online ? ` · Internet ${reach.toLowerCase()}` : ''}
          </Text>
        </FadeIn>
      </View>

      {progress ? (
        <FadeIn>
          <InFlight attempt={progress.attempt} total={progress.total} waiting={progress.phase === 'waiting'} />
          <Button title="Cancel" icon="stop-circle" variant="tinted" color={t.red} onPress={app.cancel} style={{ marginTop: 12 }} />
        </FadeIn>
      ) : (
        <FadeIn>
          <Button title="Send mock request" icon="paper-plane" onPress={app.send} />
        </FadeIn>
      )}

      {lastResult && !progress ? <ResultCard key={lastResult.id} result={lastResult} /> : null}

      <Group header="Connection">
        <Row icon={TYPE_ICON[connectionType] ?? 'globe-outline'} iconColor={t.blue} label="Type" value={TYPE_LABEL[connectionType] ?? connectionType} />
        <Row icon="globe-outline" iconColor={t.green} label="Internet" value={online ? reach : 'Not reachable'} />
        <Row icon="time-outline" iconColor={t.orange} label="Last change" value={new Date(app.changedAt).toLocaleTimeString()} last />
      </Group>

      <Group header="Mock request" footer="Requests are simulated inside the app with synthetic data. Nothing is sent over the network.">
        <Row label="Endpoint" value="GET /api/ping" />
        <Row label="Retries" value={`${settings.maxRetries}`} />
        <Row label="Timeout" value={`${settings.timeoutMs} ms`} />
        <Row label="Failure rate" value={`${Math.round(settings.failureRate * 100)}%`} last />
      </Group>
    </Screen>
  );
}

function InFlight({ attempt, total, waiting }: { attempt: number; total: number; waiting: boolean }) {
  const t = useTheme();
  const width = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(width, {
      toValue: (attempt - (waiting ? 0 : 0.5)) / total,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [attempt, total, waiting, width]);
  return (
    <View style={[styles.card, { backgroundColor: t.card }]} accessibilityLiveRegion="polite">
      <View style={styles.inflightRow}>
        <ActivityIndicator color={t.blue} />
        <Text style={[styles.cardTitle, { color: t.text }]}>
          {waiting ? `Attempt ${attempt} failed — retrying…` : `Sending · attempt ${attempt} of ${total}`}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: t.fill }]}>
        <Animated.View
          style={[
            styles.bar,
            { backgroundColor: waiting ? t.orange : t.blue, width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
          ]}
        />
      </View>
    </View>
  );
}

function ResultCard({ result }: { result: RequestResult }) {
  const t = useTheme();
  const app = useApp();
  const look = resultLook(result.status, t);
  const backOnline = result.status === 'offline' && app.online;

  useEffect(() => {
    if (result.status === 'success') tap(Haptics.ImpactFeedbackStyle.Light);
  }, [result]);

  return (
    <FadeIn>
      <View style={[styles.card, { backgroundColor: t.card }]} accessibilityLiveRegion="polite">
        <View style={styles.inflightRow}>
          <IconTile name={look.icon} color={look.color} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: t.text }]}>{look.title}</Text>
            <Text style={[styles.cardBody, { color: t.secondary }]}>{result.message}</Text>
          </View>
        </View>
        {result.attempts.length > 0 ? (
          <View style={styles.dots}>
            {result.attempts.map(a => (
              <View key={a.attempt} style={[styles.chip, { backgroundColor: t.fill }]}>
                <View style={[styles.dot, { backgroundColor: a.outcome === 'ok' ? t.green : a.outcome === 'timeout' ? t.orange : t.red }]} />
                <Text style={[styles.chipText, { color: t.secondary }]}>
                  #{a.attempt} {a.outcome === 'ok' ? '200' : a.outcome === 'timeout' ? 'timeout' : '503'}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {backOnline ? <Text style={[styles.cardBody, { color: t.green, marginTop: 10 }]}>You’re back online.</Text> : null}
        {result.status !== 'success' ? (
          <Button
            title="Retry"
            icon="refresh"
            variant="tinted"
            onPress={app.send}
            disabled={result.status === 'offline' && !app.online}
            style={{ marginTop: 14 }}
          />
        ) : null}
      </View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, alignItems: 'center', paddingBottom: 24, paddingTop: 4 },
  heroTitle: { fontSize: 28, fontWeight: '700', letterSpacing: 0.36 },
  heroSub: { fontSize: 15, marginTop: 4, textAlign: 'center' },
  card: { borderRadius: 14, padding: 16 },
  cardTitle: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  cardBody: { fontSize: 15, marginTop: 2, lineHeight: 20 },
  inflightRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { height: 6, borderRadius: 3, marginTop: 14, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
