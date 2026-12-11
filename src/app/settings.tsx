import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button, FadeIn, Group, Row, Screen, tap } from '../components/ui';
import { useApp } from '../state/AppState';
import { useTheme } from '../theme';
import { DEFAULT_SETTINGS, LIMITS, validateSettings, type Settings, type SettingsErrors, type SettingsInput } from '../lib/mockRequest';

const toInput = (s: Settings): SettingsInput => ({
  maxRetries: String(s.maxRetries),
  timeoutMs: String(s.timeoutMs),
  failureRate: String(Math.round(s.failureRate * 100)),
});

export default function SettingsScreen() {
  const { ready } = useApp();
  // Mount the form only after persisted settings are loaded, so it starts from saved values.
  return ready ? <SettingsForm /> : null;
}

function SettingsForm() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [form, setForm] = useState<SettingsInput>(() => toInput(settings));
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [saved, setSaved] = useState(0);

  const check = validateSettings(form, settings.simulateOffline);
  const dirty = JSON.stringify(form) !== JSON.stringify(toInput(settings));

  const edit = (key: keyof SettingsInput) => (text: string) => {
    const next = { ...form, [key]: text };
    setForm(next);
    const r = validateSettings(next, settings.simulateOffline);
    setErrors(r.ok ? {} : r.errors); // live feedback as the user types
  };

  const save = async () => {
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    await updateSettings(check.value);
    setErrors({});
    setSaved(n => n + 1);
  };

  const reset = async () => {
    await updateSettings({ ...DEFAULT_SETTINGS, simulateOffline: settings.simulateOffline });
    setForm(toInput(DEFAULT_SETTINGS));
    setErrors({});
  };

  return (
    <Screen title="Settings">
      <Group
        header="Simulation"
        footer="Pretend the device has no connection, so you can test offline handling without turning on airplane mode."
      >
        <Row icon="airplane" iconColor={t.orange} label="Simulate offline" last>
          <Switch
            value={settings.simulateOffline}
            onValueChange={v => {
              tap();
              updateSettings({ ...settings, simulateOffline: v });
            }}
            trackColor={{ true: t.green, false: t.fill }}
            style={{ marginLeft: 'auto' }}
            accessibilityLabel="Simulate offline"
          />
        </Row>
      </Group>

      <Group header="Mock request">
        <Field label="Retries" hint={`${LIMITS.maxRetries.min}–${LIMITS.maxRetries.max}`} value={form.maxRetries} onChange={edit('maxRetries')} error={errors.maxRetries} />
        <Field label="Timeout (ms)" hint={`${LIMITS.timeoutMs.min}–${LIMITS.timeoutMs.max}`} value={form.timeoutMs} onChange={edit('timeoutMs')} error={errors.timeoutMs} />
        <Field label="Failure rate (%)" hint="0–100" value={form.failureRate} onChange={edit('failureRate')} error={errors.failureRate} last />
      </Group>

      <View style={{ gap: 12 }}>
        <Button title="Save" icon="checkmark-circle" onPress={save} disabled={!dirty || !check.ok} />
        {saved > 0 && !dirty ? (
          <FadeIn key={saved}>
            <Text style={[styles.saved, { color: t.green }]} accessibilityLiveRegion="polite">
              Saved. Settings persist after restart.
            </Text>
          </FadeIn>
        ) : null}
        <Button title="Reset to defaults" variant="plain" color={t.red} onPress={reset} />
      </View>

      <Group header="About" footer="NetPulse is a prototype for a fictional client. It only reads network state; it asks for no other permissions.">
        <Row label="Version" value="1.0.0" />
        <Row label="Permissions" value="Network state only" last />
      </Group>
    </Screen>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  error,
  last,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (s: string) => void;
  error?: string;
  last?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={[styles.field, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator }]}>
      <View style={styles.fieldRow}>
        <Text style={[styles.fieldLabel, { color: t.text }]}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={hint}
          placeholderTextColor={t.tertiary}
          keyboardType="number-pad"
          returnKeyType="done"
          maxLength={6}
          selectTextOnFocus
          accessibilityLabel={label}
          accessibilityHint={`Allowed range ${hint}`}
          style={[styles.input, { color: error ? t.red : t.blue }]}
        />
      </View>
      {error ? (
        <FadeIn>
          <Text style={[styles.error, { color: t.red }]} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        </FadeIn>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginLeft: 16, paddingRight: 16, paddingVertical: 4 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  fieldLabel: { fontSize: 17, flex: 1 },
  input: { fontSize: 17, textAlign: 'right', minWidth: 90, paddingVertical: 8 },
  error: { fontSize: 13, paddingBottom: 8 },
  saved: { fontSize: 15, textAlign: 'center' },
});
