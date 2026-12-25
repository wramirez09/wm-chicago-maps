import {CTA_LINE_COLORS} from '@wm/shared';
import type {LineLayerSpecification, StyleSpecification} from '@maplibre/maplibre-react-native';
import {useMemo} from 'react';
import {Platform, type TextStyle, useColorScheme, type ViewStyle} from 'react-native';

import animeDay from './animeDay.json';
import animeNight from './animeNight.json';

type LineColor = NonNullable<LineLayerSpecification['paint']>['line-color'];

/**
 * The app's two looks: a bright summer day, and a neon night that follows the
 * phone's dark mode. Basemap colours are in scripts/build-anime-styles.mjs;
 * everything drawn over the basemap takes its colours from here.
 */
export type Theme = {
  name: 'day' | 'night';
  /** A style, or the URL of one. */
  mapStyle: string | StyleSpecification;
  statusBar: 'dark-content' | 'light-content';

  // Controls and cards.
  ink: string;
  surface: string;
  /** Inputs and idle buttons inside a card. */
  fill: string;
  line: string;
  text: string;
  textSoft: string;
  muted: string;
  link: string;
  action: string;
  onAction: string;
  error: string;
  warning: string;

  // Overlays on the map.
  /** Map label text and the halo that keeps it readable. */
  label: string;
  halo: string;
  /** The light edge between a line and its ink outline. */
  casing: string;
  expressway: string;
  expresswayShine: string;
  street: string;
  streetMinor: string;
  /** How strongly 'L' lines glow. */
  glow: number;
  railColor: LineColor;
  /** The same colours by line name, for dots in lists. */
  lineColors: Record<string, string>;
};

/** The collection carries each line's official colour. */
const OFFICIAL: ['get', string] = ['get', 'color'];

const DAY = {
  name: 'day',
  mapStyle: animeDay as unknown as StyleSpecification,
  statusBar: 'dark-content',
  ink: '#26245c',
  surface: '#ffffff',
  fill: '#eef0ff',
  line: '#d4d6ee',
  text: '#26245c',
  textSoft: '#403e74',
  muted: '#5b5a86',
  link: '#3347d6',
  action: '#3d5bff',
  onAction: '#ffffff',
  error: '#c2183c',
  warning: '#9a5200',
  label: '#26245c',
  halo: '#ffffff',
  casing: '#ffffff',
  expressway: '#8fa0ff',
  expresswayShine: '#c3ccff',
  street: '#ffd93d',
  streetMinor: '#ffeb99',
  glow: 0,
  railColor: OFFICIAL,
  lineColors: CTA_LINE_COLORS,
} satisfies Theme;

/** Several official colours, brown and purple above all, vanish on navy. */
const NIGHT_LINES: Record<string, string> = {
  Red: '#ff4f7b',
  Blue: '#35d0ff',
  Brown: '#e0a878',
  Green: '#3df0a0',
  Orange: '#ff9a4c',
  Pink: '#ff9fd6',
  Purple: '#b48bff',
  Yellow: '#ffee58',
};

const NIGHT = {
  name: 'night',
  mapStyle: animeNight as unknown as StyleSpecification,
  statusBar: 'light-content',
  ink: '#0b0830',
  surface: '#2a2270',
  fill: '#3a3188',
  line: '#4d43a3',
  text: '#ffffff',
  textSoft: '#e3e0ff',
  muted: '#c5c0f0',
  link: '#8fe9ff',
  action: '#4ff0ff',
  onAction: '#0b0830',
  error: '#ffadbd',
  warning: '#ffd27a',
  label: '#ffffff',
  halo: '#140f40',
  casing: '#0b0830',
  expressway: '#7d6bff',
  expresswayShine: '#b9adff',
  street: '#9a86ff',
  streetMinor: '#6d5fd0',
  glow: 0.35,
  railColor: ['match', ['get', 'line'], ...Object.entries(NIGHT_LINES).flat(), OFFICIAL] as unknown as LineColor,
  lineColors: NIGHT_LINES,
} satisfies Theme;

export const THEMES = {day: DAY, night: NIGHT};

/** The look for the phone's current light or dark setting. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? NIGHT : DAY;
}

/** Styles built from the theme, rebuilt only when it changes. */
export function useThemedStyles<T>(create: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => create(theme), [create, theme]);
}

/** Rounded letters where the system has them; Android keeps its own font. */
export const ROUNDED: TextStyle = Platform.select({ios: {fontFamily: 'ui-rounded'}, default: {}});

/** An inked sticker: a thick outline and a hard shadow with no blur. */
export const inked = ({ink, surface}: Theme, depth = 4): ViewStyle => ({
  backgroundColor: surface,
  borderWidth: 2.5,
  borderColor: ink,
  boxShadow: `0px ${depth}px 0px ${ink}`,
});

/** The yellow button, the same by day and night. */
export const HIGHLIGHT = '#ffe14d';
export const ON_HIGHLIGHT = '#26245c';
