import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FadeIn, Group, IconTile, Screen, tap } from '../components/ui';
import { resultLook } from '../components/resultLook';
import { useApp } from '../state/AppState';
import { useTheme } from '../theme';

export default function ActivityScreen() {
  const t = useTheme();
  const { history, clearHistory } = useApp();

  const confirmClear = () => {
    tap();
    const msg = 'This removes all saved request history from this device.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Clear history?\n${msg}`)) clearHistory();
      return;
    }
    Alert.alert('Clear history?', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clearHistory() },
    ]);
  };

  const ok = history.filter(h => h.status === 'success').length;

  return (
    <Screen
      title="Activity"
      right={
        history.length > 0 ? (
          <Pressable onPress={confirmClear} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear history">
            {({ pressed }) => <Text style={[styles.clear, { color: t.red, opacity: pressed ? 0.4 : 1 }]}>Clear</Text>}
          </Pressable>
        ) : null
      }
    >
      {history.length === 0 ? (
        <FadeIn style={styles.empty}>
          <Ionicons name="pulse" size={52} color={t.tertiary} />
          <Text style={[styles.emptyTitle, { color: t.text }]}>No requests yet</Text>
          <Text style={[styles.emptyBody, { color: t.secondary }]}>
            Send a mock request from the Status tab. Results are saved here and survive app restarts.
          </Text>
        </FadeIn>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Total" value={history.length} color={t.blue} />
            <Stat label="Succeeded" value={ok} color={t.green} />
            <Stat label="Other" value={history.length - ok} color={t.red} />
          </View>
          <Group header="Recent" footer={`Last ${history.length} request${history.length === 1 ? '' : 's'}, stored on this device.`}>
            {history.map((r, i) => {
              const look = resultLook(r.status, t);
              const last = i === history.length - 1;
              return (
                <FadeIn key={r.id} delay={Math.min(i, 8) * 30}>
                  <View style={styles.item} accessible accessibilityLabel={`${look.title}. ${r.message}`}>
                    <IconTile name={look.icon} color={look.color} />
                    <View style={[styles.itemBody, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator }]}>
                      <View style={styles.itemTop}>
                        <Text style={[styles.itemTitle, { color: t.text }]} numberOfLines={1}>
                          {look.title}
                        </Text>
                        <Text style={[styles.itemTime, { color: t.secondary }]}>
                          {new Date(r.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                      <Text style={[styles.itemSub, { color: t.secondary }]} numberOfLines={2}>
                        {r.message}
                      </Text>
                      <Text style={[styles.itemMeta, { color: t.tertiary }]}>
                        {r.attempts.length} attempt{r.attempts.length === 1 ? '' : 's'} · {(r.durationMs / 1000).toFixed(1)} s
                      </Text>
                    </View>
                  </View>
                </FadeIn>
              );
            })}
          </Group>
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.card }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: t.secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  clear: { fontSize: 17, paddingBottom: 6 },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 22, fontWeight: '700', marginTop: 8 },
  emptyBody: { fontSize: 15, textAlign: 'center', lineHeight: 21 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12 },
  statValue: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 13, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 16, paddingTop: 11 },
  itemBody: { flex: 1, marginLeft: 12, paddingRight: 16, paddingBottom: 11 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 17, fontWeight: '600', flex: 1 },
  itemTime: { fontSize: 15, fontVariant: ['tabular-nums'] },
  itemSub: { fontSize: 15, marginTop: 2, lineHeight: 20 },
  itemMeta: { fontSize: 13, marginTop: 4 },
});
