import type { SiteTheme } from './themeTypes';

export type ThemePreset = Pick<SiteTheme, 'name' | 'colors'>;

export const THEME_PRESETS: ThemePreset[] = [
  {
    name: 'CRIMSON HEIST',
    colors: {
      primary: '#D71920',
      secondary: '#810C16',
      background: '#101010',
      foreground: '#FFFFFF',
    },
  },
  {
    name: 'PHANTOM TEAL',
    colors: {
      primary: '#00B9A6',
      secondary: '#005A50',
      background: '#07100F',
      foreground: '#F2FBF8',
    },
  },
  {
    name: 'ACID VERDICT',
    colors: {
      primary: '#DFFF00',
      secondary: '#7A8C00',
      background: '#0C0D08',
      foreground: '#FAFFE8',
    },
  },
  {
    name: 'VIOLET RIOT',
    colors: {
      primary: '#7C3AED',
      secondary: '#35156F',
      background: '#0C0814',
      foreground: '#F7F2FF',
    },
  },
  {
    name: 'MONO PAPER',
    colors: {
      primary: '#EDEAE2',
      secondary: '#6D6A63',
      background: '#0A0A0A',
      foreground: '#FFFFFF',
    },
  },
];
