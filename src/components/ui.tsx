import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { radius, useTheme } from '../theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export const tap = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
};

/** Scroll view with an iOS-style large title. */
export function Screen({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      // iOS: system insets content under the status bar and the floating glass tab bar.
      // Web: native-tabs renders a floating pill at the top (ends at 64px), so clear it.
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        paddingTop: Platform.OS === 'ios' ? 12 : Platform.OS === 'web' ? 76 : insets.top + 12,
        paddingBottom: 32,
        paddingHorizontal: 16,
      }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <View style={styles.titleRow}>
        <Text style={[styles.largeTitle, { color: t.text }]} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}

/** Inset grouped section, like iOS Settings. */
export function Group({ header, footer, children, style }: { header?: string; footer?: ReactNode; children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={style}>
      {header ? <Text style={[styles.groupHeader, { color: t.secondary }]}>{header.toUpperCase()}</Text> : null}
      <View style={[styles.group, { backgroundColor: t.card }]}>{children}</View>
      {footer ? (
        typeof footer === 'string' ? <Text style={[styles.groupFooter, { color: t.secondary }]}>{footer}</Text> : footer
      ) : null}
    </View>
  );
}

export function IconTile({ name, color, size = 29 }: { name: IconName; color: string; size?: number }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: color, width: size, height: size, borderRadius: size * 0.24 }]}>
      <Ionicons name={name} size={size * 0.6} color="#fff" />
    </View>
  );
}

export function Row({
  icon,
  iconColor,
  label,
  value,
  valueColor,
  last,
  children,
}: {
  icon?: IconName;
  iconColor?: string;
  label: string;
  value?: string;
  valueColor?: string;
  last?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      {icon ? <IconTile name={icon} color={iconColor ?? t.gray} /> : null}
      <View
        style={[
          styles.rowBody,
          { marginLeft: icon ? 12 : 0 },
          !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.separator },
        ]}
      >
        <Text style={[styles.rowLabel, { color: t.text }]} numberOfLines={1}>
          {label}
        </Text>
        {value !== undefined ? (
          <Text style={[styles.rowValue, { color: valueColor ?? t.secondary }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}

/** Button with spring press-scale + haptic, the way iOS buttons feel. */
export function Button({
  title,
  icon,
  onPress,
  variant = 'filled',
  color,
  disabled,
  style,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'filled' | 'tinted' | 'plain';
  color?: string;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const t = useTheme();
  const scale = useState(() => new Animated.Value(1))[0];
  const c = color ?? t.blue;
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: to === 1 ? 8 : 0 }).start();
  const bg = variant === 'filled' ? c : variant === 'tinted' ? c + '22' : 'transparent';
  const fg = variant === 'filled' ? '#fff' : c;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={() => spring(0.96)}
      onPressOut={() => spring(1)}
      onPress={() => {
        tap();
        onPress();
      }}
      style={style}
    >
      <Animated.View style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale }] }]}>
        {icon ? <Ionicons name={icon} size={19} color={fg} style={{ marginRight: 6 }} /> : null}
        <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Fades + slides children in on mount. Change `key` on the parent to replay. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay, useNativeDriver: true, speed: 14, bounciness: 4 }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  titleRow: { width: '100%', maxWidth: 640, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 8, minHeight: 41 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.37 },
  content: { gap: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  groupHeader: { fontSize: 13, marginLeft: 16, marginBottom: 7 },
  groupFooter: { fontSize: 13, marginHorizontal: 16, marginTop: 7, lineHeight: 18 },
  group: { borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, minHeight: 44 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingRight: 16, marginLeft: 12, gap: 8 },
  rowLabel: { fontSize: 17, flexShrink: 1 },
  rowValue: { fontSize: 17, marginLeft: 'auto', flexShrink: 1, textAlign: 'right' },
  iconTile: { alignItems: 'center', justifyContent: 'center' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 50, borderRadius: radius.button, paddingHorizontal: 20 },
  buttonText: { fontSize: 17, fontWeight: '600' },
});
