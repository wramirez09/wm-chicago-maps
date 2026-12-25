import React from 'react';
import {StatusBar} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {CTA_LINE_COLORS} from '@wm/shared';

import App from '../../../App';
import {settingsStorage} from '../../api/storage';
import {LAYER_ACCENT} from '../../config/layers';
import {lineColor, PALETTES, THEME_ACCENT, themeAccent} from '../palettes';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

/** WCAG contrast between two 6-digit hex colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5]
      .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('neon colours', () => {
  const neon = PALETTES.neon;

  it.each([
    ['text', 'surface'], ['textBody', 'surface'], ['muted', 'surface'], ['faint', 'surface'],
    ['link', 'surface'], ['times', 'surface'], ['warning', 'surface'], ['error', 'surface'],
    ['summary', 'surface'], ['textBody', 'sunken'], ['link', 'primarySoft'],
    ['onPrimary', 'primary'], ['onTimes', 'times'], ['onToast', 'toast'],
  ] as const)('%s is readable on %s', (text, background) => {
    expect(contrast(neon[text], neon[background])).toBeGreaterThanOrEqual(4.5);
  });

  it('makes every CTA line visible on the night map, and still distinct', () => {
    const lines = Object.values(CTA_LINE_COLORS).map(color => lineColor('neon', color));
    for (const color of lines) {
      expect(contrast(color, neon.mapBackground)).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('leaves the official colours alone by day', () => {
    expect(lineColor('day', CTA_LINE_COLORS.Brown)).toBe(CTA_LINE_COLORS.Brown);
  });

  it('recolours stored accents, and passes other colours through', () => {
    expect(themeAccent('neon', LAYER_ACCENT.bus)).toBe(THEME_ACCENT.neon.bus);
    expect(themeAccent('day', LAYER_ACCENT.bus)).toBe(LAYER_ACCENT.bus);
    expect(themeAccent('neon', '#6b7280')).toBe('#6b7280');
    // Two layers sharing a day accent could not be told apart.
    expect(new Set(Object.values(LAYER_ACCENT)).size).toBe(Object.keys(LAYER_ACCENT).length);
  });
});

describe('theme button', () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  const open = () => act(async () => { tree = ReactTestRenderer.create(<App />); });
  const close = () => act(async () => tree.unmount());
  const button = () =>
    tree.root.findAll(n => n.props.testID === 'theme-button' && n.props.onPress)[0]!;

  beforeEach(() => {
    jest.useFakeTimers();
    settingsStorage.clearAll();
  });
  afterEach(async () => {
    await close();
    jest.useRealTimers();
  });

  it('starts on day, switches, and is remembered at the next launch', async () => {
    await open();
    expect(button().props.accessibilityState).toEqual({checked: false});
    await act(async () => button().props.onPress());
    expect(button().props.accessibilityState).toEqual({checked: true});
    expect(tree.root.findByType(StatusBar).props.barStyle).toBe('light-content');

    await close();
    await open();
    expect(button().props.accessibilityState).toEqual({checked: true});
    await act(async () => button().props.onPress());
    expect(settingsStorage.getString('theme')).toBe('day');
  });
});
