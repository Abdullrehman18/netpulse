import { useColorScheme } from 'react-native';

// iOS system colors (Human Interface Guidelines), light + dark.
const light = {
  bg: '#F2F2F7',
  card: '#FFFFFF',
  text: '#000000',
  secondary: '#6C6C70',
  tertiary: '#AEAEB2',
  separator: '#C6C6C8',
  fill: '#E9E9EB',
  blue: '#007AFF',
  green: '#34C759',
  red: '#FF3B30',
  orange: '#FF9500',
  gray: '#8E8E93',
};

const dark: typeof light = {
  bg: '#000000',
  card: '#1C1C1E',
  text: '#FFFFFF',
  secondary: '#98989F',
  tertiary: '#636366',
  separator: '#38383A',
  fill: '#2C2C2E',
  blue: '#0A84FF',
  green: '#30D158',
  red: '#FF453A',
  orange: '#FF9F0A',
  gray: '#8E8E93',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);

export const radius = { card: 14, button: 14 };
