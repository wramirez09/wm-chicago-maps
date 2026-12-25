/**
 * Every colour that changes with the theme: the panels over the map, and the
 * app's own layers on it. The basemap's colours are in the two generated
 * styles; see scripts/build-map-styles.mjs.
 */
import {LAYER_ACCENT, type LayerKey} from '../config/layers';

export type ThemeName = 'day' | 'neon';

const DAY = {
  surface: '#ffffff',
  /** Over the map, for controls that are off or secondary. */
  surfaceSoft: 'rgba(255,255,255,0.92)',
  surfaceFaint: 'rgba(255,255,255,0.88)',
  /** Unselected chips and the trough behind tabs. */
  sunken: '#f3f4f6',
  tabActive: '#ffffff',
  border: '#d1d5db',
  divider: '#e5e7eb',
  text: '#111827',
  textBody: '#374151',
  textSoft: '#4b5563',
  muted: '#6b7280',
  faint: '#9ca3af',
  primary: '#2563eb',
  primarySoft: '#eff6ff',
  onPrimary: '#ffffff',
  link: '#2563eb',
  summary: '#1e3a8a',
  /** The selected choice in the times panel, and the minutes it answers with. */
  times: '#0b7285',
  onTimes: '#ffffff',
  warning: '#b45309',
  error: '#b91c1c',
  toast: '#111827',
  onToast: '#ffffff',
  locate: '#1a73e8',
  locateIdle: '#5f6368',
  shadow: '#000000',
  /** Behind the map while a style loads. */
  mapBackground: '#ffeecf',

  /** Around labels, pins and vehicles, to lift them off the map. */
  halo: '#ffffff',
  pinRing: '#ffffff',
  label: '#111827',
  labelSoft: '#374151',
  landmarkLabel: '#1f2937',
  streetLabel: '#7c2d12',
  eventLabel: '#831843',
  minorStreet: '#d97706',
  expresswayRamp: '#60a5fa',
  expresswayCasing: '#0b1e4d',
  expresswayShield: '#ffffff',
  stationFill: '#ffffff',
  stationRing: '#111827',
  route: '#c026d3',
};

export type Palette = typeof DAY;

const NEON: Palette = {
  surface: '#17122e',
  surfaceSoft: 'rgba(23,18,46,0.9)',
  surfaceFaint: 'rgba(23,18,46,0.85)',
  sunken: '#251e47',
  tabActive: '#3d3274',
  border: '#4b3f86',
  divider: '#33295f',
  text: '#f4f1ff',
  textBody: '#d9d2f5',
  textSoft: '#c3bae6',
  muted: '#aba1d3',
  faint: '#9389bf',
  primary: '#ff4fd8',
  primarySoft: '#3a1d4f',
  onPrimary: '#1a0a24',
  link: '#ff7ae1',
  summary: '#5ff2ff',
  times: '#22e3ff',
  onTimes: '#06202a',
  warning: '#ffc14d',
  error: '#ff8a9a',
  toast: '#2b2158',
  onToast: '#ffffff',
  locate: '#22e3ff',
  locateIdle: '#aba1d3',
  shadow: '#ff2bd6',
  mapBackground: '#0e0b22',

  halo: '#0e0b22',
  pinRing: '#f4f1ff',
  label: '#f4f1ff',
  labelSoft: '#d9d2f5',
  landmarkLabel: '#ffe3ad',
  streetLabel: '#cbbcff',
  eventLabel: '#ffb3d4',
  minorStreet: '#5b46c9',
  expresswayRamp: '#ff8be8',
  expresswayCasing: '#ff2bd6',
  expresswayShield: '#ffffff',
  stationFill: '#0e0b22',
  stationRing: '#5cffdb',
  route: '#f6ff3d',
};

export const PALETTES: Record<ThemeName, Palette> = {day: DAY, neon: NEON};

const NEON_ACCENT: Record<LayerKey, string> = {
  expressways: '#ff2bd6',
  arterials: '#7f63ff',
  transit: '#1fffc7',
  bus: '#22e3ff',
  metra: '#c39bff',
  landmarks: '#ffb52e',
  divvy: '#4da3ff',
  events: '#ff5fa2',
  neighborhoods: '#a7b4cc',
};

export const THEME_ACCENT: Record<ThemeName, Record<LayerKey, string>> = {
  day: LAYER_ACCENT,
  neon: NEON_ACCENT,
};

const NEON_BY_DAY = new Map(
  (Object.keys(LAYER_ACCENT) as LayerKey[]).map(key => [LAYER_ACCENT[key], NEON_ACCENT[key]]),
);

/**
 * A stored accent in the current theme. Search results and the open card keep
 * the layer's day accent, so switching theme recolours them where they stand.
 */
export function themeAccent(theme: ThemeName, accent: string): string {
  return (theme === 'neon' && NEON_BY_DAY.get(accent)) || accent;
}

/** Dark enough to disappear on the night map, on HSL's 0 to 1 scale. */
const MIN_LIGHTNESS = 0.62;

/**
 * A transit line's official colour, made light enough to see at night. The hue
 * stays, so the Brown Line is still told from the Orange; bright lines are
 * left alone.
 */
export function lineColor(theme: ThemeName, hex: string): string {
  if (theme === 'day' || !/^#[0-9a-f]{6}$/i.test(hex)) {
    return hex;
  }
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lightness = (Math.max(...rgb) + Math.min(...rgb)) / 2;
  if (lightness >= MIN_LIGHTNESS) {
    return hex;
  }
  // HSL keeps hue and saturation when each channel's distance from the
  // lightness is rescaled by how much room the new lightness has for it.
  const room = (l: number) => 1 - Math.abs(2 * l - 1);
  const scale = lightness === 0 ? 0 : room(MIN_LIGHTNESS) / room(lightness);
  return `#${rgb
    .map(channel => Math.round((MIN_LIGHTNESS + (channel - lightness) * scale) * 255))
    .map(channel => Math.min(255, Math.max(0, channel)).toString(16).padStart(2, '0'))
    .join('')}`;
}
